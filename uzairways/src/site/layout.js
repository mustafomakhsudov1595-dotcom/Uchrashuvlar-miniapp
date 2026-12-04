// Ommaviy sayt uchun umumiy HTML shablon: <head>, header, footer, so'rov oynasi
import { SERVICES, SERVICE_GROUPS } from '../lib/services.js';
import { NEMO_TR } from '../lib/nemo-tr.js';
import { esc } from '../lib/util.js';
import { LANGS, HTML_LANG, OG_LOCALE, DEFAULT_LANG, L, t, isRtl } from '../lib/i18n.js';
import { icon } from './icons.js';
import { bookingBase } from '../lib/booking.js';
import { ASSET_V } from '../generated/assets.js';

export { ASSET_V };

const HEX = /^#[0-9a-fA-F]{6}$/;
export const safeUrl = (u) => (/^https?:\/\//i.test(String(u ?? '').trim()) ? String(u).trim() : null);

/** map_embed maydoni: oddiy URL yoki to'liq <iframe ...> bo'lishi mumkin */
export function mapSrc(v) {
  const s = String(v ?? '').trim();
  const m = s.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  return safeUrl(m ? m[1] : s);
}

const NAV = [
  ['directions', 'nav.directions', '/directions', 'compass'],
  ['tickets', 'nav.tickets', '/tickets', 'ticket'],
  ['charters', 'nav.offers', '/offers', 'tag'],
  ['schedule', 'nav.schedule', '/schedule', 'clock'],
  ['news', 'nav.news', '/news', 'sparkles'],
  ['abouts', 'nav.about', '/about', 'users'],
  ['rules', 'nav.rules', '/rules', 'shield'],
  ['contacts', 'nav.contacts', '/contacts', 'phone'],
];

const telHref = (p) => 'tel:' + String(p).replace(/[^\d+]/g, '');

function socialLinks(site) {
  const items = [
    ['telegram', 'Telegram', site.social.telegram],
    ['whatsapp', 'WhatsApp', site.social.whatsapp],
    ['instagram', 'Instagram', site.social.instagram],
    ['facebook', 'Facebook', site.social.facebook],
    ['youtube', 'YouTube', site.social.youtube],
    ['vk', 'VK', site.social.vk],
  ];
  return items
    .filter(([, , url]) => safeUrl(url))
    .map(([ic, label, url]) => `<a class="social" href="${esc(safeUrl(url))}" target="_blank" rel="noopener" aria-label="${label}">${icon(ic, 20)}</a>`)
    .join('');
}

function langSwitch(lang, path) {
  return `<div class="lang" role="group" aria-label="${esc(t('lang.label', lang))}">${LANGS.map(
    (l) => `<a href="${esc(L(l, path))}" class="${l === lang ? 'on' : ''}" hreflang="${l}" lang="${l}" ${l === lang ? 'aria-current="true"' : ''}>${l.toUpperCase()}</a>`
  ).join('')}</div>`;
}

export function layout({ lang, site, path, activeKey, title, description, image, canonical, body, jsonld, noindex }) {
  const base = canonical ? new URL(canonical).origin : '';
  const siteName = site.name;
  const fullTitle = title && title !== siteName ? `${title} — ${siteName}` : site.seo.title || siteName;
  const desc = description || site.seo.description || site.slogan || '';
  const ogImage = image ? (image.startsWith('http') ? image : base + image) : site.logo ? base + site.logo : '';
  const primary = HEX.test(site.primary_color ?? '') ? site.primary_color : '#1E5BBA';
  const phone = site.phones[0];
  const rtl = isRtl(lang);
  const home = path === '/';
  const bk = bookingBase(site.booking_url);
  const buyBtn = (cls) => (bk ? `<a class="${cls}" href="${esc(bk)}" target="_blank" rel="noopener noreferrer">${icon('ticket', 16)} ${esc(t('cta.buy', lang))}</a>` : `<button class="${cls}" type="button" data-lead data-source="other">${esc(t('cta.request', lang))}</button>`);

  const cfg = {
    lang,
    api: '/api/v2/leads',
    booking: bk,
    ntr: NEMO_TR[lang] ?? null,
    ym: /^\d{4,12}$/.test(site.yandex_metrika_id ?? '') ? Number(site.yandex_metrika_id) : null,
    t: {
      sending: t('form.sending', lang), send: t('form.send', lang), okTitle: t('form.ok_title', lang), okText: t('form.ok_text', lang),
      error: t('form.error', lang), rate: t('form.rate', lang), from: t('search.from', lang), to: t('search.to', lang),
    },
  };

  const fonts = `https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800${rtl ? '&family=Cairo:wght@400;600;700;800' : ''}&display=swap`;

  return `<!doctype html>
<html lang="${HTML_LANG[lang]}" dir="${rtl ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#0B3C8C">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/seed/icons/apple-touch.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
${noindex ? '<meta name="robots" content="noindex">' : ''}
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
${canonical ? LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(base + L(l, path))}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${esc(base + L(DEFAULT_LANG, path))}">` : ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(siteName)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="${OG_LOCALE[lang]}">
${canonical ? `<meta property="og:url" content="${esc(canonical)}">` : ''}
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
${site.favicon ? `<link rel="icon" href="${esc(site.favicon)}">` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fonts}">
<link rel="stylesheet" href="/assets/site.css?v=${ASSET_V}">
<style>:root{--primary:${primary}}</style>
${(Array.isArray(jsonld) ? jsonld : jsonld ? [jsonld] : []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('')}
</head>
<body class="${home ? 'home' : 'inner'}">
<script>document.documentElement.classList.add('js')</script>
<a class="skip" href="#main">${esc(t('nav.skip', lang))}</a>
<header class="hdr" id="hdr">
  <div class="wrap hdr__in">
    <a class="brand" href="${L(lang, '/')}" aria-label="${esc(siteName)}">
      ${site.logo ? `<img src="${esc(site.logo)}" alt="" width="40" height="40">` : ''}<span class="brand__txt">${esc(siteName)}</span>
    </a>
    <nav class="nav" id="nav" aria-label="${esc(t('nav.menu', lang))}">
      ${NAV.map(([key, label, p, ic]) => `<a href="${L(lang, p)}" class="${activeKey === key ? 'on' : ''}"><span class="nav__ic">${icon(ic, 22)}</span><span class="nav__t">${esc(t(label, lang))}</span></a>`).join('')}
      <div class="nav__mob">
        ${langSwitch(lang, path)}
        ${bk ? buyBtn('btn btn--gold btn--block btn--lg') : ''}
        ${phone ? `<a class="btn btn--line btn--block btn--lg" href="${telHref(phone)}">${icon('phone', 18)} <span dir="ltr">${esc(phone)}</span></a>` : ''}
        <div class="socials">${socialLinks(site)}</div>
      </div>
    </nav>
    <div class="hdr__r">
      ${langSwitch(lang, path)}
      ${phone ? `<a class="hdr__tel" href="${telHref(phone)}">${icon('phone', 18)}<span dir="ltr">${esc(phone)}</span></a>` : ''}
      ${buyBtn('btn btn--gold btn--sm hdr__cta')}
      <button class="burger" id="burger" type="button" aria-label="${esc(t('nav.menu', lang))}" aria-expanded="false" aria-controls="nav">${icon('menu', 26)}</button>
    </div>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="ftr">
  <div class="wrap ftr__grid">
    <div class="ftr__about">
      <a class="ftr__logo" href="${L(lang, '/')}">${site.logo_footer ? `<img src="${esc(site.logo_footer)}" alt="" width="38" height="38">` : ''}<span>${esc(siteName)}</span></a>
      ${site.footer_text ? `<p>${esc(site.footer_text)}</p>` : ''}
      <div class="socials">${socialLinks(site)}</div>
    </div>
    <div>
      <h3>${esc(t('footer.nav', lang))}</h3>
      <ul>${NAV.map(([, label, p]) => `<li><a href="${L(lang, p)}">${esc(t(label, lang))}</a></li>`).join('')}</ul>
    </div>
    <div>
      <h3>${esc(t('footer.contacts', lang))}</h3>
      <ul class="ftr__contacts">
        ${site.phones.map((p) => `<li>${icon('phone', 16)}<a href="${telHref(p)}" dir="ltr">${esc(p)}</a></li>`).join('')}
        ${site.email ? `<li>${icon('mail', 16)}<a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>` : ''}
        ${site.address ? `<li>${icon('map-pin', 16)}<span>${esc(site.address)}</span></li>` : ''}
        ${site.working_hours ? `<li>${icon('clock', 16)}<span>${esc(site.working_hours)}</span></li>` : ''}
      </ul>
    </div>
  </div>
  <div class="wrap ftr__svc">${SERVICE_GROUPS.map((g) => `<div><h3>${esc(g.title[lang] ?? g.title.ru)}</h3><ul>${g.items.map((k) => `<li><a href="${L(lang, '/services/' + k)}">${esc(SERVICES[k].title[lang] ?? SERVICES[k].title.ru)}</a></li>`).join('')}</ul></div>`).join('')}</div>
  <div class="ftr__bar"><div class="wrap ftr__barin"><span>© ${new Date().getFullYear()} ${esc(siteName)}. ${esc(t('footer.rights', lang))}</span><span class="ftr__legal"><a href="${L(lang, '/privacy')}">${esc(t('nav.privacy', lang))}</a><a href="${L(lang, '/terms')}">${esc(t('nav.terms', lang))}</a></span></div></div>
</footer>

<div class="cookie" id="cookie" hidden><p>${esc(t('cookie.text', lang))} <a href="${L(lang, '/privacy')}">${esc(t('nav.privacy', lang))}</a></p><button class="btn btn--gold btn--sm" type="button" id="cookieOk">${esc(t('cookie.ok', lang))}</button></div>

<nav class="tabbar" aria-label="${esc(t('nav.menu', lang))}">
  <a href="${L(lang, '/')}" class="${activeKey === 'home' ? 'on' : ''}">${icon('home', 22)}<span>${esc(t('tab.home', lang))}</span></a>
  <a href="${L(lang, '/directions')}" class="${activeKey === 'directions' ? 'on' : ''}">${icon('compass', 22)}<span>${esc(t('tab.dirs', lang))}</span></a>
  <button class="tab tab--main" type="button" data-lead data-source="other" aria-label="${esc(t('cta.request', lang))}">${icon('plane', 26, 'rot')}</button>
  <a href="${L(lang, '/schedule')}" class="${activeKey === 'schedule' ? 'on' : ''}">${icon('clock', 22)}<span>${esc(t('tab.schedule', lang))}</span></a>
  ${phone ? `<a href="${telHref(phone)}">${icon('phone', 22)}<span>${esc(t('tab.call', lang))}</span></a>` : `<a href="${L(lang, '/contacts')}" class="${activeKey === 'contacts' ? 'on' : ''}">${icon('mail', 22)}<span>${esc(t('tab.contacts', lang))}</span></a>`}
</nav>

<div class="fab" aria-label="${esc(t('footer.contacts', lang))}">
  ${safeUrl(site.social.telegram) ? `<a class="fab__b fab__tg" href="${esc(safeUrl(site.social.telegram))}" target="_blank" rel="noopener" aria-label="Telegram">${icon('telegram', 24)}</a>` : ''}
  ${safeUrl(site.social.whatsapp) ? `<a class="fab__b fab__wa" href="${esc(safeUrl(site.social.whatsapp))}" target="_blank" rel="noopener" aria-label="WhatsApp">${icon('whatsapp', 24)}</a>` : ''}
  ${phone ? `<a class="fab__b fab__ph" href="${telHref(phone)}" aria-label="${esc(t('cta.call', lang))}">${icon('phone', 24)}</a>` : ''}
  <button class="fab__main" id="fabMain" type="button" aria-expanded="false" aria-label="${esc(t('footer.contacts', lang))}"><span class="o">${icon('headset', 24)}</span><span class="c">${icon('x', 24)}</span></button>
</div>

<dialog class="modal" id="leadModal" aria-labelledby="leadTitle">
  <form class="modal__box" id="leadForm" method="dialog" novalidate>
    <button class="modal__x" type="button" data-close aria-label="${esc(t('form.close', lang))}">${icon('x', 22)}</button>
    <div class="modal__form">
      <span class="eyebrow eyebrow--dark">${icon('plane', 16, 'rot')} ${esc(t('ticket', lang))}</span>
      <h2 id="leadTitle">${esc(t('form.title', lang))}</h2>
      <p class="muted">${esc(t('form.sub', lang))}</p>
      <p class="modal__subject" id="leadSubject" hidden></p>
      <label class="fld"><span>${esc(t('form.name', lang))}</span><input name="name" autocomplete="name" maxlength="100" required></label>
      <label class="fld"><span>${esc(t('form.phone', lang))}</span><input name="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" placeholder="+998 90 123 45 67" maxlength="40" required></label>
      <label class="fld"><span>${esc(t('form.message', lang))}</span><textarea name="message" rows="3" maxlength="2000"></textarea></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <input type="hidden" name="source" value="other"><input type="hidden" name="ticket_id" value=""><input type="hidden" name="subject" value=""><input type="hidden" name="page" value="">
      <p class="form-err" id="leadErr" role="alert" hidden></p>
      <button class="btn btn--gold btn--block btn--lg" type="submit" id="leadSubmit">${esc(t('form.send', lang))}</button>
      <p class="fine">${esc(t('form.privacy', lang))}</p>
    </div>
    <div class="modal__ok" id="leadOk" hidden>
      <div class="ok__ic">${icon('check', 34)}</div>
      <h2>${esc(t('form.ok_title', lang))}</h2>
      <p class="muted">${esc(t('form.ok_text', lang))}</p>
      <button class="btn btn--dark" type="button" data-close>${esc(t('form.close', lang))}</button>
    </div>
  </form>
</dialog>

<script id="cfg" type="application/json">${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script>
<script src="/assets/site.js?v=${ASSET_V}" defer></script>
${site.yandex_metrika_id && /^\d{4,12}$/.test(site.yandex_metrika_id) ? `<script>(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");ym(${site.yandex_metrika_id},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true});</script>` : ''}
</body>
</html>`;
}

/** Ichki sahifalar uchun banner (rasm + sarlavha + non-ushoq yo'li) */
export function pageHero({ lang, image, title, subtitle, crumbs = [] }) {
  return `<section class="phero"${image ? ` style="--img:url('${esc(image)}')"` : ''}>
  <div class="phero__pattern" aria-hidden="true"></div>
  <div class="wrap phero__in">
    <nav class="crumbs" aria-label="breadcrumb"><a href="${L(lang, '/')}">${esc(t('nav.home', lang))}</a>${crumbs
      .map((c) => `<i>/</i>${c.href ? `<a href="${esc(c.href)}">${esc(c.label)}</a>` : `<span aria-current="page">${esc(c.label)}</span>`}`)
      .join('')}</nav>
    <h1>${esc(title)}</h1>
    ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
  </div>
</section>`;
}
