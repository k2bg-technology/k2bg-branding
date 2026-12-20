import type { Locale } from '../../../../shared/locale';
import { PostId } from '../../../domain';
import {
  type OgImageUrlGenerator,
  PostNotFoundError,
  type PostOutput,
  type PostTranslationOutput,
  toPostOutput,
} from '../../shared';
import type { FetchPostQueryService } from './queryService';

export interface FetchPostInput {
  id: string;
  locale: Locale;
}

export interface FetchPostOutput {
  post: PostOutput;
  translations: PostTranslationOutput[];
}

export class FetchPost {
  constructor(
    private readonly queryService: FetchPostQueryService,
    private readonly ogImageUrlGenerator?: OgImageUrlGenerator
  ) {}

  async execute(input: FetchPostInput): Promise<FetchPostOutput> {
    const postId = PostId.create(input.id);
    const result = await this.queryService.fetchPost(postId, input.locale);

    if (!result) {
      throw new PostNotFoundError(input.id);
    }

    const post = toPostOutput(
      result.post,
      result.author,
      this.ogImageUrlGenerator
    );

    return {
      post,
      translations: result.translations.map((translation) => ({
        locale: translation.locale,
        slug: `${post.id}/${translation.slug}`,
      })),
    };
  }
}
