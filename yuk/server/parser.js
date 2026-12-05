// Guruhdagi erkin matnli yuk/transport xabarini e'longa aylantiradi (ko'p tilli, qoida asosida).
// Qoidalar tushunmagan xabar uchun bot sun'iy intellektga (ai.js) murojaat qiladi.
// Maqsad: oddiy suhbatni e'lon deb adashmaslik, shuning uchun yo'nalish topilmasa null qaytaradi.
import { findCity, findCountry, fuzzyCity, translit, REGIONS, key as geoKey } from './geo.js';

const L = "[\\p{L}'’ʻ`]"; // istalgan yozuvdagi harf
const STOP = new Set(['tent', 'ref', 'fura', 'tonna', 'tonn', 'ton', 'tn', 'yuk', 'груз', 'тент', 'рефка', 'тонна', 'тонн', 'нужен', 'kerak', 'bor', 'narx', 'цена', 'srochno',
  'срочно', 'tel', 'тел', 'dan', 'ga', 'material', 'mahsulot', 'товар', 'kimyo', 'oziq', 'mebel', 'qop', 'cargo', 'load', 'truck', 'need', 'urgent', 'price', 'yük', 'lazım', 'mashina', 'mashinalar', 'машина', 'avto', 'avtomobil', 'transport', 'reys', 'рейс', 'bo\'sh', 'свободна', 'tayyor']);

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
const knownPlace = (x) => !!(findCity(x) || findCountry(x));
const upperOk = (x) => !cased(x) || /^\p{Lu}/u.test(x);
const plausible = (f, t) => (knownPlace(f) && knownPlace(t)) || ((knownPlace(f) || knownPlace(t)) && upperOk(knownPlace(f) ? t : f)) || (upperOk(f) && upperOk(t));

