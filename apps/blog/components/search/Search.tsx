'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Form, Icon } from 'ui';
import { useDebouncedCallback } from 'use-debounce';

import { useTranslations } from '../../i18n/I18nProvider';

export function Search() {
  const translations = useTranslations();
  const searchParams = useSearchParams();
  const { replace } = useRouter();

  const handleSearch = useDebouncedCallback((term: string) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', '1');
    if (term) {
      params.set('query', term);
    } else {
      params.delete('query');
    }
    replace(`/search?${params.toString()}`);
  }, 500);

  return (
    <div className="relative flex">
      <Form.Label htmlFor="search" className="sr-only">
        {translations.search.field.label}
      </Form.Label>
      <Form.Input
        id="search"
        type="search"
        startAdornment={<Icon name="magnifying-glass" width={20} height={20} />}
        placeholder={translations.search.field.placeholder}
        onChange={(e) => {
          handleSearch(e.target.value);
        }}
        defaultValue={searchParams.get('query')?.toString()}
      />
    </div>
  );
}
