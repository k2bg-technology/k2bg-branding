import { CloudinaryContentImageStore } from '../../modules/content-import/adapters/output/repositories/cloudinary/imageStore';
import { DrizzleContentImportRepository } from '../../modules/content-import/adapters/output/repositories/drizzle/contentImportRepository';
import { ImportContentBundle } from '../../modules/content-import/use-cases/import-content-bundle/useCase';
import { postLogger } from '../../modules/post/adapters/shared';
import { getCloudinary } from '../cloudinary';
import { getDrizzleClient } from '../drizzle';

export function createImportContentBundleUseCase(): ImportContentBundle {
  return new ImportContentBundle(
    new DrizzleContentImportRepository(getDrizzleClient()),
    new CloudinaryContentImageStore(getCloudinary()),
    postLogger,
    () => performance.now()
  );
}
