import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ja from '../../../../i18n/locales/ja/translation.json';
import { renderWithI18n } from '../../../../i18n/testing/renderWithI18n';
import {
  Category,
  getCategoryDisplayName,
} from '../../../../modules/post/domain';

import { BLOG_SITE_NAME, LISTED_CATEGORIES } from '../../../siteMetadata';

import Page, { generateMetadata } from './page';

const { mockCreateUseCase, mockNotFound } = vi.hoisted(() => {
  const mockExecute = vi.fn();

  return {
    mockCreateUseCase: vi.fn(() => ({ execute: mockExecute })),
    mockNotFound: vi.fn(() => {
      throw new Error('NEXT_NOT_FOUND');
    }),
  };
});

vi.mock('next/navigation', () => ({
  notFound: mockNotFound,
}));

vi.mock('../../../../infrastructure/di', () => ({
  getDefaultOgImageUrl: () => 'https://example.com/og.png',
  createFetchPostSummariesByCategoryUseCase: mockCreateUseCase,
}));

vi.mock('../../../../components/articles/Articles', () => ({
  Articles: ({ basePath }: { basePath: string }) => (
    <div data-testid="articles" data-base-path={basePath} />
  ),
}));

vi.mock('../../../../components/footer/Footer', () => ({
  Footer: () => <footer />,
}));

vi.mock('../../../../components/header/Header', () => ({
  Header: () => <header />,
}));

describe('category page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('metadata', () => {
    it.each(LISTED_CATEGORIES)(
      'returns metadata for the listed category %s',
      async (category) => {
        const params = Promise.resolve({ locale: 'ja', category });
        const searchParams = Promise.resolve({});
        const expectedTitle = getCategoryDisplayName(category);
        const expectedDescription = ja.category.descriptions[category];
        const expectedCanonical = `/category/${category}`;
        const expectedSiteName = BLOG_SITE_NAME;

        const metadata = await generateMetadata({ params, searchParams });

        expect(metadata).toMatchObject({
          title: expectedTitle,
          description: expectedDescription,
          alternates: { canonical: expectedCanonical },
          openGraph: { siteName: expectedSiteName },
        });
        expect(mockNotFound).not.toHaveBeenCalled();
      }
    );

    it.each([{ name: 'OTHER', category: 'OTHER' }])(
      'rejects the unlisted category $name',
      async ({ category }) => {
        const params = Promise.resolve({ locale: 'ja', category });
        const searchParams = Promise.resolve({});
        const expectedError = 'NEXT_NOT_FOUND';

        const result = generateMetadata({ params, searchParams });

        await expect(result).rejects.toThrow(expectedError);
        expect(mockNotFound).toHaveBeenCalled();
      }
    );
  });

  describe('page', () => {
    it.each(['OTHER', 'not-a-category'])(
      'rejects the unlisted category %s before accessing data',
      async (category) => {
        const params = Promise.resolve({ locale: 'ja', category });
        const searchParams = Promise.resolve({});
        const expectedError = 'NEXT_NOT_FOUND';

        const result = Page({ params, searchParams });

        await expect(result).rejects.toThrow(expectedError);
        expect(mockCreateUseCase).not.toHaveBeenCalled();
      }
    );

    it('renders a listed category', async () => {
      const category = Category.ENGINEERING;
      const params = Promise.resolve({ locale: 'ja', category });
      const searchParams = Promise.resolve({});
      const expectedHeadingName = getCategoryDisplayName(category);

      renderWithI18n(await Page({ params, searchParams }));

      expect(
        screen.getByRole('heading', {
          level: 1,
          name: expectedHeadingName,
        })
      ).toBeInTheDocument();
      expect(screen.getByTestId('articles')).toBeInTheDocument();
    });

    it('paginates the articles under the category path', async () => {
      const params = Promise.resolve({
        locale: 'ja',
        category: Category.ENGINEERING,
      });
      const searchParams = Promise.resolve({});

      renderWithI18n(await Page({ params, searchParams }));

      expect(screen.getByTestId('articles')).toHaveAttribute(
        'data-base-path',
        '/category/ENGINEERING'
      );
    });
  });

  describe('unpublished locale', () => {
    function createEnglishProps() {
      return {
        params: Promise.resolve({
          locale: 'en',
          category: Category.ENGINEERING,
        }),
        searchParams: Promise.resolve({}),
      };
    }

    it('has no metadata', async () => {
      const result = generateMetadata(createEnglishProps());

      await expect(result).rejects.toThrow('NEXT_NOT_FOUND');
    });

    it('rejects the page before accessing data', async () => {
      const result = Page(createEnglishProps());

      await expect(result).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockCreateUseCase).not.toHaveBeenCalled();
    });
  });
});
