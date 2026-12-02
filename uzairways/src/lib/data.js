// Ma'lumotlar qatlami: D1 dan o'qiydi va tilga moslab qaytaradi. Saytning HTML sahifalari ham,
// JSON API (/api/v2/...) ham aynan shu funksiyalardan foydalanadi.
import { loc } from './i18n.js';
import { todayTashkent } from './util.js';

export const PAGE_KEYS = ['schedule', 'directions', 'charters', 'news', 'rules', 'abouts', 'contacts'];

const txt = (v) => {
  const s = v === null || v === undefined ? '' : String(v).trim();
  return s === '' ? null : s;
};

const all = async (env, sql, ...binds) => (await env.DB.prepare(sql).bind(...binds).all()).results ?? [];
const first = (env, sql, ...binds) => env.DB.prepare(sql).bind(...binds).first();

export const ORDER = 'ORDER BY sort ASC, id DESC';

// ---------- sozlamalar ----------
export async function getSettings(env) {
  return (await first(env, 'SELECT * FROM settings WHERE id = 1')) ?? {};
}

export function siteView(s, lang) {
  return {
    name: txt(s.site_name) ?? 'Uzbekistan Airways',
    slogan: txt(loc(s, 'slogan', lang)),
    primary_color: txt(s.primary_color),
    logo: txt(s.logo),
    logo_footer: txt(s.logo_footer) ?? txt(s.logo),
    favicon: txt(s.favicon) ?? txt(s.logo),
    phones: [txt(s.phone), txt(s.phone2)].filter(Boolean),
    email: txt(s.email),
    address: txt(loc(s, 'location', lang)),
    working_hours: txt(loc(s, 'working', lang)),
    footer_text: txt(loc(s, 'foot_title', lang)),
    social: {
      telegram: txt(s.telegram), whatsapp: txt(s.whatsapp), instagram: txt(s.instagram),
      facebook: txt(s.facebook), youtube: txt(s.youtube), vk: txt(s.vk),
    },
    map_embed: txt(s.map_embed),
    booking_url: txt(s.booking_url),
    yandex_metrika_id: txt(s.yandex_metrika_id),
    seo: { title: txt(loc(s, 'meta_title', lang)), description: txt(loc(s, 'meta_description', lang)) },
    intro: { title: txt(loc(s, 'intro_title', lang)), text: txt(loc(s, 'intro_text', lang)), image: txt(s.intro_image) },
  };
}

export async function getPages(env, lang) {
  const rows = await all(env, 'SELECT * FROM page_images');
  const out = {};
  for (const r of rows) {
    out[r.name] = {
      image: txt(r.image),
      title: txt(loc(r, 'title', lang)),
      subtitle: txt(loc(r, 'subtitle', lang)),
      description: txt(loc(r, 'meta_description', lang)),
    };
  }
  return out;
}

export async function getSite(env, lang) {
  const [s, pages] = await Promise.all([getSettings(env), getPages(env, lang)]);
  return { ...siteView(s, lang), pages, raw: s };
}

// ---------- bosh sahifa bloklari ----------
export async function getSlides(env, lang) {
  const rows = await all(env, `SELECT * FROM sliders WHERE is_active = 1 ${ORDER}`);
  return rows
    .filter((r) => txt(r.image))
    .map((r) => ({
      id: r.id,
      image: r.image,
      title: txt(loc(r, 'title', lang)),
      subtitle: txt(loc(r, 'subtitle', lang)),
      button_text: txt(loc(r, 'button_text', lang)),
      button_link: txt(r.button_link),
    }));
}

export async function getFeatures(env, lang) {
  const rows = await all(env, `SELECT * FROM features WHERE is_active = 1 ${ORDER}`);
  return rows.map((r) => ({ id: r.id, icon: txt(r.icon), title: txt(loc(r, 'title', lang)), text: txt(loc(r, 'text', lang)) }));
}

export async function getStats(env, lang) {
  const rows = await all(env, `SELECT * FROM stats WHERE is_active = 1 ${ORDER}`);
  return rows.map((r) => ({ id: r.id, value: Number(r.value) || 0, suffix: txt(r.suffix) ?? '', icon: txt(r.icon), label: txt(loc(r, 'label', lang)) }));
}

export async function getFaqs(env, lang) {
  const rows = await all(env, `SELECT * FROM faqs WHERE is_active = 1 ${ORDER}`);
  return rows
    .map((r) => ({ id: r.id, question: txt(loc(r, 'question', lang)), answer: txt(loc(r, 'answer', lang)) }))
    .filter((r) => r.question);
}

