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
  logo: media('settings', setting.logo),
  logo_footer: media('settings', setting.logo),
  favicon: media('settings', setting.logo),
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
const patches = [{ id: 'ar', check: "SELECT 1 AS x FROM pragma_table_info('settings') WHERE name = 'slogan_ar'", stmts: arStmts }];
// seed.sql (D1 qo'lda yuklash uchun) ham arabcha tarjimalarni oladi
out.push(...arStmts.map((x) => x + ';'));
writeFileSync(join(root, 'seed/seed.sql'), out.join('\n') + '\n');
const seed = out.filter((x) => x.startsWith('INSERT '));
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
