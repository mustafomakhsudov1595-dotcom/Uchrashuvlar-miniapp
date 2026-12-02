// Ommaviy JSON API: /api/v2/*  (eski Laravel API'sining v2 qismi bilan mos)
import { DEFAULT_LANG, LANGS } from './lib/i18n.js';
import { json } from './lib/util.js';
import * as data from './lib/data.js';
import { createLead, readBody } from './lib/leads.js';
import { createAlert } from './lib/alerts.js';

function apiLang(request, url) {
  const pick = (v) => {
    const l = String(v || '').trim().slice(0, 2).toLowerCase();
    return LANGS.includes(l) ? l : null;
  };
  return pick(url.searchParams.get('lang')) || pick(request.headers.get('lang')) || pick((request.headers.get('accept-language') || '').split(',')[0]) || DEFAULT_LANG;
}

const intParam = (v, d) => (/^\d+$/.test(String(v ?? '')) && Number(v) > 0 ? Number(v) : d);
const cors = { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' };
const ok = (payload, headers = {}) => json(payload, 200, { ...cors, ...headers });

export async function handleApi(request, env, ctx, url) {
  const path = url.pathname.replace(/^\/api\/v2\/?/, '').replace(/\/$/, '');
  const lang = apiLang(request, url);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, lang' } });
  }

  if (request.method === 'POST' && path === 'leads') {
    const res = await createLead(env, ctx, request, await readBody(request));
    if (!res.ok) return json({ message: res.status === 429 ? 'Too many requests' : 'Validation failed', errors: res.errors }, res.status, { 'access-control-allow-origin': '*' });
    return json({ message: 'ok' }, 201, { 'access-control-allow-origin': '*' });
  }
  if (request.method === 'POST' && path === 'alerts') {
    const res = await createAlert(env, ctx, request, await readBody(request));
    if (!res.ok) return json({ message: res.status === 429 ? 'Too many requests' : 'Validation failed' }, res.status, { 'access-control-allow-origin': '*' });
    return json({ message: 'ok' }, 201, { 'access-control-allow-origin': '*' });
  }
  if (request.method !== 'GET') return json({ message: 'Method not allowed' }, 405);

  switch (true) {
    case path === 'site': {
      const { raw, ...site } = await data.getSite(env, lang);
      return ok({ data: site });
    }
    case path === 'home': {
      const [site, slides, features, stats, dirs, offers, partners, news, faqs] = await Promise.all([
        data.getSite(env, lang), data.getSlides(env, lang), data.getFeatures(env, lang), data.getStats(env, lang),
        data.getDirections(env, lang, { limit: 12 }), data.getOffers(env, lang, 6), data.getPartners(env),
        data.getNews(env, lang, { limit: 3 }), data.getFaqs(env, lang),
      ]);
      return ok({
        data: {
          slides, features, intro: site.intro, stats,
          direction_categories: dirs.categories, directions: dirs.directions,
          offers, partners, news: news.items, faqs,
        },
      });
    }
    case path === 'directions': {
      const all = await data.getDirections(env, lang);
      const cat = intParam(url.searchParams.get('category_id'), null);
      return ok({
        data: cat ? all.directions.filter((d) => d.category_id === cat) : all.directions,
        categories: all.categories,
      });
    }
    case path === 'tickets': {
      const q = url.searchParams;
      const iata = (k) => (/^[A-Za-z]{3}$/.test(q.get(k) ?? '') ? q.get(k).toUpperCase() : null);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(q.get('date') ?? '') ? q.get('date') : null;
      return ok({ data: await data.getTickets(env, lang, { from: iata('from'), to: iata('to'), date, limit: 100 }) });
    }
    case path === 'reviews':
      return ok({ data: await data.getReviews(env, lang) });
    case path === 'offers':
      return ok({ data: await data.getOffers(env, lang) });
    case path === 'schedule': {
      const type = url.searchParams.get('type');
      return ok({ data: await data.getFlights(env, lang, type === 'regular' || type === 'lowcost' ? type : null) });
    }
    case path === 'news': {
      const perPage = Math.min(intParam(url.searchParams.get('per_page'), 9), 24);
      const res = await data.getNews(env, lang, { page: intParam(url.searchParams.get('page'), 1), perPage });
      return ok({ data: res.items, meta: res.meta });
    }
    case path.startsWith('news/'): {
      const res = await data.getNewsItem(env, lang, decodeURIComponent(path.slice(5)));
      if (!res) return json({ message: 'Not found' }, 404, cors);
      return ok({ data: res.item, related: res.related });
    }
    case path === 'about':
      return ok({ data: await data.getAbout(env, lang) });
    case path === 'rules':
      return ok({ data: await data.getRules(env, lang) });
    case path === 'faqs':
      return ok({ data: await data.getFaqs(env, lang) });
    default:
      return json({ message: 'Not found' }, 404, cors);
  }
}
