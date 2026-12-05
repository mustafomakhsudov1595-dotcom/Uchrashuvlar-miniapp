const tg = window.Telegram?.WebApp;
try { tg?.ready(); tg?.expand(); } catch {}
const $ = (s, r = document) => r.querySelector(s);
const fmt = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }).replace(/,/g, ' ');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const IC = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10.5" r="1.6"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/></svg>',
  zoom: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  tg: '<svg viewBox="0 0 24 24"><path d="M21 4 3 11l6 2.5L11 20l3-4.5 5 3.5L21 4Z"/></svg>',
  syringe: '<svg viewBox="0 0 24 24"><g transform="rotate(45 12 12)"><path d="M8.5 3h7M12 3v3"/><rect x="8.5" y="6" width="7" height="10.5" rx="1.2"/><path d="M8.5 9h2.5M8.5 12h2.5M12 16.5v5"/></g></svg>',
  flask: '<svg viewBox="0 0 24 24"><path d="M9.5 3h5M10.5 3v5.5L5 18.2A2 2 0 0 0 6.7 21h10.6a2 2 0 0 0 1.7-2.8L13.5 8.5V3"/><path d="M7.7 15h8.6"/></svg>',
  bottle: '<svg viewBox="0 0 24 24"><path d="M9 2.5h6v4H9zM7 6.5h10l1 3v9.5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9.5l1-3Z"/><path d="M6 13h12"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  gift: '<svg viewBox="0 0 24 24"><rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M3 9h18V6.5H3zM12 6.5V20M12 6.5C10 3 6.5 4 8 6c.7 1 4 .5 4 .5Zm0 0c2-3.5 5.5-2.5 4-.5-.7 1-4 .5-4 .5Z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  wind: '<svg viewBox="0 0 24 24"><path d="M3 8h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 18h8"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5Z"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
  leaf: '<svg viewBox="0 0 24 24"><path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14M5 19c3-4 6-7 10-9"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20Z"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5L16 13l4 1.5v3a2 2 0 0 1-2 2A14 14 0 0 1 4.5 6a2 2 0 0 1 2-2Z"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M5.5 8h13l-1 12h-11l-1-12Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3L12 3Zm6 11 .9 2.1L21 17l-2.1.9L18 20l-.9-2.1L15 17l2.1-.9L18 14Z"/></svg>',
  arrow: '<svg class="ar" viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 1 0-13 0c0 5.4 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></svg>',
};
const TYPES = {
  raspiv: { name: 'Raspiv · original', short: 'Raspiv', hint: "Original flakondan siz uchun quyiladi", icon: 'syringe' },
  razliv: { name: 'Razliv · analog', short: 'Razliv', hint: 'Analog hid, alohida bonkadan', icon: 'flask' },
  bottle: { name: 'Butun flakon', short: 'Original', hint: 'Butun, yopiq original flakon', icon: 'bottle' },
  duplicate: { name: 'Dublikat', short: 'Dublikat', hint: 'Original emas — arzonroq nusxa (dublikat)', icon: 'copy' },
  set: { name: "To'plam", short: "To'plam", hint: "Butun to'plam, sovg'a uchun ham qulay", icon: 'gift' },
};
const tIcon = (t) => IC[TYPES[t]?.icon] || '';
const GENDER = { men: 'Erkaklar', women: 'Ayollar', unisex: 'Uniseks' };
const U = (v) => (v.unit === 'g' ? 'gr' : 'ml');
let products = [], cfg = {}, gender = '', query = '', sortBy = 'new', cat = '', view = 'home';
let fav = new Set(); try { fav = new Set(JSON.parse(localStorage.getItem('fav') || '[]')); } catch {}
const saveFav = () => { try { localStorage.setItem('fav', JSON.stringify([...fav])); } catch {} };
let me = { tg: false, profile: null, orders: [] };
let localProf = null; try { localProf = JSON.parse(localStorage.getItem('profile') || 'null'); } catch {}
const profile = () => (tg?.initData ? me.profile : localProf);
const registered = () => !!profile();
let redrawCart = null;
let cart = [];
try { cart = JSON.parse(localStorage.getItem('cart') || '[]'); } catch {}
const byId = (id) => products.find((p) => p.id === id);
const minPrice = (p) => Math.min(...p.variants.map((v) => v.price));
const toast = (t) => { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 1900); };
const buzz = (k = 'light') => { try { tg?.HapticFeedback?.impactOccurred(k); } catch {} };
const saveCart = () => { try { localStorage.setItem('cart', JSON.stringify(cart)); } catch {} updateBadge(); };
function updateBadge(pop) {
  const n = cart.reduce((a, c) => a + c.qty, 0), b = $('#cartCount');
  b.textContent = n; b.hidden = !n;
  const b2 = $('#cartCount2'); if (b2) { b2.textContent = n; b2.hidden = !n; }
  const fc = $('#favCount'); if (fc) { fc.textContent = fav.size; fc.hidden = !fav.size; }
  if (pop) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
}

/* ---------- sheets + Telegram BackButton ---------- */
const stack = [];
function open(id) { const s = $('#' + id); s.classList.add('open'); s.setAttribute('aria-hidden', 'false'); stack.push(id); syncBack(); document.body.style.overflow = 'hidden'; }
function close() {
  if ($('#lb').classList.contains('open')) return closeLb();
  const id = stack.pop(); if (!id) return;
  const s = $('#' + id); s.classList.remove('open'); s.setAttribute('aria-hidden', 'true'); syncBack();
  if (!stack.length) document.body.style.overflow = '';
}
function syncBack() { try { stack.length ? tg?.BackButton.show() : tg?.BackButton.hide(); } catch {} }
try { tg?.BackButton.onClick(close); } catch {}
document.addEventListener('keydown', (e) => e.key === 'Escape' && close());
const head = (title) => `<div class="sh-head"><button class="x" data-close aria-label="Orqaga">${IC.back}</button><h2>${title}</h2></div>`;

/* ---------- lightbox ---------- */
function openLb(photos, i) {
  const el = $('#lb');
  el.innerHTML = `<button class="x" data-lbx aria-label="Yopish">${IC.close}</button><span class="n"><b id="lbn">${i + 1}</b> / ${photos.length}</span><div class="rail">${photos.map((u) => `<div><img src="${u}" alt=""></div>`).join('')}</div>`;
  el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
  const r = $('.rail', el); r.scrollLeft = r.clientWidth * i;
  r.addEventListener('scroll', () => { $('#lbn').textContent = Math.round(r.scrollLeft / r.clientWidth) + 1; }, { passive: true });
  el.onclick = (e) => { if (e.target.closest('[data-lbx]')) closeLb(); };
}
function closeLb() { const el = $('#lb'); el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); }

