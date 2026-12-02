// Ommaviy sayt sahifalari (server tomonda HTML sifatida chiziladi)
import { esc, paragraphs, excerpt } from '../lib/util.js';
import { L, t, duration, formatDate, formatDateShort } from '../lib/i18n.js';
import * as data from '../lib/data.js';
import { icon } from './icons.js';
import { pageHero, mapSrc, safeUrl } from './layout.js';
import { searchUrl, isIata, cityCode, bookingBase } from '../lib/booking.js';

const telHref = (p) => 'tel:' + String(p).replace(/[^\d+]/g, '');
const bg = (img) => (img ? ` style="--img:url('${esc(img)}')"` : '');
const route = (a, b) => `${a} → ${b}`;
const stagger = (i) => ` style="--i:${i % 9}"`;

function head(title, sub, linkHref, linkLabel, { light = false } = {}) {
  return `<div class="shead reveal${light ? ' shead--light' : ''}">
    <div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
    ${linkHref ? `<a class="more" href="${esc(linkHref)}">${esc(linkLabel)} ${icon('arrow-right', 18)}</a>` : ''}
  </div>`;
}

const leadBtn = (lang, { label, source, subject, cls = 'btn btn--dark' }) =>
  `<button type="button" class="${cls}" data-lead data-source="${esc(source)}" data-subject="${esc(subject ?? '')}">${esc(label ?? t('cta.order', lang))}</button>`;

const routeHref = (lang, d) => (isIata(d.from_code) && isIata(d.to_code) ? L(lang, `/route/${d.from_code}-${d.to_code}`) : null);

/** Sana + "Chipta qidirish" (onlayn bron sahifasiga o'tadi) va ariza havolasi. Bron ulanmagan bo'lsa — faqat ariza. */
function scForm(lang, site, { from, to, subject, source = 'direction', cls = '' }) {
  const a = cityCode(from), z = cityCode(to);
  const lead = `<button type="button" class="sc__lead" data-lead data-source="${esc(source)}" data-subject="${esc(subject ?? '')}">${esc(t('sc.lead', lang))}</button>`;
  if (!bookingBase(site?.booking_url) || !isIata(a) || !isIata(z)) return `<div class="scwrap ${cls}">${leadBtn(lang, { source, subject, cls: 'btn btn--gold btn--sm', label: t('sc.lead', lang) })}</div>`;
  return `<div class="scwrap ${cls}"><form class="sc" data-sc data-from="${esc(a)}" data-to="${esc(z)}" novalidate>
    <label class="sc__date">${icon('calendar', 16)}<input type="date" aria-label="${esc(t('search.date', lang))}" required></label>
    <button class="btn btn--gold btn--sm" type="submit" disabled>${icon('search', 16)}<span>${esc(t('sc.find', lang))}</span></button>
  </form>${lead}</div>`;
}

/** Sarlavhaning oxirgi so'zini oltin kursivga o'raydi */
function heroTitle(text) {
  const words = String(text ?? '').trim().split(/\s+/);
  if (words.length < 2) return esc(text);
  const last = words.pop();
  return `${esc(words.join(' '))} <em>${esc(last)}</em>`;
}

// ---------- kartochkalar ----------
function dirCard(d, lang, i = 0, site = {}) {
  const subject = route(d.from, d.to);
  const href = routeHref(lang, d);
  return `<article class="dir tilt reveal" data-cat="${d.category_id ?? ''}"${bg(d.image)}${stagger(i)}>
    <div class="dir__shade"></div>
    <div class="dir__top">${d.price_from ? `<span class="tag">${esc(t('dir.from_price', lang))} ${esc(d.price_from)}</span>` : '<span></span>'}${d.category ? `<span class="tag tag--ghost">${esc(d.category)}</span>` : ''}</div>
    <div class="dir__body">
      <div class="dir__codes" dir="ltr"><b>${esc(d.from_code ?? '')}</b><span class="dir__line">${icon('plane', 16, 'rot')}</span><b>${esc(d.to_code ?? '')}</b></div>
      <h3>${href ? `<a class="dir__link" href="${href}">${esc(d.from)} <i>→</i> ${esc(d.to)}</a>` : `${esc(d.from)} <i>→</i> ${esc(d.to)}`}</h3>
      ${scForm(lang, site, { from: d.from_code, to: d.to_code, subject, source: 'direction', cls: 'scwrap--glass' })}
    </div>
  </article>`;
}

