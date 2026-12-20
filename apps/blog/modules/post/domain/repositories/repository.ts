import type { Locale } from '../../../shared/locale';
import type { Post } from '../entities/entity';
import type { PostId } from '../value-objects/postId';

export interface PostRepository {
  findById(id: PostId, locale: Locale): Promise<Post | null>;

  save(post: Post): Promise<void>;

  delete(id: PostId, locale: Locale): Promise<void>;
}
