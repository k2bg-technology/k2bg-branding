import { getTranslations } from '../../i18n/translations';
import { AuthorAvatar } from '../author-avatar/AuthorAvatar';

export async function ProfileCard() {
  const translations = await getTranslations();

  return (
    <div className="flex flex-col gap-spacious p-spacious rounded-lg bg-base-white/50">
      <span className="inline-flex gap-normal">
        <AuthorAvatar name="krd-knt" avatarUrl="/me.png" />
        <span>krd-knt</span>
      </span>
      <div className="flex flex-col gap-condensed">
        <p className="text-body-r-sm leading-body-r-sm text-base-black">
          {translations.sidebar.profile.introduction}
        </p>
        <p className="text-body-r-sm leading-body-r-sm text-base-black">
          {translations.sidebar.profile.about}
        </p>
      </div>
    </div>
  );
}
