import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse, type ProxyConfig } from 'next/server';

// Routing canary (#656). On the deployed host it shows whether this proxy runs
// before the page cache and which language signals reach it. Only a request
// that carries the probe header, which no browser sends, gets a redirect.
const ROUTING_CANARY_PATH = '/rewrite-canary/blog';
const PROXY_PROBE_HEADER = 'x-blog-proxy-probe';

// Next.js 16 renamed `middleware` to `proxy` (nodejs runtime). Optimistic
// redirect based on session-cookie presence only — this is an optimization, not
// the security boundary. app/settings/layout.tsx performs the authoritative
// getSession check that rejects forged or expired cookies.
export function proxy(request: NextRequest): NextResponse {
  if (request.nextUrl.pathname === ROUTING_CANARY_PATH) {
    if (!request.headers.has(PROXY_PROBE_HEADER)) {
      return NextResponse.next();
    }

    return NextResponse.redirect(new URL('/blog', request.url), {
      headers: {
        'Cache-Control': 'private, no-store',
        'x-blog-proxy-probe-accept-language':
          request.headers.get('accept-language') ?? 'none',
        'x-blog-proxy-probe-locale-cookie': encodeURIComponent(
          request.cookies.get('BLOG_LOCALE')?.value ?? 'none'
        ),
      },
    });
  }

  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config: ProxyConfig = {
  matcher: [
    '/settings/:path*',
    // Repeats ROUTING_CANARY_PATH as a literal: Next.js reads the matcher statically.
    {
      source: '/rewrite-canary/blog',
      missing: [{ type: 'header', key: 'rsc' }],
    },
  ],
};
