import type {
  Affiliate as BundleAffiliate,
  ContentBundleIssue,
} from 'content-schema';
import {
  type Affiliate,
  AffiliateBanner,
  AffiliateId,
  AffiliateProduct,
  AffiliateSubProvider,
  AffiliateText,
  AffiliateType,
  DomainError,
  ImageHeight,
  ImageProvider,
  ImageSourceUrl,
  ImageWidth,
  Name,
  Provider,
  ProviderColor,
  SubProviderIds,
  TargetUrl,
} from '../../../domain';

type AffiliateMappingResult =
  | { success: true; affiliates: Affiliate[] }
  | { success: false; issues: ContentBundleIssue[] };

function toDomain(item: BundleAffiliate): Affiliate {
  const core = {
    id: AffiliateId.create(item.id),
    name: Name.create(item.name),
    targetUrl: TargetUrl.create(item.targetUrl),
    provider: Provider.create(item.provider),
  };
  if (item.type === AffiliateType.TEXT) return AffiliateText.create(core);
  if (item.type === AffiliateType.SUB_PROVIDER) {
    return AffiliateSubProvider.create({
      ...core,
      providerColor: ProviderColor.create(item.providerColor),
    });
  }

  const image = {
    imageSourceUrl: ImageSourceUrl.create(item.image.src),
    imageWidth: ImageWidth.create(item.image.width),
    imageHeight: ImageHeight.create(item.image.height),
  };
  if (item.type === AffiliateType.BANNER)
    return AffiliateBanner.create({ ...core, ...image });

  return AffiliateProduct.create({
    ...core,
    ...image,
    providerColor: ProviderColor.create(item.providerColor),
    imageProvider: ImageProvider.create(item.imageProvider),
    subProviderIds: SubProviderIds.create(item.subProviders),
  });
}

export function contentBundleToAffiliates(
  items: readonly BundleAffiliate[]
): AffiliateMappingResult {
  const affiliates: Affiliate[] = [];
  const issues: ContentBundleIssue[] = [];

  for (const item of items) {
    try {
      affiliates.push(toDomain(item));
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      issues.push({
        item: `affiliates/${item.id}`,
        field: '',
        message: error.message,
      });
    }
  }

  return issues.length > 0
    ? { success: false, issues }
    : { success: true, affiliates };
}
