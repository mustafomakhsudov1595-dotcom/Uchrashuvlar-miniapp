// Guruhdagi erkin matnli yuk/transport xabarini e'longa aylantiradi (ko'p tilli, qoida asosida).
// Qoidalar tushunmagan xabar uchun bot sun'iy intellektga (ai.js) murojaat qiladi.
// Maqsad: oddiy suhbatni e'lon deb adashmaslik, shuning uchun yo'nalish topilmasa null qaytaradi.
import { findCity, translit } from './geo.js';

const L = "[\\p{L}'’ʻ`]"; // istalgan yozuvdagi harf
const STOP = new Set(['tent', 'ref', 'fura', 'tonna', 'tonn', 'ton', 'tn', 'yuk', 'груз', 'тент', 'рефка', 'тонна', 'тонн', 'нужен', 'kerak', 'bor', 'narx', 'цена', 'srochno',
  'срочно', 'tel', 'тел', 'dan', 'ga', 'material', 'mahsulot', 'товар', 'kimyo', 'oziq', 'mebel', 'qop', 'cargo', 'load', 'truck', 'need', 'urgent', 'price', 'yük', 'lazım']);

const TRUCKS = [
  [/(?<![\p{L}])(kia\s*)?bongo(?![\p{L}])|бонго/iu, 'Kia Bongo'], [/(?<![\p{L}])sprinter(?![\p{L}])|спринтер/iu, 'Sprinter'],
  [/(?<![\p{L}])gazel(?![\p{L}])|газел/iu, 'Gazel'], [/(?<![\p{L}])labo(?![\p{L}])|лабо(?![\p{L}])/iu, 'Labo'], [/(?<![\p{L}])isuzu(?![\p{L}])|исузу/iu, 'Kichkina Isuzu'],
  [/izoterm|isotherm|изотерм/iu, 'Izoterm'], [/(?<![\p{L}])ref(?![\p{L}])|reefer|refriger|frigo|рефриж|рефка|(?<![\p{L}])реф(?![\p{L}])|холодильник|soğutmalı/iu, 'Ref'],
  [/konteyner|container|контейнер/iu, 'Konteyner'], [/platforma|platform|flatbed|площадк|(?<![\p{L}])трал(?![\p{L}])|lowbed/iu, 'Platforma'],
  [/samosval|самосвал|tipper|dump\s*truck|damperli/iu, 'Samosval'], [/sisterna|цистерн|tanker/iu, 'Sisterna'],
  [/(?<![\p{L}])tent(?![\p{L}])|тент|(?<![\p{L}])fura(?![\p{L}])|фура|tautliner|curtain|(?<![\p{L}])tır(?![\p{L}])|branda/iu, 'Tent'],
];

