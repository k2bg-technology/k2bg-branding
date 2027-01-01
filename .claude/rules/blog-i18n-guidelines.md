---
paths: apps/blog/app/**/*.{ts,tsx}, apps/blog/components/**/*.{ts,tsx}, apps/blog/i18n/**/*.{ts,tsx}
---

# Blog i18n Guidelines

## Overview

The blog app keeps all of its UI text, admin screens included, in `ja` / `en` translation
files and uses no i18n library. Components do not receive text as props. A Server Component
awaits `getTranslations()`; a Client Component calls `useTranslations()` under the
`I18nProvider` that both root layouts render. Both return the typed `Translations` object,
not a lookup function, so a key is a property access that TypeScript checks.

## Files

| File | Responsibility |
|---|---|
| `apps/blog/i18n/settings.ts` | `Locale`, `DEFAULT_LOCALE`, and `PUBLISHED_LOCALES`; client-safe |
| `apps/blog/i18n/types.ts` | `Translations`, the type of the Japanese file; type-only |
| `apps/blog/i18n/translations.ts` | `server-only`; `getTranslations()` and `getTranslationsForLocale(locale)` |
| `apps/blog/i18n/requestLocale.ts` | `getLocale()`; the only module that reads the request locale |
| `apps/blog/i18n/resolvePageLocale.ts` | `resolvePageLocale(params)`, the check that a page's locale is published |
| `apps/blog/i18n/I18nProvider.tsx` | Client module: `I18nProvider`, `useLocale()`, and `useTranslations()` |
| `apps/blog/i18n/localizedPath.ts` | `localizedPath(locale, path)`, the public path of a page; pure and client-safe |
| `apps/blog/i18n/formatMessage.ts` | Replaces `{name}` placeholders; pure and client-safe |
| `apps/blog/i18n/locales/ja/translation.json`, `apps/blog/i18n/locales/en/translation.json` | One file per locale |
| `apps/blog/i18n/testing/renderWithI18n.tsx`, `apps/blog/i18n/testing/requestLocaleStub.ts` | Test and Storybook support |

The folder has no barrel file: each module is imported by its own path, so a client module
never pulls in `translations.ts`.

## Translation Files

- Add every key to both files. `translations.ts` checks each file against the other's type,
  so a key present in only one file fails `pnpm typecheck`.
- Sections are camelCase and named after the UI area, with one nesting level per component
  or group (`orderSummary.total`, `checkoutForm.validation.emailRequired`).
- Values are plain strings: no arrays and no markup.
- A runtime value is a `{name}` placeholder filled by `formatMessage`, with the same
  placeholder names in both locales.

## Routes

- Public pages live under `apps/blog/app/[locale]/` and admin pages under
  `apps/blog/app/(admin)/`; each tree has its own root layout, and both render
  `RootDocument`. A rewrite in `apps/blog/next.config.mjs` serves an unprefixed URL from the
  default locale's route.
- A public page that reads `searchParams` is listed in the matcher of `apps/blog/proxy.ts`,
  which rewrites its RSC requests, because the `next.config.mjs` rewrite drops the query from
  the client router's cache key and a link that changes only the query shows the old page.
- Every page and every `generateMetadata` under `[locale]` first awaits
  `resolvePageLocale(params)`, which calls `notFound()` for a locale outside
  `PUBLISHED_LOCALES`, before it reads data. A segment with a `loading.tsx` also has a
  `layout.tsx` that awaits it, because streaming fixes the status at 200 before the page runs.
- `generateStaticParams` returns published locales only. The root layout never calls
  `notFound()`, because the 404 page renders inside it.
- Revalidate a page by its `/[locale]/...` pattern or its route path, never by its public
  path: `apps/blog/server/lib/revalidation.ts` maps the public paths that callers send.

## Server Code

- A Server Component or `generateMetadata` awaits `getTranslations()`, which resolves the
  request locale itself. A Server Component that reads text is `async`.
- A route file with translated metadata exports `generateMetadata`, not a `metadata`
  object. No module reads translations at module level.