/* ---------- katalog ---------- */
const BOTTLE_T = ['bottle', 'duplicate', 'set'];
const CONC = [[/eau de parfum/i, 'EDP'], [/extrait( de parfum)?/i, 'Extrait'], [/eau de toilette/i, 'EDT']];
const brandOf = (p) => (p.brand || '').trim();
function splitName(p) {
  let t = p.name, conc = '';
  for (const [re, l] of CONC) if (re.test(t)) { conc = l; t = t.replace(re, ' ').replace(/\s{2,}/g, ' ').trim(); break; }
  const b = brandOf(p);
  if (b && t.toLowerCase().startsWith(b.toLowerCase() + ' ')) t = t.slice(b.length).trim();
  return { brand: b && t.toLowerCase() !== b.toLowerCase() ? b : '', title: t || p.name, conc };
}
const bottleVs = (p) => p.variants.filter((v) => BOTTLE_T.includes(v.type));
const bottlePrice = (p) => { const v = bottleVs(p); return v.length ? Math.min(...v.map((x) => x.price)) : 0; };
const volsOf = (p) => { const m = [...new Set(bottleVs(p).filter((v) => v.ml).sort((a, b) => a.ml - b.ml).map((v) => `${v.ml}`))]; const u = bottleVs(p).find((v) => v.ml); return m.length ? `${m.join(' · ')} ${u ? U(u) : 'ml'}` : ''; };
const decantsOf = (p) => ['raspiv', 'razliv'].map((t) => { const vs = p.variants.filter((v) => v.type === t).sort((a, b) => a.price - b.price); return vs.length ? { t, v: vs[0] } : null; }).filter(Boolean);
const CATS = [
  ['original', 'Original', 'bottle', (p) => p.variants.some((v) => v.type === 'bottle')],
  ['raspiv', 'Raspiv', 'syringe', (p) => p.variants.some((v) => v.type === 'raspiv')],
  ['razliv', 'Razliv', 'flask', (p) => p.variants.some((v) => v.type === 'razliv')],
  ['own', "O'z brendimiz", 'leaf', (p) => (p.meta?.cats || []).includes('own')],
  ['dubay', 'Dubay', 'globe', (p) => (p.meta?.cats || []).includes('dubay')],
  ['set', "To'plamlar", 'gift', (p) => p.variants.some((v) => v.type === 'set') || (p.meta?.cats || []).includes('set')],
  ['flakon', 'Flakonlar', 'copy', (p) => (p.meta?.cats || []).includes('flakon')],
];
const inCat = (p, c) => !c || (CATS.find((x) => x[0] === c)?.[3](p) ?? true);
const catCount = (c) => products.filter((p) => inCat(p, c)).length;
const shownVar = (p) => {
  const pick = (t) => p.variants.filter((v) => v.type === t).sort((a, b) => a.price - b.price)[0];
  if (cat === 'raspiv' || cat === 'razliv') return pick(cat) || null;
  return pick('bottle') || pick('set') || pick('duplicate') || p.variants.slice().sort((a, b) => a.price - b.price)[0] || null;
};
const decRows = (p) => { const dc = decantsOf(p); return dc.length ? `<div class="dcs">${dc.map(({ t, v }) => `<div class="dc"><span class="chipd ${t}">${tIcon(t)}${TYPES[t].short.toUpperCase()}${v.ml ? ' ' + v.ml + ' ' + U(v).toUpperCase() : ''}</span><b>${fmt(v.price)}</b></div>`).join('')}</div>` : ''; };
const cardHtml = (p, i, mini) => {
  const n = splitName(p), v = shownVar(p), types = [...new Set(p.variants.map((x) => x.type))];
  const price = v ? v.price : minPrice(p), vol = v?.ml ? `${v.ml} ${U(v)}` : '';
  const multi = p.variants.length > 1 && !(cat === 'raspiv' || cat === 'razliv');
  return `
    <div class="card pc ${p.soldout ? 'sold' : ''} ${mini ? 'mini' : ''}" role="button" tabindex="0" data-id="${p.id}" style="animation-delay:${Math.min(i, 10) * 45}ms">
      <div class="im ${p.photos[0] ? '' : 'ph'}"><button class="heart ${fav.has(p.id) ? 'on' : ''}" data-fav="${p.id}" aria-label="Sevimli">${IC.heart}</button>${p.soldout ? '<span class="so">Tugagan</span>' : ''}${p.videos?.length ? '<span class="vtag">▶</span>' : ''}${p.photos[0] ? `<img loading="${i < 6 ? 'eager' : 'lazy'}" decoding="async" src="${p.photos[0]}" alt="${esc(p.name)}">` : ''}</div>
      <div class="tx">
        ${n.brand ? `<div class="br">${esc(n.brand)}</div>` : ''}
        <h3>${esc(n.title)}</h3>
        <div class="sp">${[n.conc, vol].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</div>
        ${!mini ? decRows(p) : ''}
        ${p.stock != null && p.stock > 0 && p.stock <= 5 && !p.soldout ? `<div class="stk">${p.stock} dona qoldi</div>` : ''}
        <div class="row"><div class="pr">${multi ? '<small>dan</small>' : ''}<b>${fmt(price)}</b><span>$</span></div><span class="plus">${IC.plus}</span></div>
      </div>
    </div>`;
};
let collection = '';
const flt = { fresh: false, brands: new Set(), fams: new Set(), min: 0, max: 0, decant: '', avail: false };
const famOf = (p) => (p.meta?.family || '').trim();
const fCount = () => (flt.fresh ? 1 : 0) + flt.brands.size + flt.fams.size + (flt.min || flt.max ? 1 : 0) + (flt.decant ? 1 : 0) + (flt.avail ? 1 : 0) + (collection ? 1 : 0);
const freshIds = () => new Set(products.filter((p) => !p.soldout).slice(0, 10).map((p) => p.id));
function filtered() {
  const q = query.trim().toLowerCase();
  let list = products.filter((p) => {
    if (gender === 'fav' ? !fav.has(p.id) : gender && p.gender !== gender) return false;
    if (q && !`${p.name} ${p.brand} ${famOf(p)}`.toLowerCase().includes(q)) return false;
    if (flt.fresh && !freshIds().has(p.id)) return false;
    if (flt.brands.size && !flt.brands.has(brandOf(p))) return false;
    if (flt.fams.size && !flt.fams.has(famOf(p))) return false;
    if (cat && !inCat(p, cat)) return false;
    const mp = minPrice(p); if ((flt.min && mp < flt.min) || (flt.max && mp > flt.max)) return false;
    if (flt.decant && !p.variants.some((v) => v.type === flt.decant)) return false;
    if (flt.avail && p.soldout) return false;
    if (collection && !(p.meta?.top || []).includes(collection)) return false;
    return true;
  });
  if (sortBy === 'cheap') list = [...list].sort((a, b) => minPrice(a) - minPrice(b));
  else if (sortBy === 'exp') list = [...list].sort((a, b) => minPrice(b) - minPrice(a));
  else if (sortBy === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  return list;
}
function renderTops() {
  $('#tops').innerHTML = ['2026', '2025'].map((y) => {
    const items = products.filter((p) => (p.meta?.top || []).includes(y)); if (!items.length) return '';
    return `<section class="sec topsec"><div class="sec-h"><h2>${y} yil top aromatlari</h2><button class="more2" data-coll="${y}">Hammasi →</button></div><div class="strip">${items.map((p, i) => cardHtml(p, i, true)).join('')}</div></section>`;
  }).join('');
}
const SORTS = [['new', 'Yangilari avval'], ['cheap', 'Arzonroq avval'], ['exp', 'Qimmatroq avval'], ['name', "Nomi bo'yicha"]];
function renderCats() {
  $('#cats').innerHTML = CATS.map(([k, n, ic]) => `<button class="ct" data-cat="${k}"><span class="ci">${IC[ic]}</span><b>${esc(n)}</b><small>${catCount(k) || ''}</small></button>`).join('');
  $('#tchips').innerHTML = [['', 'Hammasi']].concat(CATS.map(([k, n]) => [k, n])).map(([k, n]) => `<button data-c="${k}" class="${cat === k ? 'on' : ''}">${esc(n)}</button>`).join('');
}
const initial = (b) => (b.match(/[\p{L}\p{N}]/u) || ['E'])[0].toUpperCase();
let rv = []; try { rv = JSON.parse(localStorage.getItem('rv') || '[]'); } catch {}
const vitCard = (p, i, plain) => {
  const n = splitName(p), v = shownVar(p), types = [...new Set(p.variants.map((x) => x.type))];
  return `<div class="vc card ${p.soldout ? 'sold' : ''}" role="button" tabindex="0" data-id="${p.id}"><div class="va">${plain ? '' : `<span class="vn">${String(i + 1).padStart(2, '0')}</span>`}<button class="heart ${fav.has(p.id) ? 'on' : ''}" data-fav="${p.id}" aria-label="Sevimli">${IC.heart}</button>${p.photos[0] ? `<img loading="${i < 3 ? 'eager' : 'lazy'}" decoding="async" src="${p.photos[0]}" alt="${esc(p.name)}">` : '<span class="ph">E</span>'}${p.soldout ? '<span class="so">Tugagan</span>' : ''}</div>
    <div class="br">${esc(n.brand || 'Million Parfums')}</div><h3>${esc(n.title)}</h3>
    <div class="vp"><b>${fmt(v ? v.price : minPrice(p))}</b> $</div>${plain ? '' : decRows(p)}</div>`;
};
function renderHome() {
  const news = products.filter((p) => !p.soldout).slice(0, 10);
  $('#news').hidden = !news.length;
  $('#newsN').textContent = news.length ? `01—${String(news.length).padStart(2, '0')}` : '';
  $('#newsSub').textContent = `${new Date().getFullYear()}-yil kolleksiyamizga qo'shilgan eng sara aromatlar`;
  $('#strip').innerHTML = news.map(vitCard).join('');
  $('#hN').textContent = products.length; $('#hY').textContent = new Date().getFullYear() - 1997;
  const cnt = {}; products.forEach((p) => { const b = brandOf(p); if (b) cnt[b] = (cnt[b] || 0) + 1; });
  const bl = Object.entries(cnt).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 14);
  $('#brSec').hidden = !bl.length; $('#brN').textContent = bl.length ? Object.keys(cnt).length : '';
  $('#brs').innerHTML = bl.map(([b, c]) => `<button class="bch" data-brand="${esc(b)}"><i>${esc(initial(b))}</i><span>${esc(b)}</span><em>${c}</em></button>`).join('');
  const rl = rv.map(byId).filter(Boolean).slice(0, 10);
  $('#rvSec').hidden = !rl.length;
  $('#rvs').innerHTML = rl.map((p) => `<button class="rvc" data-id="${p.id}"><span class="rim">${p.photos[0] ? `<img src="${p.photos[0]}" alt="">` : ''}</span><b>${esc(splitName(p).title)}</b></button>`).join('');
  renderTops(); renderCats(); edgeAll();
}
function renderGrid() {
  const list = filtered();
  $('#grid').innerHTML = list.map((p, i) => cardHtml(p, i, false)).join('');
  edgeAll();
  $('#empty').hidden = list.length > 0;
  if (!list.length) $('#empty').innerHTML = gender === 'fav' ? "Sevimlilar bo'sh<small>Yurakcha tugmasini bosib atirlarni saqlang</small>" : products.length ? "Hech narsa topilmadi<small>Boshqa nom yozib ko'ring yoki filtrni tozalang</small>" : "Katalog tez orada to'ldiriladi<small>Yangi atirlar kanalimizdan avtomatik qo'shiladi</small>";
  $('#total').textContent = products.length ? `${list.length} ta atir` : '';
  $('#sortTx').textContent = SORTS.find((x) => x[0] === sortBy)?.[1] || 'Saralash';
  const fc = fCount(), fb = $('#fcount'); fb.hidden = !fc; fb.textContent = fc;
  [...$('#tchips').children].forEach((x) => x.classList.toggle('on', x.dataset.c === cat));
  [...$('#chips').children].forEach((x) => x.classList.toggle('on', x.dataset.new ? flt.fresh : x.dataset.g === (gender === 'fav' ? 'fav-none' : gender)));
  const chips = [];
  if (gender === 'fav') chips.push(['fav', '♥ Sevimlilar']);
  if (flt.fresh) chips.push(['fresh', '✨ Yangi atirlar']);
  if (collection) chips.push(['coll', `${collection} top`]);
  [...flt.brands].forEach((b) => chips.push(['brand:' + b, b]));
  [...flt.fams].forEach((b) => chips.push(['fam:' + b, b]));
  if (flt.min || flt.max) chips.push(['price', `${flt.min ? fmt(flt.min) : '0'} – ${flt.max ? fmt(flt.max) : '∞'}`]);
  if (flt.decant) chips.push(['decant', TYPES[flt.decant].short + ' bor']);
  if (flt.avail) chips.push(['avail', 'Mavjudlar']);
  $('#actchips').innerHTML = chips.map(([k, t]) => `<button data-rmf="${esc(k)}">${esc(t)} ✕</button>`).join('');
}
/* ko'rinishlar: bosh sahifa / katalog / sevimlilar */
function show(v, o = {}) {
  if (o.reset) { cat = ''; collection = ''; query = ''; gender = ''; flt.brands.clear(); flt.fams.clear(); flt.fresh = false; flt.min = flt.max = 0; flt.decant = ''; flt.avail = false; $('#cq').value = ''; $('#cqx').hidden = true; }
  if (o.cat != null) cat = o.cat;
  if (o.gender != null) gender = o.gender;
  if (o.query != null) { query = o.query; $('#cq').value = query; $('#cqx').hidden = !query; }
  if (o.coll != null) collection = o.coll;
  view = v; $('#topbar').hidden = v === 'home'; document.body.classList.toggle('onhome', v === 'home');
  $('#vHome').hidden = v !== 'home'; $('#vCat').hidden = v === 'home';
  if (v !== 'home') renderGrid(); else renderHome();
  setNav(v === 'home' ? 'home' : gender === 'fav' ? 'fav' : 'catalog');
  window.scrollTo({ top: 0 });
  if (o.focus) setTimeout(() => $('#cq').focus(), 60);
}
const toggleFav = (id) => { fav.has(id) ? fav.delete(id) : fav.add(id); saveFav(); buzz(); updateBadge(); document.querySelectorAll(`[data-fav="${id}"]`).forEach((b) => b.classList.toggle('on', fav.has(id))); if (gender === 'fav' && view !== 'home') renderGrid(); };
document.addEventListener('click', (e) => {
  const f = e.target.closest('[data-fav]'); if (f) { e.stopPropagation(); toggleFav(+f.dataset.fav); return; }
  const co = e.target.closest('[data-coll]'); if (co) { show('cat', { reset: true, coll: co.dataset.coll }); return; }
  const bc = e.target.closest('[data-brand]'); if (bc) { buzz(); show('cat', { reset: true }); flt.brands.add(bc.dataset.brand); renderGrid(); return; }
  const ct = e.target.closest('[data-cat]'); if (ct) { buzz(); show('cat', { reset: true, cat: ct.dataset.cat }); return; }
  const gt = e.target.closest('[data-goto]'); if (gt) { buzz(); show('cat', { reset: true }); return; }
  const rm = e.target.closest('[data-rmf]'); if (rm) { const k = rm.dataset.rmf; if (k === 'coll') collection = ''; else if (k === 'fresh') flt.fresh = false; else if (k === 'fav') gender = ''; else if (k.startsWith('brand:')) flt.brands.delete(k.slice(6)); else if (k.startsWith('fam:')) flt.fams.delete(k.slice(4)); else if (k === 'price') { flt.min = 0; flt.max = 0; } else if (k === 'decant') flt.decant = ''; else if (k === 'avail') flt.avail = false; renderGrid(); return; }
  const c = e.target.closest('.card[data-id],.rvc[data-id]'); if (c) { buzz(); openProduct(+c.dataset.id); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const c = e.target.closest?.('.card[data-id]'); if (c) openProduct(+c.dataset.id); } });
