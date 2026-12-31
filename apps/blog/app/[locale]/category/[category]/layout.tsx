import { resolvePageLocale } from '../../../../i18n/resolvePageLocale';

// Runs outside the loading.tsx boundary, so an unpublished locale gets a 404
// status before streaming starts.
export default async function CategoryLayout({
  children,
  params,
}: LayoutProps<'/[locale]/category/[category]'>) {
  await resolvePageLocale(params);

  return children;
}