function offerCard(o, lang, i = 0, site = {}) {
  const buy = searchUrl(site.booking_url, o.from_code, o.to_code, o.date);
  const subject = route(o.from, o.to) + (o.date ? ` (${formatDate(o.date, lang)})` : '');
  const left = o.days_left === null ? '' : o.days_left <= 0 ? t('offer.today', lang) : `${t('offer.left', lang)} ${o.days_left} ${t('offer.days', lang)}`;
  return `<article class="pass reveal"${stagger(i)}>
    <div class="pass__img"${bg(o.image)}>${left ? `<span class="tag tag--hot">${icon('zap', 14)} ${esc(left)}</span>` : ''}</div>
    <div class="pass__main">
      <div class="pass__top"><span>${esc(t('offer.boarding', lang))}</span><span>${icon('plane', 14, 'rot')}</span></div>
      <div class="pass__route" dir="ltr">
        <div><b>${esc(o.from_code ?? '—')}</b><small dir="auto">${esc(o.from)}</small></div>
        <div class="pass__path"><i></i>${icon('plane', 20, 'rot')}<i></i></div>
        <div><b>${esc(o.to_code ?? '—')}</b><small dir="auto">${esc(o.to)}</small></div>
      </div>
      <div class="pass__meta">
        ${o.date ? `<div><small>${esc(t('offer.date', lang))}</small><b>${esc(formatDate(o.date, lang))}</b></div>` : ''}
        ${o.price ? `<div><small>${esc(t('offer.price', lang))}</small><b class="pass__price" dir="auto">${esc(o.price)}</b></div>` : ''}
      </div>
    </div>
    <div class="pass__stub">
      <div class="barcode" aria-hidden="true"></div>
      ${buy ? `<a class="btn btn--gold btn--sm" href="${esc(buy)}" target="_blank" rel="noopener noreferrer">${icon('ticket', 16)} ${esc(t('cta.buy', lang))}</a><button type="button" class="sc__lead" data-lead data-source="offer" data-subject="${esc(subject)}">${esc(t('sc.lead', lang))}</button>` : leadBtn(lang, { source: 'offer', subject, cls: 'btn btn--gold btn--sm' })}
    </div>
  </article>`;
}

function newsCard(n, lang, i = 0) {
  return `<a class="news reveal" href="${L(lang, '/news/' + encodeURIComponent(n.slug))}"${stagger(i)}>
    <div class="news__img"${bg(n.image)}></div>
    <div class="news__body">
      ${n.date ? `<time datetime="${esc(n.date)}">${esc(formatDate(n.date, lang))}</time>` : ''}
      <h3 dir="auto">${esc(n.title)}</h3>
      <p dir="auto">${esc(excerpt(n.text, 150))}</p>
      <span class="more">${esc(t('cta.read', lang))} ${icon('arrow-right', 16)}</span>
    </div>
  </a>`;
}

/** Bron markazi: onlayn qidiruv (Nemo) + ariza orqali tanlash + "qaynoq sanalar" + ishonch qatori */
function bookingCenter({ lang, site, bk, offers }) {
  const phone = site.phones[0];
  const form = `<form class="search" id="searchForm" novalidate${bk ? ' hidden' : ''}>
      <div class="search__title"><b>${icon('plane', 18, 'rot')} ${esc(t('search.title', lang))}</b><span>${esc(t('search.sub', lang))}</span></div>
      <label class="sf">${icon('map-pin', 18)}<span>${esc(t('search.from', lang))}</span><input name="from" autocomplete="off" required></label>
      <button class="swap" type="button" aria-label="swap" id="swapBtn">${icon('route', 18)}</button>
      <label class="sf">${icon('plane', 18, 'rot')}<span>${esc(t('search.to', lang))}</span><input name="to" autocomplete="off" required></label>
      <label class="sf">${icon('calendar', 18)}<span>${esc(t('search.date', lang))}</span><input name="date" type="date"></label>
      <button class="btn btn--gold btn--lg search__go" type="submit">${icon('search', 18)} ${esc(t('search.submit', lang))}</button>
    </form>`;
  if (!bk) return `<div class="booking booking--solo">${form}</div>`;
  const chips = offers
    .map((o) => ({ o, url: searchUrl(site.booking_url, o.from_code, o.to_code, o.date) }))
    .filter((x) => x.url)
    .slice(0, 5)
    .map(({ o, url }) => `<a class="hot__c" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span class="hot__r" dir="ltr"><b>${esc(o.from_code)}</b>${icon('plane', 13, 'rot')}<b>${esc(o.to_code)}</b></span><span class="hot__d">${esc(formatDateShort(o.date, lang))}</span>${o.price ? `<span class="hot__p" dir="auto">${esc(o.price)}</span>` : ''}</a>`)
    .join('');
  return `<div class="booking" id="booking">
    <div class="booking__tabs" role="tablist">
      <button type="button" role="tab" class="on" data-btab="online">${icon('search', 17)} ${esc(t('book.tab_online', lang))}</button>
      <button type="button" role="tab" data-btab="request">${icon('headset', 17)} ${esc(t('book.tab_request', lang))}</button>
    </div>
    <div class="booking__panel" data-bpanel="online">
      <div class="swidget" id="nemo-root" data-base="${esc(bk)}" data-locale="${lang === 'en' || lang === 'ar' ? 'en' : 'ru'}" aria-busy="true">
        <div class="swidget__skel" data-skel><i></i><i></i><i></i><i></i></div>
      </div>
    </div>
    <div class="booking__panel" data-bpanel="request" hidden>${form}</div>
    ${chips ? `<div class="hot"><p class="hot__t">${icon('zap', 15)} ${esc(t('book.hot', lang))}</p><div class="hot__row">${chips}</div></div>` : ''}
    <div class="booking__foot">
      <ul class="booking__trust"><li>${icon('shield', 16)} ${esc(t('book.t1', lang))}</li><li>${icon('mail', 16)} ${esc(t('book.t2', lang))}</li><li>${icon('headset', 16)} ${esc(t('book.t3', lang))}</li></ul>
      ${phone ? `<a class="booking__call" href="${telHref(phone)}">${icon('phone', 16)}<span>${esc(t('book.help', lang))}</span><b dir="ltr">${esc(phone)}</b></a>` : ''}
    </div>
  </div>`;
}

