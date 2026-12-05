import { assert, describe, expect, it, vi } from 'vitest';
import { type Affiliate, AffiliateId } from '../../../../domain';
import { contentBundleToAffiliates } from '../../../input/content-bundle/mapper';
import { ExternalSourceError, RepositoryError } from '../../../shared';
import { bundleAffiliateItems } from '../../../shared/testing/bundleFixtures';
import { FallbackAffiliateRepository } from './affiliateRepository';

const id = AffiliateId.create('550e8400-e29b-41d4-a716-446655440201');
const absentLookup = {
  active: new Map<string, Affiliate>(),
  archivedIds: new Set<string>(),
};

async function unexpectedNotionLookup(): Promise<never> {
  throw new Error('Unexpected Notion lookup');
}

describe('FallbackAffiliateRepository', () => {
  it.each(['active', 'archived'] as const)(
    'uses the %s database result without reading Notion',
    async (status) => {
      const mapped = contentBundleToAffiliates(bundleAffiliateItems);
      assert(mapped.success);
      const [affiliate] = mapped.affiliates;
      const lookup =
        status === 'active'
          ? { ...absentLookup, active: new Map([[id.getValue(), affiliate]]) }
          : { ...absentLookup, archivedIds: new Set([id.getValue()]) };
      const sut = new FallbackAffiliateRepository(
        { lookupByIds: async () => lookup },
        { findById: unexpectedNotionLookup, findByIds: unexpectedNotionLookup }
      );

      const result = await sut.findById(id);

      expect(result).toBe(status === 'active' ? affiliate : null);
    }
  );

  it.each([true, false])(
    'returns the Notion result when the database misses and Notion found = %s',
    async (found) => {
      const mapped = contentBundleToAffiliates(bundleAffiliateItems);
      assert(mapped.success);
      const [affiliate] = mapped.affiliates;
      const sut = new FallbackAffiliateRepository(
        { lookupByIds: async () => absentLookup },
        {
          findById: async (requested) =>
            found && requested.equals(id) ? affiliate : null,
          findByIds: unexpectedNotionLookup,
        }
      );

      const result = await sut.findById(id);

      expect(result).toBe(found ? affiliate : null);
    }
  );

  it.each(['findById', 'findByIds'] as const)(
    'propagates a Notion error from %s when the database misses',
    async (method) => {
      const failure = new ExternalSourceError('Notion');
      const fail = async () => {
        throw failure;
      };
      const sut = new FallbackAffiliateRepository(
        { lookupByIds: async () => absentLookup },
        { findById: fail, findByIds: fail }
      );

      const result =
        method === 'findById' ? sut.findById(id) : sut.findByIds([id]);

      await expect(result).rejects.toBe(failure);
    }
  );

  it.each(['findById', 'findByIds'] as const)(
    'propagates a database error from %s without falling back',
    async (method) => {
      const failure = new RepositoryError('Database unavailable');
      const sut = new FallbackAffiliateRepository(
        {
          lookupByIds: async () => {
            throw failure;
          },
        },
        { findById: unexpectedNotionLookup, findByIds: unexpectedNotionLookup }
      );

      const result =
        method === 'findById' ? sut.findById(id) : sut.findByIds([id]);

      await expect(result).rejects.toBe(failure);
    }
  );

  it('asks Notion only for absent IDs and excludes an archived affiliate still in Notion', async () => {
    const mapped = contentBundleToAffiliates(bundleAffiliateItems);
    assert(mapped.success);
    const [active, archived, notionOnly] = mapped.affiliates;
    const missing = AffiliateId.create('550e8400-e29b-41d4-a716-446655440299');
    const notionRows = [archived, notionOnly];
    const findByIds = vi.fn(async (requested: readonly AffiliateId[]) => {
      const matches = notionRows.filter((item) =>
        requested.some((id) => id.equals(item.id))
      );
      return new Map(matches.map((item) => [item.id.getValue(), item]));
    });
    const sut = new FallbackAffiliateRepository(
      {
        lookupByIds: async () => ({
          active: new Map([[active.id.getValue(), active]]),
          archivedIds: new Set([archived.id.getValue()]),
        }),
      },
      { findById: unexpectedNotionLookup, findByIds }
    );

    const result = await sut.findByIds([
      active.id,
      archived.id,
      notionOnly.id,
      missing,
    ]);

    expect(findByIds.mock.calls).toHaveLength(1);
    expect(
      new Set(findByIds.mock.calls[0][0].map((id) => id.getValue()))
    ).toEqual(
      new Set([
        '550e8400-e29b-41d4-a716-446655440203',
        '550e8400-e29b-41d4-a716-446655440299',
      ])
    );
    expect(result).toEqual(
      new Map<string, Affiliate>([
        ['550e8400-e29b-41d4-a716-446655440201', active],
        ['550e8400-e29b-41d4-a716-446655440203', notionOnly],
      ])
    );
    expect(result.has('550e8400-e29b-41d4-a716-446655440202')).toBe(false);
  });
});
