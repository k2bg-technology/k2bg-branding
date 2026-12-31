import type { Metadata } from 'next';

import { DEFAULT_LOCALE } from '../../i18n/settings';
import { RootDocument } from '../RootDocument';
import { createRootMetadata } from '../rootMetadata';
import '../globals.css';

export function generateMetadata(): Metadata {
  return createRootMetadata(DEFAULT_LOCALE);
}

export default function AdminLayout({ children }: LayoutProps<'/'>) {
  return <RootDocument locale={DEFAULT_LOCALE}>{children}</RootDocument>;
}
