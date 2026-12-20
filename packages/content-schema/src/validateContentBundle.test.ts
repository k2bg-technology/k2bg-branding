import { describe, expect, it } from 'vitest';

import {
  type Affiliate,
  type Authors,
  type ContentBundle,
  type LocalizedPost,
  type Media,
  type Post,
  validateContentBundle,
} from './index';

type BundleV1 = {
  formatVersion: 1;
  locale: 'ja';
  posts: Post[];
  pages: Post[];
  media: Media[];
  affiliates: Affiliate[];
  authors: Authors;
};

function createPost(overrides: Partial<Post> = {}): Post {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
    title: 'A sample article',
    type: 'ARTICLE',
    status: 'IDEA',
    slug: 'sample-article',
    excerpt: 'An article excerpt',
    category: 'ENGINEERING',
    tags: ['typescript'],
    releaseDate: '2024-02-29',
    revisionDate: '2024-03-01',
    heroImage: 'https://example.com/hero.jpg',
    content: '# Sample article',
    createdAt: '2024-02-29T10:00:00+09:00',
    updatedAt: '2024-03-01T01:00:00Z',
    ...overrides,
  };
}

function createBundle(): BundleV1 {
  return {
    formatVersion: 1,
    locale: 'ja',
    posts: [
      createPost({
        author: 'sample-author',
        status: 'PUBLISHED',
        content: [
          '[Life style](/blog/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa4/life-style)',
          '[Notion article](/blog/ffffffff-ffff-4fff-afff-fffffffffff1)',
          '',

          '::embed{id="dddddddd-dddd-4ddd-addd-ddddddddddd1" type="AFFILIATE_PRODUCT"}',
          '::embed{id=dddddddd-dddd-4ddd-addd-ddddddddddd2 type=AFFILIATE_BANNER}   ',
          '::embed{type=AFFILIATE_TEXT id=dddddddd-dddd-4ddd-addd-ddddddddddd3}',
          '::embed{id=cccccccc-cccc-8ccc-accc-ccccccccccc1 type=MEDIA_IMAGE}',
          '::embed{id=cccccccc-cccc-8ccc-accc-ccccccccccc2 type=MEDIA_VIDEO}',
        ].join('\n'),
      }),
      createPost({
        id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa2',
        slug: 'design',
        status: 'DRAFT',
        category: 'DESIGN',
      }),
      createPost({
        id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa3',
        slug: 'data-science',
        status: 'PREVIEW',
        category: 'DATA_SCIENCE',
      }),
      createPost({
        id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa4',
        slug: 'life-style',
        status: 'PUBLISHED',
        category: 'LIFE_STYLE',
      }),
      createPost({
        id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa5',
        slug: 'other',
        status: 'ARCHIVED',
        category: 'OTHER',
      }),
    ],
    pages: [
      createPost({
        id: 'bbbbbbbb-bbbb-7bbb-abbb-bbbbbbbbbbb1',
        slug: 'about',
        type: 'PAGE',
      }),
    ],
    media: [
      {
        id: 'cccccccc-cccc-8ccc-accc-ccccccccccc1',
        type: 'IMAGE',
        name: 'Sample image',
        sourceFile: 'https://example.com/image.png',
        width: 640,
        height: 480,
        extension: 'png',
      },
      {
        id: 'cccccccc-cccc-8ccc-accc-ccccccccccc2',
        type: 'VIDEO',
        name: 'Sample video',
        sourceUrl: 'https://example.com/video.mp4',
        targetUrl: 'https://example.com/video',
        width: 1920,
        height: 1080,
        extension: 'mp4',
      },
    ],
    affiliates: [
      {
        id: 'dddddddd-dddd-4ddd-addd-ddddddddddd1',
        type: 'PRODUCT',
        name: 'Sample product',
        targetUrl: 'https://example.com/product',
        provider: 'Sample provider',
        image: {
          src: 'https://example.com/product.jpg',
          width: 300,
          height: 200,
        },
        providerColor: '#AbC',
        imageProvider: 'Sample images',
        subProviders: ['dddddddd-dddd-4ddd-addd-ddddddddddd4'],
      },
      {
        id: 'dddddddd-dddd-4ddd-addd-ddddddddddd2',
        type: 'BANNER',
        name: 'Sample banner',
        targetUrl: 'https://example.com/banner',
        provider: 'Sample provider',
        image: {
          src: 'https://example.com/banner.jpg',
          width: 600,
          height: 200,
        },
      },
      {
        id: 'dddddddd-dddd-4ddd-addd-ddddddddddd3',
        type: 'TEXT',
        name: 'Sample text link',
        targetUrl: 'https://example.com/text',
        provider: 'Sample provider',
      },
      {
        id: 'dddddddd-dddd-4ddd-addd-ddddddddddd4',
        type: 'SUB_PROVIDER',
        name: 'Sample sub-provider',
        targetUrl: 'https://example.com/sub-provider',
        provider: 'Another provider',
        providerColor: '#123aBc',
      },
    ],
    authors: {
      'sample-author': {
        id: 'eeeeeeee-eeee-4eee-aeee-eeeeeeeeeee1',
        name: 'Sample Author',
        avatarUrl: 'https://example.com/avatar.jpg',
      },
    },
  };
}

