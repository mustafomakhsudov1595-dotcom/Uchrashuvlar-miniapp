// Guruhdagi erkin matnli yuk/transport xabarini e'longa aylantiradi.
// Maqsad: oddiy suhbatni e'lon deb adashmaslik, shuning uchun yo'nalish topilmasa null qaytaradi.

const WORD = "[\\p{L}'’ʻ`]";
const STOP = new Set(['tent', 'ref', 'fura', 'tonna', 'tonn', 'tn', 'yuk', 'груз', 'тент', 'рефка', 'тонна', 'тонн', 'нужен', 'kerak', 'bor', 'narx', 'цена', 'srochno', 'срочно', 'tel', 'тел', 'dan', 'ga', 'material', 'mahsulot', 'товар', 'kimyo', 'oziq', 'mebel', 'qop']);

const COUNTRY_BY_CITY = {
  toshkent: "O'zbekiston", samarqand: "O'zbekiston", "farg'ona": "O'zbekiston", fargona: "O'zbekiston", andijon: "O'zbekiston", namangan: "O'zbekiston",
  buxoro: "O'zbekiston", nukus: "O'zbekiston", qarshi: "O'zbekiston", termiz: "O'zbekiston", urganch: "O'zbekiston", navoiy: "O'zbekiston", jizzax: "O'zbekiston",
  guliston: "O'zbekiston", "qo'qon": "O'zbekiston", qoqon: "O'zbekiston", angren: "O'zbekiston", olmaliq: "O'zbekiston", ташкент: "O'zbekiston", самарканд: "O'zbekiston",
  москва: 'Rossiya', moskva: 'Rossiya', 'sankt-peterburg': 'Rossiya', peterburg: 'Rossiya', новосибирск: 'Rossiya', novosibirsk: 'Rossiya', екатеринбург: 'Rossiya',
  yekaterinburg: 'Rossiya', kazan: 'Rossiya', казань: 'Rossiya', engels: 'Rossiya', энгельс: 'Rossiya', ivanovo: 'Rossiya', иваново: 'Rossiya', krasnodar: 'Rossiya', краснодар: 'Rossiya',
  almati: "Qozog'iston", almaty: "Qozog'iston", алматы: "Qozog'iston", shimkent: "Qozog'iston", шымкент: "Qozog'iston", astana: "Qozog'iston", астана: "Qozog'iston",
  bishkek: "Qirg'iziston", бишкек: "Qirg'iziston", osh: "Qirg'iziston", dushanbe: 'Tojikiston', душанбе: 'Tojikiston', ashxobod: 'Turkmaniston',
  istanbul: 'Turkiya', ankara: 'Turkiya', urumchi: 'Xitoy', guanchjou: 'Xitoy', tehron: 'Eron', dubay: 'BAA', hamburg: 'Germaniya', varshava: 'Polsha', minsk: 'Belarus', kiyev: 'Ukraina',
};

const TRUCKS = [
  [/\b(kia\s*)?bongo\b|бонго/iu, 'Kia Bongo'], [/\bsprinter\b|спринтер/iu, 'Sprinter'], [/\bgazel\b|газел/iu, 'Gazel'], [/\blabo\b|лабо/iu, 'Labo'],
  [/\bisuzu\b|исузу/iu, 'Kichkina Isuzu'], [/izoterm|изотерм/iu, 'Izoterm'], [/\bref\b|reefer|рефриж|рефка|рефа\b/iu, 'Ref'],
  [/konteyner|контейнер/iu, 'Konteyner'], [/platforma|площадк/iu, 'Platforma'], [/samosval|самосвал/iu, 'Samosval'], [/sisterna|цистерн/iu, 'Sisterna'],
  [/\btent\b|тент|\bfura\b|фура/iu, 'Tent'],
];