function trustStrip(lang) {
  const items = [['globe', 1], ['wallet', 2], ['route', 3], ['headset', 4]];
  return `<section class="trust"><div class="wrap trust__in">${items
    .map(([ic, n], i) => `<div class="trust__i reveal"${stagger(i)}><span>${icon(ic, 24)}</span><div><b>${esc(t(`trust.${n}.t`, lang))}</b><small>${esc(t(`trust.${n}.d`, lang))}</small></div></div>`)
    .join('')}</div></section>`;
}

function stepsSec(lang) {
  return `<section class="sec steps"><div class="wrap">
    ${head(t('steps.title', lang), t('steps.sub', lang))}
    <ol class="steps__list">${[1, 2, 3]
      .map((n, i) => `<li class="step reveal"${stagger(i)}><span class="step__n">0${n}</span><h3>${esc(t(`steps.${n}.t`, lang))}</h3><p>${esc(t(`steps.${n}.d`, lang))}</p></li>`)
      .join('')}</ol>
  </div></section>`;
}

const emptyBox = (msg) => `<div class="empty">${icon('plane', 30)}<p>${esc(msg)}</p></div>`;

/** Dekorativ marshrut xaritasi (animatsiyali yoylar va uchayotgan samolyotlar) */
function routeMap(lang) {
  const nodes = [
    ['MOW', 60, 96, 'l'], ['LED', 150, 34, 'r'], ['TAS', 412, 204, 'r'], ['FEG', 452, 256, 'b'],
    ['SKD', 356, 290, 'b'], ['BHK', 288, 322, 'b'], ['UGC', 222, 264, 'b'],
  ];
  const arcs = [
    ['a1', 'M60 96 Q 240 40 412 204'], ['a2', 'M60 96 Q 200 190 356 290'], ['a3', 'M60 96 Q 120 200 222 264'],
    ['a4', 'M60 96 Q 190 240 288 322'], ['a5', 'M150 34 Q 340 24 412 204'], ['a6', 'M150 34 Q 410 80 452 256'],
  ];
  const plane = '<path d="M-11 0 L-4 -2 L2 -9 L4 -9 L1.500 -2 L8 -1 L9 0 L8 1 L1.500 2 L4 9 L2 9 L-4 2 Z" fill="#F6DFA4"/>';
  return `<svg class="routemap" viewBox="0 0 500 380" role="img" aria-label="${esc(t('home.map_title', lang))}">
    <defs>
      <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#9fb4e6" fill-opacity=".35"/></pattern>
      <radialGradient id="fade" cx=".5" cy=".5" r=".6"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
      <mask id="m"><rect width="500" height="380" fill="url(#fade)"/></mask>
      <linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#F6DFA4" stop-opacity=".2"/><stop offset="1" stop-color="#F6DFA4"/></linearGradient>
    </defs>
    <rect width="500" height="380" fill="url(#dots)" mask="url(#m)"/>
    ${arcs.map(([id, d]) => `<path id="${id}" class="arc" d="${d}" fill="none" stroke="url(#g)" stroke-width="1.6" stroke-dasharray="5 7"/>`).join('')}
    ${nodes
      .map(([c, x, y, pos]) => {
        const tx = pos === 'l' ? x - 12 : pos === 'r' ? x + 12 : x;
        const ty = pos === 'b' ? y + 24 : y + 4;
        const anchor = pos === 'l' ? 'end' : pos === 'r' ? 'start' : 'middle';
        return `<g class="node"><circle class="ring" cx="${x}" cy="${y}" r="5"/><circle cx="${x}" cy="${y}" r="5" fill="#F6DFA4"/><text x="${tx}" y="${ty}" text-anchor="${anchor}">${c}</text></g>`;
      })
      .join('')}
    <g><g>${plane}</g><animateMotion dur="9s" repeatCount="indefinite" rotate="auto"><mpath href="#a1"/></animateMotion></g>
    <g><g>${plane}</g><animateMotion dur="11s" begin="-4s" repeatCount="indefinite" rotate="auto"><mpath href="#a5"/></animateMotion></g>
    <g><g>${plane}</g><animateMotion dur="10s" begin="-7s" repeatCount="indefinite" rotate="auto"><mpath href="#a2"/></animateMotion></g>
  </svg>`;
}

