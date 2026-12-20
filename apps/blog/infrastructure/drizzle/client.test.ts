import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createDrizzleClient,
  getDrizzleClient,
  resetDrizzleClient,
} from './client';

const endMock = vi.fn().mockResolvedValue(undefined);
const postgresMock = vi.fn((..._args: unknown[]) => ({ end: endMock }));

vi.mock('postgres', () => ({
  default: (...args: unknown[]) => postgresMock(...args),
}));

vi.mock('drizzle-orm/postgres-js', () => ({
  drizzle: vi.fn((client: unknown) => ({ __client: client })),
}));

const { credentialsMock, logErrorMock } = vi.hoisted(() => ({
  credentialsMock: vi.fn(),
  logErrorMock: vi.fn(),
}));

vi.mock('@aws-amplifygen3/db-js', () => ({
  createDatabaseConnector: () => ({ credentials: credentialsMock }),
}));

vi.mock('logger', () => ({
  logger: { child: () => ({ error: logErrorMock }) },
}));

const originalDatabaseUrl = process.env.DATABASE_URL;

describe('drizzle/client', () => {
  beforeEach(async () => {
    await resetDrizzleClient();
    postgresMock.mockClear();
    endMock.mockClear();
    logErrorMock.mockClear();
    credentialsMock.mockResolvedValue({
      user: 'amplify_admin',
      password: 'minted-token',
    });
    process.env.DATABASE_URL = 'postgres://test-user@localhost:5432/test-db';
  });

  afterEach(async () => {
    await resetDrizzleClient();
    vi.unstubAllEnvs();
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  describe('createDrizzleClient', () => {
    it('creates different instances on each call', () => {
      const client1 = createDrizzleClient();
      const client2 = createDrizzleClient();

      expect(client1).not.toBe(client2);
    });

    it('initialises the underlying postgres client with Lambda-safe options', () => {
      createDrizzleClient();

      expect(postgresMock).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          max: 1,
          idle_timeout: 20,
          connect_timeout: 30,
        })
      );
    });
  });

  describe('getDrizzleClient', () => {
    it('returns the same instance on multiple calls', () => {
      const client1 = getDrizzleClient();
      const client2 = getDrizzleClient();

      expect(client1).toBe(client2);
    });

    it('creates the underlying postgres client only once', () => {
      getDrizzleClient();
      getDrizzleClient();

      expect(postgresMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('when DATABASE_URL is not set', () => {
    it('throws when createDrizzleClient is called', () => {
      delete process.env.DATABASE_URL;

      expect(() => createDrizzleClient()).toThrow(
        'DATABASE_URL environment variable is required'
      );
    });

    it('throws when getDrizzleClient is called', () => {
      delete process.env.DATABASE_URL;

      expect(() => getDrizzleClient()).toThrow(
        'DATABASE_URL environment variable is required'
      );
    });
  });

  describe('when DATABASE_PROVIDER is amplify', () => {
    it('connects to the Amplify relay with the minted token instead of DATABASE_URL', async () => {
      vi.stubEnv('DATABASE_PROVIDER', 'amplify');
      vi.stubEnv('AMPLIFY_DATABASE_HOST', 'relay.example.com');
      vi.stubEnv('AMPLIFY_DATABASE_PORT', '5432');
      vi.stubEnv('AMPLIFY_DATABASE_NAME', 'branch_db');

      createDrizzleClient();

      const [options] = postgresMock.mock.calls[0] as [
        { password: () => Promise<string> },
      ];
      expect(options).toMatchObject({
        host: 'relay.example.com',
        port: 5432,
        database: 'branch_db',
        username: 'amplify_admin',
        ssl: 'verify-full',
        max: 1,
      });
      await expect(options.password()).resolves.toBe('minted-token');
    });

    it('logs and rethrows a failed credentials request', async () => {
      vi.stubEnv('DATABASE_PROVIDER', 'amplify');
      vi.stubEnv('AMPLIFY_DATABASE_HOST', 'relay.example.com');
      vi.stubEnv('AMPLIFY_DATABASE_PORT', '5432');
      vi.stubEnv('AMPLIFY_DATABASE_NAME', 'branch_db');
      const signInError = new Error('Sign-In CreateOAuth2TokenWithIAM failed');
      credentialsMock.mockRejectedValue(signInError);
      createDrizzleClient();
      const [options] = postgresMock.mock.calls[0] as [
        { password: () => Promise<string> },
      ];

      const passwordRequest = options.password();

      await expect(passwordRequest).rejects.toBe(signInError);
      expect(logErrorMock).toHaveBeenCalledWith(
        { err: signInError },
        expect.any(String)
      );
    });
  });

  it('throws when DATABASE_PROVIDER names an unknown provider', () => {
    vi.stubEnv('DATABASE_PROVIDER', 'supabase');

    expect(() => createDrizzleClient()).toThrow(
      'Unknown DATABASE_PROVIDER "supabase"'
    );
  });

  describe('resetDrizzleClient', () => {
    it('resets the singleton instance', async () => {
      const client1 = getDrizzleClient();
      await resetDrizzleClient();
      const client2 = getDrizzleClient();

      expect(client1).not.toBe(client2);
    });

    it('calls end on the underlying postgres client', async () => {
      getDrizzleClient();

      await resetDrizzleClient();

      expect(endMock).toHaveBeenCalledTimes(1);
    });

    it('is a no-op when no singleton is active', async () => {
      await resetDrizzleClient();

      expect(endMock).not.toHaveBeenCalled();
    });
  });
});