$('#chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.new) flt.fresh = !flt.fresh; else gender = b.dataset.g; buzz(); renderGrid(); setNav('catalog'); });
$('#topHome').onclick = () => { buzz(); show('home'); };
$('#tchips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c; buzz(); renderGrid(); });
$('#cq').addEventListener('input', (e) => { query = e.target.value; $('#cqx').hidden = !query; renderGrid(); });
$('#cqx').onclick = () => { $('#cq').value = ''; query = ''; $('#cqx').hidden = true; renderGrid(); $('#cq').focus(); };
$('#hq').addEventListener('focus', (e) => { e.target.blur(); show('cat', { reset: true, focus: true }); });
$('#topFav').onclick = () => { buzz(); show('cat', { reset: true, gender: 'fav' }); };
$('#topCart').onclick = () => openCart();
$('#aiCard').onclick = () => openAI();
$('#sortBtn').onclick = () => { sortBy = SORTS[(SORTS.findIndex((x) => x[0] === sortBy) + 1) % SORTS.length][0]; buzz(); renderGrid(); };

/* brendlar ro'yxati */
$('#brandBtn').onclick = () => {
  const el = $('#brands'), cnt = {};
  products.forEach((p) => { const b = brandOf(p); if (b) cnt[b] = (cnt[b] || 0) + 1; });
  const names = Object.keys(cnt).sort((a, b) => a.localeCompare(b));
  el.innerHTML = `${head('Brendlar')}<div class="brlist">${names.length ? names.map((b) => `<button data-b="${esc(b)}" class="${flt.brands.has(b) ? 'on' : ''}"><span>${esc(b)}</span><em>${cnt[b]}</em></button>`).join('') : '<p class="empty">Brendlar hali kiritilmagan</p>'}</div>`;
  el.onclick = (e) => { if (e.target.closest('[data-close]')) return close(); const b = e.target.closest('[data-b]'); if (b) { const n = b.dataset.b; flt.brands.has(n) ? flt.brands.delete(n) : flt.brands.add(n); b.classList.toggle('on', flt.brands.has(n)); buzz(); renderGrid(); } };
  open('brands');
};
/* filtr oynasi */
$('#filterBtn').onclick = () => {
  const el = $('#filter'), brands = [...new Set(products.map(brandOf).filter(Boolean))].sort(), fams = [...new Set(products.map(famOf).filter(Boolean))].sort();
  const draw = () => {
    el.innerHTML = `${head('Filtr')}<div class="fbody">
      <div class="lbl">Saralash</div><div class="fchips">${[['new', 'Yangilari avval'], ['cheap', 'Arzonroq avval'], ['exp', 'Qimmatroq avval'], ['name', "Nomi bo'yicha"]].map(([k, t]) => `<button data-s="${k}" class="${sortBy === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="lbl">Narx ($)</div><div class="frange"><input id="fmin" type="number" inputmode="numeric" placeholder="dan" value="${flt.min || ''}"><span>—</span><input id="fmax" type="number" inputmode="numeric" placeholder="gacha" value="${flt.max || ''}"></div>
      <div class="lbl">Turi</div><div class="fchips"><button data-d="" class="${!flt.decant ? 'on' : ''}">Hammasi</button><button data-d="raspiv" class="${flt.decant === 'raspiv' ? 'on' : ''}">${tIcon('raspiv')}Raspiv bor</button><button data-d="razliv" class="${flt.decant === 'razliv' ? 'on' : ''}">${tIcon('razliv')}Razliv bor</button></div>
      <div class="lbl">Yig'ma</div><div class="fchips"><button data-c="" class="${!collection ? 'on' : ''}">Hammasi</button>${['2026', '2025'].map((y) => `<button data-c="${y}" class="${collection === y ? 'on' : ''}">${y} top</button>`).join('')}</div>
      ${fams.length ? `<div class="lbl">Hid oilasi</div><div class="fchips">${fams.map((b) => `<button data-f="${esc(b)}" class="${flt.fams.has(b) ? 'on' : ''}">${esc(b)}</button>`).join('')}</div>` : ''}
      ${brands.length ? `<div class="lbl">Brend</div><div class="fchips">${brands.map((b) => `<button data-b="${esc(b)}" class="${flt.brands.has(b) ? 'on' : ''}">${esc(b)}</button>`).join('')}</div>` : ''}
      <label class="ftg"><input type="checkbox" id="fav2" ${flt.avail ? 'checked' : ''}><span>Faqat mavjud atirlar</span></label>
    </div>
    <div class="bar"><button class="btn ghost" id="fclr">Tozalash</button><button class="btn" id="fok" style="flex:1">Natijani ko'rish (${filtered().length})</button></div>`;
  };
  draw();
  el.onclick = (e) => {
    const t = e.target;
    if (t.closest('[data-close]') || t.closest('#fok')) return close();
    const s = t.closest('[data-s]'); if (s) { sortBy = s.dataset.s; draw(); renderGrid(); return; }
    const d = t.closest('[data-d]'); if (d) { flt.decant = d.dataset.d; draw(); renderGrid(); return; }
    const c = t.closest('[data-c]'); if (c) { collection = c.dataset.c; draw(); renderGrid(); return; }
    const fm = t.closest('[data-f]'); if (fm) { const n = fm.dataset.f; flt.fams.has(n) ? flt.fams.delete(n) : flt.fams.add(n); draw(); renderGrid(); return; }
    const b = t.closest('[data-b]'); if (b) { const n = b.dataset.b; flt.brands.has(n) ? flt.brands.delete(n) : flt.brands.add(n); draw(); renderGrid(); return; }
    if (t.closest('#fclr')) { flt.brands.clear(); flt.fams.clear(); flt.min = flt.max = 0; flt.decant = ''; flt.avail = false; collection = ''; sortBy = 'new'; draw(); renderGrid(); }
  };
  el.oninput = (e) => {
    if (e.target.id === 'fmin') flt.min = Math.max(0, +e.target.value || 0);
    if (e.target.id === 'fmax') flt.max = Math.max(0, +e.target.value || 0);
    renderGrid(); const ok = $('#fok', el); if (ok) ok.textContent = `Natijani ko'rish (${filtered().length})`;
  };
  el.onchange = (e) => { if (e.target.id === 'fav2') { flt.avail = e.target.checked; renderGrid(); const ok = $('#fok', el); if (ok) ok.textContent = `Natijani ko'rish (${filtered().length})`; } };
  open('filter');
};

/* ---------- product detail ---------- */

const HRS = { 1: '2–3', 2: '3–5', 3: '5–7', 4: '7–10', 5: '10+' };
const dots = (n) => `<i class="dt">${[1, 2, 3, 4, 5].map((x) => `<u class="${x <= n ? 'f' : ''}"></u>`).join('')}</i>`;
function infoBlock(p) {
  const m = p.meta || {}, rows = [];
  if (m.longevity) rows.push([IC.clock, 'Barqarorlik', `<b>${esc(m.longevity.label || '')}${m.longevity.level ? ' · ' + (HRS[m.longevity.level] || '') + ' soat' : ''}</b>${m.longevity.level ? dots(m.longevity.level) : ''}`]);
  if (m.sillage) rows.push([IC.wind, 'Shleyf', `<b>${esc(m.sillage.label || '')}</b>${m.sillage.level ? dots(m.sillage.level) : ''}`]);
  if (m.country) rows.push([IC.globe, 'Davlat', `<b>${m.flag ? m.flag + ' ' : ''}${esc(m.country)}</b>`]);
  if (m.year) rows.push([IC.cal, 'Chiqarilgan yili', `<b>${esc(m.year)}</b>`]);
  if (m.family) rows.push([IC.leaf, 'Hid oilasi', `<b>${esc(m.family)}</b>`]);
  const lvl = m.notes ? `<div class="lbl">Notalar</div><div class="notes">${[['top', 'Yuqori nota', 'Birinchi taassurot'], ['heart', 'Yurak nota', 'Asosiy xarakter'], ['base', 'Asosiy nota', 'Qolgan iz']].filter(([k]) => m.notes[k]?.length).map(([k, n, s]) => `<div class="nt n-${k}"><div class="nl"><b>${n}</b><small>${s}</small></div><div class="nc">${m.notes[k].map((x) => `<span>${esc(x)}</span>`).join('')}</div></div>`).join('')}</div>` : '';
  return (rows.length ? `<div class="lbl">Hid haqida</div><div class="facts">${rows.map(([ic, k, v]) => `<div><span class="fi">${ic}</span><span class="fk">${k}</span><span class="fv">${v}</span></div>`).join('')}</div>` : '') + lvl;
}
const similar = (p) => {
  const m = p.meta || {}, nt = (x) => [...(x.meta?.notes?.top || []), ...(x.meta?.notes?.heart || []), ...(x.meta?.notes?.base || [])].map((z) => z.toLowerCase());
  const mine = new Set(nt(p));
  return products.filter((o) => o.id !== p.id && !o.soldout).map((o) => {
    let sc = 0; const om = o.meta || {};
    if (m.family && om.family && m.family.toLowerCase() === om.family.toLowerCase()) sc += 3;
    nt(o).forEach((z) => { if (mine.has(z)) sc += 1; });
    if (o.gender === p.gender) sc += 1; if (brandOf(o) && brandOf(o) === brandOf(p)) sc += 1;
    return [sc, o];
  }).filter((x) => x[0] >= 3).sort((a, b) => b[0] - a[0]).slice(0, 8).map((x) => x[1]);
};
function openProduct(id) {
  const p = byId(id); if (!p) return;
  const types = [...new Set(p.variants.map((v) => v.type))];
  const st = { type: types[0], ml: null, qty: 1 };
  const mls = () => p.variants.filter((v) => v.type === st.type);
  st.ml = mls()[0].ml;
  const cur = () => mls().find((v) => (v.ml ?? 0) === (st.ml ?? 0)) || mls()[0];
  const el = $('#detail');
  const many = p.photos.length > 1;
  const gal = p.photos.length ? `
    <div class="gal"><div class="rail">${p.photos.map((u, i) => { const vi = (p.videos || []).findIndex((v) => v.poster === u); return `<div><img src="${u}" data-z="${i}" alt="">${vi >= 0 ? `<button class="play" data-play="${vi}" aria-label="Videoni ko'rish"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg></button><span class="vb">VIDEO</span>` : ''}</div>`; }).join('')}</div>
      ${many ? `<span class="ct">${IC.img.replace('<svg', '<svg style="width:13px;height:13px"')}<span id="gi">1</span>/${p.photos.length}</span>` : ''}<button class="zm" data-zoom aria-label="Kattalashtirish">${IC.zoom.replace('<svg', '<svg style="width:18px;height:18px"')}</button></div>
    ${many ? `<div class="dots">${p.photos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><div class="thumbs">${p.photos.map((u, i) => `<img data-i="${i}" class="${i ? '' : 'on'}" src="${u}" alt="">`).join('')}</div>` : ''}` : '';
  const long = (p.description || '').length > 150, n0 = splitName(p);
  let sim = similar(p);
  if (sim.length < 3) sim = products.filter((o) => o.id !== p.id && !o.soldout && o.gender === p.gender).slice(0, 8);
  const link = `https://t.me/${cfg.bot || 'millionparfumsbot'}?start=p${p.id}`;
  const cn = cart.reduce((a, c) => a + c.qty, 0);
  el.innerHTML = `<div class="fl-head"><button class="rb l" data-close aria-label="Orqaga">${IC.down}</button><button class="rb r2" data-sfav aria-label="Sevimli"><span class="hh ${fav.has(p.id) ? 'on' : ''}">${IC.heart}</span></button><button class="rb r1" data-cartgo aria-label="Savat">${IC.bag}<i id="pcn" ${cn ? '' : 'hidden'}>${cn}</i></button></div>
    ${p.photos.length ? `<div class="phero">${gal}</div>` : ''}
    <div class="psheet">
      <span class="eb">${esc(n0.brand || 'Million Parfums')}</span>
      <h1>${esc(n0.title)}</h1>
      <div class="pls">${n0.conc ? `<span>${esc(n0.conc)}</span>` : ''}${GENDER[p.gender] ? `<span>${GENDER[p.gender]} uchun</span>` : ''}${p.meta?.year ? `<span>${esc(p.meta.year)}</span>` : ''}${p.meta?.country ? `<span>${esc(p.meta.country)}</span>` : ''}</div>
      <div class="pp"><div><small id="pfrom"></small><b id="pbig"></b></div>${p.soldout ? '<span class="sold-b">Hozircha tugagan</span>' : p.stock != null && p.stock > 0 && p.stock <= 5 ? `<span class="stk">${p.stock} dona qoldi</span>` : ''}</div>
      <div class="lbl" id="segLbl">Turini tanlang</div><div class="seg" id="seg"></div>
      <div class="lbl" id="mlLbl">Hajmni tanlang</div><div class="ml" id="ml"></div><p class="avn">Mavjudlik va yakuniy narx buyurtmada aniqlanadi</p>
      <button class="act ai" data-aisum><span class="ai-i">${IC.spark}</span><span class="at"><b>AI xulosasi</b><small id="aiS">Bu atir sizga mosmi? Qisqa tahlil oling</small></span>${IC.arrow}</button>
      <button class="act gift" data-gift><span class="ai-i">${IC.gift}</span><span class="at"><b>Sovg'a haqida ishora qilish</b><small>Iforni yaqin insoningizga yuboring</small></span>${IC.tg}</button>
      ${p.link ? `<a class="act" href="${p.link}" data-ext><span class="ai-i">${IC.tg}</span><span class="at"><b>Kanaldagi asl post</b><small>@${esc(cfg.channel || '')}</small></span>${IC.arrow}</a>` : ''}
      ${p.description ? `<div class="lbl">Tavsif</div><div class="desc ${long ? 'long' : 'open'}" id="desc">${esc(p.description)}</div>${long ? '<button class="more" id="more">Batafsil ▾</button>' : ''}` : ''}
      ${infoBlock(p)}
      ${p.seasons ? `<div class="lbl">Qaysi faslga mos?</div><div class="seas">${[['spring', '🍃', 'Bahor'], ['summer', '☀️', 'Yoz'], ['autumn', '🍂', 'Kuz'], ['winter', '❄️', 'Qish'], ['day', '🌤', 'Kunduz'], ['night', '🌙', 'Kechqurun']].filter(([k]) => (p.seasons[k] || 0) > 0).map(([k, ic, n]) => `<div><span>${ic} ${n}</span><i>${[1, 2, 3, 4, 5].map((x) => `<u class="${x <= (p.seasons[k] || 0) ? 'f' : ''}"></u>`).join('')}</i></div>`).join('')}</div>` : ''}
      ${sim.length ? `<div class="lbl">Yana ko'rib chiqing</div><div class="strip sim">${sim.map((o, i) => vitCard(o, i, true)).join('')}</div>` : ''}
      <div style="height:96px"></div>
    </div>
    <div class="pbar"><button class="pb" id="add" ${p.soldout ? 'disabled' : ''}><b id="tp"></b><i></i><span id="addTx">${p.soldout ? 'TUGAGAN' : "SAVATGA QO'SHISH"}</span></button><button class="pgo" data-cartgo hidden aria-label="Savat">${IC.arrow}</button></div>`;
  const draw = () => {
    $('#seg', el).innerHTML = types.map((t) => {
      const vs = p.variants.filter((v) => v.type === t), from = Math.min(...vs.map((v) => v.price));
      const sizes = vs.filter((v) => v.ml).map((v) => `${v.ml} ${U(v)}`).join(' · ');
      return `<button data-t="${t}" class="${t === st.type ? 'on' : ''}"><span class="rd"></span><span class="ti">${tIcon(t)}</span><span class="t">${TYPES[t].name}<span>${esc(TYPES[t].hint)}${sizes ? ' · ' + sizes : ''}</span></span><em>${fmt(from)}<small>dan</small></em></button>`;
    }).join('');
    $('#segLbl', el).hidden = $('#seg', el).hidden = types.length < 2;
    const hasMl = mls().some((v) => v.ml);
    $('#mlLbl', el).hidden = $('#ml', el).hidden = !hasMl;
    $('#ml', el).innerHTML = mls().filter((v) => v.ml).map((v) => `<button data-ml="${v.ml}" class="${v.ml === st.ml ? 'on' : ''}">${v.ml} ${U(v)}<small>${fmt(v.price)}</small></button>`).join('');
    const v = cur();
    $('#pbig', el).textContent = fmt(v.price) + " $"; $('#pfrom', el).textContent = `${TYPES[v.type].short}${v.ml ? ' · ' + v.ml + ' ' + U(v) : ''}`;
    $('#tp', el).textContent = fmt(v.price * st.qty) + " $";
  };
  el.onclick = (e) => {
    const t = e.target;
    if (t.closest('[data-close]')) return close();
    if (t.closest('[data-sfav]')) { toggleFav(p.id); el.querySelector('.hh').classList.toggle('on', fav.has(p.id)); return; }
    if (t.closest('[data-cartgo]')) { close(); openCart(); return; }
    if (t.closest('[data-gift]')) { const u = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent((I18N.lang === 'ru' ? '🎁 Мне понравился этот аромат: ' : '🎁 Menga shu ifor yoqdi: ') + p.name + ' — Million Parfums')}`; tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); return; }
    if (t.closest('[data-aisum]')) { aiSummary(p, $('#aiS', el)); return; }
    if (t.closest('[data-share]')) {
      const link = `https://t.me/${cfg.bot || 'millionparfumsbot'}?start=p${p.id}`;
      const u = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(p.name + ' — Million Parfums')}`;
      tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); return;
    }
    const ext = t.closest('[data-ext]'); if (ext) { e.preventDefault(); tg?.openTelegramLink ? tg.openTelegramLink(ext.href) : window.open(ext.href); return; }
    const pl = t.closest('[data-play]');
    if (pl) {
      const v = p.videos[+pl.dataset.play];
      if (v.playable) { const slide = pl.parentElement; slide.innerHTML = `<video src="${v.src}" poster="${v.poster}" controls autoplay playsinline style="width:100%;height:100%;object-fit:contain;background:#fff"></video>`; }
      else { toast('Video kanalda ochiladi'); if (p.link) { tg?.openTelegramLink ? tg.openTelegramLink(p.link) : window.open(p.link); } }
      return;
    }
    const sc = !t.closest('[data-fav]') && t.closest('.sim .vc[data-id]'); if (sc) { e.stopPropagation(); close(); openProduct(+sc.dataset.id); return; }
    const z = t.closest('[data-z]'); if (z) return openLb(p.photos, +z.dataset.z);
    if (t.closest('[data-zoom]')) { const r = $('.rail', el); return openLb(p.photos, Math.round(r.scrollLeft / r.clientWidth)); }
    if (t.closest('#more')) { $('#desc', el).classList.add('open'); t.closest('#more').remove(); return; }
    const bt = t.closest('[data-t]'); if (bt) { st.type = bt.dataset.t; st.ml = mls()[0].ml; buzz(); return draw(); }
    const bm = t.closest('[data-ml]'); if (bm) { st.ml = +bm.dataset.ml; buzz(); return draw(); }
    const bq = t.closest('[data-q]'); if (bq) { st.qty = Math.min(50, Math.max(1, st.qty + +bq.dataset.q)); buzz(); return draw(); }
    const th = t.closest('.thumbs img'); if (th) { const r = $('.rail', el); r.scrollTo({ left: r.clientWidth * +th.dataset.i, behavior: 'smooth' }); return; }
    if (t.closest('#add')) {
      const v = cur(), k = cart.find((c) => c.pid === p.id && c.type === v.type && (c.ml ?? 0) === (v.ml ?? 0));
      k ? (k.qty = Math.min(50, k.qty + st.qty)) : cart.push({ pid: p.id, type: v.type, ml: v.ml, qty: st.qty });
      saveCart(); updateBadge(true); buzz('medium'); toast("Savatga qo'shildi ✓");
      $('#addTx', el).textContent = "✓ YANA QO'SHISH"; $('.pgo', el).hidden = false; { const pc = $('#pcn', el); pc.textContent = cart.reduce((a, c) => a + c.qty, 0); pc.hidden = false; } el.querySelector('.pbar').classList.add('added');
    }
  };
  const rail = $('.rail', el);
  rail?.addEventListener('scroll', () => {
    const i = Math.round(rail.scrollLeft / rail.clientWidth);
    const gi = $('#gi', el); if (gi) gi.textContent = i + 1;
    el.querySelectorAll('.dots i').forEach((x, j) => x.classList.toggle('on', j === i));
    el.querySelectorAll('.thumbs img').forEach((x, j) => x.classList.toggle('on', j === i));
  }, { passive: true });
  draw(); el.scrollTop = 0; open('detail');
  edgeAll();
  rv = [p.id, ...rv.filter((x) => x !== p.id)].slice(0, 12); try { localStorage.setItem('rv', JSON.stringify(rv)); } catch {}
}
function edgeBg(img) {
  try {
    if (!img.naturalWidth || img.dataset.e) return; img.dataset.e = 1;
    const host = img.closest('.phero, .va, .im, .hx-ring'); if (!host) return;
    const N = 24, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(img, 0, 0, N, N);
    const d = x.getImageData(0, 0, N, N).data; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (i > 1 && i < N - 2 && j > 1 && j < N - 2) continue; const k = (i * N + j) * 4; if (d[k + 3] < 200) continue; r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; }
    if (n > 20) { host.style.setProperty('--ebg', `rgb(${r / n | 0},${g / n | 0},${b / n | 0})`); host.classList.add('eb'); }
  } catch {}
}
const edgeAll = () => document.querySelectorAll('.im img, .va img, .phero img, .hx-ring img').forEach((im) => { if (im.complete) edgeBg(im); });
document.addEventListener('load', (e) => { const im = e.target; if (im.tagName === 'IMG' && im.closest('.im, .va, .phero, .hx-ring')) edgeBg(im); }, true);
const aiCache = {};
async function aiSummary(p, box) {
  if (aiCache[p.id]) { box.textContent = aiCache[p.id]; box.classList.add('full'); return; }
  box.textContent = 'Tahlil qilinmoqda…';
  try {
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: `"${p.name}" atiri haqida 3 ta qisqa gapda xulosa ber: hid xarakteri, kimga va qaysi fasl/vaqtga mos. Boshqa atirlarni tavsiya qilma.` }], lang: I18N.lang }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error);
    aiCache[p.id] = (j.reply || '').replace(/IDS:.*$/im, '').trim(); box.textContent = aiCache[p.id]; box.classList.add('full');
  } catch (e) { box.textContent = e.message || "Hozir javob bera olmadi, keyinroq urinib ko'ring"; }
}

/* ---------- cart ---------- */
const lineData = (c) => { const p = byId(c.pid); const v = p?.variants.find((x) => x.type === c.type && (x.ml ?? 0) === (c.ml ?? 0)); return p && v && !p.soldout ? { p, v } : null; };
function openCart() {
  cart = cart.filter(lineData); saveCart();
  const el = $('#cart');
  const payOpts = () => [['cash', '💵', 'Naqd pul', 'Qabul qilganda', cfg.pay_cash !== false], ['click', '🔵', 'Click', "Onlayn to'lov", !!cfg.pay_click], ['payme', '🟦', 'Payme', "Onlayn to'lov", !!cfg.pay_payme], ['card', '💳', 'Karta', "O'tkazma", !!cfg.pay_card]].filter((x) => x[4]);
  const st = { delivery: 'delivery', payment: (payOpts()[0] || ['cash'])[0], promo: null, promoCode: '', address: profile()?.address || '', comment: '', name: profile()?.name || '', phone: profile()?.phone || '' };
  const sub = () => cart.reduce((a, c) => a + lineData(c).v.price * c.qty, 0);
  const disc = () => Math.min(st.promo?.discount || 0, sub());
  const fee = () => (st.delivery === 'pickup' ? 0 : cfg.free_from > 0 && sub() - disc() >= cfg.free_from ? 0 : cfg.delivery_fee || 0);
  const total = () => sub() - disc() + fee();
  const canPickup = () => cfg.pickup !== false;
  const draw = () => {
    if (!cart.length) { el.innerHTML = `${head('Savat')}<div class="done"><h2>Savat bo'sh</h2><p>Katalogdan o'zingizga mos atirni tanlang</p><button class="btn" data-close style="margin-top:22px">Katalogga qaytish</button></div>`; return; }
    const count = cart.reduce((a, c) => a + c.qty, 0), pr = profile();
    const left = cfg.free_from > 0 && st.delivery === 'delivery' ? cfg.free_from - (sub() - disc()) : 0;
    const minBad = cfg.min_order > 0 && sub() < cfg.min_order;
    el.innerHTML = `${head('Savat')}
      ${cart.map((c, i) => { const { p, v } = lineData(c); return `<div class="line"><img src="${p.photos[0] || ''}" alt=""><div class="i"><b>${esc(p.name)}</b><small class="tl"><span class="ti2">${tIcon(v.type)}</span>${TYPES[v.type].name}${v.ml ? ' · ' + v.ml + ' ' + U(v) : ''}</small><div class="p">${fmt(v.price * c.qty)} $</div></div>
        <div><div class="qty"><button data-i="${i}" data-d="-1">−</button><span>${c.qty}</span><button data-i="${i}" data-d="1">+</button></div><button class="rm" data-rm="${i}">O'chirish</button></div></div>`; }).join('')}
      ${left > 0 ? `<div class="free"><span>🚚 Bepul yetkazish uchun yana <b>${fmt(left)} $</b></span><i><u style="width:${Math.min(100, Math.round(((sub() - disc()) / cfg.free_from) * 100))}%"></u></i></div>` : (cfg.free_from > 0 && st.delivery === 'delivery' ? '<div class="free ok">🎉 Yetkazib berish bepul!</div>' : '')}
      <div class="sec2"><div class="lbl">Qanday olasiz?</div><div class="tg2">
        <button data-dl="delivery" class="${st.delivery === 'delivery' ? 'on' : ''}"><b>🚚 Yetkazib berish</b><span>${cfg.delivery_fee ? fmt(cfg.delivery_fee) + " $" : 'Bepul'}</span></button>
        ${canPickup() ? `<button data-dl="pickup" class="${st.delivery === 'pickup' ? 'on' : ''}"><b>🏪 Olib ketish</b><span>Bepul</span></button>` : ''}</div>
        ${st.delivery === 'pickup' && cfg.address ? `<p class="note">📍 ${esc(cfg.address)}${cfg.hours ? '<br>🕒 ' + esc(cfg.hours) : ''}</p>` : ''}
        <div class="lbl">To'lov usuli</div><div class="tg2">
        ${payOpts().map(([k, ic, n, h]) => `<button data-pay="${k}" class="${st.payment === k ? 'on' : ''}"><b>${ic} ${n}</b><span>${h}</span></button>`).join('')}</div>
        ${st.payment === 'card' ? '<p class="note">Buyurtmadan keyin karta raqami ko\'rsatiladi. To\'lov chekini adminga yuborasiz.</p>' : ['click', 'payme'].includes(st.payment) ? '<p class="note">Buyurtmadan keyin to\'lov havolasi ochiladi.</p>' : ''}
        <div class="lbl">Promokod</div><div class="promo"><input id="pc" placeholder="Kodni kiriting" value="${esc(st.promoCode)}" autocapitalize="characters"><button id="pa" type="button">${st.promo ? 'Olib tashlash' : "Qo'llash"}</button></div>
        <div class="err ${st.promo ? 'ok' : ''}" id="pe">${st.promo ? '✓ Promokod qo\'llandi: ' + esc(st.promo.label) : ''}</div></div>
      <div class="sum"><div><span>Mahsulotlar (${count} ta)</span><span>${fmt(sub())} $</span></div>
        ${disc() ? `<div class="gr"><span>Chegirma</span><span>−${fmt(disc())} $</span></div>` : ''}
        <div><span>Yetkazib berish</span><span>${st.delivery === 'pickup' ? 'Olib ketish' : fee() ? fmt(fee()) + " $" : 'Bepul'}</span></div>
        <div class="t"><span>Jami</span><b>${fmt(total())} $</b></div></div>
      ${minBad ? `<p class="note bad">Minimal buyurtma: ${fmt(cfg.min_order)} $</p>` : ''}
      <form class="f" id="form"><h3>Buyurtmachi</h3>
        <label>Ism<input name="name" required maxlength="80" autocomplete="name" placeholder="Ism familiya" value="${esc(st.name)}"></label>
        <label>Telefon<input name="phone" type="tel" inputmode="tel" required autocomplete="tel" placeholder="+998 90 123 45 67" value="${esc(st.phone ? maskPhone(st.phone) : '')}"></label>
        ${st.delivery === 'delivery' ? `<label class="pinl"><span>${IC.pin}Manzil</span><textarea name="address" rows="2" placeholder="Shahar, tuman, ko'cha, uy">${esc(st.address)}</textarea></label>` : ''}
        <label>Izoh<input name="comment" maxlength="300" placeholder="Ixtiyoriy" value="${esc(st.comment)}"></label><div style="height:100px"></div></form>
      <div class="bar"><div class="tot"><small>Jami</small><b>${fmt(total())} $</b></div><button class="btn big" id="send" form="form" ${minBad ? 'disabled' : ''}>${registered() ? '✓ Buyurtma berish' : "Ro'yxatdan o'tish"}</button></div>`;
  };
  redrawCart = () => { draw(); };
  const keep = () => { const f = $('#form', el); if (!f) return; if (f.elements.name) { st.name = f.elements.name.value; st.phone = f.elements.phone.value; } if (f.elements.address) st.address = f.elements.address.value; st.comment = f.elements.comment?.value || ''; st.promoCode = $('#pc', el)?.value || st.promoCode; };
  const reprice = async () => { // promokod summaga bog'liq: qayta tekshiramiz
    if (!st.promo) return;
    try { const r = await fetch('/api/promo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: st.promo.code, subtotal: sub() }) }); const j = await r.json(); if (r.ok) st.promo = { ...st.promo, discount: j.discount, label: j.label }; else st.promo = null; } catch {}
  };
  el.onclick = async (e) => {
    const t = e.target;
    if (t.closest('[data-close]')) return close();
    const d = t.closest('[data-d]'); if (d) { keep(); const c = cart[+d.dataset.i]; c.qty = Math.min(50, Math.max(1, c.qty + +d.dataset.d)); saveCart(); buzz(); await reprice(); draw(); return; }
    const r = t.closest('[data-rm]'); if (r) { keep(); cart.splice(+r.dataset.rm, 1); saveCart(); await reprice(); draw(); return; }
    const dl = t.closest('[data-dl]'); if (dl) { keep(); st.delivery = dl.dataset.dl; buzz(); draw(); return; }
    const pay = t.closest('[data-pay]'); if (pay) { keep(); st.payment = pay.dataset.pay; buzz(); draw(); return; }
    if (t.closest('#pa')) {
      keep();
      if (st.promo) { st.promo = null; st.promoCode = ''; draw(); return; }
      const code = ($('#pc', el).value || '').trim(); if (!code) return;
      try {
        const rr = await fetch('/api/promo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, subtotal: sub() }) }); const j = await rr.json();
        if (!rr.ok) { draw(); $('#pe', el).textContent = j.error; $('#pe', el).style.color = '#b3402f'; return; }
        st.promo = { code: code.toUpperCase(), discount: j.discount, label: j.label }; st.promoCode = code.toUpperCase(); buzz(); draw();
      } catch { toast('Internet bilan muammo'); }
    }
    const pu = t.closest('[data-payurl]'); if (pu) { const u = pu.dataset.payurl; tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'); return; }
    const cp = t.closest('[data-copy]'); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); toast('Nusxalandi ✓'); } catch { toast(cp.dataset.copy); } }
  };
  el.addEventListener('input', (e) => { if (e.target.name === 'phone') e.target.value = maskPhone(e.target.value); });
  el.onsubmit = async (e) => {
    e.preventDefault();
    if (!registered()) { keep(); return openReg(() => redrawCart?.()); }
    keep();
    if (st.name.trim().length < 2) { toast('Ismingizni kiriting'); return; }
    if (String(st.phone).replace(/\D/g, '').length < 9) { toast("Telefon raqamni to'liq kiriting"); return; }
    if (st.delivery === 'delivery' && st.address.trim().length < 5) { toast('Yetkazib berish manzilini kiriting'); $('#form textarea', el)?.focus(); return; }
    const btn = $('#send'); btn.disabled = true; btn.textContent = 'Yuborilmoqda…';
    try {
      const r = await fetch('/api/order', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: tg?.initData || '', name: st.name.trim(), phone: st.phone, address: st.address, comment: st.comment, delivery: st.delivery, payment: st.payment, promo: st.promo?.code || '', items: cart }) });
      const j = await r.json();
      if (r.status === 403 && j.code === 'register') { me.profile = null; btn.disabled = false; btn.textContent = "Ro'yxatdan o'tish"; return openReg(() => redrawCart?.()); }
      if (!r.ok) throw new Error(j.error || 'Xatolik');
      cart = []; saveCart(); loadMe();
      el.innerHTML = `<div class="done"><div class="ok"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><h2>Buyurtma qabul qilindi!</h2><p>№${j.id} · <b>${fmt(j.total)} $</b></p>
        ${j.card ? `<div class="paybox"><small>To'lov uchun karta</small><b>${esc(j.card.number)}</b>${j.card.owner ? `<span>${esc(j.card.owner)}</span>` : ''}<button class="btn ghost" data-copy="${esc(j.card.number.replace(/\s/g, ''))}" style="height:40px;margin-top:10px">Raqamni nusxalash</button><p style="margin-top:10px;font-size:12px">To'lagach, chekni adminga yuboring: ${cfg.contact ? '@' + esc(cfg.contact) : esc(cfg.phone || '')}</p></div>` : ''}
        ${j.payUrl ? `<button class="btn" data-payurl="${esc(j.payUrl)}" style="width:100%;margin-top:16px">${st.payment === 'click' ? 'Click' : 'Payme'} orqali to'lash</button>` : ''}
        ${j.pickup ? `<div class="paybox"><small>Olib ketish manzili</small><b style="font-size:15px">${esc(j.pickup)}</b></div>` : ''}
        <div class="steps">① Admin buyurtmani tasdiqlaydi<br>② Holatini Telegramda yozamiz<br>③ ${j.pickup !== '' && st.delivery === 'pickup' ? 'Tayyor bo\'lgach olib ketasiz 🏪' : 'Yetkazib beramiz 🚚'}</div><button class="btn" data-close style="margin-top:26px">Katalogga qaytish</button></div>`;
      try { tg?.HapticFeedback?.notificationOccurred('success'); } catch {}
    } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = 'Buyurtma berish'; }
  };
  draw(); el.scrollTop = 0; open('cart');
}

/* ---------- AI maslahatchi ---------- */
const chatHist = [];
function openAI() {
  const el = $('#ai');
  if (!el.dataset.init) {
    el.dataset.init = 1;
    el.innerHTML = `${head('✨ AI maslahatchi')}
      <div class="chat" id="chat"><div class="msg a">Assalomu alaykum! Men Million Parfums maslahatchisiman. Qanday atir qidiryapsiz? Yozing yoki tanlang:</div>
      <div class="sugg">${['Erkaklar uchun kuchli hid', 'Ayollar uchun shirin', 'Yozga yengil atir', "Sovg'a uchun"].map((s) => `<button>${s}</button>`).join('')}</div></div>
      <form class="chatbar" id="cf"><input id="ci" placeholder="Savolingizni yozing…" autocomplete="off"><button aria-label="Yuborish">${IC.send}</button></form>`;
    el.onclick = (e) => { if (e.target.closest('[data-close]')) close(); const s = e.target.closest('.sugg button'); if (s) ask(s.textContent); const r = e.target.closest('.rec'); if (r) openProduct(+r.dataset.id); };
    $('#cf').onsubmit = (e) => { e.preventDefault(); const v = $('#ci').value.trim(); if (v) { $('#ci').value = ''; ask(v); } };
  }
  open('ai');
}
async function ask(text) {
  const box = $('#chat'); $('.sugg')?.remove();
  box.insertAdjacentHTML('beforeend', `<div class="msg u">${esc(text)}</div><div class="msg a typing" id="ty">Yozmoqda…</div>`);
  $('#ai').scrollTop = 1e6;
  chatHist.push({ role: 'user', content: text });
  try {
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: chatHist, lang: I18N.lang }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error);
    chatHist.push({ role: 'assistant', content: j.reply });
    const recs = (j.ids || []).map(byId).filter(Boolean);
    $('#ty').outerHTML = `<div class="msg a">${esc(j.reply)}</div>` + (recs.length ? `<div class="recs">${recs.map((p) => `<button class="rec" data-id="${p.id}"><img src="${p.photos[0] || ''}" alt=""><b>${esc(p.name)}</b><small>${fmt(minPrice(p))} dan</small></button>`).join('')}</div>` : '');
  } catch (e) { $('#ty').outerHTML = `<div class="msg a">${esc(e.message || "Xatolik, qayta urinib ko'ring")}</div>`; }
  $('#ai').scrollTop = 1e6;
}

/* ---------- ro'yxatdan o'tish ---------- */
const maskPhone = (v) => {
  let d = String(v).replace(/\D/g, ''); if (d.startsWith('998')) d = d.slice(3);
  d = d.slice(0, 9);
  const p = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return '+998' + (p.length ? ' ' + p.join(' ') : '');
};
function openReg(done) {
  const el = $('#reg'), pr = profile();
  el.innerHTML = `${head(pr ? 'Ma\'lumotlarim' : 'Ro\'yxatdan o\'tish')}
    <div class="reg-h up"><div class="reg-ic"><span class="lg" style="--m:url(/brand/emblem-green.png)"></span></div><h2>${pr ? 'Ma\'lumotlarni yangilash' : 'Xush kelibsiz!'}</h2><p>${pr ? 'Ism, telefon va manzilingizni o\'zgartiring.' : 'Buyurtma berish uchun bir marta ro\'yxatdan o\'ting. Bu 20 soniya oladi.'}</p></div>
    ${pr ? '' : '<div class="perks up" style="animation-delay:.1s"><div><b>📦</b>Buyurtma holati Telegramda</div><div><b>⚡</b>Keyingi safar tezroq</div><div><b>🧾</b>Buyurtmalar tarixi</div></div>'}
    <form class="f up" id="rf" style="animation-delay:.18s" novalidate>
      <label>Ismingiz<input name="name" required maxlength="80" autocomplete="name" placeholder="Ism familiya" value="${esc(pr?.name || tg?.initDataUnsafe?.user?.first_name || '')}"></label>
      <label>Telefon raqam<input name="phone" type="tel" inputmode="tel" required autocomplete="tel" placeholder="+998 90 123 45 67" value="${esc(pr?.phone ? maskPhone(pr.phone) : '')}"></label>
      <label>Manzil (ixtiyoriy)<textarea name="address" rows="2" placeholder="Yetkazib berish manzili">${esc(pr?.address || '')}</textarea></label>
      <div class="err" id="re"></div>
      <button class="btn" style="width:100%" id="rs">${pr ? 'Saqlash' : 'Ro\'yxatdan o\'tish'}</button>
      <p style="text-align:center;font-size:11px;color:var(--mut);margin:14px 0 0;line-height:1.5">Ma'lumotlaringiz faqat buyurtmani yetkazish uchun ishlatiladi.</p>
    </form>`;
  el.onclick = (e) => { if (e.target.closest('[data-close]')) close(); };
  const form = $('#rf', el), ph = form.elements.phone;
  ph.addEventListener('input', () => { ph.value = maskPhone(ph.value); });
  if (!ph.value) ph.value = '+998 ';
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(form), btn = $('#rs', el), err = $('#re', el); err.textContent = '';
    btn.disabled = true; btn.textContent = 'Saqlanmoqda…';
    try {
      const r = await fetch('/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: tg?.initData || '', name: f.get('name'), phone: f.get('phone'), address: f.get('address') }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Xatolik');
      me.profile = j.profile; localProf = j.profile; try { localStorage.setItem('profile', JSON.stringify(j.profile)); } catch {}
      try { tg?.HapticFeedback?.notificationOccurred('success'); } catch {}
      close(); toast(pr ? 'Saqlandi ✓' : "Ro'yxatdan o'tdingiz ✓"); done?.();
    } catch (er) { err.textContent = er.message; btn.disabled = false; btn.textContent = pr ? 'Saqlash' : "Ro'yxatdan o'tish"; }
  };
  el.scrollTop = 0; open('reg');
}

/* ---------- profil ---------- */
async function loadMe() {
  if (!tg?.initData) return;
  try { const r = await fetch('/api/me', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: tg.initData }) }); const j = await r.json(); if (j.tg) me = j; } catch {}
}
const fdate = (s) => { const d = new Date(s * 1000), z = (n) => String(n).padStart(2, '0'); return `${z(d.getDate())}.${z(d.getMonth() + 1)}.${d.getFullYear()} · ${z(d.getHours())}:${z(d.getMinutes())}`; };
const ST = { new: ['Kutilmoqda', 0], confirmed: ['Tasdiqlandi', 1], shipping: ["Yo'lda", 2], delivered: ['Yetib bordi', 3], canceled: ['Bekor qilindi', -1] };
const STEPS = ['Qabul', 'Tasdiq', "Yo'lda", 'Yetdi'];
const THEME_SW = { auto: ['#0d0c0a', '#e7e1d2', '#f0601f'], noir: ['#0d0c0a', '#f0601f', '#f2ecdd'], sut: ['#e7e1d2', '#15120e', '#f26a2e'], forest: ['#ece6da', '#16352a', '#d8c9a3'] };
const themeCard = () => {
  const c = window.Theme?.config?.() || {}; if (c.allow === false) return '';
  const cur = window.Theme.choice(), names = ['auto', 'noir', 'sut', 'forest'].concat(c.custom ? ['custom'] : []);
  const sws = (n) => (n === 'custom' ? [c.custom.bg, c.custom.ink, c.custom.acc] : THEME_SW[n]).map((x) => `<i style="background:${x}"></i>`).join('');
  return `<div class="pf-sec"><div class="lbl">Ko'rinish</div><div class="themes">${names.map((n) => `<button data-th="${n}" class="${cur === n ? 'on' : ''}"><b>${window.Theme.names[n]}</b><span class="sw">${sws(n)}</span></button>`).join('')}</div></div>`;
};
function renderProfile() {
  const el = $('#profile'), pr = profile(), t = me.tg || {};
  const name = pr?.name || t.first_name || 'Mehmon';
  const orders = me.orders || [];
  const spent = orders.filter((o) => o.status !== 'canceled').reduce((a, o) => a + o.total, 0);
  const active = orders.filter((o) => ['new', 'confirmed', 'shipping'].includes(o.status)).length;
  const ordHtml = orders.map((o) => {
    const [label, idx] = ST[o.status] || ['', 0];
    const items = o.items.map((i) => `${esc(i.name)} · ${TYPES[i.type]?.name || ''}${i.ml ? ' ' + i.ml + (i.unit === 'g' ? 'gr' : 'ml') : ''} × ${i.qty}`).join('<br>');
    return `<div class="ord up"><div class="ord-h"><b>Buyurtma #${o.id}</b><span>${fdate(o.created_at)}</span></div>
      <div class="it">${items}</div>
      ${idx >= 0 ? `<div class="step">${STEPS.map((s, k) => `<i class="${k <= idx ? 'd' : ''}">${s}</i>`).join('')}</div>` : ''}
      <div class="ord-f"><span class="bdg ${idx < 0 ? 'bad' : ''}">${label}</span>${o.status !== 'canceled' ? `<span class="bdg ${o.paid ? '' : 'wait'}">${o.paid ? "💰 To'langan" : "To'lov kutilmoqda"}</span>` : ''}<b>${fmt(o.total)} $</b></div>
      <div class="ord-a"><button data-re="${o.id}">🔁 Qayta buyurtma</button>${o.status === 'new' ? `<button data-cx="${o.id}" class="dng">Bekor qilish</button>` : ''}</div></div>`;
  }).join('');
  el.innerHTML = `${head('Profil')}
    <div class="pf-top"><span class="lg pf-emb" style="--m:url(/brand/emblem-white.png)"></span><div class="av">${t.photo ? `<img src="${esc(t.photo)}" alt="">` : esc(name[0].toUpperCase())}</div><h2>${esc(name)}</h2><div class="sub">${t.username ? '@' + esc(t.username) : pr ? esc(pr.phone) : 'Ro\'yxatdan o\'tmagan'}</div><span class="chip">${pr ? 'Million mijozi' : 'Mehmon'}</span></div>
    ${pr ? `<div class="stats up"><div><b>${orders.length}</b><span>Buyurtmalar</span></div><div><b>${active}</b><span>Faol</span></div><div><b>${spent >= 1e6 ? (spent / 1e6).toFixed(1) + ' mln' : fmt(spent)}</b><span>Xarid, $</span></div></div>
    <div class="pf-sec"><div class="lbl">Ma'lumotlarim</div><div class="info up" style="animation-delay:.1s"><div>${IC.user}<span><small>Ism</small>${esc(pr.name)}</span></div><div>${IC.phone}<span><small>Telefon</small>${esc(pr.phone)}</span></div><div>${IC.pin}<span><small>Manzil</small>${esc(pr.address || 'Kiritilmagan')}</span></div></div>
      <button class="btn ghost" style="width:100%;margin-top:12px" data-edit>Tahrirlash</button></div>
    <div class="pf-sec"><div class="lbl">Buyurtmalarim</div>${tg?.initData ? (ordHtml || '<p style="color:var(--mut);font-size:13px;text-align:center;padding:14px 0">Hali buyurtma yo\'q. Katalogdan atir tanlang 🤎</p>') : '<p style="color:var(--mut);font-size:13px">Buyurtmalar tarixi faqat Telegram ichida ko\'rinadi.</p>'}</div>`
    : `<div class="cta-card up"><h3>Ro'yxatdan o'ting</h3><p>Buyurtma berish va buyurtma holatini kuzatish uchun ro'yxatdan o'tish kerak. Bu bir daqiqa ham olmaydi.</p><button class="btn" data-edit style="width:100%">Ro'yxatdan o'tish</button></div>`}
    ${themeCard()}
    <div class="pf-sec" style="padding-bottom:40px"><div class="lbl">Aloqa</div><div class="links"><button data-ai>${IC.leaf}AI maslahatchi</button><button data-favs>${IC.heart}Sevimlilarim (${fav.size})</button>${cfg.contact ? `<a href="https://t.me/${esc(cfg.contact)}" data-ext>${IC.tg}@${esc(cfg.contact)}</a>` : `<a href="tel:${esc((cfg.phone || '').replace(/[^\d+]/g, ''))}">${IC.phone}${esc(cfg.phone || '')}</a>`}${cfg.channel ? `<a href="https://t.me/${esc(cfg.channel)}" data-ext>${IC.tg}Telegram kanalimiz</a>` : ''}</div></div>`;
  el.onclick = (e) => {
    if (e.target.closest('[data-close]')) return close();
    const th = e.target.closest('[data-th]'); if (th) { buzz(); window.Theme.set(th.dataset.th); return; }
    if (e.target.closest('[data-edit]')) return openReg(() => renderProfile());
    const re = e.target.closest('[data-re]');
    if (re) { const o = me.orders.find((x) => x.id === +re.dataset.re); let n = 0; for (const i of o?.items || []) { const p = byId(i.pid); if (p && !p.soldout && p.variants.some((v) => v.type === i.type && (v.ml ?? 0) === (i.ml ?? 0))) { const k = cart.find((c) => c.pid === i.pid && c.type === i.type && (c.ml ?? 0) === (i.ml ?? 0)); k ? (k.qty += i.qty) : cart.push({ pid: i.pid, type: i.type, ml: i.ml, qty: i.qty }); n++; } } saveCart(); updateBadge(true); toast(n ? 'Savatga qo\'shildi ✓' : 'Bu mahsulotlar hozir mavjud emas'); if (n) { close(); openCart(); } return; }
    const cx = e.target.closest('[data-cx]');
    if (cx) { if (!confirm(I18N.t('Buyurtma bekor qilinsinmi?'))) return; (async () => { try { const r = await fetch('/api/order/cancel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: tg?.initData || '', id: +cx.dataset.cx }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); toast('Buyurtma bekor qilindi'); await loadMe(); renderProfile(); } catch (er) { toast(er.message); } })(); return; }
    if (e.target.closest('[data-favs]')) { close(); show('cat', { reset: true, gender: 'fav' }); return; }
    if (e.target.closest('[data-ai]')) { close(); openAI(); return; }
    const x = e.target.closest('[data-ext]'); if (x) { e.preventDefault(); tg?.openTelegramLink ? tg.openTelegramLink(x.href) : window.open(x.href); }
  };
}
async function openProfile() {
  renderProfile(); $('#profile').scrollTop = 0; open('profile');
  await loadMe(); if ($('#profile').classList.contains('open') && stack.at(-1) === 'profile') renderProfile();
}

/* ---------- pastki menyu ---------- */
const setNav = (k) => document.querySelectorAll('#nav [data-nav]').forEach((b) => b.classList.toggle('on', b.dataset.nav === k));
$('#nav').addEventListener('click', (e) => {
  const b = e.target.closest('[data-nav]'); if (!b) return; buzz();
  const k = b.dataset.nav;
  if (k === 'home') show('home');
  else if (k === 'catalog') show('cat', { reset: true });
  else if (k === 'fav') show('cat', { reset: true, gender: 'fav' });
  else if (k === 'cart') openCart();
  else if (k === 'profile') openProfile();
});

/* ---------- kirish animatsiyasi ---------- */
function splash() {
  const el = $('#splash'); let seen = false;
  try { seen = !!sessionStorage.getItem('sp'); } catch {}
  if (seen || matchMedia('(prefers-reduced-motion:reduce)').matches) { el.remove(); document.body.classList.add('ready'); return; }
  document.body.classList.add('splash-on');
  let ended = false;
  const end = () => { if (ended) return; ended = true; try { sessionStorage.setItem('sp', '1'); } catch {} el.classList.add('out'); document.body.classList.remove('splash-on'); document.body.classList.add('ready'); setTimeout(() => el.remove(), 900); };
  setTimeout(end, 2700); el.onclick = end;
}
function reveal() {}


/* ---------- mavzu (qora / sut / o'rmon / avto) ---------- */
function syncThemeBtn() {
  const b = $('#themeBtn'); if (!b || !window.Theme) return;
  const c = window.Theme.config(), dark = ['noir'].includes(window.Theme.current());
  b.hidden = c.allow === false;
  b.innerHTML = dark ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg>';
}
$('#themeBtn').onclick = () => { buzz(); window.Theme.toggle(); toast(`Rejim: ${window.Theme.names[window.Theme.current()]}`); };
document.addEventListener('themechange', () => { syncThemeBtn(); if ($('#profile').classList.contains('open')) renderProfile(); });
syncThemeBtn();

/* ---------- bosh banner: eng mashhur atir ---------- */
// oq fonli rasmning atrofidagi bo'sh joyni qirqadi (boshqa fonli rasmlarga ta'sir qilmaydi)
function trimWhite(img, cb) {
  try {
    const W = 520, k = W / Math.max(img.naturalWidth, 1), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, w, h);
    const d = cx.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 20 && (d[i] < 232 || d[i + 1] < 232 || d[i + 2] < 232)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 <= x0 || y1 <= y0 || (x1 - x0) > w * 0.97 && (y1 - y0) > h * 0.97) return cb(null);
    const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.06); x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + pad); y1 = Math.min(h, y1 + pad);
    const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0; o.getContext('2d').drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    cb(o.toDataURL('image/jpeg', 0.92));
  } catch { cb(null); }
}
function fillHero() {
  const hp = byId(cfg.hero_pid) || products.find((p) => p.photos[0]);
  const img = $('#hxImg'); if (!img) return;
  img.onload = () => { img.hidden = false; $('#hxPic').classList.add('on'); };
  img.src = '/hero/hero.png';
  if (hp) { const n = splitName(hp); $('#hxName').textContent = (n.brand ? n.brand + ' · ' : '') + n.title; $('#hxPic').onclick = () => { buzz(); openProduct(hp.id); }; }
}

/* ---------- til (uz / ru) ---------- */
const syncLang = () => document.querySelectorAll('#langBtn,#langTop').forEach((b) => { b.textContent = I18N.lang === 'ru' ? 'UZ' : 'RU'; });
const pushLang = () => { if (tg?.initData) fetch('/api/lang', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: tg.initData, lang: I18N.lang }) }).catch(() => {}); };
document.querySelectorAll('#langBtn,#langTop').forEach((b) => { b.onclick = () => { buzz(); I18N.set(I18N.lang === 'ru' ? 'uz' : 'ru'); syncLang(); pushLang(); }; });
syncLang(); if (I18N.lang === 'ru') pushLang();

