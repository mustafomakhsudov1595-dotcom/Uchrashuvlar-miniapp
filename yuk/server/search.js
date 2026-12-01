// Botga erkin matn bilan qidiruv: "Buxoro eron", "Toshkent - Moskva tent", "из Ташкента в Москву", "Tehran Bukhara truck" ...
// Yo'nalish qoida bo'yicha ajratiladi; topilmasa (yoki boshqa til bo'lsa) sun'iy intellekt (aiQuery) yordam beradi.
import { findCity, findCountry, key } from './geo.js';
import { truckOf } from './parser.js';

// Qidiruvga aralashmaydigan xizmat so'zlari va ularning vazifasi
const AFTER_FROM = new Set(['dan', 'den', 'дан', 'tan', 'ten']);          // "Buxoro dan"
const AFTER_TO = new Set(['ga', 'ka', 'qa', 'gacha', 'га', 'ка', 'қа', 'гача']); // "Eron ga"
const BEFORE_FROM = new Set(['из', 'от', 'from', 'iz', 'ot']);
const BEFORE_TO = new Set(['в', 'на', 'до', 'to', 'v', 'do']);
const NOISE = new Set(['yuk', 'yuklar', 'transport', 'mashina', 'mashinalar', 'bor', 'kerak', 'topib', 'ber', 'bering', 'qidir', 'izla', 'izlash', 'elon', 'e\'lon', 'va', 'груз', 'грузы', 'машина', 'нужен', 'найти', 'найди', 'cargo', 'load', 'truck', 'find', 'search', 'need', 'the', 'a', 'tent', 'ref', 'fura', 'tonna', 'tonn', 'ton', 'tons', 'тонна', 'тонн', 'bu', 'ni', 'da', 'ham', 'bir', 'men', 'iltimos']);
const KIND_TRANSPORT = /^(transport|mashina|mashinalar|машина|truck|fura|фура)$/iu;
const KIND_CARGO = /^(yuk|yuklar|груз|грузы|cargo|load)$/iu;

