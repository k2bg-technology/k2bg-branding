import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { formatMessage } from '../../../i18n/formatMessage';
import { getTranslations } from '../../../i18n/translations';
import { getSession } from '../../../infrastructure/auth/getSession';
import { LogoutButton } from './LogoutButton';
import { SyncTriggers } from './SyncTriggers';

export async function generateMetadata(): Promise<Metadata> {
  const translations = await getTranslations();

  return {
    title: translations.settings.title,
    robots: { index: false, follow: false },
  };
}

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  const translations = await getTranslations();

  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col items-start gap-6">
      <div className="flex flex-col gap-normal">
        <h1 className="text-heading-3 leading-heading-3 font-bold text-base-black">
          {translations.settings.heading}
        </h1>
        <p className="text-body-r-sm text-neutral-600">
          {formatMessage(translations.settings.loggedInAs, {
            email: session.user.email,
          })}
        </p>
      </div>
      <SyncTriggers />
      <LogoutButton />
    </div>
  );
}
