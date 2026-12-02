// Botga erkin matn bilan qidiruv: "Buxoro eron", "Toshkent - Moskva tent", "из Ташкента в Москву", "Tehran Bukhara truck" ...
// Yo'nalish qoida bo'yicha ajratiladi; topilmasa (yoki boshqa til bo'lsa) sun'iy intellekt (aiQuery) yordam beradi.
import { findCity, findCountry, findRegion, key, countryFlag } from './geo.js';
import { truckOf } from './parser.js';
import { kindSql } from './kinds.js';

// Qidiruvga aralashmaydigan xizmat so'zlari va ularning vazifasi
const AFTER_FROM = new Set(['dan', 'den', 'дан', 'tan', 'ten']);          // "Buxoro dan"
const AFTER_TO = new Set(['ga', 'ka', 'qa', 'gacha', 'га', 'ка', 'қа', 'гача']); // "Eron ga"
const BEFORE_FROM = new Set(['из', 'от', 'from', 'iz', 'ot']);
const BEFORE_TO = new Set(['в', 'на', 'до', 'to', 'v', 'do']);
const NOISE = new Set(['tumani', 'tuman', 'rayon', 'район', 'viloyati', 'viloyat', 'область', 'oblast', 'region', 'district', 'prisep', 'prisepi', 'pritsep', 'pricep', 'прицеп', 'полуприцеп', 'trailer', 'treyler', 'tirkama', 'yuk', 'yuklar', 'transport', 'mashina', 'mashinalar', 'bor', 'kerak', 'topib', 'ber', 'bering', 'qidir', 'izla', 'izlash', 'elon', 'e\'lon', 'va', 'груз', 'грузы', 'машина', 'нужен', 'найти', 'найди', 'cargo', 'load', 'truck', 'find', 'search', 'need', 'the', 'a', 'tent', 'ref', 'fura', 'tonna', 'tonn', 'ton', 'tons', 'тонна', 'тонн', 'bu', 'ni', 'da', 'ham', 'bir', 'men', 'iltimos']);
const KIND_TRANSPORT = /^(transport|mashina|mashinalar|машина|truck|fura|фура)$/iu;
const KIND_TRAILER = /^(prisep|prisepi|pritsep|pricep|прицеп|полуприцеп|trailer|treyler|tirkama)$/iu;
const KIND_CARGO = /^(yuk|yuklar|груз|грузы|cargo|load)$/iu;