const norm = (s) => String(s || '').toLowerCase().replace(/[ʻʼ’`´‘]/g, "'");

// Bitta so'zni (yoki ikki so'zni) joyga aylantiradi: shahar, davlat yoki erkin matn
export function resolvePlace(word, opts) {
  const city = findCity(word, opts);
  if (city) return { type: 'city', name: city.name, country: city.country };
  const country = findCountry(word, opts);
  if (country) return { type: 'country', name: country };
  return null;
}

export function parseQuery(text) {
  const raw = String(text || '').trim().slice(0, 200);
  const tokens = raw.split(/[\s,;:→>=\-–—]+/u).map((w) => w.replace(/^[#"«(]+|[")»?!.]+$/gu, '')).filter(Boolean);
  const places = []; const rest = [];
  let kind = null;
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i], low = norm(w);
    if (KIND_TRANSPORT.test(w)) kind = kind || 'transport'; else if (KIND_CARGO.test(w)) kind = kind || 'cargo';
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
  if (place.type === 'country') {
    const v = variants(place.name); args.push(...v);
    return `(${v.map(() => `l.${side}_country LIKE ?`).join(' OR ')})`;
  }
  args.push(`%${place.name}%`);
  return `(l.${side}_city LIKE ?)`;
}

// Bazadan e'lon qidiradi. Natija: { items, mode } — mode: exact | reverse | from | to | any | text | none
export function searchListings(db, q, limit = 6) {
  const base = `SELECT l.*, u.name AS owner_name, u.phone AS owner_phone FROM listings l JOIN users u ON u.id = l.owner_id WHERE l.status = 'active'`;
  const order = ` ORDER BY (l.kind = 'cargo') DESC, l.id DESC LIMIT ${limit}`;
  const run = (conds, args, extra = {}) => {
    const w = [...conds];
    const a = [...args];
    if (q.kind || extra.kind) { w.push('l.kind = ?'); a.push(q.kind || extra.kind); }
    if (q.truck && !extra.noTruck) { w.push('l.truck_type = ?'); a.push(q.truck); }
    return db.prepare(base + (w.length ? ` AND ${w.join(' AND ')}` : '') + order).all(...a);
  };
  const one = (place, side) => { const a = []; return [cond(place, side, a), a]; };

  if (q.from && q.to) {
    for (const [mode, f, t] of [['exact', q.from, q.to], ['reverse', q.to, q.from]]) {
      const a = []; const c = [cond(f, 'from', a), cond(t, 'to', a)];
      const items = run(c, a); if (items.length) return { items, mode };
    }
    for (const [mode, place, side] of [['from', q.from, 'from'], ['to', q.to, 'to']]) {
      const [c, a] = one(place, side); const items = run([c], a); if (items.length) return { items, mode };
    }
    return { items: [], mode: 'none' };
  }
  const single = q.from ? [q.from, 'from', 'from'] : q.to ? [q.to, 'to', 'to'] : q.any ? [q.any, 'any', 'any'] : null;
  if (single) {
    const [place, side, mode] = single;
    let c, a;
    if (side === 'any') { a = []; c = `(${cond(place, 'from', a)} OR ${cond(place, 'to', a)})`; } else [c, a] = one(place, side);
    let items = run([c], a);
    if (!items.length && q.truck) items = run([c], a, { noTruck: true });
    return { items, mode: items.length ? mode : 'none' };
  }
  // yo'nalish yo'q: matn bo'yicha (masalan "un", "mebel", "22 tonna tent")
  const words = q.rest.slice(0, 3);
  if (words.length || q.truck) {
    const c = [], a = [];
    for (const w of words) { c.push('(l.description LIKE ? OR l.title LIKE ? OR l.from_city LIKE ? OR l.to_city LIKE ?)'); a.push(...Array(4).fill(`%${w}%`)); }
    const items = run(c, a);
    return { items, mode: items.length ? 'text' : 'none' };
  }
  return { items: [], mode: 'none' };
}

// ---- javobni tayyorlash (Telegram HTML) ----
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function agoText(iso, now = Date.now()) {
  const s = (now - new Date(String(iso).replace(' ', 'T') + (String(iso).includes('Z') ? '' : 'Z')).getTime()) / 1000;
  if (s < 120) return 'hozir';
  if (s < 3600) return `${Math.floor(s / 60)} daqiqa oldin`;
  if (s < 86400) return `${Math.floor(s / 3600)} soat oldin`;
  return `${Math.floor(s / 86400)} kun oldin`;
}
export const placeLabel = (p) => (p ? p.name : '…');

export function formatItem(l, i, showContact) {
  const noRoute = l.from_city === '—' && l.to_city === '—';
  const countries = l.from_country !== '—' && l.to_country !== '—' && l.from_country !== l.to_country ? ` <i>(${esc(l.from_country)} → ${esc(l.to_country)})</i>` : '';
  const head = noRoute ? `📝 <b>${esc((l.description || '').replace(/\s+/g, ' ').slice(0, 90))}</b>` : `<b>${esc(l.from_city)} → ${esc(l.to_city)}</b>${countries}`;
  const meta = [l.weight && `${l.weight} t`, l.truck_type, l.distance_km && `📏 ${Number(l.distance_km).toLocaleString('ru')} km`, `🕒 ${agoText(l.created_at)}`].filter(Boolean).join(' · ');
  const contact = showContact ? (l.contact || l.owner_phone) : null;
  const src = l.source === 'group' && l.source_title ? `\n    👥 ${esc(l.source_title)}` : '';
  return `${i + 1}. ${l.kind === 'cargo' ? '📦' : '🚚'} ${head}\n    ${esc(meta)}${contact ? `\n    📞 ${esc(contact)}` : ''}${src}`;
}