function createLocalizedPost(
  overrides: Partial<LocalizedPost> = {}
): LocalizedPost {
  return { ...createPost(), locale: 'ja', ...overrides };
}

function createLocalizedBundle(): ContentBundle {
  const { media, affiliates, authors } = createBundle();
  return {
    formatVersion: 2,
    posts: [
      createLocalizedPost({
        author: 'sample-author',
        status: 'PUBLISHED',
        content: [
          '[English](/en/blog/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1/sample-article-en)',
          '[Design](/blog/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa2)',
        ].join('\n'),
      }),
      createLocalizedPost({
        locale: 'en',
        author: 'sample-author',
        status: 'PUBLISHED',
        title: 'A sample article in English',
        slug: 'sample-article-en',
        excerpt: 'An English excerpt',
        tags: ['english'],
        releaseDate: '2024-03-05',
        revisionDate: '2024-03-06',
        createdAt: '2024-03-05T10:00:00+09:00',
        updatedAt: '2024-03-06T01:00:00Z',
        content: '[Design](/blog/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa2)',
      }),
      createLocalizedPost({
        id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa2',
        slug: 'design',
        status: 'PUBLISHED',
        category: 'DESIGN',
      }),
      createLocalizedPost({
        id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa2',
        locale: 'en',
        slug: 'design-en',
        status: 'DRAFT',
        category: 'DESIGN',
      }),
      createLocalizedPost({
        id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa3',
        slug: 'data-science',
        status: 'DRAFT',
      }),
    ],
    pages: [
      createLocalizedPost({
        id: 'bbbbbbbb-bbbb-7bbb-abbb-bbbbbbbbbbb1',
        slug: 'about',
        type: 'PAGE',
      }),
      createLocalizedPost({
        id: 'bbbbbbbb-bbbb-7bbb-abbb-bbbbbbbbbbb1',
        locale: 'en',
        slug: 'about-en',
        type: 'PAGE',
      }),
    ],
    media,
    affiliates,
    authors,
  };
}

