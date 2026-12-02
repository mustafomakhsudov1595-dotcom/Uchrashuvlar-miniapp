// Uzbekistan Airways — Cloudflare Worker kirish nuqtasi (marshrutlash)
import { handleApi } from './api.js';
import { handleAdmin } from './admin/index.js';
import { layout } from './site/layout.js';
import * as pages from './site/pages.js';
import { getSite, getRouteCodes } from './lib/data.js';
import { LANGS, DEFAULT_LANG, L } from './lib/i18n.js';
import { html, esc } from './lib/util.js';
import { withDB } from './lib/db.js';
import { FILES } from './generated/assets.js';

export { Database } from './lib/db.js';

const SEC_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

function withHeaders(res, extra = {}) {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries({ ...SEC_HEADERS, ...extra })) r.headers.set(k, v);
  return r;
}

export default {
  async fetch(request, rawEnv, ctx) {
    const url = new URL(request.url);
    try {
      return await route(request, withDB(rawEnv), ctx, url);
    } catch (err) {
      console.error('Unhandled error:', err?.stack || err);
      return html(
        `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>500</title><body style="font-family:system-ui;text-align:center;padding:12vh 20px"><h1>500</h1><p>Server error. Please try again later.</p><p><a href="/">←</a></p>`,
        500,
        SEC_HEADERS
      );
    }
  },
};

