import type {
  FetchAffiliate,
  FetchAffiliatesByIds,
} from '../../../modules/affiliate/use-cases/query';

const unavailable = () =>
  Promise.reject(new Error('Affiliates are unavailable in Storybook'));

// Storybook has no database or Notion, so affiliate embeds fail soft and render nothing.
export function createFetchAffiliateUseCase(): Pick<FetchAffiliate, 'execute'> {
  return { execute: unavailable };
}

export function createFetchAffiliatesByIdsUseCase(): Pick<
  FetchAffiliatesByIds,
  'execute'
> {
  return { execute: unavailable };
}
