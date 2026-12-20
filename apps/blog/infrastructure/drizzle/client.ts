import { createDatabaseConnector } from '@aws-amplifygen3/db-js';
import { drizzle } from 'drizzle-orm/postgres-js';
import { logger } from 'logger';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * Lambda-safe defaults for the postgres-js client.
 *
 * @see https://orm.drizzle.team/docs/perf-serverless — keep the connection
 * declared at module scope so it can be reused across handler invocations
 * within the same execution context.
 */
const LAMBDA_SAFE_OPTIONS = {
  max: 1,
  idle_timeout: 20,
  connect_timeout: 30,
} as const;

type PostgresClient = ReturnType<typeof postgres>;
export type DrizzleClient = ReturnType<
  typeof drizzle<typeof schema, PostgresClient>
>;
export type DrizzleTransaction = Parameters<
  Parameters<DrizzleClient['transaction']>[0]
>[0];

// biome-ignore lint/plugin/noLet: The lazy PostgreSQL client persists across server requests and test resets.
let postgresClientInstance: PostgresClient | null = null;
// biome-ignore lint/plugin/noLet: The lazy Drizzle client persists across server requests and test resets.
let drizzleClientInstance: DrizzleClient | null = null;

const databaseLogger = logger.child({ module: 'database' });

// The relay login for every backend branch. postgres.js needs the user name up
// front, while the connector reports it only with the asynchronously minted token.
const AMPLIFY_DATABASE_USER = 'amplify_admin';

// Fail fast: an empty value makes `postgres` silently fall back to libpq
// defaults (local socket / current OS user), which can mask a misconfigured
// secret by connecting to the wrong database.
function readRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} environment variable is required to initialise the Drizzle client`
    );
  }
  return value;
}

function createPostgresClient() {
  const databaseProvider = process.env.DATABASE_PROVIDER;
  // Amplify sets the relay variables in every environment once the app has a
  // backend, so only an explicit opt-in leaves DATABASE_URL.
  if (databaseProvider === 'amplify') {
    const connector = createDatabaseConnector();
    return postgres({
      host: readRequiredEnv('AMPLIFY_DATABASE_HOST'),
      port: Number(readRequiredEnv('AMPLIFY_DATABASE_PORT')),
      database: readRequiredEnv('AMPLIFY_DATABASE_NAME'),
      username: AMPLIFY_DATABASE_USER,
      // postgres.js drops a rejection from this callback and reports only a
      // connect timeout, so the cause is logged before it is rethrown.
      password: async () => {
        try {
          const credentials = await connector.credentials();
          if (credentials.user !== AMPLIFY_DATABASE_USER) {
            throw new Error(
              `The Amplify database expects the user "${credentials.user}", not "${AMPLIFY_DATABASE_USER}"`
            );
          }
          return credentials.password;
        } catch (error) {
          databaseLogger.error(
            { err: error },
            'Amplify database credentials request failed'
          );
          throw error;
        }
      },
      ssl: 'verify-full',
      ...LAMBDA_SAFE_OPTIONS,
    });
  }
  if (databaseProvider) {
    throw new Error(
      `Unknown DATABASE_PROVIDER "${databaseProvider}"; use "amplify" or leave it unset`
    );
  }
  return postgres(readRequiredEnv('DATABASE_URL'), LAMBDA_SAFE_OPTIONS);
}

/**
 * Create a new Drizzle client instance.
 * Use this for testing or when you need a fresh instance.
 */
export function createDrizzleClient(): DrizzleClient {
  const client = createPostgresClient();
  return drizzle(client, { schema });
}

/**
 * Get the singleton Drizzle client instance.
 * Creates a new instance if one doesn't exist.
 */
export function getDrizzleClient(): DrizzleClient {
  if (!drizzleClientInstance) {
    postgresClientInstance = createPostgresClient();
    drizzleClientInstance = drizzle(postgresClientInstance, { schema });
  }
  return drizzleClientInstance;
}

/**
 * Disconnect and reset the singleton Drizzle client.
 * Primarily used for testing cleanup.
 */
export async function resetDrizzleClient(): Promise<void> {
  if (postgresClientInstance) {
    await postgresClientInstance.end();
  }
  postgresClientInstance = null;
  drizzleClientInstance = null;
}