describe('validateContentBundle', () => {
  it('accepts a representative version 1 bundle and returns it with locale ja on every post and page', () => {
    const sut = validateContentBundle;
    const bundle = createBundle();

    const result = sut(bundle);

    expect(result).toEqual({
      success: true,
      bundle: {
        formatVersion: 1,
        posts: bundle.posts.map((post) => ({ ...post, locale: 'ja' })),
        pages: bundle.pages.map((page) => ({ ...page, locale: 'ja' })),
        media: bundle.media,
        affiliates: bundle.affiliates,
        authors: bundle.authors,
      },
    });
  });

  it('accepts a 30-character tag in a version 1 bundle', () => {
    const sut = validateContentBundle;
    const bundle = createBundle();
    bundle.posts[0].tags = ['a'.repeat(30)];

    const result = sut(bundle);

    expect(result).toMatchObject({ success: true });
  });

  it.each<{
    scenario: string;
    change: (bundle: BundleV1) => unknown;
    item: string;
    field: string;
    message?: string;
  }>([
    {
      scenario: 'an unknown key',
      change: (bundle) => ({ ...bundle, unexpected: true }),
      item: 'bundle',
      field: 'unexpected',
    },
    {
      scenario: 'an unsupported format version',
      change: (bundle) => ({ ...bundle, formatVersion: 3 }),
      item: 'bundle',
      field: 'formatVersion',
    },
    {
      scenario: 'an English locale',
      change: (bundle) => ({ ...bundle, locale: 'en' }),
      item: 'bundle',
      field: 'locale',
    },
    {
      scenario: 'an id duplicated across collections',
      change: (bundle) => {
        bundle.media[0].id = bundle.posts[0].id;
      },
      item: 'media/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'id',
    },
    {
      scenario: 'a slug shared by a post and a page',
      change: (bundle) => {
        bundle.pages[0].slug = bundle.posts[0].slug;
      },
      item: 'pages/bbbbbbbb-bbbb-7bbb-abbb-bbbbbbbbbbb1',
      field: 'slug',
    },
    {
      scenario: 'a missing embed target',
      change: (bundle) => {
        bundle.posts[0].content =
          '::embed{id=ffffffff-ffff-4fff-afff-fffffffffff1 type=MEDIA_IMAGE}';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'content',
      message: 'ffffffff-ffff-4fff-afff-fffffffffff1',
    },
    {
      scenario: 'a missing embed target after a line of inline code',
      change: (bundle) => {
        bundle.posts[0].content = [
          '```const message = `hello`;```',
          '',
          '::embed{id=ffffffff-ffff-4fff-afff-fffffffffff1 type=MEDIA_IMAGE}',
        ].join('\n');
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'content',
      message: 'ffffffff-ffff-4fff-afff-fffffffffff1',
    },
    {
      scenario: 'a missing embed target after a fenced code block in a list',
      change: (bundle) => {
        bundle.posts[0].content = [
          '- ```js',
          '  const value = 1;',
          '  ```',
          '',
          '::embed{id=ffffffff-ffff-4fff-afff-fffffffffff1 type=MEDIA_IMAGE}',
        ].join('\n');
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'content',
      message: 'ffffffff-ffff-4fff-afff-fffffffffff1',
    },
    {
      scenario: 'an embed type mismatch',
      change: (bundle) => {
        bundle.posts[0].content =
          '::embed{id=cccccccc-cccc-8ccc-accc-ccccccccccc1 type=MEDIA_VIDEO}';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'content',
    },
    {
      scenario: 'a MEDIA_AUDIO embed',
      change: (bundle) => {
        bundle.posts[0].content =
          '::embed{id=cccccccc-cccc-8ccc-accc-ccccccccccc2 type=MEDIA_AUDIO}';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'content',
    },
    {
      scenario: 'an embed without an id',
      change: (bundle) => {
        bundle.posts[0].content = '::embed{type=MEDIA_IMAGE}';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'content',
    },
    {
      scenario: 'an embed without a type',
      change: (bundle) => {
        bundle.posts[0].content =
          '::embed{id=cccccccc-cccc-8ccc-accc-ccccccccccc1}';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'content',
    },
    {
      scenario: 'an unknown embed type',
      change: (bundle) => {
        bundle.posts[0].content =
          '::embed{id=cccccccc-cccc-8ccc-accc-ccccccccccc1 type=UNKNOWN}';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'content',
    },
    {
      scenario: 'a sub-provider reference to a text affiliate',
      change: (bundle) => {
        if (bundle.affiliates[0].type === 'PRODUCT')
          bundle.affiliates[0].subProviders = [
            'dddddddd-dddd-4ddd-addd-ddddddddddd3',
          ];
      },
      item: 'affiliates/dddddddd-dddd-4ddd-addd-ddddddddddd1',
      field: 'subProviders.0',
    },
    {
      scenario: 'a duplicate sub-provider reference',
      change: (bundle) => {
        if (bundle.affiliates[0].type === 'PRODUCT')
          bundle.affiliates[0].subProviders.push(
            'dddddddd-dddd-4ddd-addd-ddddddddddd4'
          );
      },
      item: 'affiliates/dddddddd-dddd-4ddd-addd-ddddddddddd1',
      field: 'subProviders.1',
    },
    {
      scenario: 'an unknown author key',
      change: (bundle) => {
        bundle.posts[0].author = 'missing-author';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'author',
    },
    {
      scenario: 'a release date after the revision date',
      change: (bundle) => {
        bundle.posts[0].releaseDate = '2024-03-02';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'revisionDate',
    },
    {
      scenario: 'media without either source',
      change: (bundle) => {
        delete bundle.media[0].sourceFile;
      },
      item: 'media/cccccccc-cccc-8ccc-accc-ccccccccccc1',
      field: 'sourceUrl',
      message: 'sourceFile or sourceUrl',
    },
    {
      scenario: 'a PAGE inside posts',
      change: (bundle) => {
        bundle.posts[0].type = 'PAGE';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'type',
    },
    {
      scenario: 'an uppercase UUID',
      change: (bundle) => {
        bundle.posts[0].id = 'AAAAAAAA-AAAA-4AAA-AAAA-AAAAAAAAAAA1';
      },
      item: 'posts/AAAAAAAA-AAAA-4AAA-AAAA-AAAAAAAAAAA1',
      field: 'id',
    },
    {
      scenario: 'a version 1 UUID',
      change: (bundle) => {
        bundle.posts[0].id = 'aaaaaaaa-aaaa-1aaa-aaaa-aaaaaaaaaaa1';
      },
      item: 'posts/aaaaaaaa-aaaa-1aaa-aaaa-aaaaaaaaaaa1',
      field: 'id',
    },
    {
      scenario: 'a UUID with an invalid variant',
      change: (bundle) => {
        bundle.posts[0].id = 'aaaaaaaa-aaaa-4aaa-7aaa-aaaaaaaaaaa1';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-7aaa-aaaaaaaaaaa1',
      field: 'id',
    },
    {
      scenario: 'a published article linking to a draft by slug',
      change: (bundle) => {
        bundle.posts[0].content =
          '[Draft](/blog/AAAAAAAA-AAAA-4AAA-AAAA-AAAAAAAAAAA2/design)';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'content',
      message: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa2',
    },
    {
      scenario: 'a published page defining a link to archived content',
      change: (bundle) => {
        bundle.pages[0].status = 'PUBLISHED';
        bundle.pages[0].content =
          '[Archive][old]\n\n[old]: /blog/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa5#note';
      },
      item: 'pages/bbbbbbbb-bbbb-7bbb-abbb-bbbbbbbbbbb1',
      field: 'content',
      message: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa5',
    },
    {
      scenario: 'an unreadable id',
      change: (bundle) => ({
        ...bundle,
        posts: [{ ...bundle.posts[0], id: 42 }],
      }),
      item: 'posts[0]',
      field: 'id',
    },
    {
      scenario: 'a javascript: target URL',
      change: (bundle) => {
        bundle.affiliates[0].targetUrl = 'javascript:alert(1)';
      },
      item: 'affiliates/dddddddd-dddd-4ddd-addd-ddddddddddd1',
      field: 'targetUrl',
    },
    {
      scenario: 'an http image URL',
      change: (bundle) => {
        if (bundle.affiliates[0].type === 'PRODUCT')
          bundle.affiliates[0].image.src = 'http://example.com/image.png';
      },
      item: 'affiliates/dddddddd-dddd-4ddd-addd-ddddddddddd1',
      field: 'image.src',
    },
    {
      scenario: 'an invalid nested image width',
      change: (bundle) => {
        if (bundle.affiliates[0].type === 'PRODUCT')
          bundle.affiliates[0].image.width = 0;
      },
      item: 'affiliates/dddddddd-dddd-4ddd-addd-ddddddddddd1',
      field: 'image.width',
    },
    {
      scenario: 'an invalid calendar date',
      change: (bundle) => {
        bundle.posts[0].releaseDate = '2023-02-29';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'releaseDate',
    },
    {
      scenario: 'a datetime without an offset',
      change: (bundle) => {
        bundle.posts[0].createdAt = '2024-02-29T10:00:00';
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'createdAt',
    },
    {
      scenario: 'an author id duplicated from a post',
      change: (bundle) => {
        bundle.authors['sample-author'].id = bundle.posts[0].id;
      },
      item: 'authors/sample-author',
      field: 'id',
    },
    {
      scenario: 'a 31-character tag',
      change: (bundle) => {
        bundle.posts[0].tags = ['a'.repeat(31)];
      },
      item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1',
      field: 'tags.0',
    },
  ])(
    'rejects $scenario and identifies its item and field',
    ({ change, item, field, message }) => {
      const sut = validateContentBundle;
      const bundle = createBundle();
      const input = change(bundle) ?? bundle;

      const result = sut(input);

      expect(result).toEqual({
        success: false,
        issues: expect.arrayContaining([
          {
            item,
            field,
            message: message
              ? expect.stringContaining(message)
              : expect.any(String),
          },
        ]),
      });
    }
  );

  it.each(['```', '~~~'])(
    'ignores embeds inside a %s fenced code block and resumes after it',
    (fence) => {
      const sut = validateContentBundle;
      const bundle = createBundle();
      bundle.posts[0].content = [
        `${fence}markdown`,
        '::embed{type=UNKNOWN}',
        fence,
        '::embed{id=cccccccc-cccc-8ccc-accc-ccccccccccc1 type=MEDIA_IMAGE}',
      ].join('\n');

      const result = sut(bundle);

      expect(result).toMatchObject({ success: true });
    }
  );

  describe('with a version 2 bundle', () => {
    it('accepts ja and en items and returns the bundle unchanged', () => {
      const sut = validateContentBundle;
      const bundle = createLocalizedBundle();

      const result = sut(bundle);

      expect(result).toEqual({ success: true, bundle });
    });

    it('accepts the same slug in ja and en', () => {
      const sut = validateContentBundle;
      const bundle = createLocalizedBundle();
      bundle.posts[1].slug = 'sample-article';

      const result = sut(bundle);

      expect(result).toEqual({ success: true, bundle });
    });

    it('accepts a 30-character tag', () => {
      const sut = validateContentBundle;
      const bundle = createLocalizedBundle();
      bundle.posts[1].tags = ['a'.repeat(30)];

      const result = sut(bundle);

      expect(result).toMatchObject({ success: true });
    });

    it.each<{
      scenario: string;
      change: (bundle: ContentBundle) => unknown;
      item: string;
      field: string;
      message?: string;
    }>([
      {
        scenario: 'an id repeated in one locale',
        change: (bundle) => {
          bundle.posts.push({ ...bundle.posts[1], slug: 'another-slug' });
        },
        item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1@en',
        field: 'id',
      },
      {
        scenario: 'an en item without a ja item',
        change: (bundle) => {
          bundle.posts.push(
            createLocalizedPost({
              id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa9',
              locale: 'en',
              slug: 'orphan',
            })
          );
        },
        item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa9@en',
        field: 'locale',
      },
      {
        scenario: 'a published en item whose ja item is a draft',
        change: (bundle) => {
          bundle.posts[0].status = 'DRAFT';
        },
        item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1@en',
        field: 'status',
      },
      {
        scenario: 'a hero image that differs from the ja item',
        change: (bundle) => {
          bundle.posts[1].heroImage = 'https://example.com/other-hero.jpg';
        },
        item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1@en',
        field: 'heroImage',
      },
      {
        scenario: 'a slug repeated in one locale',
        change: (bundle) => {
          bundle.posts[3].slug = 'sample-article-en';
        },
        item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa2@en',
        field: 'slug',
      },
      {
        scenario: 'a link to an en item that is not published',
        change: (bundle) => {
          bundle.posts[1].content =
            '[Design](/en/blog/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa2/design-en)';
        },
        item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1@en',
        field: 'content',
        message: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa2',
      },
      {
        scenario: 'a top-level locale',
        change: (bundle) => ({ ...bundle, locale: 'ja' }),
        item: 'bundle',
        field: 'locale',
      },
      {
        scenario: 'an unsupported item locale',
        change: (bundle) => ({
          ...bundle,
          posts: bundle.posts.map((post, index) =>
            index === 1 ? { ...post, locale: 'fr' } : post
          ),
        }),
        item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1@fr',
        field: 'locale',
      },
      {
        scenario: 'an item without a locale',
        change: (bundle) => {
          const { locale: _locale, ...post } = bundle.posts[0];
          return { ...bundle, posts: [post, ...bundle.posts.slice(1)] };
        },
        item: 'posts[0]',
        field: 'locale',
      },
      {
        scenario: 'a 31-character tag',
        change: (bundle) => {
          bundle.posts[0].tags = ['a'.repeat(31)];
        },
        item: 'posts/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaa1@ja',
        field: 'tags.0',
      },
    ])(
      'rejects $scenario and identifies its item and field',
      ({ change, item, field, message }) => {
        const sut = validateContentBundle;
        const bundle = createLocalizedBundle();
        const input = change(bundle) ?? bundle;

        const result = sut(input);

        expect(result).toEqual({
          success: false,
          issues: expect.arrayContaining([
            {
              item,
              field,
              message: message
                ? expect.stringContaining(message)
                : expect.any(String),
            },
          ]),
        });
      }
    );
  });
});
