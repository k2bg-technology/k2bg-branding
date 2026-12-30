import Link from 'next/link';
import { localizedPath } from '../../i18n/localizedPath';
import { getLocale } from '../../i18n/requestLocale';
import type { PostOutput } from '../../modules/post/use-cases';
import { AuthorAvatar } from '../author-avatar/AuthorAvatar';
import { BlogCard } from '../blog-card';
import { CloudinaryImage } from '../cloudinary-image/CloudinaryImage';

interface Props {
  article: PostOutput;
}

export async function ArticleHeading(props: Props) {
  const { article } = props;

  const locale = await getLocale();

  return (
    <BlogCard className="grid grid-cols-[subgrid] col-span-full gap-spacious">
      <BlogCard.Content
        category={
          <Link
            href={localizedPath(locale, `/category/${article.category}`)}
            data-gtm="article_click_category"
          >
            {article.category}
          </Link>
        }
        heading={<h1 className="text-heading-1 font-bold">{article.title}</h1>}
        excerpt={article.excerpt ?? undefined}
        avatar={
          article.author && (
            <AuthorAvatar
              name={article.author.name}
              avatarUrl={article.author.avatarUrl}
            />
          )
        }
        date={article.releaseDate}
        className="col-span-full xl:col-start-2 xl:col-end-12"
      />
      {article.imageUrl && (
        <BlogCard.Media className="relative w-full h-[18.75rem] md:h-[40rem] col-span-full">
          <CloudinaryImage
            publicId={article.id}
            src={article.imageUrl}
            alt="media"
            className="aspect-square h-full w-full object-cover"
            fill
            sizes="(max-width: 768px) calc(100vw - 3rem), (max-width: 1280px) 46rem, 77rem"
            priority
          />
        </BlogCard.Media>
      )}
    </BlogCard>
  );
}
