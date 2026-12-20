import type { StorybookConfig } from '@storybook/nextjs';

import { dirname, join } from 'path';

import { fileURLToPath } from 'url';

const blogDirectory = join(dirname(fileURLToPath(import.meta.url)), '..');

// Modules that work only on a Next.js server are replaced in stories:
// server-only data access must not enter the browser bundle, and the request
// locale exists only inside a Next.js request.
const moduleMocks = {
  'infrastructure/di/media': '.storybook/mocks/di/media',
  'infrastructure/di/affiliate': '.storybook/mocks/di/affiliate',
  'i18n/requestLocale': 'i18n/testing/requestLocaleStub',
};

/**
 * This function is used to resolve the absolute path of a package.
 * It is needed in projects that use Yarn PnP or are set up within a monorepo.
 */
function getAbsolutePath(value: string) {
  // @ts-expect-error: resolve is not yet in the type definitions
  return dirname(fileURLToPath(import.meta.resolve(`${value}/package.json`)));
}
const config: StorybookConfig = {
  stories: ['../components/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: [],
  framework: getAbsolutePath('@storybook/nextjs'),
  staticDirs: ['../public'],
  features: {
    experimentalRSC: true,
  },
  webpackFinal: (webpackConfig) => {
    webpackConfig.resolve ??= {};
    webpackConfig.resolve.alias = {
      ...webpackConfig.resolve.alias,
      ...Object.fromEntries(
        Object.entries(moduleMocks).map(([modulePath, mockPath]) => [
          join(blogDirectory, modulePath),
          join(blogDirectory, mockPath),
        ])
      ),
    };
    return webpackConfig;
  },
};
export default config;