function findRoute(text) {
  const pair = (a, b) => { const f = clean(a), t = clean(b); return okCity(f) && okCity(t) && plausible(f, t) ? [f, t] : null; };
  const lines = text.split('\n').map((l) => l.replace(/[➡⏩▶🔜⏭⇒➔⟶🔄↔➜➝➞➠⮕🡒➤➥]\uFE0F?/gu, ' → ').replace(/[🚚🚛📦📍🏁✅🔥❗️🛣🚩⭐️⚡️📞☎️📲🔹🔸▪️▫️💰\u{1F1E6}-\u{1F1FF}]/gu, ' ').trim()).filter(Boolean);
  const arrow = new RegExp(`(${L}[\\p{L}'’ʻ\`. -]{0,28}?)\\s*(→|⟶|➔|=>|->|—|–|-|>|⇒|<->|<-->)\\s*(${L}[\\p{L}'’ʻ\`. -]{0,28})`, 'u');
  for (const line of lines) {
    const m = line.match(/^(?:yo['’ʻ]?nalish|маршрут|route|rota|direction)?\s*[:\-]?\s*(.*)$/iu);
    const a = (m ? m[1] : line).match(arrow);
    if (a) {
      const r = pair(a[1].split(/\s{2,}/).pop(), a[3]);
      const dash = /^[-–—]$/.test(a[2]);
      // tire/chiziq bilan yozilganda ikki tomon ham noma'lum bo'lsa (masalan "ФЛЕШ-БАНКИ"), bu yo'nalish emas
      if (r && !(dash && !knownPlace(r[0]) && !knownPlace(r[1]))) {
        // "Buhoro-Lotfabod/Sarakhs": manzil tomonida bir nechta joy (/ , va) bo'lsa — har biri alohida yo'nalish
        const src = (m ? m[1] : line), tail = src.slice(src.indexOf(a[3]) + a[3].length);
        const more = /^\s*([\/,;&+]|(va|и|and|yoki)\s)/iu.test(tail) || /^\s+(va|и|and|yoki)\s/iu.test(tail)
          ? tail.split(/[\/,;&+]|\s(?:va|и|and|yoki)\s/iu).map((x) => scanLine(x.trim(), { chain: false })[0]).filter((x) => x && x !== r[1]) : [];
        if (more.length) r.fan = [...new Set(more)].slice(0, 3);
        return r;
      }
    }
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
  const adj = adjacentPlaces(lines);
  if (adj) return adj;
  const cross = crossLinePlaces(lines);
  if (cross) return cross;
  const from = text.match(/(?<![\p{L}])(?:qayerdan|қаердан|откуда|from|nereden|çıkış|yuklash|юклаш|zagruzka|загрузка|погрузка|pogruzka|olib\s*ketish|jo'natish)\s*[:\-]\s*([^\n]+)/iu), to = text.match(/(?<![\p{L}])(?:qayerga|қаерга|куда|to|nereye|varış|tushirish|тушириш|razgruzka|разгрузка|выгрузка|vygruzka|yetkazish|manzil)\s*[:\-]\s*([^\n]+)/iu);
  if (from && to) { const r = pair(from[1], to[1]); if (r) return r; }
  return null;
}

// Bir qatordagi tanish joylar tartibi: birinchisi — qayerdan, ikkinchisi — qayerga (shahar yoki davlat)
const SUFFIX_FROM = /(dan|den|tan|ten|дан|ден)$/iu, SUFFIX_TO = /(gacha|ga|ka|qa|ya|ye|na|ne|гача|га|ка|қа|у|ю)$/iu;
function placeOf(word, exact = false) {
  const w = word.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  if (w.length < 3) return null;
  const city = findCity(w, { exact }); if (city) return city.name;
  const country = findCountry(w, { exact }); return country || null;
}
// Ikki joy bitta viloyatdami ("Buxoro" va "Olot")
const sameRegion = (a, b) => REGIONS.some((r) => { const ks = [geoKey(r.name.replace(/ viloyati$/, '')), ...r.cities.map(geoKey)]; return ks.includes(geoKey(a)) && ks.includes(geoKey(b)); });
// Ikki so'zli nom oxirida qo'shimcha bilan: "Mozori Sharifga", "Nijniy Novgoroddan" (aniq lug'at mosligi, qirqilgan qo'shimcha bilan)
function twoWordWithSuffix(w1, w2) {
  const b = w2.replace(/[^\p{L}'’]+$/u, '');
  for (const suf of ['gacha', 'ning', 'dan', 'den', 'ga', 'ka', 'qa', 'da', 'de', 'ya', 'ye', 'a', 'e']) {
    if (b.length - suf.length >= 3 && b.toLowerCase().endsWith(suf)) { const hit = placeOf(`${w1} ${b.slice(0, -suf.length)}`, true); if (hit) return hit; }
  }
  return null;
}
// Bir qatordagi tanish joylar (tartib bilan)
const TRANSIT = /(?<![\p{L}])(через|орқали|orqali|via|транзит|tranzit|транзитом)(?![\p{L}])/iu;
function scanLine(line, { chain = true } = {}) {
  if (TRANSIT.test(line)) return []; // "Маршрут: через Туркменистан или Иран" — yo'nalish emas, o'tish yo'li
  const found = [];
  const words = line.split(/[\s,;:()«»"./|•]+/u).filter(Boolean); // "Buxoro.Olot" ham ikki joy
  let last = -9;
  for (let i = 0; i < words.length; i++) {
    const two = i + 1 < words.length ? (placeOf(`${words[i]} ${words[i + 1]}`, true) || twoWordWithSuffix(words[i], words[i + 1])) : null;
    const one = two ? null : placeOf(words[i]);
    const hit = two || one;
    if (hit) {
      if (chain && found.length && i - last > 2) break; // zanjir uzildi: nariroqdagi so'zlar yo'nalishga kirmaydi
      if (!found.includes(hit)) found.push(hit);
      last = two ? i + 1 : i;
      if (two) i++;
    }
  }
  return found;
}
// "Eron Lutfobod": davlat nomi shahar oldidagi izoh bo'lsa, alohida joy emas (Lutfobod Eronda)
function dropQualifiers(found) {
  return found.filter((x) => !(!findCity(x) && findCountry(x) && found.some((y) => y !== x && findCity(y)?.country === x)));
}
// Joylar ro'yxatidan yo'nalish: birinchisi — qayerdan, qolganlari — manzillar (bir viloyatdagi joylar manzil emas)
function routeFromPlaces(found) {
  if (found.length < 2) return null;
  const dests = found.slice(1).filter((x) => !sameRegion(found[0], x));
  if (found.length >= 3 && dests.length >= 1) { const r = [found[0], dests[0]]; r.fan = dests.slice(1, 4); return r; }
  return [found[0], found[1]];
}
function adjacentPlaces(lines) {
  for (const line of lines) {
    if (line.length > 110) continue;
    const found = dropQualifiers(scanLine(line));
    if (found.length >= 2) return routeFromPlaces(found);
  }
  return null;
}
// Joylar turli qatorlarda yozilgan ("TOSHKENT ⏎ LUTFOBOTGA", "🇺🇿Коракул ⏎ 🇮🇷Эрон Сараксга"): birinchi qatorlardagi joylar yig'iladi
function crossLinePlaces(lines) {
  const found = [];
  let n = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    if (++n > 8) break;
    if (line.length > 110) continue;
    for (const p of scanLine(line)) if (!found.includes(p)) found.push(p);
  }
  return routeFromPlaces(dropQualifiers(found));
}

function partialRoute(text) {
  const t = text.replace(/#[\p{L}\p{N}_]+/gu, ' ');
  const words = t.split(/[\s,;:()«»"]+/u).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = (words[i - 1] || '').toLowerCase(), isFromPrep = ['из', 'от', 'from', 'iz'].includes(prev), isToPrep = ['в', 'на', 'до', 'to'].includes(prev);
    const bare = placeOf(w);
    if (bare && isFromPrep) return [bare, '—'];
    if (bare && isToPrep) return ['—', bare];
    if (SUFFIX_FROM.test(w)) { const stem = placeOf(w.replace(SUFFIX_FROM, '').replace(/['’]$/, '')); if (stem) return [stem, '—']; }
    if (SUFFIX_TO.test(w)) { const stem = placeOf(w.replace(SUFFIX_TO, '').replace(/['’]$/, '')); if (stem) return ['—', stem]; }
  }
  return null;
}
// Matndagi yo'nalishli qatorlar soni (bir xabarda bir nechta yuk bormi?)
const hasRoute = (l) => !!findRoute(l.replace(/#[\p{L}\p{N}_]+/gu, ' '));
// Bir qatordagi ro'yxatni ajratadi: "A B 20t, C D 10t; E F 5t" — har bir bo'lakda yo'nalish bo'lsagina (oddiy "Toshkent, Moskva" bo'linmaydi)
function explodeLine(line) {
  if (!/[;|•,]/.test(line)) return [line];
  const parts = line.split(/\s*[;|•]\s*|,\s+(?=\p{L})/u).filter((x) => x.trim());
  return parts.length >= 2 && parts.filter(hasRoute).length >= 2 ? parts : [line];
}
const explode = (text) => String(text || '').split('\n').flatMap(explodeLine).join('\n');
export function countRouteLines(text) {
  return explode(text).split('\n').filter((l) => l.trim() && hasRoute(l)).length;
}

// #yuk / #transport belgisi: xabar aniq e'lon ekanini bildiradi (kind: cargo | transport | any)
const TAGS = {
  cargo: ['yuk', 'yukbor', 'юк', 'груз', 'cargo', 'load', 'yuk_bor'],
  transport: ['transport', 'mashina', 'mashinabor', 'машина', 'truck', 'transportbor', 'mashina_bor'],
  trailer: ['prisep', 'pritsep', 'pricep', 'прицеп', 'полуприцеп', 'trailer', 'tirkama', 'treyler', 'трейлер'],
  any: ['elon', 'eълон', 'объявление', 'ad', 'reys', 'рейс'],
};
export function hashtagKind(text) {
  const tags = [...String(text || '').toLowerCase().matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]);
  for (const kind of ['cargo', 'transport', 'trailer', 'any']) if (tags.some((t) => TAGS[kind].includes(t) || TAGS[kind].includes(t.replace(/_/g, '')))) return kind;
  return null;
}

// Namuna: guruh a'zolariga shu shaklda yozish tavsiya etiladi (bot eng aniq shu shaklni o'qiydi)
export const TEMPLATE = `#yuk
📍 Yo‘nalish: Toshkent → Moskva
📦 Yuk: Un
⚖️ Og‘irligi: 20 t
📝 Qoshimcha Ma’lumotlar: Tent
📞 Telefon: +998901234567`;

export const truckOf = (text) => TRUCKS.find(([re]) => re.test(String(text || '')))?.[1] || null;

export function normPhone(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length === 9) return '+998' + d;
  return d.length >= 11 && d.length <= 15 ? '+' + d : null;
}

const WEIGHT = /(\d+(?:[.,]\d+)?)\s*(?:tonna|tonn|tons?|tonnes?|тонн\p{L}*|тн|tn|t|т|تن|吨|噸)(?![\p{L}])/iu;
const KG = /(\d[\d\s.,]{0,8}\d|\d)\s*(?:kg|кг|килограмм\p{L}*|kilo)(?![\p{L}])/iu;
const CARGO_WORD = /(?<![\p{L}])(yuk|груз|cargo|юк|load|freight|shipment|truck|lorry|zagruz|загрузк|mashina|машин|avto|transport|транспорт|reys|рейс|фура|fura|yük|kamyon|بار|货|车)/iu;
const TRAILER = /(prisep|pritsep|pricep|polupritsep|polupricep|прицеп|полуприцеп|trailer|treyler|трейлер|tirkama)/iu;
const CARGOISH = /(?<![\p{L}])(yuk|юк|груз|cargo|load)(?![\p{L}])/iu;
const TRANSPORT = /(mashina\s+bor|transport\s+bor|bo['’ʻ]?sh\s+(mashina|fura)|свободн\w*\s+(машин|фур)|машина\s+свободна|free\s+truck|truck\s+available|empty\s+truck|available\s+truck|boş\s+(araç|tır)|yuk\s+(kerak|qidir)|груз\s+(нужен|ищу)|ищу\s+груз|(looking|need)\s+(for\s+)?(a\s+)?(cargo|load))/iu;

// Xabar e'longa o'xshaydimi (sun'iy intellektga yuborishdan oldingi arzon tekshiruv)
export function looksLikeListing(raw) {
  const t = String(raw || '').trim();
  if (t.length < 20 || t.length > 2000 || t.startsWith('/')) return false;
  return /\d{7,}|@\w{5,}|→|->|=>|—|–/.test(t.replace(/[\s\-()]/g, (m) => (m === '-' ? '-' : ''))) || WEIGHT.test(t) || KG.test(t) || CARGO_WORD.test(t);
}

export function cityInfo(name) {
  const c = findCity(name);
  if (c) return { city: c.name, country: c.country };
  const country = findCountry(name);
  if (country) return { city: country, country }; // shahar emas, davlat nomi: "Eron"
  const fz = fuzzyCity(name); // imlo xatosi: "Tehrbon" -> Tehron
  if (fz) return { city: fz.name, country: fz.country };
  return { city: titleCase(translit(name)), country: '—' };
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
  let price = priceMatch ? Number(priceMatch[1].replace(/[\s.,]/g, '')) : null, currency = 'UZS';
  if (price == null) { // dollar yoki rubl: "$2 800", "2800$", "1500 usd", "150000 руб"
    const usd = text.match(/\$\s*(\d[\d\s.,]{0,9}\d|\d)|(\d[\d\s.,]{0,9}\d|\d)\s*(?:\$|usd|dollar|долл\p{L}*|у\.?\s?е\.?)(?![\p{L}])/iu);
    const rub = text.match(/(\d[\d\s.,]{0,9}\d|\d)\s*(?:₽|руб\p{L}*|rub)(?![\p{L}])/iu);
    if (usd) { price = Number((usd[1] || usd[2]).replace(/[\s.,]/g, '')); currency = 'USD'; }
    else if (rub) { price = Number(rub[1].replace(/[\s.,]/g, '')); currency = 'RUB'; }
  }
  const cargoName = text.match(/(?:yuk\s*nomi|yuk|юк|груз|cargo|mahsulot|товар)\s*[:\-]\s*([^\n,;]{2,40})/iu)?.[1]?.trim();
  return {
    kind: TRAILER.test(text) && !CARGOISH.test(text) ? 'trailer' : TRANSPORT.test(text) ? 'transport' : 'cargo',
    weight: weight && weight > 0 && weight < 1000 ? weight : null,
    truck_type: TRUCKS.find(([re]) => re.test(text))?.[1] || null,
    price: price && price > 0 ? price : null, currency,
    title: cargoName && !/^\d/.test(cargoName) && !WEIGHT.test(cargoName) ? cargoName.slice(0, 40) : null,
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
    kind: rule.kind === 'trailer' || ai.kind === 'trailer' ? 'trailer' : rule.kind === 'transport' || ai.kind === 'transport' ? 'transport' : 'cargo',
    from_city: route.from_city, from_country: country(route, 'from'), to_city: route.to_city, to_country: country(route, 'to'),
    weight: pick('weight'), truck_type: pick('truck_type'), price: pick('price'), currency: rule.price != null ? rule.currency : ai.currency || 'UZS', title: pick('title'), contact: pick('contact'),
  };
}

export function parseListing(raw, { explicit = false } = {}) {
  const text = DIGITS(String(raw || '').trim());
  if (text.length < 8 || text.length > 2000 || text.startsWith('/')) return null;
  const clean0 = text.replace(/#[\p{L}\p{N}_]+/gu, ' '); // #yuk kabi belgilar shahar nomiga aralashmasin
  let route = findRoute(clean0);
  if (!route) { const part = partialRoute(clean0); const sig = extractFields(text); if (part && (explicit || sig.weight || sig.truck_type || sig.phone || sig.user)) route = part; }
  if (!route) return null;

  const f = extractFields(text);
  // Suhbat bilan adashmaslik: yo'nalishdan tashqari kamida bitta yuk belgisi bo'lsin (#yuk belgisi bo'lsa tekshiruv shart emas)
  if (!explicit && !(f.weight || f.truck_type || f.phone || f.user || CARGO_WORD.test(text))) return null;
  const [a, b] = route.map(cityInfo);
  return {
    fan: (route.fan || []).map((x) => cityInfo(x)), // qo'shimcha manzillar (bir xabarda bir nechta yo'nalish)
    kind: f.kind,
    from_city: a.city, from_country: a.country, to_city: b.city, to_country: b.country,
    weight: f.weight, truck_type: f.truck_type, price: f.price, currency: f.currency, title: f.title, contact: f.contact,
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

// Eski xato tahlillarni tuzatadi: ikkala joyi ham noma'lum (davlat '—') guruh e'lonlarini yangi qoidalar bilan qayta o'qiydi:
// yo'nalish topilmasa (soxta e'lon: "Coca-Cola", "ФРАХТ — ДОGOVORNOY") o'chiriladi, topilsa to'g'rilanadi. Bir martalik.
export function reparseSuspect(db) {
  const rows = db.prepare("SELECT id, description FROM listings WHERE source = 'group' AND from_country = '—' AND to_country = '—' AND from_city != '—' AND to_city != '—'").all();
  let fixed = 0, removed = 0;
  for (const r of rows) {
    const out = parseMessage(r.description || '', { explicit: true });
    if (!out.length) { db.prepare('DELETE FROM favorites WHERE listing_id = ?').run(r.id); db.prepare('DELETE FROM listings WHERE id = ?').run(r.id); removed++; continue; }
    const x = out[0];
    db.prepare('UPDATE listings SET from_city = ?, from_country = ?, to_city = ?, to_country = ?, distance_km = NULL, distance_src = NULL, distance_try = 0 WHERE id = ?').run(x.from_city, x.from_country, x.to_city, x.to_country, r.id);
    fixed++;
  }
  return { fixed, removed };
}

// Eski e'lonlardagi shahar imlolarini yagona nomga keltiradi ("Lutfobot" → "Lutfobod", "Sarakis" → "Saraxs"): qidiruv hammasini topsin. Bir martalik.
export function canonicalizeCities(db) {
  const names = new Set();
  for (const r of db.prepare("SELECT from_city AS c FROM listings UNION SELECT to_city FROM listings").all()) if (r.c && r.c !== '—') names.add(r.c);
  let n = 0;
  for (const name of names) {
    const c = findCity(name);
    if (!c || c.name === name) continue;
    n += db.prepare('UPDATE listings SET from_city = ?, from_country = ?, distance_km = NULL, distance_src = NULL, distance_try = 0 WHERE from_city = ?').run(c.name, c.country, name).changes ? 1 : 0;
    n += db.prepare('UPDATE listings SET to_city = ?, to_country = ?, distance_km = NULL, distance_src = NULL, distance_try = 0 WHERE to_city = ?').run(c.name, c.country, name).changes ? 1 : 0;
  }
  return n;
}

// ---- bir xabarda bir nechta yuk (ro'yxat) ----
const MAX_ITEMS = 12;
// Xabarni bloklarga ajratadi: har bir yo'nalishli abzats/qator — alohida e'lon, qolgan qatorlar unga tegishli
export function splitBlocks(text0) {
  const text = explode(text0);
  const paras = String(text || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const withRoute = paras.filter((x) => countRouteLines(x) >= 1);
  if (withRoute.length >= 2) {
    const blocks = [];
    for (const para of paras) {
      if (countRouteLines(para) >= 2) blocks.push(...splitLines(para)); // abzatning o'zi ro'yxat
      else if (countRouteLines(para) === 1) blocks.push(para);
      else if (blocks.length && paras.indexOf(para) < paras.length - 1) blocks[blocks.length - 1] += `\n${para}`; // tafsilot abzatsi oldingi yukka tegishli
    }
    return blocks.slice(0, MAX_ITEMS);
  }
  if (countRouteLines(text) >= 2) return splitLines(text).slice(0, MAX_ITEMS);
  return [String(text || '').trim()];
}
function splitLines(text) {
  const lines = text.split('\n');
  const blocks = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    if (countRouteLines(line) >= 1 || !blocks.length) blocks.push(line);
    else blocks[blocks.length - 1] += `\n${line}`; // yo'nalishsiz qator oldingi yo'nalishning tafsiloti
  }
  return blocks.filter((b) => countRouteLines(b) >= 1);
}

// Xabarni e'lon(lar)ga aylantiradi: [{...parseListing natijasi, text, part}]. Umumiy aloqa (xabar oxiridagi telefon) bloklarga tarqatiladi.
export function parseMessage(raw, { explicit = false } = {}) {
  const text = DIGITS(String(raw || '').trim());
  if (!text) return [];
  const blocks = splitBlocks(text);
  const shared = extractFields(text).contact;
  const multi = blocks.length >= 2;
  const out = [];
  blocks.forEach((b, i) => {
    const r = parseListing(b, { explicit: explicit || (multi && (shared || /(\d|yuk|груз|cargo|tent|тент|ref|реф)/iu.test(b))) });
    if (r) {
      const { fan = [], ...base } = r;
      out.push({ ...base, contact: base.contact ?? shared ?? null, text: b.slice(0, 500), part: i });
      for (const d of fan) out.push({ ...base, to_city: d.city, to_country: d.country, distance_km: null, contact: base.contact ?? shared ?? null, text: b.slice(0, 500), part: i });
    }
  });
  // bloklarga bo'lish hech narsa bermasa butun xabarni bitta e'lon deb sinaymiz
  if (!out.length && multi) { const r = parseListing(text, { explicit }); if (r) out.push({ ...r, text: text.slice(0, 500), part: 0 }); }
  return out.map((x, i) => ({ ...x, part: i }));
}