export async function getPartners(env) {
  const rows = await all(env, `SELECT * FROM partners WHERE is_active = 1 ${ORDER}`);
  return rows.filter((r) => txt(r.logo)).map((r) => ({ id: r.id, name: txt(r.name), logo: r.logo, url: txt(r.url) }));
}

// ---------- yo'nalishlar ----------
export async function getDirections(env, lang, { limit, categoryId } = {}) {
  const rows = await all(
    env,
    `SELECT d.*, c.name_ru AS c_ru, c.name_uz AS c_uz, c.name_en AS c_en, c.name_ar AS c_ar, c.sort AS c_sort
       FROM directions d LEFT JOIN direction_categories c ON c.id = d.category_id
      WHERE d.is_active = 1 ORDER BY d.sort ASC, d.id DESC`
  );
  const mapped = rows.map((r) => ({
    id: r.id,
    category_id: r.category_id,
    from: txt(loc(r, 'from_name', lang)),
    to: txt(loc(r, 'to_name', lang)),
    from_code: txt(r.from_code),
    to_code: txt(r.to_code),
    image: txt(r.image),
    price_from: txt(r.price_from),
    _cat: r.category_id ? { id: r.category_id, name: txt(loc({ name_ru: r.c_ru, name_uz: r.c_uz, name_en: r.c_en, name_ar: r.c_ar }, 'name', lang)), sort: r.c_sort ?? 0 } : null,
  }));
  const categories = [];
  for (const d of mapped) if (d._cat && !categories.some((c) => c.id === d._cat.id)) categories.push(d._cat);
  categories.sort((a, b) => a.sort - b.sort || a.id - b.id);
  let list = categoryId ? mapped.filter((d) => d.category_id === categoryId) : mapped;
  if (limit) list = list.slice(0, limit);
  return {
    directions: list.map(({ _cat, ...d }) => ({ ...d, category: _cat?.name ?? null })),
    categories: categories.map(({ sort, ...c }) => c),
  };
}

// ---------- takliflar (muddati o'tmaganlari) ----------
export async function getOffers(env, lang, limit) {
  const rows = await all(env, `SELECT * FROM offers WHERE is_active = 1 ${ORDER}`);
  const today = todayTashkent();
  const valid = rows.filter((r) => !r.date || !/^\d{4}-\d{2}-\d{2}/.test(r.date) || r.date.slice(0, 10) >= today);
  // sanasi bor — avval (o'sish tartibida), sanasizlar oxirida; teng bo'lsa admin tartibi
  valid.sort((a, b) => {
    const da = /^\d{4}-/.test(a.date ?? '') ? a.date.slice(0, 10) : '9999';
    const db = /^\d{4}-/.test(b.date ?? '') ? b.date.slice(0, 10) : '9999';
    return da < db ? -1 : da > db ? 1 : 0;
  });
  const list = limit ? valid.slice(0, limit) : valid;
  return list.map((r) => {
    const iso = /^\d{4}-\d{2}-\d{2}/.test(r.date ?? '') ? r.date.slice(0, 10) : null;
    const daysLeft = iso ? Math.round((Date.parse(iso) - Date.parse(today)) / 864e5) : null;
    return {
      id: r.id,
      from: txt(loc(r, 'from', lang)),
      to: txt(loc(r, 'to', lang)),
      from_code: txt(r.from_code),
      to_code: txt(r.to_code),
      date: iso,
      days_left: daysLeft,
      price: txt(r.price),
      image: txt(r.image),
    };
  });
}

// ---------- reyslar jadvali ----------
export async function getFlights(env, lang, type) {
  const rows = await all(
    env,
    `SELECT * FROM flights WHERE is_active = 1 ${type ? 'AND type = ?1' : ''}
      ORDER BY sort ASC, from_city_ru ASC, to_city_ru ASC, departure_time ASC, id ASC`,
    ...(type ? [type] : [])
  );
  const today = todayTashkent();
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    airline: txt(r.airline),
    flight_number: txt(r.flight_number),
    departure_time: txt(r.departure_time),
    arrival_time: txt(r.arrival_time),
    from: { city: txt(loc(r, 'from_city', lang)), airport: txt(loc(r, 'from_airport', lang)), code: txt(r.from_code) },
    to: { city: txt(loc(r, 'to_city', lang)), airport: txt(loc(r, 'to_airport', lang)), code: txt(r.to_code) },
    days: String(r.days ?? '').split(',').map((x) => parseInt(x, 10)).filter((x) => x >= 1 && x <= 7),
    period_from: txt(r.period_from),
    period_to: txt(r.period_to),
    period_over: !!(r.period_to && r.period_to < today),
    duration_minutes: r.duration_minutes ?? null,
    distance_km: r.distance_km ?? null,
  }));
}

