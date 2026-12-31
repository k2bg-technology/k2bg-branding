'use client';

import { useMutation } from '@tanstack/react-query';
import { Button, useToast } from 'ui';

import { formatMessage } from '../../../i18n/formatMessage';
import { useTranslations } from '../../../i18n/I18nProvider';

import { syncHeroImagesAction, syncPostsAction } from './syncActions';

export function SyncTriggers() {
  const translations = useTranslations().settings.sync;
  const { toast } = useToast();

  const syncPosts = useMutation({
    mutationKey: ['sync-posts'],
    mutationFn: syncPostsAction,
    onSuccess: (result) => {
      toast.success(
        formatMessage(translations.posts.success, { count: result.count }),
        { closeButton: true }
      );
    },
    onError: () => {
      toast.error(translations.posts.failure, {
        closeButton: true,
      });
    },
  });

  const syncHeroImages = useMutation({
    mutationKey: ['sync-hero-images'],
    mutationFn: syncHeroImagesAction,
    onSuccess: (result) => {
      const message =
        result.failedCount > 0
          ? formatMessage(translations.heroImages.partialSuccess, {
              count: result.count,
              failedCount: result.failedCount,
            })
          : formatMessage(translations.heroImages.success, {
              count: result.count,
            });
      toast.success(message, { closeButton: true });
    },
    onError: () => {
      toast.error(translations.heroImages.failure, {
        closeButton: true,
      });
    },
  });

  return (
    <section className="flex w-full flex-col gap-normal">
      <h2 className="text-heading-4 leading-heading-4 font-bold text-base-black">
        {translations.heading}
      </h2>
      <p className="text-body-r-sm text-neutral-600">
        {translations.introduction}
      </p>
      <div className="flex flex-col gap-4 sm:flex-row">
        <Button
          color="dark"
          variant="outline"
          onClick={() => syncPosts.mutate()}
          disabled={syncPosts.isPending}
        >
          {translations.posts.trigger}
        </Button>
        <Button
          color="dark"
          variant="outline"
          onClick={() => syncHeroImages.mutate()}
          disabled={syncHeroImages.isPending}
        >
          {translations.heroImages.trigger}
        </Button>
      </div>
    </section>
  );
}
