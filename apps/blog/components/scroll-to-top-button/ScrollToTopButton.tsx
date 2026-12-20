'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Button, Icon } from 'ui';

import { useTranslations } from '../../i18n/I18nProvider';

import { useScrollToTop } from './useScrollToTop';

export function ScrollToTopButton() {
  const translations = useTranslations();
  const { isVisible, scrollToTop } = useScrollToTop();

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.2 }}
        >
          <Button
            size="icon"
            color="dark"
            onClick={scrollToTop}
            aria-label={translations.scrollToTop.label}
          >
            <Icon name="chevron-up" color="var(--color-white)" />
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