async function route(request, env, ctx, url) {
  const { pathname } = url;

  // https ga yo'naltirish workers.dev / maxsus domenda Cloudflare o'zi bajaradi.

  if (pathname.startsWith('/api/v2')) return withHeaders(await handleApi(request, env, ctx, url));

  if (pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/login' || pathname === '/setup') {
    return withHeaders(await handleAdmin(request, env, ctx, url));
  }

  if (pathname.startsWith('/assets/') && FILES[pathname.slice(8)]) {
    const f = FILES[pathname.slice(8)];
    return new Response(request.method === 'HEAD' ? null : f.body, { headers: { 'content-type': f.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
  }
  if (pathname.startsWith('/seed/')) return serveSeed(request, env, url);
  if (pathname.startsWith('/media/')) return serveMedia(request, env, url);
  if (pathname === '/robots.txt') {
    return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${url.origin}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  if (pathname === '/sitemap.xml') return sitemap(env, url);

  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });

  // eski sayt manzillari: /contacts/index.html → /contacts
  const clean = pathname.replace(/\/index\.html$/, '') || '/';
  if (clean !== pathname) return Response.redirect(url.origin + clean + url.search, 301);

  // til prefiksi
  const parts = pathname.split('/').filter(Boolean);
  let lang = DEFAULT_LANG;
  if (parts[0] && LANGS.includes(parts[0])) {
    lang = parts.shift();
    if (lang === DEFAULT_LANG) return Response.redirect(url.origin + ('/' + parts.join('/')) + url.search, 301);
  }
  const path = '/' + parts.join('/');
  if (path.length > 1 && pathname.endsWith('/')) return Response.redirect(url.origin + L(lang, path) + url.search, 301);

  const site = await getSite(env, lang);
  const ctxData = { env, lang, site, url, base: url.origin };

  let out = null;
  if (path === '/') out = await pages.home(ctxData);
  else if (path === '/directions') out = await pages.directions(ctxData);
  else if (path === '/tickets') out = await pages.tickets(ctxData);
  else if (path === '/offers' || path === '/charters') out = await pages.offers(ctxData);
  else if (path === '/schedule') out = await pages.schedule(ctxData);
  else if (path === '/news') out = await pages.newsList(ctxData);
  else if (parts[0] === 'news' && parts.length === 2) out = await pages.newsDetail({ ...ctxData, slug: decodeURIComponent(parts[1]) });
  else if (parts[0] === 'route' && parts.length === 2 && /^[A-Za-z]{3}-[A-Za-z]{3}$/.test(parts[1])) {
    const [from, to] = parts[1].toUpperCase().split('-');
    out = await pages.routePage({ ...ctxData, from, to });
  } else if (path === '/about') out = await pages.about(ctxData);
  else if (path === '/rules') out = await pages.rules(ctxData);
  else if (path === '/contacts') out = await pages.contacts(ctxData);

  const status = out ? 200 : 404;
  if (!out) out = pages.notFound(ctxData);

  const canonicalPath = status === 200 ? path : '/';
  const res = html(
    layout({
      lang,
      site,
      path: status === 200 ? path : '/',
      activeKey: out.activeKey,
      title: out.title,
      description: out.description,
      image: out.image,
      canonical: status === 200 ? url.origin + L(lang, canonicalPath) + (path === '/news' && url.searchParams.get('page') > 1 ? `?page=${encodeURIComponent(url.searchParams.get('page'))}` : '') : null,
      body: out.body,
      jsonld: out.jsonld,
      noindex: out.noindex,
    }),
    status,
    { 'cache-control': 'public, max-age=0, must-revalidate' }
  );
  return withHeaders(res);
}

const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };

// Boshlang'ich rasmlar: Workers Assets bo'lsa — o'sha, bo'lmasa KV (STATIC)
async function serveSeed(request, env, url) {
  if (env.ASSETS) return env.ASSETS.fetch(request);
  if (!env.STATIC) return new Response('Not found', { status: 404 });
  const key = decodeURIComponent(url.pathname.slice(1));
  if (!/^[\w\-./]+$/.test(key) || key.includes('..')) return new Response('Not found', { status: 404 });
  const { value, metadata } = await env.STATIC.getWithMetadata(key, { type: 'arrayBuffer', cacheTtl: 3600 });
  if (!value) return new Response('Not found', { status: 404 });
  const ext = key.split('.').pop().toLowerCase();
  return new Response(request.method === 'HEAD' ? null : value, {
    headers: {
      'content-type': metadata?.ct || MIME[ext] || 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function serveMedia(request, env, url) {
  const key = decodeURIComponent(url.pathname.slice('/media/'.length));
  if (!/^[\w\-./]+$/.test(key) || key.includes('..')) return new Response('Not found', { status: 404 });
  const headers = new Headers({ 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' });
  let body = null;
  let type = null;

  if (env.UPLOADS) {
    const obj = await env.UPLOADS.get(key);
    if (obj) {
      obj.writeHttpMetadata(headers);
      headers.set('etag', obj.httpEtag);
      body = obj.body;
      type = headers.get('content-type');
    }
  }
  if (!body) {
    // R2 ulanmagan yoki fayl topilmadi — D1 zaxirasi
    const row = await env.DB.prepare('SELECT type, data FROM media WHERE key = ?1').bind(key).first();
    if (!row) return new Response('Not found', { status: 404 });
    type = row.type;
    headers.set('content-type', type);
    body = Uint8Array.from(atob(row.data), (c) => c.charCodeAt(0));
  }
  if ((type || '').includes('svg')) headers.set('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  return new Response(request.method === 'HEAD' ? null : body, { headers });
}

async function sitemap(env, url) {
  const origin = url.origin;
  const staticPaths = ['/', '/directions', '/tickets', '/offers', '/schedule', '/news', '/about', '/rules', '/contacts'];
  const news = (await env.DB.prepare('SELECT slug, date FROM news WHERE is_active = 1 ORDER BY date DESC').all()).results ?? [];
  const routes = (await getRouteCodes(env)).filter((r) => /^[A-Z]{3}$/.test(r.from_code) && /^[A-Z]{3}$/.test(r.to_code));
  const entry = (p, lastmod) =>
    `<url><loc>${esc(origin + L(DEFAULT_LANG, p))}</loc>${LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(origin + L(l, p))}"/>`).join('')}${lastmod ? `<lastmod>${esc(lastmod)}</lastmod>` : ''}</url>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${staticPaths.map((p) => entry(p)).join('')}${routes.map((r) => entry(`/route/${r.from_code}-${r.to_code}`)).join('')}${news.map((n) => entry('/news/' + encodeURIComponent(n.slug), n.date)).join('')}</urlset>`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
