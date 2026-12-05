import type { affiliates } from '../../../../../../infrastructure/drizzle/schema';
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
} from '../../../../domain';
import { MappingError } from '../../../shared';

type AffiliateRow = typeof affiliates.$inferSelect;
type AffiliateInsert = typeof affiliates.$inferInsert;

export function toDomain(row: AffiliateRow): Affiliate {
  try {
    const core = {
      id: AffiliateId.create(row.id),
      name: Name.create(row.name),
      targetUrl: TargetUrl.create(row.targetUrl),
      provider: Provider.create(row.provider),
    };
    if (row.type === AffiliateType.TEXT) return AffiliateText.create(core);
    if (row.type === AffiliateType.SUB_PROVIDER) {
      if (row.providerColor === null) {
        throw new MappingError(
          'Persisted sub-provider requires a provider color'
        );
      }
      return AffiliateSubProvider.create({
        ...core,
        providerColor: ProviderColor.create(row.providerColor),
      });
    }
    if (
      row.type !== AffiliateType.BANNER &&
      row.type !== AffiliateType.PRODUCT
    ) {
      throw new MappingError('Unknown affiliate type');
    }
    if (
      row.imageSourceUrl === null ||
      row.imageWidth === null ||
      row.imageHeight === null
    ) {
      throw new MappingError('Persisted banner and product require an image');
    }

    const image = {
      imageSourceUrl: ImageSourceUrl.create(row.imageSourceUrl),
      imageWidth: ImageWidth.create(row.imageWidth),
      imageHeight: ImageHeight.create(row.imageHeight),
    };
    if (row.type === AffiliateType.BANNER)
      return AffiliateBanner.create({ ...core, ...image });
    if (
      row.providerColor === null ||
      row.imageProvider === null ||
      row.subProviderIds === null
    ) {
      throw new MappingError(
        'Persisted product requires a provider color, image provider, and sub-provider IDs'
      );
    }

    return AffiliateProduct.create({
      ...core,
      ...image,
      providerColor: ProviderColor.create(row.providerColor),
      imageProvider: ImageProvider.create(row.imageProvider),
      subProviderIds: SubProviderIds.create(row.subProviderIds),
    });
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    throw new MappingError('Invalid persisted affiliate', error);
  }
}

export function toPersistence(item: Affiliate, now: Date): AffiliateInsert {
  const core = {
    id: item.id.getValue(),
    source: 'MARKDOWN' as const,
    type: item.type,
    name: item.name.getValue(),
    targetUrl: item.targetUrl.getValue(),
    provider: item.provider.getValue(),
    archivedAt: null,
    updatedAt: now,
  };
  if (item instanceof AffiliateText) return core;
  if (item instanceof AffiliateSubProvider) {
    return { ...core, providerColor: item.providerColor.getValue() };
  }

  const image = {
    imageSourceUrl: item.imageSourceUrl.getValue(),
    imageWidth: item.imageWidth.getValue(),
    imageHeight: item.imageHeight.getValue(),
  };
  if (item instanceof AffiliateBanner) return { ...core, ...image };

  return {
    ...core,
    ...image,
    providerColor: item.providerColor.getValue(),
    imageProvider: item.imageProvider.getValue(),
    subProviderIds: [...item.subProviderIds.getValues()],
  };
}