// ---------- bosh sahifa ----------
export async function home({ env, lang, site, base }) {
  const [slides, features, stats, dirs, offers, partners, news, faqs, pages] = await Promise.all([
    data.getSlides(env, lang), data.getFeatures(env, lang), data.getStats(env, lang),
    data.getDirections(env, lang, { limit: 7 }), data.getOffers(env, lang, 4), data.getPartners(env),
    data.getNews(env, lang, { limit: 3 }), data.getFaqs(env, lang), data.getPages(env, lang),
  ]);

  const bk = bookingBase(site.booking_url);
  const heroSlides = slides.length ? slides : [{ image: null, title: site.name, subtitle: site.slogan, button_text: null, button_link: null }];
  const slideHtml = heroSlides
    .map(
      (s, i) => `<div class="slide${i === 0 ? ' on' : ''}"${bg(s.image)}>
        <div class="hero__veil"></div><div class="hero__pattern"></div><div class="hero__glow"></div>
        <div class="wrap slide__in">
          <span class="eyebrow"><i></i>${esc(t('home.eyebrow', lang))}</span>
          <h1>${heroTitle(s.title ?? site.name)}</h1>
          ${s.subtitle ? `<p class="lead" dir="auto">${esc(s.subtitle)}</p>` : ''}
          <div class="hero__btns">
            <button type="button" class="btn btn--gold btn--lg" data-lead data-source="callback">${esc(t('cta.request', lang))} ${icon('arrow-right', 18)}</button>
            ${s.button_link && s.button_text ? `<a class="btn btn--line btn--lg" href="${esc(/^https?:/.test(s.button_link) ? s.button_link : L(lang, s.button_link.replace(/\/index\.html$/, '')))}">${esc(s.button_text)}</a>` : `<a class="btn btn--line btn--lg" href="${L(lang, '/schedule')}">${esc(t('cta.full_schedule', lang))}</a>`}
          </div>
        </div>
      </div>`
    )
    .join('');

  const hero = `<section class="hero" id="top">
    <div class="hero__stage">${slideHtml}${heroSlides.length > 1 ? `<div class="dots" role="tablist">${heroSlides.map((_, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" data-slide="${i}" aria-label="${i + 1}"></button>`).join('')}</div>` : ''}</div>
    <div class="wrap hero__art-wrap">
      <div class="hero__art">
        <div class="mapcard">
          <div class="mapcard__top"><span class="live"></span><b>${esc(t('home.route_label', lang))}</b></div>
          ${routeMap(lang)}
          <p>${esc(t('home.map_title', lang))}</p>
        </div>
        ${stats[0] ? `<div class="chip chip--a"><b dir="ltr">${esc(stats[0].value.toLocaleString('en').replace(/,/g, ' '))}${esc(stats[0].suffix)}</b><span>${esc(stats[0].label ?? '')}</span></div>` : ''}
        ${stats[1] ? `<div class="chip chip--b"><b dir="ltr">${esc(stats[1].value)}${esc(stats[1].suffix)}</b><span>${esc(stats[1].label ?? '')}</span></div>` : ''}
      </div>
    </div>
    <a class="scrollcue" href="#search" aria-label="${esc(t('home.scroll', lang))}"><span>${esc(t('home.scroll', lang))}</span><i></i></a>
  </section>
  <div class="searchband" id="search"><div class="wrap">
    ${bookingCenter({ lang, site, bk, offers })}
  </div></div>`;

  // shaharlar tasmasi (marquee)
  const cities = [...new Set(dirs.directions.flatMap((d) => [d.from, d.to]).filter(Boolean))];
  const ticker = cities.length
    ? `<section class="ticker" aria-hidden="true"><div class="ticker__track">${[0, 1]
        .map(() => cities.map((c) => `<span dir="auto">${esc(c)}</span><i>✦</i>`).join(''))
        .join('')}</div></section>`
    : '';

  const partnersSec = partners.length
    ? `<section class="partners" aria-label="${esc(t('home.partners', lang))}">
      <div class="wrap"><p class="partners__t"><span></span>${esc(t('home.partners', lang))}<span></span></p></div>
      <div class="marquee"><div class="marquee__track">${[0, 1]
        .map(() => partners.map((p) => `<span class="plogo"><img src="${esc(p.logo)}" alt="${esc(p.name ?? '')}" loading="lazy" height="44"></span>`).join(''))
        .join('')}</div></div>
    </section>`
    : '';

  const featSec = features.length
    ? `<section class="sec sec--ivory"><div class="wrap">
      ${head(t('home.why', lang))}
      <div class="grid3 rail">${features
        .map(
          (f, i) => `<article class="feat reveal"${stagger(i)}><span class="feat__n">0${i + 1}</span><div class="feat__ic">${icon(f.icon ?? 'plane', 26)}</div><h3 dir="auto">${esc(f.title ?? '')}</h3><p dir="auto">${esc(f.text ?? '')}</p></article>`
        )
        .join('')}</div></div></section>`
    : '';

  const statSec = stats.length
    ? `<section class="stats"><div class="stats__pattern" aria-hidden="true"></div><div class="wrap stats__in">${stats
        .map(
          (s, i) => `<div class="stat reveal"${stagger(i)}><div class="stat__ic">${icon(s.icon ?? 'star', 24)}</div><div class="stat__n" dir="ltr"><span data-count="${s.value}">${s.value}</span>${esc(s.suffix)}</div><div class="stat__l">${esc(s.label ?? '')}</div></div>`
        )
        .join('')}</div></section>`
    : '';

  const dirSec = `<section class="sec" id="directions"><div class="wrap">
    ${head(t('home.directions', lang), t('home.directions_sub', lang), L(lang, '/directions'), t('cta.all_directions', lang))}
    ${dirs.categories.length > 1 ? `<div class="pills" role="tablist"><button type="button" class="on" data-filter-cat="">${esc(t('home.all', lang))}</button>${dirs.categories.map((c) => `<button type="button" data-filter-cat="${c.id}">${esc(c.name)}</button>`).join('')}</div>` : ''}
    ${dirs.directions.length ? `<div class="bento rail" id="dirGrid">${dirs.directions.map((d, i) => dirCard(d, lang, i, site)).join('')}</div>` : emptyBox(t('dir.empty', lang))}
  </div></section>`;

  const offerSec = `<section class="sec sec--ivory sec--offers" id="offers"><div class="wrap">
    ${head(t('home.offers', lang), t('home.offers_sub', lang), L(lang, '/offers'), t('cta.all_offers', lang))}
    ${offers.length ? `<div class="grid-pass rail">${offers.map((o, i) => offerCard(o, lang, i, site)).join('')}</div>` : emptyBox(t('offer.empty', lang))}
  </div></section>`;

  const introImg = site.intro.image || pages.abouts?.image;
  const introSec =
    site.intro.title || site.intro.text
      ? `<section class="intro"><div class="intro__pattern" aria-hidden="true"></div><div class="wrap intro__in">
      <div class="intro__txt reveal">
        <span class="eyebrow eyebrow--gold"><i></i>${esc(site.name)}</span>
        <h2 dir="auto">${esc(site.intro.title ?? '')}</h2>
        ${site.intro.text ? `<p dir="auto">${esc(site.intro.text)}</p>` : ''}
        <ul class="checks">${[t('nav.directions', lang), t('nav.offers', lang), t('nav.schedule', lang)].map((x) => `<li>${icon('check', 16)} ${esc(x)}</li>`).join('')}</ul>
        <div class="row">
          <button class="btn btn--gold btn--lg" type="button" data-lead data-source="callback">${esc(t('cta.request', lang))}</button>
          <a class="btn btn--line btn--lg" href="${L(lang, '/about')}">${esc(t('cta.details', lang))}</a>
        </div>
      </div>
      <div class="intro__img reveal"><div class="arch"${bg(introImg)}></div><div class="ring-deco" aria-hidden="true"></div><div class="badge">${icon('plane', 22, 'rot')}<b dir="auto">${esc(site.slogan ?? site.name)}</b></div></div>
    </div></section>`
      : '';

  const newsSec = news.items.length
    ? `<section class="sec sec--ivory"><div class="wrap">
      ${head(t('home.news', lang), null, L(lang, '/news'), t('cta.all_news', lang))}
      <div class="news-grid rail">${news.items.map((n, i) => newsCard(n, lang, i)).join('')}</div>
    </div></section>`
    : '';

  const faqSec = faqs.length
    ? `<section class="sec"><div class="wrap wrap--narrow">
      ${head(t('home.faq', lang))}
      <div class="faq">${faqs.map((f, i) => `<details class="reveal"${stagger(i)}><summary><span class="faq__n">${String(i + 1).padStart(2, '0')}</span><span dir="auto">${esc(f.question)}</span><i class="faq__pm"></i></summary><div class="faq__a" dir="auto">${paragraphs(f.answer)}</div></details>`).join('')}</div>
    </div></section>`
    : '';

  const ctaSec = `<section class="cta"><div class="cta__pattern" aria-hidden="true"></div><div class="wrap cta__in">
    <div class="cta__txt reveal"><h2>${esc(t('home.cta_title', lang))}</h2><p>${esc(t('home.cta_text', lang))}</p></div>
    ${inlineForm(lang, 'callback', 'cta__form reveal')}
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
    body: hero + ticker + trustStrip(lang) + partnersSec + featSec + statSec + dirSec + offerSec + stepsSec(lang) + introSec + newsSec + faqSec + ctaSec,
  };
}

function inlineForm(lang, source, cls = '') {
  return `<form class="iform ${cls}" data-leadform novalidate>
    <div class="iform__row">
      <label class="fld"><span>${esc(t('form.name', lang))}</span><input name="name" autocomplete="name" maxlength="100" required></label>
      <label class="fld"><span>${esc(t('form.phone', lang))}</span><input name="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" placeholder="+998 90 123 45 67" maxlength="40" required></label>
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
    ${res.directions.length ? `<div class="bento" id="dirGrid">${res.directions.map((d, i) => dirCard(d, lang, i, site)).join('')}</div>` : emptyBox(t('dir.empty', lang))}
  </div></section>`;
  return { activeKey: 'directions', title, description: p.description ?? p.subtitle, image: p.image, body };
}

// ---------- takliflar ----------
export async function offers({ env, lang, site }) {
  const [list, pages] = await Promise.all([data.getOffers(env, lang), data.getPages(env, lang)]);
  const p = pages.charters ?? {};
  const title = p.title ?? t('nav.offers', lang);
  const body = `${pageHero({ lang, image: p.image, title, subtitle: p.subtitle ?? t('home.offers_sub', lang), crumbs: [{ label: title }] })}
  <section class="sec sec--ivory sec--offers"><div class="wrap">
    ${list.length ? `<div class="grid-pass">${list.map((o, i) => offerCard(o, lang, i, site)).join('')}</div>` : emptyBox(t('offer.empty', lang))}
  </div></section>`;
  return { activeKey: 'charters', title, description: p.description ?? p.subtitle, image: p.image, body };
}

// ---------- reyslar jadvali (tablo) ----------
function flightRow(f, lang, site = {}) {
  const all7 = f.days.length === 7;
  const q = [f.from.city, f.from.airport, f.from.code, f.to.city, f.to.airport, f.to.code, f.airline, f.flight_number].filter(Boolean).join(' ').toLowerCase();
  const subject = `${f.airline ?? ''}${f.flight_number ?? ''} ${f.from.city} → ${f.to.city}`.trim();
  return `<article class="flt${f.period_over ? ' flt--over' : ''}" data-type="${esc(f.type)}" data-q="${esc(q)}">
    <div class="flt__no" dir="ltr"><span class="airline">${esc(f.airline ?? '')}</span><b>${esc(f.flight_number ?? '')}</b></div>
    <div class="flt__route">
      <div class="pt"><b dir="auto">${esc(f.from.city)}</b><small dir="auto">${esc([f.from.airport, f.from.code].filter(Boolean).join(' · '))}</small></div>
      <div class="arrow">${icon('plane', 18, 'rot')}</div>
      <div class="pt"><b dir="auto">${esc(f.to.city)}</b><small dir="auto">${esc([f.to.airport, f.to.code].filter(Boolean).join(' · '))}</small></div>
    </div>
    <div class="flt__time" dir="ltr"><b>${esc(f.departure_time ?? '—')}</b>${f.arrival_time ? `<span>→ ${esc(f.arrival_time)}</span>` : ''}</div>
    <div class="flt__days" title="${esc(all7 ? t('sch.daily', lang) : '')}">${[1, 2, 3, 4, 5, 6, 7].map((d) => `<i class="${f.days.includes(d) ? 'on' : ''}">${esc(t('day.' + d, lang).slice(0, lang === 'ar' ? 3 : 2))}</i>`).join('')}</div>
    <div class="flt__meta">${f.duration_minutes ? `<span>${esc(duration(f.duration_minutes, lang))}</span>` : ''}${f.distance_km ? `<span>${f.distance_km} ${esc(t('sch.km', lang))}</span>` : ''}</div>
    <div class="flt__act">${scForm(lang, site, { from: f.from.code, to: f.to.code, subject, source: 'schedule', cls: 'scwrap--board' })}</div>
  </article>`;
}

export async function schedule({ env, lang, site, url }) {
  const [flights, pages] = await Promise.all([data.getFlights(env, lang), data.getPages(env, lang)]);
  const p = pages.schedule ?? {};
  const title = p.title ?? t('nav.schedule', lang);
  const types = ['regular', 'lowcost'].filter((tp) => flights.some((f) => f.type === tp));
  const active = types.includes(url.searchParams.get('type')) ? url.searchParams.get('type') : types[0] ?? 'regular';
  const body = `${pageHero({ lang, image: p.image, title, subtitle: p.subtitle, crumbs: [{ label: title }] })}
  <section class="sec sec--board"><div class="wrap">
    <div class="board">
      <div class="board__bar">
        <div class="board__title">${icon('plane', 20, 'rot')} <b>${esc(t('sch.board', lang))}</b><span class="live"></span></div>
        <div class="tabs" role="tablist">${types.map((tp) => `<button type="button" role="tab" data-tab="${tp}" class="${tp === active ? 'on' : ''}">${esc(t('sch.' + tp, lang))} <small>${flights.filter((f) => f.type === tp).length}</small></button>`).join('')}</div>
        <label class="sbox">${icon('search', 18)}<input type="search" id="schQ" placeholder="${esc(t('sch.search', lang))}" autocomplete="off"></label>
      </div>
      <div class="board__head" aria-hidden="true"><span>${esc(t('sch.flight', lang))}</span><span>${esc(t('sch.route', lang))}</span><span>${esc(t('sch.dep', lang))}</span><span>${esc(t('sch.days', lang))}</span><span>${esc(t('sch.duration', lang))}</span><span></span></div>
      <div class="sch" id="schList" data-active="${active}">
        ${flights.length ? flights.map((f) => flightRow(f, lang, site)).join('') : ''}
        <div class="empty empty--dark" id="schEmpty" ${flights.length ? 'hidden' : ''}>${icon('plane', 28)}<p>${esc(t('sch.empty', lang))}</p></div>
      </div>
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
      ${m.current_page > 1 ? `<a class="btn btn--line-dark" href="${L(lang, '/news')}?page=${m.current_page - 1}">${icon('arrow-left', 16)} ${esc(t('news.prev', lang))}</a>` : '<span></span>'}
      <span class="pager__n">${m.current_page} / ${m.last_page}</span>
      ${m.current_page < m.last_page ? `<a class="btn btn--line-dark" href="${L(lang, '/news')}?page=${m.current_page + 1}">${esc(t('news.next', lang))} ${icon('arrow-right', 16)}</a>` : '<span></span>'}
    </nav>`
      : '';
  const body = `${pageHero({ lang, image: p.image, title, subtitle: p.subtitle, crumbs: [{ label: title }] })}
  <section class="sec"><div class="wrap">
    ${res.items.length ? `<div class="news-grid">${res.items.map((n, i) => newsCard(n, lang, i)).join('')}</div>${pager}` : emptyBox(t('news.empty', lang))}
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
      <div class="prose" dir="auto">${paragraphs(item.text)}</div>
      <div class="article__cta">${leadBtn(lang, { source: 'news', subject: item.title, label: t('cta.request', lang), cls: 'btn btn--gold' })}<a class="btn btn--line-dark" href="${L(lang, '/news')}">${icon('arrow-left', 16)} ${esc(t('cta.back', lang))}</a></div>
    </article>
  </div></section>
  ${related.length ? `<section class="sec sec--ivory"><div class="wrap">${head(t('news.related', lang))}<div class="news-grid news-grid--plain">${related.map((n, i) => newsCard(n, lang, i)).join('')}</div></div></section>` : ''}`;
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
      ${b.img ? `<div class="split__img" ${bg(b.img)} role="img" aria-label="${esc(b.h ?? title)}"><span class="split__ring" aria-hidden="true"></span></div>` : ''}
      <div class="split__txt">${b.h ? `<h2 dir="auto">${esc(b.h)}</h2>` : ''}<div class="prose" dir="auto">${paragraphs(b.c)}</div></div>
    </div>`
      )
      .join('') || emptyBox('—')}
  </div></section>
  <section class="cta cta--slim"><div class="cta__pattern" aria-hidden="true"></div><div class="wrap cta__in"><div class="cta__txt"><h2>${esc(key === 'rules' ? t('rules.note', lang) : t('home.cta_title', lang))}</h2></div>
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
      ${site.phones.length ? card('phone', t('contacts.phones', lang), site.phones.map((x) => `<a href="${telHref(x)}" dir="ltr">${esc(x)}</a>`).join('')) : ''}
      ${site.email ? card('mail', t('contacts.email', lang), `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`) : ''}
      ${site.address ? card('map-pin', t('contacts.address', lang), `<span dir="auto">${esc(site.address)}</span>`) : ''}
      ${site.working_hours ? card('clock', t('contacts.hours', lang), `<span dir="auto">${esc(site.working_hours)}</span>`) : ''}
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
    body: `<section class="nf"><div class="nf__pattern" aria-hidden="true"></div><div class="wrap"><div class="nf__code">404</div><h1>${esc(t('404.title', lang))}</h1><p>${esc(t('404.text', lang))}</p><a class="btn btn--gold btn--lg" href="${L(lang, '/')}">${esc(t('404.home', lang))}</a></div></section>`,
  };
}

// ---------- yo'nalish sahifasi: /route/MOW-TAS ----------
export async function routePage({ env, lang, site, from, to, base }) {
  const res = await data.getRoute(env, lang, from, to);
  if (!res) return null;
  const d = res.direction;
  const fill = (key) => t(key, lang).replaceAll('{a}', d.from).replaceAll('{b}', d.to);
  const title = fill('route.h1');
  const subject = route(d.from, d.to);
  const bestPrice = d.price_from ?? res.offers[0]?.price ?? null;
  const dirsLabel = t('nav.directions', lang);

  const flightsBlock = res.flights.length
    ? `<div class="rt__block"><div class="board board--static"><div class="board__bar"><div class="board__title">${icon('plane', 20, 'rot')} <b>${esc(t('route.flights', lang))}</b></div></div><div class="sch">${res.flights.map((f) => flightRow(f, lang, site)).join('')}</div></div></div>`
    : '';
  const offersBlock = res.offers.length
    ? `<div class="rt__block">${head(t('route.offers', lang))}<div class="grid-pass">${res.offers.map((o, i) => offerCard(o, lang, i, site)).join('')}</div></div>`
    : '';
  const relatedBlock = res.related.length
    ? `<div class="rt__block">${head(fill('route.related'))}<div class="bento bento--plain rail">${res.related.map((r, i) => dirCard(r, lang, i, site)).join('')}</div></div>`
    : '';

  const body = `${pageHero({ lang, image: d.image, title, subtitle: t('route.sub', lang), crumbs: [{ label: dirsLabel, href: L(lang, '/directions') }, { label: `${d.from} → ${d.to}` }] })}
  <section class="sec rt-sec"><div class="wrap">
    <div class="rt reveal">
      <div class="rt__ticket">
        <div class="rt__codes" dir="ltr"><b>${esc(d.from_code)}</b><span>${icon('plane', 26, 'rot')}</span><b>${esc(d.to_code)}</b></div>
        <div class="rt__names"><span dir="auto">${esc(d.from)}</span><span dir="auto">${esc(d.to)}</span></div>
        ${bestPrice ? `<div class="rt__price"><small>${esc(t('route.price', lang))}</small><b dir="auto">${esc(bestPrice)}</b></div>` : ''}
      </div>
      <div class="rt__find">
        <h2>${esc(t('route.find', lang))}</h2>
        <p>${esc(fill('route.about'))}</p>
        ${scForm(lang, site, { from: d.from_code, to: d.to_code, subject, source: 'direction', cls: 'scwrap--big' })}
      </div>
    </div>
    ${offersBlock}${flightsBlock}${relatedBlock}
  </div></section>
  <section class="cta cta--slim"><div class="cta__pattern" aria-hidden="true"></div><div class="wrap cta__in"><div class="cta__txt"><h2>${esc(t('home.cta_title', lang))}</h2></div>
    <button class="btn btn--gold btn--lg" type="button" data-lead data-source="direction" data-subject="${esc(subject)}">${esc(t('cta.request', lang))}</button></div></section>`;
  return {
    activeKey: 'directions',
    title,
    description: fill('route.about'),
    image: d.image,
    body,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: site.name, item: base + L(lang, '/') },
        { '@type': 'ListItem', position: 2, name: dirsLabel, item: base + L(lang, '/directions') },
        { '@type': 'ListItem', position: 3, name: `${d.from} → ${d.to}` },
      ],
    },
  };
}