const titleCase = (s) => s.trim().replace(/\s+/g, ' ').split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const clean = (s) => {
  const words = s.trim().replace(/[.,:;!?()«»"“”،。，]+/g, ' ').split(/\s+/).filter(Boolean);
  const out = [];
  for (const w of words) {
    if (STOP.has(w.toLowerCase()) || out.length >= 3) break;
    out.push(w);
    if (out.length === 1 && (findCity(w) || !cased(w))) break; // ma'lum shahar yoki bosh harfsiz yozuv: bitta so'z
  }
  return out.join(' ');
};
const okCity = (c) => c.length >= 1 && c.length <= 40 && /\p{L}/u.test(c);

// Yo'nalish ishonchli ko'rinadimi: shaharlardan biri lug'atda, yoki ikkalasi bosh harf bilan (yoki harfi bosh/kichik bo'lmagan yozuv)
function cased(c) { return c !== c.toLowerCase() || c !== c.toUpperCase(); }
const plausible = (f, t) => !!(findCity(f) || findCity(t)) || ((!cased(f) || /^\p{Lu}/u.test(f)) && (!cased(t) || /^\p{Lu}/u.test(t)));

function findRoute(text) {
  const pair = (a, b) => { const f = clean(a), t = clean(b); return okCity(f) && okCity(t) && plausible(f, t) ? [f, t] : null; };
  const lines = text.split('\n').map((l) => l.replace(/[🚚🚛📦📍🏁➡️✅🔥❗️🛣🚩]/gu, ' ').trim()).filter(Boolean);
  const arrow = new RegExp(`(${L}[\\p{L}'’ʻ\`. -]{0,28}?)\\s*(?:→|⟶|➔|=>|->|—|–|-|>|⇒|<->|<-->)\\s*(${L}[\\p{L}'’ʻ\`. -]{0,28})`, 'u');
  for (const line of lines) {
    const m = line.match(/^(?:yo['’ʻ]?nalish|маршрут|route|rota|direction)?\s*[:\-]?\s*(.*)$/iu);
    const a = (m ? m[1] : line).match(arrow);
    if (a) { const r = pair(a[1].split(/\s{2,}/).pop(), a[2]); if (r) return r; }
  }
  const tries = [
    [/(?<![\p{L}])(?:from|from:)\s+(\p{L}+(?:\s\p{L}+)?)\s+to\s+(\p{L}+(?:\s\p{L}+)?)/iu, 1, 2],                                    // English
    [/из\s+(\p{L}+(?:[ -]\p{L}+)?)\s+(?:в|на|до)\s+(\p{L}+(?:[ -]\p{L}+)?)/iu, 1, 2], [/от\s+(\p{L}+)\s+до\s+(\p{L}+)/iu, 1, 2], // Russian
    [/(\p{L}{3,}?)['’]?(?:dan|den|tan|ten|дан)\s+(\p{L}{3,}?)['’]?(?:gacha|ga|ka|qa|ya|ye|na|ne|гача|га|ка|қа|a|e)(?![\p{L}])/iu, 1, 2],     // Uzbek/Turkish suffixes
    [/(\p{L}+(?:\s\p{L}+)?)\s+(?:dan|дан)\s+(\p{L}+(?:\s\p{L}+)?)\s+(?:gacha|ga|ka|qa|гача|га|ка|қа)(?![\p{L}])/iu, 1, 2],
    [/از\s+(\p{L}+(?:\s\p{L}+)?)\s+به\s+(\p{L}+(?:\s\p{L}+)?)/u, 1, 2], [/من\s+(\p{L}+)\s+(?:الى|إلى)\s+(\p{L}+)/u, 1, 2],    // Persian, Arabic
    [/从\s*(\p{L}{1,6}?)\s*(?:到|至|运往|发往)\s*(\p{L}{1,6})/u, 1, 2],                                                               // Chinese
  ];
  for (const [re, i, j] of tries) { const m = text.match(re); if (m) { const r = pair(m[i], m[j]); if (r) return r; } }
  const from = text.match(/(?<![\p{L}])(?:qayerdan|откуда|from|nereden|çıkış)\s*[:\-]\s*([^\n]+)/iu), to = text.match(/(?<![\p{L}])(?:qayerga|куда|to|nereye|varış)\s*[:\-]\s*([^\n]+)/iu);
  if (from && to) { const r = pair(from[1], to[1]); if (r) return r; }
  return null;
}

// #yuk / #transport belgisi: xabar aniq e'lon ekanini bildiradi (kind: cargo | transport | any)
const TAGS = {
  cargo: ['yuk', 'yukbor', 'юк', 'груз', 'cargo', 'load', 'yuk_bor'],
  transport: ['transport', 'mashina', 'mashinabor', 'машина', 'truck', 'transportbor', 'mashina_bor'],
  any: ['elon', 'eълон', 'объявление', 'ad', 'reys', 'рейс'],
};
export function hashtagKind(text) {
  const tags = [...String(text || '').toLowerCase().matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]);
  for (const kind of ['cargo', 'transport', 'any']) if (tags.some((t) => TAGS[kind].includes(t) || TAGS[kind].includes(t.replace(/_/g, '')))) return kind;
  return null;
}

// Namuna: guruh a'zolariga shu shaklda yozish tavsiya etiladi (bot eng aniq shu shaklni o'qiydi)
export const TEMPLATE = `#yuk
Qayerdan: Toshkent
Qayerga: Moskva
Og'irlik: 20 t
Mashina: Tent
Narx: 3 000 000 so'm
Tel: +998901234567`;

export const truckOf = (text) => TRUCKS.find(([re]) => re.test(String(text || '')))?.[1] || null;

export function normPhone(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length === 9) return '+998' + d;
  return d.length >= 11 && d.length <= 15 ? '+' + d : null;
}

const WEIGHT = /(\d+(?:[.,]\d+)?)\s*(?:tonna|tonn|tons?|tonnes?|тонн\p{L}*|тн|tn|t|т|تن|吨|噸)(?![\p{L}])/iu;
const KG = /(\d[\d\s.,]{0,8}\d|\d)\s*(?:kg|кг|килограмм\p{L}*|kilo)(?![\p{L}])/iu;
const CARGO_WORD = /(?<![\p{L}])(yuk|груз|cargo|юк|load|freight|shipment|truck|lorry|zagruz|загрузк|mashina|машин|avto|transport|транспорт|reys|рейс|фура|fura|yük|kamyon|بار|货|车)/iu;
const TRANSPORT = /(mashina\s+bor|transport\s+bor|bo['’ʻ]?sh\s+(mashina|fura)|свободн\w*\s+(машин|фур)|машина\s+свободна|free\s+truck|truck\s+available|empty\s+truck|available\s+truck|boş\s+(araç|tır)|yuk\s+(kerak|qidir)|груз\s+(нужен|ищу)|ищу\s+груз|(looking|need)\s+(for\s+)?(a\s+)?(cargo|load))/iu;

// Xabar e'longa o'xshaydimi (sun'iy intellektga yuborishdan oldingi arzon tekshiruv)
export function looksLikeListing(raw) {
  const t = String(raw || '').trim();
  if (t.length < 20 || t.length > 2000 || t.startsWith('/')) return false;
  return /\d{7,}|@\w{5,}|→|->|=>|—|–/.test(t.replace(/[\s\-()]/g, (m) => (m === '-' ? '-' : ''))) || WEIGHT.test(t) || KG.test(t) || CARGO_WORD.test(t);
}

export function cityInfo(name) {
  const c = findCity(name);
  return c ? { city: c.name, country: c.country } : { city: titleCase(translit(name)), country: '—' };
}

const DIGITS = (s) => s.replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x06f0).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660);

// Yo'nalishdan mustaqil maydonlar: og'irlik (tonna), mashina turi, narx (so'm), telefon/@username, tur
export function extractFields(raw) {
  const text = DIGITS(String(raw || '').trim());
  const w = text.match(WEIGHT), kg = text.match(KG);
  let weight = w ? Number((w[1] || w[2]).replace(',', '.')) : kg ? Number(kg[1].replace(/[\s.,]/g, '')) / 1000 : null;
  if (weight == null) { // "Og'irlik: 20" (birliksiz): 100 gacha tonna, undan ko'p bo'lsa kilogramm
    const lw = text.match(/(?:og['’ʻ]?irlik|vazn|hajm|вес|weight)\s*[:\-]\s*(\d+(?:[.,]\d+)?)/iu);
    if (lw) { const n = Number(lw[1].replace(',', '.')); weight = n > 100 ? n / 1000 : n; }
  }
  const phoneMatch = text.match(/(?:\+?998[\d\s\-()]{8,}\d|\+\d[\d\s\-()]{9,}\d|(?<!\d)\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}(?!\d))/);
  const phone = phoneMatch ? normPhone(phoneMatch[0]) : null;
  const user = text.match(/@([A-Za-z0-9_]{5,32})/)?.[1];
  const priceMatch = text.match(/(\d[\d\s.,]{2,12}\d)\s*(so['’ʻ]?m|сум|sum|uzs)(?![\p{L}])/iu)
    || text.match(/(?:narx|цена|price)\s*[:\-]\s*(\d[\d\s.,]{3,12}\d)(?![\d\s.,]*\s*(?:\$|usd|eur|€|rub|₽|руб|у\.е))/iu); // "Narx: 3 000 000"
  const price = priceMatch ? Number(priceMatch[1].replace(/[\s.,]/g, '')) : null;
  return {
    kind: TRANSPORT.test(text) ? 'transport' : 'cargo',
    weight: weight && weight > 0 && weight < 1000 ? weight : null,
    truck_type: TRUCKS.find(([re]) => re.test(text))?.[1] || null,
    price: price && price > 0 ? price : null,
    phone, user, contact: phone || (user ? `@${user}` : null),
  };
}

// Qoida va sun'iy intellekt natijasini birlashtiradi: bo'sh maydonlarni to'ldiradi, yo'nalishda tanish shaharlarni afzal ko'radi
export function mergeParsed(rule, ai) {
  if (!rule) return ai || null;
  if (!ai) return rule;
  const known = (r) => !!(findCity(r.from_city) && findCity(r.to_city));
  const route = known(rule) || !(ai.from_city && ai.to_city) ? rule : ai;
  const pick = (k) => rule[k] ?? ai[k] ?? null;
  const country = (src, side) => (src[`${side}_country`] !== '—' ? src[`${side}_country`] : (route === rule ? ai : rule)[`${side}_country`] || '—');
  return {
    kind: rule.kind === 'transport' || ai.kind === 'transport' ? 'transport' : 'cargo',
    from_city: route.from_city, from_country: country(route, 'from'), to_city: route.to_city, to_country: country(route, 'to'),
    weight: pick('weight'), truck_type: pick('truck_type'), price: pick('price'), contact: pick('contact'),
  };
}

export function parseListing(raw, { explicit = false } = {}) {
  const text = DIGITS(String(raw || '').trim());
  if (text.length < 8 || text.length > 2000 || text.startsWith('/')) return null;
  const route = findRoute(text.replace(/#[\p{L}\p{N}_]+/gu, ' ')); // #yuk kabi belgilar shahar nomiga aralashmasin
  if (!route) return null;

  const f = extractFields(text);
  // Suhbat bilan adashmaslik: yo'nalishdan tashqari kamida bitta yuk belgisi bo'lsin (#yuk belgisi bo'lsa tekshiruv shart emas)
  if (!explicit && !(f.weight || f.truck_type || f.phone || f.user || CARGO_WORD.test(text))) return null;
  const [a, b] = route.map(cityInfo);
  return {
    kind: TRANSPORT.test(text) ? 'transport' : 'cargo',
    from_city: a.city, from_country: a.country, to_city: b.city, to_country: b.country,
    weight: f.weight, truck_type: f.truck_type, price: f.price, contact: f.contact,
  };
}

// Eski guruh e'lonlaridagi noma'lum davlat/shahar yozilishini yangi lug'at bo'yicha tuzatadi (har ishga tushganda xavfsiz)
export function renormalize(db) {
  const rows = db.prepare("SELECT id, from_city, to_city FROM listings WHERE source = 'group' AND (from_country = '—' OR to_country = '—')").all();
  for (const r of rows) {
    const a = cityInfo(r.from_city), b = cityInfo(r.to_city);
    if (a.country === '—' && b.country === '—') continue;
    db.prepare('UPDATE listings SET from_city = ?, from_country = ?, to_city = ?, to_country = ?, distance_km = NULL, distance_src = NULL, distance_try = 0 WHERE id = ?')
      .run(a.city, a.country, b.city, b.country, r.id);
  }
}