// ---------- yangiliklar ----------
const newsCard = (r, lang) => ({
  id: r.id,
  slug: r.slug,
  title: txt(loc(r, 'name', lang)),
  text: txt(loc(r, 'description', lang)),
  date: txt(r.date),
  image: txt(r.image),
});

export async function getNews(env, lang, { limit, page = 1, perPage = 9 } = {}) {
  const base = 'FROM news WHERE is_active = 1';
  const order = 'ORDER BY date DESC, id DESC';
  if (limit) {
    return { items: (await all(env, `SELECT * ${base} ${order} LIMIT ?1`, limit)).map((r) => newsCard(r, lang)) };
  }
  const total = (await first(env, `SELECT COUNT(*) AS n ${base}`))?.n ?? 0;
  const last = Math.max(1, Math.ceil(total / perPage));
  const cur = Math.min(Math.max(1, page), last);
  const rows = await all(env, `SELECT * ${base} ${order} LIMIT ?1 OFFSET ?2`, perPage, (cur - 1) * perPage);
  return { items: rows.map((r) => newsCard(r, lang)), meta: { current_page: cur, last_page: last, per_page: perPage, total } };
}

export async function getNewsItem(env, lang, slug) {
  let row = await first(env, 'SELECT * FROM news WHERE is_active = 1 AND slug = ?1', slug);
  if (!row && /^\d+$/.test(slug)) row = await first(env, 'SELECT * FROM news WHERE is_active = 1 AND id = ?1', Number(slug));
  if (!row) return null;
  const related = await all(env, 'SELECT * FROM news WHERE is_active = 1 AND id != ?1 ORDER BY date DESC, id DESC LIMIT 3', row.id);
  return { item: newsCard(row, lang), related: related.map((r) => newsCard(r, lang)) };
}

// ---------- bir sahifali kontent ----------
async function singlePage(env, table, lang) {
  const r = await first(env, `SELECT * FROM ${table} WHERE id = 1`);
  if (!r) return null;
  return {
    image: txt(r.image),
    image2: txt(r.image2),
    title: txt(loc(r, 'title', lang)),
    title2: txt(loc(r, 'title2', lang)),
    content: txt(loc(r, 'content', lang)),
    content2: txt(loc(r, 'content2', lang)),
  };
}
export const getAbout = (env, lang) => singlePage(env, 'abouts', lang);
export const getRules = (env, lang) => singlePage(env, 'rules', lang);

// ---------- yo'nalish sahifasi (/route/MOW-TAS) ----------
export async function getRoute(env, lang, from, to) {
  const row = await first(
    env,
    'SELECT * FROM directions WHERE is_active = 1 AND from_code = ?1 AND to_code = ?2 ORDER BY sort ASC, id DESC LIMIT 1',
    from, to
  );
  if (!row) return null;
  const [offerRows, flightRows, relatedRows] = await Promise.all([
    all(env, `SELECT * FROM offers WHERE is_active = 1 AND from_code = ?1 AND to_code = ?2 ${ORDER}`, from, to),
    all(env, `SELECT * FROM flights WHERE is_active = 1 AND from_city_ru = ?1 AND to_city_ru = ?2 ORDER BY departure_time ASC, id ASC`, row.from_name_ru, row.to_name_ru),
    all(env, `SELECT * FROM directions WHERE is_active = 1 AND from_code = ?1 AND id != ?2 ${ORDER} LIMIT 8`, from, row.id),
  ]);
  const offers = (await getOffers(env, lang)).filter((o) => o.from_code === from && o.to_code === to);
  const today = todayTashkent();
  const dirView = (r) => ({
    id: r.id, category_id: r.category_id, from: txt(loc(r, 'from_name', lang)), to: txt(loc(r, 'to_name', lang)),
    from_code: txt(r.from_code), to_code: txt(r.to_code), image: txt(r.image), price_from: txt(r.price_from), category: null,
  });
  return {
    direction: dirView(row),
    offers,
    flights: flightRows.map((r) => ({
      id: r.id, type: r.type, airline: txt(r.airline), flight_number: txt(r.flight_number),
      departure_time: txt(r.departure_time), arrival_time: txt(r.arrival_time),
      from: { city: txt(loc(r, 'from_city', lang)), airport: txt(loc(r, 'from_airport', lang)), code: txt(r.from_code) },
      to: { city: txt(loc(r, 'to_city', lang)), airport: txt(loc(r, 'to_airport', lang)), code: txt(r.to_code) },
      days: String(r.days ?? '').split(',').map((x) => parseInt(x, 10)).filter((x) => x >= 1 && x <= 7),
      period_from: txt(r.period_from), period_to: txt(r.period_to), period_over: !!(r.period_to && r.period_to < today),
      duration_minutes: r.duration_minutes ?? null, distance_km: r.distance_km ?? null,
    })),
    related: relatedRows.map(dirView),
  };
}

