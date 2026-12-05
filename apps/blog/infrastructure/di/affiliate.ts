import { NotionAffiliateRepository } from '../../modules/affiliate/adapters/output';
import { DrizzleAffiliateRepository } from '../../modules/affiliate/adapters/output/repositories/drizzle/affiliateRepository';
import { FallbackAffiliateRepository } from '../../modules/affiliate/adapters/output/repositories/fallback/affiliateRepository';
import {
  FetchAffiliate,
  FetchAffiliatesByIds,
} from '../../modules/affiliate/use-cases/query';
import { getDrizzleClient } from '../drizzle';
import { getNotionClient } from '../notion';

export function createFetchAffiliateUseCase(): FetchAffiliate {
  return new FetchAffiliate(createAffiliateRepository());
}

export function createFetchAffiliatesByIdsUseCase(): FetchAffiliatesByIds {
  return new FetchAffiliatesByIds(createAffiliateRepository());
}

function createAffiliateRepository() {
  return new FallbackAffiliateRepository(
    new DrizzleAffiliateRepository(getDrizzleClient()),
    new NotionAffiliateRepository(getNotionClient())
  );
}