/* ---------- boot ---------- */
splash();
(async () => {
  $('#grid').innerHTML = '<div class="skel"></div>'.repeat(4);
  try {
    [cfg, products] = await Promise.all([fetch('/api/config').then((r) => r.json()), fetch('/api/products').then((r) => r.json()), loadMe()]).then((r) => [r[0], r[1]]);
  } catch { toast('Internet bilan muammo'); }
  if (cfg.theme && window.Theme) window.Theme.setConfig(cfg.theme);
  const ph = (cfg.phone || '').replace(/[^\d+]/g, '');
  if (cfg.contact) { const cb = $('#callBtn'); cb.href = 'https://t.me/' + cfg.contact; cb.setAttribute('data-ext', ''); $('#phoneTx').textContent = '@' + cfg.contact; } else if (cfg.phone) { $('#callBtn').href = 'tel:' + ph; $('#phoneTx').textContent = cfg.phone; } else { $('#callBtn').hidden = true; }
  if (cfg.channel) $('#chBtn').href = 'https://t.me/' + cfg.channel; else $('#chBtn').hidden = true;
  $('#chBtn').onclick = (e) => { if (tg?.openTelegramLink) { e.preventDefault(); tg.openTelegramLink($('#chBtn').href); } };
  updateBadge(); renderHome(); renderGrid(); show('home'); fillHero();
  const qs = new URLSearchParams(location.search); if (qs.get('p')) openProduct(+qs.get('p')); else if (qs.get('ai')) openAI();
})();