export async function getRouteCodes(env) {
  return all(env, 'SELECT DISTINCT from_code, to_code FROM directions WHERE is_active = 1 AND from_code IS NOT NULL AND to_code IS NOT NULL');
}

// ---------- aviachiptalar (admin kiritadi) ----------
const CUR = { RUB: '₽', USD: '$', EUR: '€' };
export function fmtMoney(n, cur, lang) {
  const num = String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (CUR[cur]) return `${num} ${CUR[cur]}`;
  const so = { ru: 'сум', uz: 'so‘m', en: 'UZS', ar: 'سوم' }[lang] ?? 'UZS';
  return `${num} ${so}`;
}

export async function getTickets(env, lang, { from, to, date, cabin, limit = 60 } = {}) {
  const today = todayTashkent();
  const rows = await all(
    env,
    `SELECT * FROM tickets WHERE is_active = 1 AND depart_date >= ?1
       AND (?2 IS NULL OR from_code = ?2) AND (?3 IS NULL OR to_code = ?3)
       AND (?4 IS NULL OR depart_date = ?4) AND (?5 IS NULL OR cabin = ?5)
     ORDER BY depart_date ASC, depart_time ASC, price ASC, id ASC LIMIT ?6`,
    today, from || null, to || null, date || null, cabin || null, limit
  );
  return rows.map((r) => ({
    id: r.id,
    from: txt(loc(r, 'from_city', lang)), to: txt(loc(r, 'to_city', lang)),
    from_code: txt(r.from_code), to_code: txt(r.to_code),
    date: r.depart_date, depart_time: txt(r.depart_time), arrive_time: txt(r.arrive_time),
    airline: txt(r.airline), airline_name: txt(r.airline_name), flight_number: txt(r.flight_number),
    cabin: r.cabin === 'business' ? 'business' : 'economy',
    price: fmtMoney(r.price, r.currency, lang), price_num: r.price, currency: r.currency,
    old_price: r.old_price && r.old_price > r.price ? fmtMoney(r.old_price, r.currency, lang) : null,
    seats: r.seats, baggage_kg: r.baggage_kg, hand_kg: r.hand_kg, direct: r.direct !== 0, refundable: !!r.refundable,
    note: txt(loc(r, 'note', lang)), image: txt(r.image),
  }));
}

export async function getTicketFilters(env, lang) {
  const today = todayTashkent();
  const rows = await all(env, `SELECT DISTINCT from_code, to_code, from_city_ru, from_city_uz, from_city_en, from_city_ar, to_city_ru, to_city_uz, to_city_en, to_city_ar FROM tickets WHERE is_active = 1 AND depart_date >= ?1`, today);
  const f = new Map(), t2 = new Map();
  for (const r of rows) {
    if (r.from_code && !f.has(r.from_code)) f.set(r.from_code, txt(loc(r, 'from_city', lang)) || r.from_code);
    if (r.to_code && !t2.has(r.to_code)) t2.set(r.to_code, txt(loc(r, 'to_city', lang)) || r.to_code);
  }
  const arr = (m) => [...m.entries()].map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name));
  return { from: arr(f), to: arr(t2) };
}

// ---------- sharhlar ----------
export async function getReviews(env, lang, limit = 12) {
  const rows = await all(env, 'SELECT * FROM reviews WHERE is_active = 1 ORDER BY sort ASC, id DESC LIMIT ?1', limit);
  return rows.map((r) => ({ id: r.id, name: r.name, rating: Math.min(5, Math.max(1, r.rating || 5)), source: txt(r.source), date: txt(r.date), text: txt(loc(r, 'text', lang)) })).filter((r) => r.text);
}

/** Yo'nalish bo'yicha kunlar kalendari: har sana uchun eng arzon chipta */
export async function getPriceCalendar(env, lang, from, to) {
  const today = todayTashkent();
  const rows = await all(
    env,
    `SELECT depart_date AS d, MIN(price) AS p, currency AS c FROM tickets WHERE is_active = 1 AND from_code = ?1 AND to_code = ?2 AND depart_date >= ?3 GROUP BY depart_date, currency ORDER BY depart_date LIMIT 90`,
    from, to, today
  );
  return rows.map((r) => ({ date: r.d, price: r.p, text: fmtMoney(r.p, r.c, lang) }));
}
