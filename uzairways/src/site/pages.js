// Ommaviy sayt sahifalari (server tomonda HTML sifatida chiziladi)
import { esc, paragraphs, excerpt } from '../lib/util.js';
import { L, t, duration, formatDate } from '../lib/i18n.js';
import * as data from '../lib/data.js';
import { icon } from './icons.js';
import { pageHero, mapSrc, safeUrl } from './layout.js';

const telHref = (p) => 'tel:' + String(p).replace(/[^\d+]/g, '');
const bg = (img) => (img ? ` style="--img:url('${esc(img)}')"` : '');
const route = (a, b) => `${a} → ${b}`;

function head(title, sub, linkHref, linkLabel) {
  return `<div class="shead reveal">
    <div><h2>${esc(title)}</h2>${sub ? `<p class="muted">${esc(sub)}</p>` : ''}</div>
    ${linkHref ? `<a class="more" href="${esc(linkHref)}">${esc(linkLabel)} ${icon('arrow-right', 18)}</a>` : ''}
  </div>`;
}

const leadBtn = (lang, { label, source, subject, cls = 'btn btn--primary' }) =>
  `<button type="button" class="${cls}" data-lead data-source="${esc(source)}" data-subject="${esc(subject ?? '')}">${esc(label ?? t('cta.order', lang))}</button>`;

// ---------- kartochkalar ----------
function dirCard(d, lang) {
  const subject = route(d.from, d.to);
  return `<article class="dir reveal" data-cat="${d.category_id ?? ''}"${bg(d.image)}>
    <div class="dir__shade"></div>
    <div class="dir__top">${d.price_from ? `<span class="tag">${esc(t('dir.from_price', lang))} ${esc(d.price_from)}</span>` : '<span></span>'}${d.category ? `<span class="tag tag--ghost">${esc(d.category)}</span>` : ''}</div>
    <div class="dir__body">
      <div class="dir__codes"><span>${esc(d.from_code ?? '')}</span>${icon('plane', 16, 'rot')}<span>${esc(d.to_code ?? '')}</span></div>
      <h3>${esc(d.from)} <i>→</i> ${esc(d.to)}</h3>
      ${leadBtn(lang, { source: 'direction', subject, cls: 'btn btn--glass btn--sm' })}
    </div>
  </article>`;
}

function offerCard(o, lang) {
  const subject = route(o.from, o.to) + (o.date ? ` (${formatDate(o.date, lang)})` : '');
  const left = o.days_left === null ? '' : o.days_left <= 0 ? t('offer.today', lang) : `${t('offer.left', lang)} ${o.days_left} ${t('offer.days', lang)}`;
  return `<article class="offer reveal">
    <div class="offer__img"${bg(o.image)}>${left ? `<span class="tag tag--hot">${icon('zap', 14)} ${esc(left)}</span>` : ''}</div>
    <div class="offer__body">
      <div class="offer__codes"><span>${esc(o.from_code ?? '')}</span><span class="line">${icon('plane', 16, 'rot')}</span><span>${esc(o.to_code ?? '')}</span></div>
      <h3>${esc(o.from)} — ${esc(o.to)}</h3>
      ${o.date ? `<p class="offer__date">${icon('calendar', 16)} ${esc(t('offer.date', lang))}: <b>${esc(formatDate(o.date, lang))}</b></p>` : ''}
      <div class="offer__foot">
        <div class="price">${o.price ? esc(o.price) : ''}</div>
        ${leadBtn(lang, { source: 'offer', subject })}
      </div>
    </div>
  </article>`;
}

function newsCard(n, lang) {
  return `<a class="news reveal" href="${L(lang, '/news/' + encodeURIComponent(n.slug))}">
    <div class="news__img"${bg(n.image)}></div>
    <div class="news__body">
      ${n.date ? `<time datetime="${esc(n.date)}">${esc(formatDate(n.date, lang))}</time>` : ''}
      <h3>${esc(n.title)}</h3>
      <p>${esc(excerpt(n.text, 140))}</p>
      <span class="more">${esc(t('cta.read', lang))} ${icon('arrow-right', 16)}</span>
    </div>
  </a>`;
}