- Code that already holds a locale or runs outside a page render — a server action, a route
  handler, a metadata file such as the manifest, and a root layout — calls the synchronous
  `getTranslationsForLocale(locale)`.
- `getLocale()` returns the `[locale]` segment, and `DEFAULT_LOCALE` for an admin route or an
  unknown segment. A page takes its locale from `resolvePageLocale(params)`; other server
  components call `getLocale()` or `getTranslations()`. Route handlers and server actions
  cannot call either, because root params do not exist there.

```tsx
export async function OrderSummary() {
  const translations = await getTranslations();

  return <h2>{translations.orderSummary.title}</h2>;
}
```

## Client Components

- A Client Component calls `useTranslations()` with its other hooks. The hook throws when
  no `I18nProvider` is mounted.
- Each root layout renders the one `I18nProvider` of its tree, with the locale and the whole
  translations object. Components do not render their own provider.
- `global-error` replaces the root layout, so it renders its own `I18nProvider` from the
  locale JSON of the path's locale segment and reads its own title and description from that file. It is the only
  production module outside `translations.ts` that imports a locale file's values; client code never
  imports `translations.ts`.
- Read a key by its full path (`translations.quantityStepper.increase`) so its uses stay
  searchable. A component whose keys all sit under one deep section narrows once, in the
  declaring statement.

```tsx
'use client';

export function QuantityStepper() {
  const translations = useTranslations();

  return (
    <button type="button" aria-label={translations.quantityStepper.increase} />
  );
}
```

## Paths

- Every link, canonical, and `openGraph.url` that points to a public page goes through
  `localizedPath(locale, path)`. The default locale has no prefix. A Server Component passes
  `await getLocale()`; a Client Component passes `useLocale()`.
- Links to admin pages, the web app manifest's `start_url`, and the feed URL stay literal.
- A component that a prerendered page renders never outputs a value derived from
  `usePathname()`: under a rewrite the prerendered HTML holds the internal path and the
  browser holds the public one, so hydration fails. Pass the path from the server, or use
  `useLocale()` with `localizedPath()`. Using it only as an effect dependency or a `key` is
  allowed, and so is reading only its locale segment.

```tsx
<Link href={localizedPath(locale, `/orders/${order.id}`)}>{order.name}</Link>
```

## Validation Messages

A schema with user-facing messages is a factory that takes its messages section
(`createOrderSchema(messages)`). The Client Component creates it from `useTranslations()`;
a server action that validates the same input creates it from `getTranslationsForLocale`.

## Text Outside the Translation Files

All UI text lives in the translation files: public pages, the admin screens (login,
settings), error pages, validation messages, and the messages a server action returns for
display. A
user-facing string in app code that is not one of the cases below is a key in both files.

- Emails are Handlebars templates in `apps/blog/app/_mail-templates/`, and their subjects
  belong to the contact module.
- Locale-neutral text stays inline: brand names (including the web app manifest's name and
  short name), English navigation labels, image `alt` values, and sample values such as an
  email placeholder.
- English error messages that no screen renders (a thrown authorization or verification
  failure) stay inline.

## Tests and Stories

- A Client Component test renders with `renderWithI18n`, which mounts `I18nProvider` with
  the Japanese translations, and asserts rendered Japanese text as literals.
- A Server Component test awaits the component and renders the result
  (`render(await OrderSummary())`). A nested async Server Component is replaced with
  `vi.mock`, because the client renderer cannot render it; when the awaited tree contains a
  Client Component that reads translations, render it with `renderWithI18n`.
- `apps/blog/vitest.config.mts` aliases `server-only` to an empty stub and `requestLocale`
  to `requestLocaleStub.ts`, so tests import route files and `getTranslations()` without
  mocking them. A test of another locale mocks `requestLocale` or mounts `I18nProvider`
  with that locale's file. The test of `requestLocale` itself imports `./requestLocale.js`,
  which the alias does not match.
- `apps/blog/.storybook/preview.tsx` wraps every story in `I18nProvider` with the Japanese
  translations, and `apps/blog/.storybook/main.ts` maps `requestLocale` to the same stub.
  Stories pass no text.
