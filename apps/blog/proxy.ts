import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse, type ProxyConfig } from 'next/server';

import { DEFAULT_LOCALE } from './i18n/settings';

// Next.js 16 renamed `middleware` to `proxy` (nodejs runtime). Optimistic
// redirect based on session-cookie presence only — this is an optimization, not
// the security boundary. app/(admin)/settings/layout.tsx performs the authoritative
// getSession check that rejects forged or expired cookies.
export function proxy(request: NextRequest): NextResponse {
  // Anything but a known public page falls through to the session check.
  if (/^\/(?:category|search)(?:\/|$)/.test(request.nextUrl.pathname)) {
    return rewriteToDefaultLocale(request);
  }

  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

// The rewrite in next.config.mjs answers an RSC request with an empty
// `x-nextjs-rewritten-query` header (vercel/next.js#101082), so the client
// router treats every `?page=` of a route as the same page and a pagination
// click changes only the URL. A proxy rewrite keeps the query.
function rewriteToDefaultLocale(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = `/${DEFAULT_LOCALE}${url.pathname}`;

  return NextResponse.rewrite(url);
}

export const config: ProxyConfig = {
  matcher: [
    '/settings/:path*',
    // Every unprefixed page that reads `searchParams`. Document requests keep
    // the rewrite in next.config.mjs.
    {
      source: '/category/:category',
      has: [{ type: 'header', key: 'rsc' }],
    },
    { source: '/search', has: [{ type: 'header', key: 'rsc' }] },
  ],
};
