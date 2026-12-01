import type { RequestHandler } from '@builder.io/qwik-city';
import { getMarketingApiBaseUrl } from '../../lib/marketing/api-client';
import { laravelPublicOrigin } from '../../lib/marketing/resolve-laravel-media-url';
import { ensureSsrIpv4First } from '../../lib/marketing/ssr-dns';
import { ssrFetch } from '../../lib/marketing/ssr-fetch';

/** Resolve Laravel host root (no `/api`) for the web.php sitemap route. */
function laravelSitemapOrigin(): string {
  const fromProxy = laravelPublicOrigin().replace(/\/+$/, '');
  if (fromProxy && /^https?:\/\//i.test(fromProxy)) {
    return fromProxy;
  }
  const apiBase = getMarketingApiBaseUrl().replace(/\/+$/, '');
  if (apiBase && /^https?:\/\//i.test(apiBase)) {
    return apiBase.replace(/\/api$/i, '');
  }
  return '';
}

export const onGet: RequestHandler = async ({ send }) => {
  const origin = laravelSitemapOrigin();
  if (!origin) {
    send(
      new Response('Sitemap upstream origin is not configured', {
        status: 503,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'Retry-After': '60',
        },
      }),
    );
    return;
  }

  try {
    await ensureSsrIpv4First();
    const res = await ssrFetch(`${origin}/sitemap.xml`, {
      headers: { accept: 'application/xml' },
    });
    const body = await res.text();
    const contentType = res.headers.get('content-type') || '';
    const ok =
      res.status === 200 &&
      /xml/i.test(contentType) &&
      body.trimStart().startsWith('<?xml');

    if (!ok) {
      send(
        new Response(body || 'Sitemap upstream error', {
          status: res.status >= 500 ? res.status : 502,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        }),
      );
      return;
    }

    send(
      new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      }),
    );
  } catch {
    send(
      new Response('Sitemap temporarily unavailable', {
        status: 503,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'Retry-After': '60',
        },
      }),
    );
  }
};
