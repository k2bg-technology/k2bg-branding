import { assert, describe, expect, it } from 'vitest';
import { MediaId } from '../../../../domain';
import { contentBundleToMedia } from '../../../input/content-bundle/mapper';
import { ExternalSourceError, RepositoryError } from '../../../shared';
import { bundleMediaItems } from '../../../shared/testing/bundleFixtures';
import type { MediaLookup } from '../drizzle/mediaRepository';
import { FallbackMediaRepository } from './mediaRepository';

const id = MediaId.create('550e8400-e29b-41d4-a716-446655440101');

describe('FallbackMediaRepository', () => {
  it.each(['active', 'archived'] as const)(
    'uses the %s database result without reading Notion',
    async (status) => {
      const mapped = contentBundleToMedia(bundleMediaItems);
      assert(mapped.success);
      const [media] = mapped.media;
      const lookup: MediaLookup =
        status === 'active' ? { status, media } : { status };
      const sut = new FallbackMediaRepository(
        { lookup: async () => lookup },
        {
          findById: async () => {
            throw new Error('Unexpected Notion lookup');
          },
        }
      );

      const result = await sut.findById(id);

      expect(result).toBe(status === 'active' ? media : null);
    }
  );

  it.each([true, false])(
    'returns the Notion result when the database misses and Notion found = %s',
    async (found) => {
      const mapped = contentBundleToMedia(bundleMediaItems);
      assert(mapped.success);
      const [media] = mapped.media;
      const sut = new FallbackMediaRepository(
        { lookup: async () => ({ status: 'absent' }) },
        {
          findById: async (requested) =>
            found && requested.equals(id) ? media : null,
        }
      );

      const result = await sut.findById(id);

      expect(result).toBe(found ? media : null);
    }
  );

  it('propagates an external source error when the database misses', async () => {
    const failure = new ExternalSourceError('Notion');
    const sut = new FallbackMediaRepository(
      { lookup: async () => ({ status: 'absent' }) },
      {
        findById: async () => {
          throw failure;
        },
      }
    );

    await expect(sut.findById(id)).rejects.toBe(failure);
  });

  it('propagates a database error without falling back', async () => {
    const failure = new RepositoryError('Database unavailable');
    const sut = new FallbackMediaRepository(
      {
        lookup: async () => {
          throw failure;
        },
      },
      {
        findById: async () => {
          throw new Error('Unexpected Notion lookup');
        },
      }
    );

    await expect(sut.findById(id)).rejects.toBe(failure);
  });
});