const titleCase = (s) => s.trim().replace(/\s+/g, ' ').split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
// Ruscha kelishik qo'shimchalarini (Ташкента, Москву) lug'atdagi shaklga keltiradi
const canon = (w) => {
  const low = w.toLowerCase();
  for (const c of [low, low.slice(0, -1), low.slice(0, -2), `${low.slice(0, -1)}а`, `${low.slice(0, -2)}а`, `${low.slice(0, -1)}ь`]) {
    if (c.length >= 3 && COUNTRY_BY_CITY[c]) return c;
  }
  return null;
};
const clean = (s) => {
  const words = s.trim().replace(/[.,:;!?()«»"]+/g, ' ').split(/\s+/).filter(Boolean);
  const out = [];
  for (const w of words) {
    if (STOP.has(w.toLowerCase()) || out.length >= 3) break;
    out.push(w);
    if (out.length === 1 && canon(w)) break; // ma'lum shahar: bitta so'z yetarli
  }
  return out.join(' ');
};
const okCity = (c) => c.length >= 2 && c.length <= 40 && /\p{L}/u.test(c);

function findRoute(text) {
  const lines = text.split('\n').map((l) => l.replace(/[🚚🚛📦📍🏁➡️✅🔥❗️]/gu, ' ').trim()).filter(Boolean);
  const arrow = new RegExp(`(${WORD}[\\p{L}'’ʻ\`. -]{1,28}?)\\s*(?:→|=>|->|—|–|-|>)\\s*(${WORD}[\\p{L}'’ʻ\`. -]{1,28})`, 'u');
  for (const line of lines) {
    const m = line.match(/^(?:yo['’ʻ]?nalish|маршрут|route)?\s*[:\-]?\s*(.*)$/iu);
    const a = (m ? m[1] : line).match(arrow);
    if (a) { const f = clean(a[1].split(/\s{2,}/).pop()), t = clean(a[2]); if (okCity(f) && okCity(t)) return [f, t]; }
  }
  const glued = text.match(/(\p{L}{3,}?)(?:dan|дан)\s+(\p{L}{3,}?)(?:ga|ka|qa|gacha)(?![\p{L}])/iu);
  if (glued) { const f = clean(glued[1]), t = clean(glued[2]); if (okCity(f) && okCity(t)) return [f, t]; }
  const dan = text.match(new RegExp(`(${WORD}+(?:\\s+${WORD}+)?)\\s+dan\\s+(${WORD}+(?:\\s+${WORD}+)?)\\s+(?:ga|ka|qa|gacha)\\b`, 'iu'));
  if (dan) { const f = clean(dan[1]), t = clean(dan[2]); if (okCity(f) && okCity(t)) return [f, t]; }
  const ru = text.match(/из\s+(\p{L}+(?:[ -]\p{L}+)?)\s+(?:в|на)\s+(\p{L}+(?:[ -]\p{L}+)?)/iu);
  if (ru) { const f = clean(ru[1]), t = clean(ru[2]); if (okCity(f) && okCity(t)) return [f, t]; }
  const from = text.match(/(?:qayerdan|откуда|from)\s*[:\-]\s*([^\n]+)/iu), to = text.match(/(?:qayerga|куда|\bto\b)\s*[:\-]\s*([^\n]+)/iu);
  if (from && to) { const f = clean(from[1]), t = clean(to[1]); if (okCity(f) && okCity(t)) return [f, t]; }
  return null;
}

export function normPhone(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length === 9) return '+998' + d;
  return d.length >= 11 && d.length <= 15 ? '+' + d : null;
}

export function parseListing(raw) {
  const text = String(raw || '').trim();
  if (text.length < 12 || text.length > 2000 || text.startsWith('/')) return null;
  const route = findRoute(text);
  if (!route) return null;

  const w = text.match(/(\d+(?:[.,]\d+)?)\s*(?:t|tn|т)(?![\p{L}])|(\d+(?:[.,]\d+)?)\s*(?:tonna|tonn|тонн)/iu);
  const weight = w ? Number((w[1] || w[2]).replace(',', '.')) : null;
  const truck = TRUCKS.find(([re]) => re.test(text))?.[1] || null;
  const phoneMatch = text.match(/(?:\+?998[\d\s\-()]{8,}\d|\+\d[\d\s\-()]{9,}\d|\b\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}\b)/);
  const phone = phoneMatch ? normPhone(phoneMatch[0]) : null;
  const user = text.match(/@([A-Za-z0-9_]{5,32})/)?.[1];
  const cargoWord = /(?<![\p{L}])(yuk|груз|cargo|юк|zagruz|загрузк|mashina|машин|transport|reys|рейс)/iu.test(text);
  // Suhbat bilan adashmaslik: yo'nalishdan tashqari kamida bitta yuk belgisi bo'lsin
  if (!(weight || truck || phone || user || cargoWord)) return null;

  const priceMatch = text.match(/(\d[\d\s.,]{2,12}\d)\s*(so['’ʻ]?m|сум|sum)\b/iu);
  const price = priceMatch ? Number(priceMatch[1].replace(/[\s.,]/g, '')) : null;
  const transport = /(mashina\s+bor|transport\s+bor|bo['’ʻ]?sh\s+mashina|свободн\w*\s+машин|машина\s+свободна|free\s+truck|yuk\s+(kerak|qidir)|груз\s+(нужен|ищу)|ищу\s+груз)/iu.test(text);

  const norm = (c) => (c.includes(' ') ? titleCase(c) : titleCase(canon(c) || c));
  const [from, to] = route.map(norm);
  return {
    kind: transport ? 'transport' : 'cargo',
    from_city: from, from_country: COUNTRY_BY_CITY[from.toLowerCase()] || '—',
    to_city: to, to_country: COUNTRY_BY_CITY[to.toLowerCase()] || '—',
    weight, truck_type: truck, price: price && price > 0 ? price : null,
    contact: phone || (user ? `@${user}` : null),
  };
}
