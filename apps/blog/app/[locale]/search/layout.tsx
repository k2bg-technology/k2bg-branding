import { resolvePageLocale } from '../../../i18n/resolvePageLocale';

// Runs outside the loading.tsx boundary, so an unpublished locale gets a 404
// status before streaming starts.
export default async function SearchLayout({
  children,
  params,
}: LayoutProps<'/[locale]/search'>) {
  await resolvePageLocale(params);

  return children;
}
