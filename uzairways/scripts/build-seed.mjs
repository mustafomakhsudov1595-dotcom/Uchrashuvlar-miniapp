// Eski Laravel saytining ma'lumotlarini (seed/data/*.json) D1 uchun SQL ga aylantiradi.
// Ishga tushirish:  node scripts/build-seed.mjs   →  seed/seed.sql
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = (f) => JSON.parse(readFileSync(join(root, 'seed/data', f), 'utf8'));

const defaults = data('defaults.json');
const dirData = data('directions.json').data;
const charters = data('charters.json').data;
const flights = data('flights.json');
const news = data('news.json').data;
const about = data('about.json').data;
const rules = data('regRules.json').data;
const setting = data('setting.json').data;
const arabic = data('arabic.json');

const out = [];
const q = (v) => {
  if (v === null || v === undefined || v === '') return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  return "'" + String(v).replace(/'/g, "''") + "'";
};
const insert = (table, row) => {
  const cols = Object.keys(row);
  out.push(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((c) => q(row[c])).join(', ')});`);
};

// "https://232425.uz/storage/directions/x.jpg" yoki "x.jpg" → "/seed/directions/x.jpg" (fayl mavjud bo'lsa)
function media(dir, value) {
  if (!value) return null;
  const m = String(value).match(/storage\/([^/]+)\/([^/?#]+)$/);
  const d = m ? m[1] : dir;
  const file = m ? m[2] : basename(String(value));
  return existsSync(join(root, 'public/seed', d, file)) ? `/seed/${d}/${file}` : null;
}

// Eski ma'lumotda IATA kodi o'rniga shahar nomi yozilgan holatlar uchun
const IATA = { Москва: 'MOW', 'Санкт-Петербург': 'LED', Ташкент: 'TAS', Фергана: 'FEG', Наманган: 'NMA', Ургенч: 'UGC', Самарканд: 'SKD', Бухара: 'BHK', Термез: 'TMJ', Навои: 'NVI', Карши: 'KSQ', Нукус: 'NCU', Андижан: 'AZN', Новосибирск: 'OVB', Екатеринбург: 'SVX', Казань: 'KZN' };
const code = (value, cityRu) => (/^[A-Z]{3}$/.test(String(value ?? '')) ? value : IATA[value] ?? IATA[cityRu] ?? null);

const tr = (word, lang) => defaults.cities[word]?.[lang] ?? defaults.airports[word]?.[lang] ?? word;
const missing = new Set();
const city = (ru, lang) => {
  if (ru && !defaults.cities[ru] && !defaults.airports[ru]) missing.add(ru);
  return lang === 'ru' ? ru : tr(ru, lang);
};

// Rus → lotin (slug uchun)
const MAP = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const slugify = (s) =>
  String(s).toLowerCase().split('').map((c) => MAP[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);

const today = new Date();
const plusDays = (n) => new Date(today.getTime() + n * 864e5).toISOString().slice(0, 10);

out.push('-- AVTOMATIK YARATILGAN (scripts/build-seed.mjs). Qayta ishga tushirish xavfsiz: jadvallarni tozalaydi.');
for (const t of ['settings', 'page_images', 'sliders', 'features', 'stats', 'faqs', 'partners', 'directions', 'direction_categories', 'offers', 'flights', 'news', 'abouts', 'rules']) {
  out.push(`DELETE FROM ${t};`);
}
out.push("DELETE FROM sqlite_sequence WHERE name IN ('sliders','features','stats','faqs','partners','directions','direction_categories','offers','flights','news','page_images');");

// ---- settings
const s = defaults.settings;
insert('settings', {
  id: 1,
  site_name: s.site_name,
  primary_color: '#1E5BBA',
  logo: '/seed/settings/logo-v3.png',
  logo_footer: '/seed/settings/logo-v3.png',
  favicon: '/seed/settings/logo-v3.png',
  slogan_ru: s.slogan_ru, slogan_uz: s.slogan_uz, slogan_en: s.slogan_en,
  phone: setting.phone,
  email: setting.email,
  location_ru: setting.location.replace(/\s{2,}/g, ', '),
  location_uz: 'Moskva, Pavelets metro bekati, 2-chiqish, Pavelets maydoni, 7-uy',
  location_en: 'Moscow, Paveletskaya metro station, exit 2, Paveletskaya Square, 7',
  working_ru: 'Ежедневно с 9:00 до 23:00',
  working_uz: 'Har kuni 9:00 dan 23:00 gacha',
  working_en: 'Daily from 9:00 to 23:00',
  foot_title_ru: setting.footer_text,
  foot_title_uz: "Sizni uzoq manzillarga yaqinlashtirish uchun xizmatlar taqdim etamiz",
  foot_title_en: 'We provide services to bring you closer to faraway places',
  whatsapp: s.whatsapp, telegram: s.telegram,
  map_embed: s.map_embed, booking_url: s.booking_url,
  meta_title_ru: s.meta_title_ru, meta_title_uz: s.meta_title_uz, meta_title_en: s.meta_title_en,
  meta_description_ru: s.meta_description_ru, meta_description_uz: s.meta_description_uz, meta_description_en: s.meta_description_en,
  intro_title_ru: s.intro_title_ru, intro_title_uz: s.intro_title_uz, intro_title_en: s.intro_title_en,
  intro_text_ru: s.intro_text_ru, intro_text_uz: s.intro_text_uz, intro_text_en: s.intro_text_en,
  yandex_metrika_id: s.yandex_metrika_id,
});

// ---- page banners
for (const [name, p] of Object.entries(defaults.pages)) {
  insert('page_images', {
    name,
    image: media('page', p.image),
    title_ru: p.title_ru, title_uz: p.title_uz, title_en: p.title_en,
    subtitle_ru: p.subtitle_ru, subtitle_uz: p.subtitle_uz, subtitle_en: p.subtitle_en,
    meta_description_ru: p.meta_description_ru, meta_description_uz: p.meta_description_uz, meta_description_en: p.meta_description_en,
  });
}

// ---- sliders / features / stats / faqs / partners
defaults.sliders.forEach((x, i) =>
  insert('sliders', { ...pick(x, ['title_ru', 'title_uz', 'title_en', 'subtitle_ru', 'subtitle_uz', 'subtitle_en', 'button_text_ru', 'button_text_uz', 'button_text_en']), image: media('sliders', x.image), button_link: '/contacts', sort: i, is_active: 1 }));
defaults.features.forEach((x, i) =>
  insert('features', { ...pick(x, ['icon', 'title_ru', 'title_uz', 'title_en', 'text_ru', 'text_uz', 'text_en']), sort: i, is_active: 1 }));
defaults.stats.forEach((x, i) =>
  insert('stats', { ...pick(x, ['value', 'suffix', 'icon', 'label_ru', 'label_uz', 'label_en']), sort: i, is_active: 1 }));
defaults.faqs.forEach((x, i) =>
  insert('faqs', { ...pick(x, ['question_ru', 'question_uz', 'question_en', 'answer_ru', 'answer_uz', 'answer_en']), sort: i, is_active: 1 }));
defaults.partners.forEach((x, i) =>
  insert('partners', { name: x.name, logo: media('logos', x.file), sort: i, is_active: 1 }));

// ---- direction categories + directions
const cats = [...new Set(dirData.map((d) => d.category).filter(Boolean))];
cats.forEach((c, i) => insert('direction_categories', { id: i + 1, name_ru: c, name_uz: city(c, 'uz'), name_en: city(c, 'en'), sort: i }));
dirData.forEach((d, i) =>
  insert('directions', {
    category_id: d.category ? cats.indexOf(d.category) + 1 : null,
    from_name_ru: d.from, from_name_uz: city(d.from, 'uz'), from_name_en: city(d.from, 'en'),
    to_name_ru: d.to, to_name_uz: city(d.to, 'uz'), to_name_en: city(d.to, 'en'),
    from_code: code(d.from_code, d.from), to_code: code(d.to_code, d.to),
    image: media('directions', d.image),
    sort: i, is_active: 1,
  }));

// ---- offers (eski sanalar o'tib ketgan — namuna uchun kelgusi sanalar qo'yildi, admin panelda tahrirlanadi)
charters.forEach((c, i) =>
  insert('offers', {
    from_ru: c.from, from_uz: city(c.from, 'uz'), from_en: city(c.from, 'en'),
    to_ru: c.to, to_uz: city(c.to, 'uz'), to_en: city(c.to, 'en'),
    from_code: code(c.from_code, c.from), to_code: code(c.to_code, c.to),
    date: plusDays(40 + i * 30),
    price: c.price,
    image: media('charters', c.image),
    sort: i, is_active: 1,
  }));

// ---- flights (qishki mavsum 2026/27 davri qo'yildi)
flights.forEach((f, i) =>
  insert('flights', {
    type: f.type, airline: f.airline, flight_number: f.flight_number,
    departure_time: f.departure_time, arrival_time: f.arrival_time,
    from_city_ru: f.from_city, from_city_uz: city(f.from_city, 'uz'), from_city_en: city(f.from_city, 'en'),
    from_airport_ru: f.from_airport, from_airport_uz: f.from_airport && tr(f.from_airport, 'uz'), from_airport_en: f.from_airport && tr(f.from_airport, 'en'),
    from_code: f.from_code,
    to_city_ru: f.to_city, to_city_uz: city(f.to_city, 'uz'), to_city_en: city(f.to_city, 'en'),
    to_airport_ru: f.to_airport, to_airport_uz: f.to_airport && tr(f.to_airport, 'uz'), to_airport_en: f.to_airport && tr(f.to_airport, 'en'),
    to_code: f.to_code,
    days: (f.days || []).join(','),
    period_from: '2026-10-25', period_to: '2027-03-27',
    duration_minutes: f.duration_minutes, distance_km: f.distance_km,
    sort: i, is_active: 1,
  }));

// ---- news
const used = new Set();
news.forEach((n) => {
  // 1-yangilikda sarlavha "name" maydonida emas, matnida (eski ma'lumot nuqsoni)
  const title = n.name === 'Москва' ? n.description : n.name;
  let slug = slugify(title) || 'news';
  while (used.has(slug)) slug += '-' + n.id;
  used.add(slug);
  insert('news', {
    slug,
    name_ru: title,
    description_ru: n.description,
    date: n.date,
    image: media('news', n.image),
    is_active: 1,
  });
});

// ---- about / rules
const page = (table, p) =>
  insert(table, {
    id: 1,
    image: media(table, p.image), image2: media(table, p.image2),
    content_ru: p.content, content2_ru: p.content2,
  });
page('abouts', about);
page('rules', rules);

writeFileSync(join(root, 'seed/seed.sql'), out.join('\n') + '\n');

// Worker ichiga joylanadigan variant (Durable Object SQLite birinchi ishga tushishda shuni ishlatadi)
const stripComments = (sql) => sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
const schema = readdirSync(join(root, 'migrations'))
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .flatMap((f) => stripComments(readFileSync(join(root, 'migrations', f), 'utf8')).split(/;\s*\n/))
  .map((x) => x.trim())
  .filter(Boolean)
  .map((x) => x.replace(/^CREATE TABLE (?!IF)/i, 'CREATE TABLE IF NOT EXISTS ').replace(/^CREATE INDEX (?!IF)/i, 'CREATE INDEX IF NOT EXISTS '));

const seed = out.filter((x) => x.startsWith('INSERT ')).map((x) => x.replace(/;$/, '')); // faqat asosiy seed (patchlar alohida)

// ---- Arab tili: yangi ustunlar (ALTER) va tarjimalar (UPDATE, ruscha matn bo'yicha moslanadi)
const AR_COLUMNS = {
  settings: ['slogan', 'location', 'working', 'foot_title', 'meta_title', 'meta_description', 'intro_title', 'intro_text'],
  page_images: ['title', 'subtitle', 'meta_description'],
  sliders: ['title', 'subtitle', 'button_text'],
  features: ['title', 'text'],
  stats: ['label'],
  faqs: ['question', 'answer'],
  direction_categories: ['name'],
  directions: ['from_name', 'to_name'],
  offers: ['from', 'to'],
  flights: ['from_city', 'from_airport', 'to_city', 'to_airport'],
  news: ['name', 'description'],
  abouts: ['title', 'title2', 'content', 'content2'],
  rules: ['title', 'title2', 'content', 'content2'],
};
const arStmts = [];
for (const [table, cols] of Object.entries(AR_COLUMNS)) for (const c of cols) arStmts.push(`ALTER TABLE ${table} ADD COLUMN ${c}_ar TEXT`);
const upd = (table, set, whereCol, whereVal) => {
  const entries = Object.entries(set).filter(([, v]) => v);
  if (!entries.length) return;
  arStmts.push(`UPDATE ${table} SET ${entries.map(([c, v]) => `${c}_ar = ${q(v)}`).join(', ')} WHERE ${whereCol} = ${q(whereVal)}`);
};
const A = arabic;
upd('settings', A.settings, 'id', 1);
for (const [name, title] of Object.entries(A.pages)) upd('page_images', { title }, 'name', name);
for (const [k, v] of Object.entries(A.sliders)) upd('sliders', v, 'title_ru', k);
for (const [k, v] of Object.entries(A.features)) upd('features', v, 'title_ru', k);
for (const [k, label] of Object.entries(A.stats)) upd('stats', { label }, 'label_ru', k);
for (const [k, v] of Object.entries(A.faqs)) upd('faqs', { question: v.q, answer: v.a }, 'question_ru', k);
for (const [ru, ar] of Object.entries(A.cities)) {
  upd('direction_categories', { name: ar }, 'name_ru', ru);
  upd('directions', { from_name: ar }, 'from_name_ru', ru);
  upd('directions', { to_name: ar }, 'to_name_ru', ru);
  upd('offers', { from: ar }, 'from_ru', ru);
  upd('offers', { to: ar }, 'to_ru', ru);
  upd('flights', { from_city: ar }, 'from_city_ru', ru);
  upd('flights', { to_city: ar }, 'to_city_ru', ru);
}
for (const [ru, ar] of Object.entries(A.airports)) {
  upd('flights', { from_airport: ar }, 'from_airport_ru', ru);
  upd('flights', { to_airport: ar }, 'to_airport_ru', ru);
}
for (const [ru, ar] of Object.entries(A.news)) upd('news', { name: ar }, 'name_ru', ru);

// ---- JONLI MA'LUMOTLAR (232425.uz API snapshot'i): yo'nalishlar, takliflar, reyslar, yangiliklar, FAQ, matnlar
const liveDir = join(root, 'seed/data/live');
const hasLive = existsSync(join(liveDir, 'live_directions_ru.json'));
const liveStmts = [];
if (hasLive) {
  const LV = (name) => JSON.parse(readFileSync(join(liveDir, name), 'utf8'));
  const cityTr = data('cities.json');
  const cl = (ru, lang) => (lang === 'ru' ? ru : cityTr[ru]?.[lang] ?? null);
  const iata = (ru, fallback) => cityTr[ru]?.iata ?? (/^[A-Z]{3}$/.test(fallback ?? '') ? fallback : null);
  const liveMedia = (url) => {
    const m = String(url ?? '').match(/storage\/([^/]+)\/([^/?#]+)$/);
    if (!m) return null;
    for (const f of [m[2], m[2].replace(/\.[a-z0-9]+$/i, '.jpg')]) if (existsSync(join(root, 'public/seed/live', m[1], f))) return `/seed/live/${m[1]}/${f}`;
    return null;
  };
  const htmlToText = (h) =>
    String(h ?? '')
      .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n\n').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'")
      .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const push = (table, row) => {
    const cols = Object.keys(row);
    liveStmts.push(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((c) => q(row[c])).join(', ')})`);
  };
  const price = (p) => { const t = String(p ?? '').trim(); if (!t) return null; return /^[\d\s]+$/.test(t) ? `${t} ₽` : t; };
  const fmtRub = (p) => { const m = String(p ?? '').match(/^\s*(\d[\d\s]*)/); return m ? m[1].replace(/\s/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽' : null; };

  for (const t of ['directions', 'direction_categories', 'offers', 'flights', 'news']) liveStmts.push(`DELETE FROM ${t}`);

  const dirs = LV('live_directions_ru.json');
  const catIds = new Map(dirs.categories.map((c, i) => [c.name, i + 1]));
  dirs.categories.forEach((c, i) =>
    push('direction_categories', { id: i + 1, name_ru: c.name, name_uz: cl(c.name, 'uz'), name_en: cl(c.name, 'en'), name_ar: cl(c.name, 'ar'), sort: i }));

  const offers = LV('live_offers_ru.json').data;
  const offerPrice = new Map(offers.map((o) => [`${iata(o.from, o.from_code)}-${iata(o.to, o.to_code)}`, fmtRub(o.price)]));
  dirs.data.forEach((d, i) => {
    const fc = iata(d.from, d.from_code), tc = iata(d.to, d.to_code);
    push('directions', {
      category_id: catIds.get(d.category) ?? null,
      from_name_ru: d.from, from_name_uz: cl(d.from, 'uz'), from_name_en: cl(d.from, 'en'), from_name_ar: cl(d.from, 'ar'),
      to_name_ru: d.to, to_name_uz: cl(d.to, 'uz'), to_name_en: cl(d.to, 'en'), to_name_ar: cl(d.to, 'ar'),
      from_code: fc, to_code: tc, image: liveMedia(d.image),
      price_from: offerPrice.get(`${fc}-${tc}`) ?? d.price_from ?? null,
      sort: i, is_active: 1,
    });
  });

  offers.forEach((o, i) =>
    push('offers', {
      from_ru: o.from, from_uz: cl(o.from, 'uz'), from_en: cl(o.from, 'en'), from_ar: cl(o.from, 'ar'),
      to_ru: o.to, to_uz: cl(o.to, 'uz'), to_en: cl(o.to, 'en'), to_ar: cl(o.to, 'ar'),
      from_code: iata(o.from, o.from_code), to_code: iata(o.to, o.to_code),
      date: o.date_raw || o.date, price: price(o.price), image: liveMedia(o.image), sort: i, is_active: 1,
    }));

  const AIRPORT_FIX = { Внукова: 'Внуково', Домодедова: 'Домодедово' };
  LV('live_schedule_ru.json').data.forEach((f, i) => {
    const fa = AIRPORT_FIX[f.from.airport] ?? f.from.airport, ta = AIRPORT_FIX[f.to.airport] ?? f.to.airport;
    const ap = (w, lang) => (!w ? null : w === 'Внуково' ? { uz: 'Vnukovo', en: 'Vnukovo', ar: 'فنوكوفو' }[lang] : w === 'Домодедово' ? { uz: 'Domodedovo', en: 'Domodedovo', ar: 'دوموديدوفو' }[lang] : cl(w, lang) ?? w);
    push('flights', {
      type: f.type || 'regular', airline: f.airline, flight_number: f.flight_number, departure_time: f.departure_time, arrival_time: f.arrival_time,
      from_city_ru: f.from.city, from_city_uz: cl(f.from.city, 'uz'), from_city_en: cl(f.from.city, 'en'), from_city_ar: cl(f.from.city, 'ar'),
      from_airport_ru: fa, from_airport_uz: ap(fa, 'uz'), from_airport_en: ap(fa, 'en'), from_airport_ar: ap(fa, 'ar'), from_code: f.from.code,
      to_city_ru: f.to.city, to_city_uz: cl(f.to.city, 'uz'), to_city_en: cl(f.to.city, 'en'), to_city_ar: cl(f.to.city, 'ar'),
      to_airport_ru: ta, to_airport_uz: ap(ta, 'uz'), to_airport_en: ap(ta, 'en'), to_airport_ar: ap(ta, 'ar'), to_code: f.to.code,
      days: (f.days || []).join(','), period_from: f.period_from, period_to: f.period_to, duration_minutes: f.duration_minutes, distance_km: f.distance_km,
      sort: i, is_active: 1,
    });
  });

  const newsFull = ['ru', 'uz', 'en'].map((l) => LV(`live_newsfull_${l}.json`));
  newsFull[0].forEach((n, i) => {
    const same = (k) => (l) => (newsFull[l][i]?.[k] && newsFull[l][i][k] !== n[k] ? newsFull[l][i][k] : null);
    push('news', {
      slug: n.slug.slice(0, 90), name_ru: n.title, name_uz: same('title')(1), name_en: same('title')(2),
      description_ru: htmlToText(n.content), description_uz: same('content')(1) && htmlToText(same('content')(1)), description_en: same('content')(2) && htmlToText(same('content')(2)),
      date: n.date, image: liveMedia(n.image), is_active: 1,
    });
  });

  // FAQ: jonli saytdagi 2 ta aksiya (sharh uchun chegirma) mavjud ro'yxat oxiriga qo'shiladi
  LV('live_faqs_ru.json').data.forEach((f, i) =>
    push('faqs', { question_ru: f.question, answer_ru: htmlToText(f.answer), sort: 100 + i, is_active: 1 }));

  // Matnlar va kontaktlar
  const about = LV('live_about_ru.json').data, rules = LV('live_rules_ru.json').data, site = LV('live_site_ru.json').data;
  liveStmts.push(`UPDATE abouts SET content_ru = ${q(htmlToText(about.content))}, content2_ru = ${q(htmlToText(about.content2))} WHERE id = 1`);
  liveStmts.push(`UPDATE rules SET content_ru = ${q(htmlToText(rules.content))}, content2_ru = ${q(htmlToText(rules.content2))} WHERE id = 1`);
  liveStmts.push(`UPDATE settings SET location_ru = ${q('115114 Москва, метро Павелецкая, выход 2, Павелецкая площадь, дом 1')}, location_uz = ${q("Moskva, Pavelets metro bekati, 2-chiqish, Pavelets maydoni, 1-uy")}, location_en = ${q('Moscow, Paveletskaya metro station, exit 2, Paveletskaya Square, 1')}, location_ar = ${q('موسكو، محطة مترو بافيليتسكايا، المخرج 2، ساحة بافيليتسكايا 1')}, phone2 = ${q('+998 78 140 02 00')}, map_embed = ${q(site.map_embed)} WHERE id = 1`);
  liveStmts.push('CREATE TABLE IF NOT EXISTS live_import_1 (x INTEGER)');
  console.log(`jonli import: ${dirs.data.length} yo'nalish, ${offers.length} taklif, ${newsFull[0].length} yangilik`);
}


// ---- Shahar rasmlari: yo'nalish va takliflar kartochkalari uchun (jonli saytdagi haqiqiy suratlar + illyustratsiyalar)
const cityImgStmts = [];
if (hasLive) {
  const cmap = data('city-images.json');
  const liveDirs = JSON.parse(readFileSync(join(liveDir, 'live_directions_ru.json'), 'utf8')).data;
  const byId = new Map(liveDirs.map((d) => [String(d.id), d.image]));
  const resolve = (v) => {
    if (v.startsWith('photo:')) return `/seed/photos/${v.slice(6)}.jpg`;
    if (v.startsWith('art:')) return `/seed/art/${v.slice(4)}.svg`;
    if (v.startsWith('live:')) {
      const m = String(byId.get(v.slice(5)) ?? '').match(/storage\/([^/]+)\/([^/?#]+)$/);
      if (!m) return null;
      for (const f of [m[2], m[2].replace(/\.[a-z0-9]+$/i, '.jpg')]) if (existsSync(join(root, 'public/seed/live', m[1], f))) return `/seed/live/${m[1]}/${f}`;
    }
    return null;
  };
  for (const [city, v] of Object.entries(cmap)) {
    if (city.startsWith('_')) continue;
    const imgs = (Array.isArray(v) ? v : [v]).map(resolve).filter(Boolean);
    if (!imgs.length) continue;
    // bir nechta variant bo'lsa — yo'nalish id si bo'yicha navbatma-navbat (kartochkalar bir xil ko'rinmasin)
    const pick = (idExpr) => (imgs.length === 1 ? q(imgs[0]) : `CASE (${idExpr} % ${imgs.length}) ${imgs.map((im, i) => `WHEN ${i} THEN ${q(im)}`).join(' ')} END`);
    cityImgStmts.push(`UPDATE directions SET image = ${pick('id')} WHERE to_name_ru = ${q(city)}`);
    cityImgStmts.push(`UPDATE offers SET image = ${pick('id')} WHERE to_ru = ${q(city)}`);
  }
  cityImgStmts.push('CREATE TABLE IF NOT EXISTS city_images_2 (x INTEGER)');
}

// ---- Jonli kontentning 4 tilga tarjimasi (yangiliklar, biz haqimizda, qoidalar, FAQ) + valyuta belgisi
const trStmts = [];
if (hasLive) {
  const T = data('translations.json');
  const ruNews = JSON.parse(readFileSync(join(liveDir, 'live_newsfull_ru.json'), 'utf8'));
  ruNews.forEach((n, i) => {
    const tr = T.news[i];
    if (!tr) return;
    const set = [];
    for (const l of ['uz', 'en', 'ar']) if (tr[l]) set.push(`name_${l} = ${q(tr[l].title)}`, `description_${l} = ${q(tr[l].body)}`);
    trStmts.push(`UPDATE news SET ${set.join(', ')} WHERE name_ru = ${q(n.title)}`);
  });
  for (const [tbl, key] of [['abouts', 'about'], ['rules', 'rules']]) {
    const set = [];
    for (const l of ['uz', 'en', 'ar']) set.push(`content_${l} = ${q(T[key][l].content)}`, `content2_${l} = ${q(T[key][l].content2)}`);
    trStmts.push(`UPDATE ${tbl} SET ${set.join(', ')} WHERE id = 1`);
  }
  const liveFaqs = JSON.parse(readFileSync(join(liveDir, 'live_faqs_ru.json'), 'utf8')).data;
  liveFaqs.forEach((f, i) => {
    const tr = T.faqs[i];
    if (!tr) return;
    const set = [];
    for (const l of ['uz', 'en', 'ar']) set.push(`question_${l} = ${q(tr[l].q)}`, `answer_${l} = ${q(tr[l].a)}`);
    trStmts.push(`UPDATE faqs SET ${set.join(', ')} WHERE question_ru = ${q(f.question)}`);
  });
  trStmts.push("UPDATE offers SET price = REPLACE(price, ' руб', ' ₽') WHERE price LIKE '% руб'");
  trStmts.push("UPDATE directions SET price_from = REPLACE(price_from, ' руб', ' ₽') WHERE price_from LIKE '% руб'");
  trStmts.push("UPDATE faqs SET answer_ru = REPLACE(answer_ru, 'руб.', '₽') WHERE answer_ru LIKE '%руб.%'");
  trStmts.push('CREATE TABLE IF NOT EXISTS translations_1 (x INTEGER)');
}

// ---- Aviachiptalar jadvali (admin qo'shadi). Boshlang'ich qatorlar — jonli takliflardan.
const ticketStmts = [];
if (hasLive) {
  ticketStmts.push(`CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_code TEXT, to_code TEXT,
    from_city_ru TEXT, from_city_uz TEXT, from_city_en TEXT, from_city_ar TEXT,
    to_city_ru TEXT, to_city_uz TEXT, to_city_en TEXT, to_city_ar TEXT,
    depart_date TEXT NOT NULL, depart_time TEXT, arrive_time TEXT,
    airline TEXT, airline_name TEXT, flight_number TEXT,
    cabin TEXT DEFAULT 'economy', price INTEGER NOT NULL, old_price INTEGER, currency TEXT DEFAULT 'RUB',
    seats INTEGER, baggage_kg INTEGER, hand_kg INTEGER, direct INTEGER DEFAULT 1, refundable INTEGER DEFAULT 0,
    note_ru TEXT, note_uz TEXT, note_en TEXT, note_ar TEXT, image TEXT,
    sort INTEGER DEFAULT 0, is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
  ticketStmts.push('CREATE INDEX IF NOT EXISTS idx_tickets_route ON tickets (from_code, to_code, depart_date)');
  ticketStmts.push(`INSERT INTO tickets (from_code, to_code, from_city_ru, from_city_uz, from_city_en, from_city_ar, to_city_ru, to_city_uz, to_city_en, to_city_ar, depart_date, airline, airline_name, cabin, price, currency, direct, baggage_kg, hand_kg, image, sort)
    SELECT o.from_code, o.to_code, o.from_ru, o.from_uz, o.from_en, o.from_ar, o.to_ru, o.to_uz, o.to_en, o.to_ar, o.date, 'HY', 'Uzbekistan Airways', 'economy',
           CAST(REPLACE(REPLACE(REPLACE(o.price, '₽', ''), ' ', ''), 'руб', '') AS INTEGER), 'RUB', 1, 23, 8, o.image, o.sort
      FROM offers o WHERE o.date IS NOT NULL AND o.date <> '' AND CAST(REPLACE(REPLACE(REPLACE(o.price, '₽', ''), ' ', ''), 'руб', '') AS INTEGER) > 0`);
}

// ---- Shaharlar lug'ati (admin: shaharni tanlasangiz 4 tilda nomi o'zi to'ldiriladi)
{
  const all = { ...data('cities.json'), ...data('cities-extra.json') };
  const seen = new Set();
  const list = [];
  for (const [ru, v] of Object.entries(all)) {
    if (!v.iata || seen.has(v.iata)) continue;
    seen.add(v.iata);
    list.push({ code: v.iata, ru, uz: v.uz, en: v.en, ar: v.ar });
  }
  list.sort((a, b) => a.en.localeCompare(b.en));
  writeFileSync(join(root, 'src/lib/cities.js'), `// AVTOMATIK YARATILGAN: node scripts/build-seed.mjs\nexport const CITIES = ${JSON.stringify(list)};\n`);
}

// ---- Professional funksiyalar: ariza->sotuv, narx kuzatuvi, sharhlar
const proStmts = [
  'ALTER TABLE leads ADD COLUMN ticket_id INTEGER',
  'ALTER TABLE leads ADD COLUMN sale_amount INTEGER',
  `CREATE TABLE IF NOT EXISTS price_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, phone TEXT NOT NULL,
    from_code TEXT NOT NULL, to_code TEXT NOT NULL, max_price INTEGER, lang TEXT,
    is_active INTEGER DEFAULT 1, last_notified TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)`,
  'CREATE INDEX IF NOT EXISTS idx_alerts_route ON price_alerts (from_code, to_code)',
  `CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, rating INTEGER DEFAULT 5, source TEXT, date TEXT,
    text_ru TEXT, text_uz TEXT, text_en TEXT, text_ar TEXT, sort INTEGER DEFAULT 0, is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP)`,
];

const patches = [{ id: 'ar', check: "SELECT 1 AS x FROM pragma_table_info('settings') WHERE name = 'slogan_ar'", stmts: arStmts }];
if (hasLive) patches.push({ id: 'live1', check: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'live_import_1'", stmts: liveStmts });
if (hasLive) patches.push({ id: 'cities2', check: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'city_images_2'", stmts: cityImgStmts });
if (hasLive) patches.push({ id: 'tr1', check: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'translations_1'", stmts: trStmts });
if (hasLive) patches.push({ id: 'tickets1', check: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'tickets'", stmts: ticketStmts });
patches.push({ id: 'pro1', check: "SELECT 1 AS x FROM pragma_table_info('leads') WHERE name = 'ticket_id'", stmts: proStmts });
patches.push({ id: 'an1', check: "SELECT 1 AS x FROM pragma_table_info('leads') WHERE name = 'sold_at'", stmts: [
  'ALTER TABLE leads ADD COLUMN sold_at TEXT', 'ALTER TABLE leads ADD COLUMN sold_to TEXT',
  "UPDATE leads SET sold_at = COALESCE(updated_at, created_at) WHERE status = 'sold' AND sold_at IS NULL",
] });
patches.push({ id: 'logo2', check: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'patch_logo2'", stmts: [
  "UPDATE settings SET logo = '/seed/settings/logo-v2.png', logo_footer = '/seed/settings/logo-v2.png', favicon = '/seed/settings/logo-v2.png'",
  'CREATE TABLE patch_logo2 (x INTEGER)',
] });
patches.push({ id: 'logo3', check: "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'patch_logo3'", stmts: [
  "UPDATE settings SET logo = '/seed/settings/logo-v3.png', logo_footer = '/seed/settings/logo-v3.png', favicon = '/seed/settings/logo-v3.png'",
  'CREATE TABLE patch_logo3 (x INTEGER)',
] });
// seed.sql (D1 qo'lda yuklash uchun) ham arabcha tarjimalarni oladi
out.push(...arStmts.map((x) => x + ';'));
if (hasLive) out.push(...liveStmts.map((x) => x + ';'), ...cityImgStmts.map((x) => x + ';'));
writeFileSync(join(root, 'seed/seed.sql'), out.join('\n') + '\n');
mkdirSync(join(root, 'src/generated'), { recursive: true });

// CSS/JS ni Worker ichiga joylaymiz (Workers Assets ishlatilmasa ham ishlashi uchun)
const TYPES = { css: 'text/css; charset=utf-8', js: 'application/javascript; charset=utf-8' };
const files = {};
const hash = createHash('sha256');
for (const f of readdirSync(join(root, 'public/assets')).sort()) {
  const ext = f.split('.').pop();
  if (!TYPES[ext]) continue;
  const body = readFileSync(join(root, 'public/assets', f), 'utf8');
  files[f] = { type: TYPES[ext], body };
  hash.update(f + body);
}
writeFileSync(
  join(root, 'src/generated/assets.js'),
  `// AVTOMATIK YARATILGAN: node scripts/build-seed.mjs — qo'lda tahrirlamang\nexport const ASSET_V = '${hash.digest('hex').slice(0, 10)}';\nexport const FILES = ${JSON.stringify(files)};\n`
);
writeFileSync(
  join(root, 'src/generated/sql.js'),
  `// AVTOMATIK YARATILGAN: node scripts/build-seed.mjs — qo'lda tahrirlamang\nexport const SCHEMA = ${JSON.stringify(schema, null, 1)};\nexport const SEED = ${JSON.stringify(seed)};\nexport const PATCHES = ${JSON.stringify(patches)};\n`
);
console.log(`seed/seed.sql tayyor: ${out.length} qator`);
if (missing.size) console.warn('Tarjimasi yo\'q shahar/aeroportlar (ruscha qoladi):', [...missing].join(', '));

function pick(obj, keys) {
  return Object.fromEntries(keys.map((k) => [k, obj[k] ?? null]));
}