const norm = (s) => String(s || '').toLowerCase().replace(/[ʻʼ’`´‘]/g, "'");

// Bitta so'zni (yoki ikki so'zni) joyga aylantiradi: shahar, davlat yoki erkin matn
export function resolvePlace(word, opts) {
  const region = findRegion(word);
  if (region) return { type: 'region', name: region.name, cities: region.cities };
  const city = findCity(word, opts);
  if (city) return { type: 'city', name: city.name, country: city.country };
  const country = findCountry(word, opts);
  if (country) return { type: 'country', name: country };
  return null;
}

export function parseQuery(text) {
  const raw = String(text || '').trim().slice(0, 200);
  const tokens = raw.split(/[\s,;:→>=\-–—]+/u).map((w) => w.replace(/^[#"«(]+|[")»?!.]+$/gu, '')).filter(Boolean)
    .map((w, _, a) => (a.length > 1 && /^(uz|уз|o'?z|ўз)$/iu.test(w) ? 'uzb' : w)); // "uz buxoro" = O'zbekiston → Buxoro
  const places = []; const rest = [];
  let kind = null;
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i], low = norm(w);
    if (KIND_TRAILER.test(w)) kind = kind || 'trailer'; else if (KIND_TRANSPORT.test(w)) kind = kind || 'transport'; else if (KIND_CARGO.test(w)) kind = kind || 'cargo';
    if (AFTER_FROM.has(low) || AFTER_TO.has(low) || BEFORE_FROM.has(low) || BEFORE_TO.has(low) || NOISE.has(low)) continue;
    // ikki so'zli nomlar: "Bandar Abbos", "Sankt Peterburg", "Buyuk Britaniya"
    const two = i + 1 < tokens.length ? resolvePlace(`${w} ${tokens[i + 1]}`, { exact: true }) : null;
    const hit = two || resolvePlace(w);
    if (hit) {
      const used = two ? 2 : 1;
      const prev = norm(tokens[i - 1]), next = norm(tokens[i + used]);
      const role = AFTER_FROM.has(next) || BEFORE_FROM.has(prev) ? 'from' : AFTER_TO.has(next) || BEFORE_TO.has(prev) ? 'to' : null;
      places.push({ ...hit, role });
      i += used - 1;
    } else if (low.length >= 2 && !/^\d+[a-zа-я]*$/u.test(low)) rest.push(w); // "un" kabi 2 harfli yuk nomlari ham
  }
  // aniq belgilanmaganlari tartib bilan: birinchisi — qayerdan, ikkinchisi — qayerga
  const free = places.filter((p) => !p.role);
  const from = places.find((p) => p.role === 'from') || (free.length >= 2 || (free.length === 1 && places.some((p) => p.role === 'to')) ? free[0] : null);
  const to = places.find((p) => p.role === 'to') || (from && free.find((p) => p !== from)) || null;
  const any = !from && !to && free.length === 1 ? free[0] : null;
  return { from, to, any, kind, truck: truckOf(raw), rest, text: raw, found: places.length };
}

// AI javobidagi satrlarni (masalan "Mashhad", "Iran") joyga aylantiradi
export function placeFromText(s) {
  const t = String(s || '').trim().slice(0, 40);
  if (t.length < 2) return null;
  return resolvePlace(t) || { type: 'free', name: t };
}

const variants = (s) => [...new Set([s, s.replace(/'/g, 'ʻ'), s.replace(/'/g, '’')])];
function cond(place, side, args) {
  if (place.type === 'city') { args.push(place.name); return `(l.${side}_city = ? COLLATE NOCASE)`; }
  if (place.type === 'region') { // viloyat: ichidagi shahar/tumanlar yoki viloyat nomi yozilgan e'lonlar
    args.push(...place.cities, `%${place.name.replace(/ viloyati$/, '')}%`);
    return `(l.${side}_city COLLATE NOCASE IN (${place.cities.map(() => '?').join(',')}) OR l.${side}_city LIKE ?)`;
  }
  if (place.type === 'country') {
    const v = variants(place.name); args.push(...v);
    return `(${v.map(() => `l.${side}_country LIKE ?`).join(' OR ')})`;
  }
  args.push(`%${place.name}%`);
  return `(l.${side}_city LIKE ?)`;
}

// Bazadan e'lon qidiradi (sahifalab). Natija: { items, mode, total, today } — mode: exact | reverse | from | to | any | text | latest | none
// q.latest = true: yo'nalishsiz eng yangi e'lonlar ro'yxati (bot "Yuk topish" bo'limini ochganda)
export function searchListings(db, q, limit = 6, offset = 0) {
  const base = ` FROM listings l JOIN users u ON u.id = l.owner_id WHERE l.status = 'active'`;
  const order = q.kind ? 'l.id DESC' : "(l.kind = 'cargo') DESC, l.id DESC";
  const build = (conds, args, extra = {}) => {
    const w = [...conds], a = [...args];
    if (q.kind) w.push(kindSql(q.kind));
    if (q.truck && !extra.noTruck) { w.push('l.truck_type = ?'); a.push(q.truck); }
    return { where: w.length ? ` AND ${w.join(' AND ')}` : '', args: a };
  };
  const count = (bd) => db.prepare(`SELECT COUNT(*) AS n ${base}${bd.where}`).get(...bd.args).n;
  const result = (bd, mode) => {
    const total = count(bd);
    if (!total) return null;
    return {
      items: db.prepare(`SELECT l.*, u.name AS owner_name, u.phone AS owner_phone ${base}${bd.where} ORDER BY ${order} LIMIT ${Number(limit)} OFFSET ${Number(offset)}`).all(...bd.args),
      mode, total, today: db.prepare(`SELECT COUNT(*) AS n ${base}${bd.where} AND date(l.created_at) = date('now')`).get(...bd.args).n,
    };
  };
  const none = { items: [], mode: 'none', total: 0, today: 0 };
  const one = (place, side) => { const a = []; return [cond(place, side, a), a]; };

  if (q.from && q.to) { // faqat so'ralgan yo'nalish (teskari yoki faqat bir uchi bo'yicha begona e'lonlar aralashmaydi)
    const a = []; const c = [cond(q.from, 'from', a), cond(q.to, 'to', a)];
    // "uzb buxoro": davlatdan shaharga — shaharning o'zidan o'zigacha bo'lganlar chiqmaydi
    if (q.from.type === 'country' && q.to.type === 'city') { c.push('l.from_city != ? COLLATE NOCASE'); a.push(q.to.name); }
    if (q.from.type === 'city' && q.to.type === 'country') { c.push('l.to_city != ? COLLATE NOCASE'); a.push(q.from.name); }
    return result(build(c, a), 'exact') || none;
  }
  const single = q.from ? [q.from, 'from', 'from'] : q.to ? [q.to, 'to', 'to'] : q.any ? [q.any, 'any', 'any'] : null;
  if (single) {
    const [place, side, mode] = single;
    let c, a;
    if (side === 'any') { a = []; c = `(${cond(place, 'from', a)} OR ${cond(place, 'to', a)})`; } else [c, a] = one(place, side);
    return result(build([c], a), mode) || (q.truck && result(build([c], a, { noTruck: true }), mode)) || none;
  }
  // yo'nalish yo'q: matn bo'yicha (masalan "un", "mebel", "22 tonna tent")
  const words = (q.rest || []).slice(0, 3);
  if (words.length || (q.truck && !q.latest)) {
    const c = [], a = [];
    for (const w of words) { c.push('(l.description LIKE ? OR l.title LIKE ? OR l.from_city LIKE ? OR l.to_city LIKE ?)'); a.push(...Array(4).fill(`%${w}%`)); }
    return result(build(c, a), 'text') || none;
  }
  if (q.latest) return result(build([], []), 'latest') || none;
  return none;
}

// ---- javobni tayyorlash (Telegram HTML) ----
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const toMs = (iso) => new Date(String(iso).replace(' ', 'T') + (/[Zz]|[+-]\d\d:?\d\d$/.test(String(iso)) ? '' : 'Z')).getTime();
// "35 daqiqa oldin", "2 soat 15 daqiqa oldin", "3 kun 4 soat oldin" — aniq: nechi minut/soat bo'lgan
export function agoText(iso, now = Date.now()) {
  const s = Math.max(0, (now - toMs(iso)) / 1000);
  if (s < 60) return 'hozir';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} daqiqa oldin`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} soat${m % 60 ? ` ${m % 60} daqiqa` : ''} oldin`;
  const d = Math.floor(h / 24);
  return `${d} kun${h % 24 ? ` ${h % 24} soat` : ''} oldin`;
}
// Aniq vaqt (O'zbekiston vaqti, UTC+5): bugun bo'lsa "07:12", aks holda "01.12 07:12"
export function clockText(iso, now = Date.now()) {
  const t = new Date(toMs(iso) + 5 * 3600000), n = new Date(now + 5 * 3600000);
  const p = (x) => String(x).padStart(2, '0');
  const hm = `${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`;
  return t.getUTCDate() === n.getUTCDate() && t.getUTCMonth() === n.getUTCMonth() ? hm : `${p(t.getUTCDate())}.${p(t.getUTCMonth() + 1)} ${hm}`;
}
// Batafsil uchun: yuk qachon chiqqan va bot qachon qabul qilgan
export function whenLines(l, now = Date.now()) {
  const line = (icon, label, iso) => `${icon} ${label}: <b>${clockText(iso, now)}</b> · ${agoText(iso, now)}`;
  if (l.source === 'group') return [l.posted_at && line('📅', 'Guruhga yozilgan', l.posted_at), line('📥', 'Botga tushgan', l.created_at)].filter(Boolean).join('\n');
  return line('📅', "E'lon qilingan", l.created_at);
}
export const placeLabel = (p) => (p ? p.name : '…');

export function formatItem(l, i, showContact) {
  const noRoute = l.from_city === '—' && l.to_city === '—';
  const countries = l.from_country !== '—' && l.to_country !== '—' && l.from_country !== l.to_country ? ` <i>(${esc(l.from_country)} → ${esc(l.to_country)})</i>` : '';
  const head = noRoute ? `📝 <b>${esc((l.description || '').replace(/\s+/g, ' ').slice(0, 90))}</b>` : `<b>${esc(l.from_city)} → ${esc(l.to_city)}</b>${countries}`;
  const meta = [l.weight && `${l.weight} t`, l.truck_type, l.distance_km && `📏 ${Number(l.distance_km).toLocaleString('ru')} km`, `🕒 ${agoText(l.posted_at || l.created_at)}`].filter(Boolean).join(' · ');
  const contact = showContact ? (l.contact || l.owner_phone) : null;
  const src = l.source === 'group' && l.source_title ? `\n    👥 ${esc(l.source_title)}` : '';
  return `${i + 1}. ${l.kind === 'cargo' ? '📦' : l.is_trailer ? '🚛' : '🚚'} ${head}\n    ${esc(meta)}${contact ? `\n    📞 ${esc(contact)}` : ''}${src}`;
}

// ---- videodagi kartochka ko'rinishi: bayroqlar, vazn, mashina, yuk nomi, masofa va soat, narx, vaqt ----
const CURS = { UZS: (n) => `${n} so'm`, USD: (n) => `$${n}`, RUB: (n) => `${n} ₽` };
// Telefon raqam, @username va havolalar ko'rinmasin: faqat "Telefon raqam" tugmasi bosilgandan keyin ochiladi
export const maskContacts = (text) => String(text || '')
  .replace(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/\S+/gi, '••••')
  .replace(/@[A-Za-z0-9_]{4,}/g, '@••••')
  .replace(/\+?\d[\d\s().-]{6,}\d/g, (m) => (m.replace(/\D/g, '').length >= 7 ? '+••• •• •••••' : m));
export const fmtPrice = (l) => (l.price != null ? (CURS[l.currency] || CURS.UZS)(Number(l.price).toLocaleString('ru')) : null);
export const fmtWeight = (w) => (w == null ? null : w < 1 ? `${Math.round(w * 1000)} kg` : `${w} t`);
export function formatCard(l, i) {
  const noRoute = l.from_city === '—' && l.to_city === '—';
  const place = (city, country) => (city === '—' ? '—' : `${countryFlag(country)} ${esc(city)}`.trim());
  const head = noRoute ? `📝 ${esc(maskContacts((l.description || '').replace(/\s+/g, ' ')).slice(0, 80))}` : `${place(l.from_city, l.from_country)} → ${place(l.to_city, l.to_country)}`;
  const hours = l.distance_km ? ` · ${(l.distance_km / 58).toFixed(1)} soat` : '';
  const lines = [
    `<b>${i}. ${head}</b>`,
    l.source === 'group' ? `🔵 Telegram${l.source_title ? ` · ${esc(l.source_title)}` : ''}` : '📱 Ilova',
    fmtWeight(l.weight) && `⚖ ${fmtWeight(l.weight)}`,
    l.kind === 'transport' && l.is_trailer ? `🚛 Prisep${l.trailer_type ? `: ${esc(l.trailer_type)}` : ''}${l.trailer_capacity ? ` · ${l.trailer_capacity} t` : ''}` : l.truck_type && `🚚 ${esc(l.truck_type)}`,
    l.title && `📦 ${esc(l.title)}`,
    l.distance_km ? `📏 ${Number(l.distance_km).toLocaleString('ru')} km${hours}` : null,
    fmtPrice(l) && `💵 ${fmtPrice(l)}`,
    `🕒 ${agoText(l.posted_at || l.created_at)} · ${clockText(l.posted_at || l.created_at)}`,
  ].filter(Boolean);
  return lines.join('\n');
}
