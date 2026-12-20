export const Locale = { JA: 'ja', EN: 'en' } as const;
export type Locale = (typeof Locale)[keyof typeof Locale];

export const DEFAULT_LOCALE = Locale.JA;

const LOCALES: readonly string[] = Object.values(Locale);

export function isLocale(value: string): value is Locale {
  return LOCALES.includes(value);
}
