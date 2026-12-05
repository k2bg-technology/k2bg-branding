import type { FetchMedia } from '../../../modules/media/use-cases';

// Storybook has no database or Notion, so media embeds fail soft and render nothing.
export function createFetchMediaUseCase(): Pick<FetchMedia, 'execute'> {
  return {
    execute: () =>
      Promise.reject(new Error('Media is unavailable in Storybook')),
  };
}