const emptyBox = (msg) => `<div class="empty">${icon('plane', 28)}<p>${esc(msg)}</p></div>`;

// ---------- bosh sahifa ----------
export async function home({ env, lang, site, base }) {
  const [slides, features, stats, dirs, offers, partners, news, faqs, pages] = await Promise.all([
    data.getSlides(env, lang), data.getFeatures(env, lang), data.getStats(env, lang),
    data.getDirections(env, lang, { limit: 9 }), data.getOffers(env, lang, 6), data.getPartners(env),
    data.getNews(env, lang, { limit: 3 }), data.getFaqs(env, lang), data.getPages(env, lang),
  ]);

  const heroSlides = slides.length ? slides : [{ image: null, title: site.name, subtitle: site.slogan, button_text: null, button_link: null }];
  const hero = `<section class="hero" id="top">
    <div class="hero__bg">
      ${heroSlides
        .map(
          (s, i) => `<div class="slide${i === 0 ? ' on' : ''}"${bg(s.image)}>
        <div class="wrap slide__in">
          <span class="eyebrow">${icon('sparkles', 16)} ${esc(site.slogan ?? t('ticket', lang))}</span>
          <h1>${esc(s.title ?? site.name)}</h1>
          ${s.subtitle ? `<p class="lead">${esc(s.subtitle)}</p>` : ''}
          <div class="hero__btns">
            <button type="button" class="btn btn--gold btn--lg" data-lead data-source="callback">${esc(t('cta.request', lang))}</button>
            ${s.button_link && s.button_text ? `<a class="btn btn--glass btn--lg" href="${esc(/^https?:/.test(s.button_link) ? s.button_link : L(lang, s.button_link.replace(/\/index\.html$/, '')))}">${esc(s.button_text)}</a>` : `<a class="btn btn--glass btn--lg" href="${L(lang, '/schedule')}">${esc(t('cta.full_schedule', lang))}</a>`}
          </div>
        </div>
      </div>`
        )
        .join('')}
      ${heroSlides.length > 1 ? `<div class="dots" role="tablist">${heroSlides.map((_, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" data-slide="${i}" aria-label="${i + 1}"></button>`).join('')}</div>` : ''}
    </div>
    <div class="wrap">
      <form class="search" id="searchForm" novalidate>
        <div class="search__title"><b>${esc(t('search.title', lang))}</b><span>${esc(t('search.sub', lang))}</span></div>
        <label class="sf">${icon('map-pin', 18)}<span>${esc(t('search.from', lang))}</span><input name="from" autocomplete="off" required></label>
        <button class="swap" type="button" aria-label="swap" id="swapBtn">${icon('route', 18)}</button>
        <label class="sf">${icon('plane', 18, 'rot')}<span>${esc(t('search.to', lang))}</span><input name="to" autocomplete="off" required></label>
        <label class="sf">${icon('calendar', 18)}<span>${esc(t('search.date', lang))}</span><input name="date" type="date"></label>
        <button class="btn btn--primary btn--lg search__go" type="submit">${icon('search', 18)} ${esc(t('search.submit', lang))}</button>
      </form>
    </div>
  </section>`;

  const partnersSec = partners.length
    ? `<section class="partners" aria-label="${esc(t('home.partners', lang))}">
      <div class="wrap"><p class="partners__t">${esc(t('home.partners', lang))}</p></div>
      <div class="marquee"><div class="marquee__track">${[0, 1]
        .map(() => partners.map((p) => `<span class="plogo"><img src="${esc(p.logo)}" alt="${esc(p.name ?? '')}" loading="lazy" height="44"></span>`).join(''))
        .join('')}</div></div>
    </section>`
    : '';

  const featSec = features.length
    ? `<section class="sec"><div class="wrap">
      ${head(t('home.why', lang))}
      <div class="grid3">${features
        .map(
          (f) => `<article class="feat reveal"><div class="feat__ic">${icon(f.icon ?? 'plane', 26)}</div><h3>${esc(f.title ?? '')}</h3><p>${esc(f.text ?? '')}</p></article>`
        )
        .join('')}</div></div></section>`
    : '';

  const statSec = stats.length
    ? `<section class="stats"><div class="wrap stats__in">${stats
        .map(
          (s) => `<div class="stat reveal"><div class="stat__ic">${icon(s.icon ?? 'star', 26)}</div><div class="stat__n"><span data-count="${s.value}">${s.value}</span>${esc(s.suffix)}</div><div class="stat__l">${esc(s.label ?? '')}</div></div>`
        )
        .join('')}</div></section>`
    : '';

  const dirSec = `<section class="sec sec--alt" id="directions"><div class="wrap">
    ${head(t('home.directions', lang), t('home.directions_sub', lang), L(lang, '/directions'), t('cta.all_directions', lang))}
    ${dirs.categories.length > 1 ? `<div class="pills" role="tablist"><button type="button" class="on" data-filter-cat="">${esc(t('home.all', lang))}</button>${dirs.categories.map((c) => `<button type="button" data-filter-cat="${c.id}">${esc(c.name)}</button>`).join('')}</div>` : ''}
    ${dirs.directions.length ? `<div class="grid-dir" id="dirGrid">${dirs.directions.map((d) => dirCard(d, lang)).join('')}</div>` : emptyBox(t('dir.empty', lang))}
  </div></section>`;

  const offerSec = `<section class="sec" id="offers"><div class="wrap">
    ${head(t('home.offers', lang), t('home.offers_sub', lang), L(lang, '/offers'), t('cta.all_offers', lang))}
    ${offers.length ? `<div class="grid-offer">${offers.map((o) => offerCard(o, lang)).join('')}</div>` : emptyBox(t('offer.empty', lang))}
  </div></section>`;

  const introImg = site.intro.image;
  const introSec =
    site.intro.title || site.intro.text
      ? `<section class="intro"><div class="wrap intro__in">
      <div class="intro__txt reveal">
        <span class="eyebrow eyebrow--dark">${icon('shield', 16)} ${esc(site.name)}</span>
        <h2>${esc(site.intro.title ?? '')}</h2>
        ${site.intro.text ? `<p>${esc(site.intro.text)}</p>` : ''}
        <ul class="checks">${[t('nav.directions', lang), t('nav.offers', lang), t('nav.schedule', lang)].map((x) => `<li>${icon('check', 18)} ${esc(x)}</li>`).join('')}</ul>
        <div class="row">
          <button class="btn btn--primary btn--lg" type="button" data-lead data-source="callback">${esc(t('cta.request', lang))}</button>
          <a class="btn btn--ghost btn--lg" href="${L(lang, '/about')}">${esc(t('cta.details', lang))}</a>
        </div>
      </div>
      <div class="intro__img reveal"${bg(introImg || pages.abouts?.image)}><div class="badge">${icon('plane', 22, 'rot')}<b>${esc(site.slogan ?? site.name)}</b></div></div>
    </div></section>`
      : '';

  const newsSec = news.items.length
    ? `<section class="sec sec--alt"><div class="wrap">
      ${head(t('home.news', lang), null, L(lang, '/news'), t('cta.all_news', lang))}
      <div class="grid3">${news.items.map((n) => newsCard(n, lang)).join('')}</div>
    </div></section>`
    : '';

  const faqSec = faqs.length
    ? `<section class="sec"><div class="wrap wrap--narrow">
      ${head(t('home.faq', lang))}
      <div class="faq">${faqs.map((f) => `<details class="reveal"><summary>${esc(f.question)}${icon('chevron-down', 20)}</summary><div class="faq__a">${paragraphs(f.answer)}</div></details>`).join('')}</div>
    </div></section>`
    : '';

  const ctaSec = `<section class="cta"><div class="wrap cta__in">
    <div class="cta__txt"><h2>${esc(t('home.cta_title', lang))}</h2><p>${esc(t('home.cta_text', lang))}</p></div>
    ${inlineForm(lang, 'callback', 'cta__form')}
  </div></section>`;

  return {
    activeKey: 'home',
    title: null,
    description: site.seo.description,
    image: slides[0]?.image,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'TravelAgency',
      name: site.name,
      url: base + L(lang, '/'),
      logo: site.logo ? base + site.logo : undefined,
      telephone: site.phones[0],
      email: site.email,
      address: site.address,
      sameAs: Object.values(site.social).filter(safeUrl),
    },
    body: hero + partnersSec + featSec + statSec + dirSec + offerSec + introSec + newsSec + faqSec + ctaSec,
  };
}

function inlineForm(lang, source, cls = '') {
  return `<form class="iform ${cls}" data-leadform novalidate>
    <div class="iform__row">
      <label class="fld"><span>${esc(t('form.name', lang))}</span><input name="name" autocomplete="name" maxlength="100" required></label>
      <label class="fld"><span>${esc(t('form.phone', lang))}</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+998 90 123 45 67" maxlength="40" required></label>
    </div>
    <label class="fld iform__msg"><span>${esc(t('form.message', lang))}</span><textarea name="message" rows="2" maxlength="2000"></textarea></label>
    <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <input type="hidden" name="source" value="${esc(source)}"><input type="hidden" name="page" value="">
    <p class="form-err" role="alert" hidden></p>
    <button class="btn btn--gold btn--lg" type="submit">${esc(t('form.send', lang))} ${icon('send', 18)}</button>
    <p class="iform__ok" role="status" hidden>${icon('check', 20)} ${esc(t('form.ok_title', lang))} ${esc(t('form.ok_text', lang))}</p>
  </form>`;
}

// ---------- yo'nalishlar ----------
export async function directions({ env, lang, site, url }) {
  const [res, pages] = await Promise.all([data.getDirections(env, lang), data.getPages(env, lang)]);
  const p = pages.directions ?? {};
  const title = p.title ?? t('nav.directions', lang);
  const body = `${pageHero({ lang, image: p.image, title, subtitle: p.subtitle, crumbs: [{ label: title }] })}
  <section class="sec"><div class="wrap">
    ${res.categories.length > 1 ? `<div class="pills"><button type="button" class="on" data-filter-cat="">${esc(t('home.all', lang))}</button>${res.categories.map((c) => `<button type="button" data-filter-cat="${c.id}">${esc(c.name)}</button>`).join('')}</div>` : ''}
    ${res.directions.length ? `<div class="grid-dir" id="dirGrid">${res.directions.map((d) => dirCard(d, lang)).join('')}</div>` : emptyBox(t('dir.empty', lang))}
  </div></section>`;
  return { activeKey: 'directions', title, description: p.description ?? p.subtitle, image: p.image, body };
}

// ---------- takliflar ----------
export async function offers({ env, lang, site }) {
  const [list, pages] = await Promise.all([data.getOffers(env, lang), data.getPages(env, lang)]);
  const p = pages.charters ?? {};
  const title = p.title ?? t('nav.offers', lang);
  const body = `${pageHero({ lang, image: p.image, title, subtitle: p.subtitle ?? t('home.offers_sub', lang), crumbs: [{ label: title }] })}
  <section class="sec"><div class="wrap">
    ${list.length ? `<div class="grid-offer">${list.map((o) => offerCard(o, lang)).join('')}</div>` : emptyBox(t('offer.empty', lang))}
  </div></section>`;
  return { activeKey: 'charters', title, description: p.description ?? p.subtitle, image: p.image, body };
}

// ---------- reyslar jadvali ----------
function flightRow(f, lang) {
  const all7 = f.days.length === 7;
  const q = [f.from.city, f.from.airport, f.from.code, f.to.city, f.to.airport, f.to.code, f.airline, f.flight_number].filter(Boolean).join(' ').toLowerCase();
  const subject = `${f.airline ?? ''}${f.flight_number ?? ''} ${f.from.city} → ${f.to.city}`.trim();
  return `<article class="flt${f.period_over ? ' flt--over' : ''}" data-type="${esc(f.type)}" data-q="${esc(q)}">
    <div class="flt__no"><span class="airline">${esc(f.airline ?? '')}</span><b>${esc(f.flight_number ?? '')}</b></div>
    <div class="flt__route">
      <div class="pt"><b>${esc(f.from.city)}</b><small>${esc([f.from.airport, f.from.code].filter(Boolean).join(' · '))}</small></div>
      <div class="arrow">${icon('plane', 18, 'rot')}</div>
      <div class="pt"><b>${esc(f.to.city)}</b><small>${esc([f.to.airport, f.to.code].filter(Boolean).join(' · '))}</small></div>
    </div>
    <div class="flt__time">${icon('clock', 16)}<b>${esc(f.departure_time ?? '—')}</b>${f.arrival_time ? `<span>→ ${esc(f.arrival_time)}</span>` : ''}</div>
    <div class="flt__days" title="${esc(all7 ? t('sch.daily', lang) : '')}">${[1, 2, 3, 4, 5, 6, 7].map((d) => `<i class="${f.days.includes(d) ? 'on' : ''}">${esc(t('day.' + d, lang))}</i>`).join('')}</div>
    <div class="flt__meta">${f.duration_minutes ? `<span>${esc(duration(f.duration_minutes, lang))}</span>` : ''}${f.distance_km ? `<span>${f.distance_km} ${esc(t('sch.km', lang))}</span>` : ''}</div>
    <div class="flt__act">${leadBtn(lang, { source: 'schedule', subject, cls: 'btn btn--primary btn--sm', label: t('cta.order', lang) })}</div>
  </article>`;
}

export async function schedule({ env, lang, url }) {
  const [flights, pages] = await Promise.all([data.getFlights(env, lang), data.getPages(env, lang)]);
  const p = pages.schedule ?? {};
  const title = p.title ?? t('nav.schedule', lang);
  const types = ['regular', 'lowcost'].filter((tp) => flights.some((f) => f.type === tp));
  const active = types.includes(url.searchParams.get('type')) ? url.searchParams.get('type') : types[0] ?? 'regular';
  const body = `${pageHero({ lang, image: p.image, title, subtitle: p.subtitle, crumbs: [{ label: title }] })}
  <section class="sec"><div class="wrap">
    <div class="sch__bar">
      <div class="tabs" role="tablist">${types.map((tp) => `<button type="button" role="tab" data-tab="${tp}" class="${tp === active ? 'on' : ''}">${esc(t('sch.' + tp, lang))} <small>${flights.filter((f) => f.type === tp).length}</small></button>`).join('')}</div>
      <label class="sbox">${icon('search', 18)}<input type="search" id="schQ" placeholder="${esc(t('sch.search', lang))}" autocomplete="off"></label>
    </div>
    <div class="sch" id="schList" data-active="${active}">
      ${flights.length ? flights.map((f) => flightRow(f, lang)).join('') : ''}
      <div class="empty" id="schEmpty" ${flights.length ? 'hidden' : ''}>${icon('plane', 28)}<p>${esc(t('sch.empty', lang))}</p></div>
    </div>
    <p class="note">${icon('help-circle', 16)} ${esc(t('sch.note', lang))}</p>
  </div></section>`;
  return { activeKey: 'schedule', title, description: p.description ?? p.subtitle, image: p.image, body };
}

// ---------- yangiliklar ----------
export async function newsList({ env, lang, url }) {
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const [res, pages] = await Promise.all([data.getNews(env, lang, { page, perPage: 9 }), data.getPages(env, lang)]);
  const p = pages.news ?? {};
  const title = p.title ?? t('nav.news', lang);
  const m = res.meta;
  const pager =
    m.last_page > 1
      ? `<nav class="pager" aria-label="pagination">
      ${m.current_page > 1 ? `<a class="btn btn--ghost" href="${L(lang, '/news')}?page=${m.current_page - 1}">${icon('arrow-left', 16)} ${esc(t('news.prev', lang))}</a>` : '<span></span>'}
      <span class="pager__n">${m.current_page} / ${m.last_page}</span>
      ${m.current_page < m.last_page ? `<a class="btn btn--ghost" href="${L(lang, '/news')}?page=${m.current_page + 1}">${esc(t('news.next', lang))} ${icon('arrow-right', 16)}</a>` : '<span></span>'}
    </nav>`
      : '';
  const body = `${pageHero({ lang, image: p.image, title, subtitle: p.subtitle, crumbs: [{ label: title }] })}
  <section class="sec"><div class="wrap">
    ${res.items.length ? `<div class="grid3">${res.items.map((n) => newsCard(n, lang)).join('')}</div>${pager}` : emptyBox(t('news.empty', lang))}
  </div></section>`;
  return { activeKey: 'news', title, description: p.description ?? p.subtitle, image: p.image, body };
}

export async function newsDetail({ env, lang, site, slug, base }) {
  const [res, pages] = await Promise.all([data.getNewsItem(env, lang, slug), data.getPages(env, lang)]);
  if (!res) return null;
  const { item, related } = res;
  const list = pages.news ?? {};
  const body = `${pageHero({ lang, image: list.image, title: item.title, crumbs: [{ label: list.title ?? t('nav.news', lang), href: L(lang, '/news') }, { label: excerpt(item.title, 40) }] })}
  <section class="sec"><div class="wrap wrap--narrow">
    <article class="article">
      ${item.date ? `<time class="article__date" datetime="${esc(item.date)}">${icon('calendar', 16)} ${esc(formatDate(item.date, lang))}</time>` : ''}
      ${item.image ? `<img class="article__img" src="${esc(item.image)}" alt="${esc(item.title)}">` : ''}
      <div class="prose">${paragraphs(item.text)}</div>
      <div class="article__cta">${leadBtn(lang, { source: 'news', subject: item.title, label: t('cta.request', lang) })}<a class="btn btn--ghost" href="${L(lang, '/news')}">${icon('arrow-left', 16)} ${esc(t('cta.back', lang))}</a></div>
    </article>
  </div></section>
  ${related.length ? `<section class="sec sec--alt"><div class="wrap">${head(t('news.related', lang))}<div class="grid3">${related.map((n) => newsCard(n, lang)).join('')}</div></div></section>` : ''}`;
  return {
    activeKey: 'news',
    title: item.title,
    description: excerpt(item.text, 160),
    image: item.image,
    body,
    jsonld: {
      '@context': 'https://schema.org', '@type': 'NewsArticle', headline: item.title, datePublished: item.date,
      image: item.image ? base + item.image : undefined, publisher: { '@type': 'Organization', name: site.name },
    },
  };
}

// ---------- biz haqimizda / qoidalar ----------
function contentPage({ lang, page, banner, key, fallbackTitle }) {
  const title = banner?.title ?? fallbackTitle;
  const blocks = [];
  if (page?.content || page?.image) blocks.push({ img: page.image, h: page.title, c: page.content });
  if (page?.content2 || page?.image2) blocks.push({ img: page.image2, h: page.title2, c: page.content2 });
  return `${pageHero({ lang, image: banner?.image, title, subtitle: banner?.subtitle, crumbs: [{ label: title }] })}
  <section class="sec"><div class="wrap">
    ${blocks
      .map(
        (b, i) => `<div class="split reveal${i % 2 ? ' split--rev' : ''}">
      ${b.img ? `<div class="split__img" ${bg(b.img)} role="img" aria-label="${esc(b.h ?? title)}"></div>` : ''}
      <div class="split__txt">${b.h ? `<h2>${esc(b.h)}</h2>` : ''}<div class="prose">${paragraphs(b.c)}</div></div>
    </div>`
      )
      .join('') || emptyBox('—')}
  </div></section>
  <section class="cta cta--slim"><div class="wrap cta__in"><div class="cta__txt"><h2>${esc(key === 'rules' ? t('rules.note', lang) : t('home.cta_title', lang))}</h2></div>
    <button class="btn btn--gold btn--lg" type="button" data-lead data-source="contact">${esc(t('cta.request', lang))}</button></div></section>`;
}

export async function about({ env, lang }) {
  const [page, pages] = await Promise.all([data.getAbout(env, lang), data.getPages(env, lang)]);
  const banner = pages.abouts;
  const title = banner?.title ?? t('nav.about', lang);
  return { activeKey: 'abouts', title, description: banner?.description ?? excerpt(page?.content, 160), image: banner?.image, body: contentPage({ lang, page, banner, key: 'about', fallbackTitle: title }) };
}

export async function rules({ env, lang }) {
  const [page, pages] = await Promise.all([data.getRules(env, lang), data.getPages(env, lang)]);
  const banner = pages.rules;
  const title = banner?.title ?? t('nav.rules', lang);
  return { activeKey: 'rules', title, description: banner?.description ?? excerpt(page?.content, 160), image: banner?.image, body: contentPage({ lang, page, banner, key: 'rules', fallbackTitle: title }) };
}

// ---------- kontaktlar ----------
export async function contacts({ env, lang, site }) {
  const pages = await data.getPages(env, lang);
  const p = pages.contacts ?? {};
  const title = p.title ?? t('nav.contacts', lang);
  const map = mapSrc(site.map_embed);
  const tg = safeUrl(site.social.telegram);
  const wa = safeUrl(site.social.whatsapp);
  const card = (ic, label, inner) => `<div class="ccard reveal"><div class="ccard__ic">${icon(ic, 22)}</div><div><small>${esc(label)}</small>${inner}</div></div>`;
  const body = `${pageHero({ lang, image: p.image, title, subtitle: p.subtitle, crumbs: [{ label: title }] })}
  <section class="sec"><div class="wrap contacts">
    <div class="contacts__info">
      ${site.phones.length ? card('phone', t('contacts.phones', lang), site.phones.map((x) => `<a href="${telHref(x)}">${esc(x)}</a>`).join('')) : ''}
      ${site.email ? card('mail', t('contacts.email', lang), `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`) : ''}
      ${site.address ? card('map-pin', t('contacts.address', lang), `<span>${esc(site.address)}</span>`) : ''}
      ${site.working_hours ? card('clock', t('contacts.hours', lang), `<span>${esc(site.working_hours)}</span>`) : ''}
      <div class="row">
        ${tg ? `<a class="btn btn--tg" href="${esc(tg)}" target="_blank" rel="noopener">${icon('telegram', 18)} ${esc(t('cta.write_tg', lang))}</a>` : ''}
        ${wa ? `<a class="btn btn--wa" href="${esc(wa)}" target="_blank" rel="noopener">${icon('whatsapp', 18)} ${esc(t('cta.write_wa', lang))}</a>` : ''}
      </div>
    </div>
    <div class="contacts__form reveal"><h2>${esc(t('contacts.write', lang))}</h2><p class="muted">${esc(t('form.sub', lang))}</p>${inlineForm(lang, 'contact', 'iform--card')}</div>
  </div>
  ${map ? `<div class="wrap"><h2 class="map__t">${esc(t('contacts.map', lang))}</h2><div class="map"><iframe src="${esc(map)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="map" allowfullscreen></iframe></div></div>` : ''}
  </section>`;
  return { activeKey: 'contacts', title, description: p.description ?? p.subtitle ?? site.address, image: p.image, body };
}

export function notFound({ lang }) {
  return {
    activeKey: '',
    title: t('404.title', lang),
    noindex: true,
    body: `<section class="nf"><div class="wrap"><div class="nf__code">404</div><h1>${esc(t('404.title', lang))}</h1><p class="muted">${esc(t('404.text', lang))}</p><a class="btn btn--primary btn--lg" href="${L(lang, '/')}">${esc(t('404.home', lang))}</a></div></section>`,
  };
}
