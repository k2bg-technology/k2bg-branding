import react from '@vitejs/plugin-react-swc';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vitest/config';

const __dirname = dirname(fileURLToPath(import.meta.url));

const uiAlias = resolve(__dirname, '../../packages/ui/index.ts');
const loggerAlias = resolve(__dirname, '../../packages/logger/index.ts');
const contentSchemaAlias = resolve(
  __dirname,
  '../../packages/content-schema/src/index.ts'
);
const jsdomSetupPath = resolve(
  __dirname,
  '../../packages/test-utils/setupTests.ts'
);
const dbGlobalSetupPath = join(__dirname, 'vitest.globalSetup.node-db.ts');
const serverOnlyStubPath = join(__dirname, 'vitest.serverOnlyStub.ts');
const requestLocaleStubPath = join(
  __dirname,
  'i18n/testing/requestLocaleStub.ts'
);

export default defineConfig({
  test: {
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'dist/'],
    },
    projects: [
      {
        plugins: [react()],
        resolve: {
          alias: [
            { find: 'ui', replacement: uiAlias },
            { find: 'logger', replacement: loggerAlias },
            { find: 'content-schema', replacement: contentSchemaAlias },
            { find: 'server-only', replacement: serverOnlyStubPath },
            // Every relative import of i18n/requestLocale: the request locale
            // exists only inside a Next.js request.
            { find: /^.+\/requestLocale$/, replacement: requestLocaleStubPath },
          ],
        },
        test: {
          name: 'jsdom',
          globals: true,
          environment: 'jsdom',
          setupFiles: [jsdomSetupPath],
          css: false,
          include: ['**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
          exclude: [
            '**/*.db.test.ts',
            '**/.next/**',
            '**/node_modules/**',
            '**/dist/**',
          ],
        },
      },
      {
        resolve: {
          alias: {
            ui: uiAlias,
            logger: loggerAlias,
            'content-schema': contentSchemaAlias,
          },
        },
        test: {
          name: 'node-db',
          globals: true,
          environment: 'node',
          include: ['**/*.db.test.ts'],
          exclude: ['node_modules/**', 'dist/**'],
          // globalSetup runs once per project (in the main process, before
          // workers fork) so the Testcontainers Postgres is started exactly
          // once for every *.db.test.ts file. A setupFile would re-run the
          // beforeAll/afterAll per test file.
          globalSetup: [dbGlobalSetupPath],
          // A single non-isolated fork keeps all DB test files in one worker so
          // they share the same connection pool; per-test isolation comes from
          // truncateAllTables(), not from spinning up a new container.
          pool: 'forks',
          maxWorkers: 1,
          isolate: false,
          testTimeout: 30_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
