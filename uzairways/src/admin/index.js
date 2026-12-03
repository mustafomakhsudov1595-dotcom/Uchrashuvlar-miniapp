// Admin panel: kirish, sessiya, CRUD API, rasm yuklash
import { json, html, parseCookies, clientIp, rateLimit, trimOrNull, slugify, esc } from '../lib/util.js';
import { hashPassword, verifyPassword, createSession, clearSessionCookie, readSession, SESSION_COOKIE } from '../lib/auth.js';
import { STATUSES, sendTelegram } from '../lib/leads.js';
import { ASSET_V } from '../generated/assets.js';
import { CITIES } from '../lib/cities.js';
import { translateMany, generateImage, hasAI } from '../lib/ai.js';
import { RESOURCES, SINGLES, PAGE_FIELDS, PAGE_KEYS, PAGE_LABELS, columnsOf, LANGS } from './resources.js';

const ADMIN_CSP = "default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
const baseHeaders = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'content-security-policy': ADMIN_CSP };

const page = (mode) =>
  html(
    `<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0a1530"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap"><title>Admin — Uzbekistan Airways</title><link rel="stylesheet" href="/assets/admin.css?v=${ASSET_V}"></head><body><div id="app" data-mode="${esc(mode)}"></div><script src="/assets/admin.js?v=${ASSET_V}"></script></body></html>`,
    200,
    baseHeaders
  );

const apiErr = (message, status = 400, extra = {}) => json({ message, ...extra }, status, baseHeaders);
const apiOk = (data = {}, status = 200, headers = {}) => json(data, status, { ...baseHeaders, ...headers });

export async function handleAdmin(request, env, ctx, url) {
  const { pathname } = url;
  const secure = url.protocol === 'https:';

  if (!env.SESSION_SECRET) return html('SESSION_SECRET sozlanmagan. `wrangler secret put SESSION_SECRET` buyrug‘ini bajaring.', 500, baseHeaders);

  const cookie = parseCookies(request)[SESSION_COOKIE];
  const user = await readSession(env, cookie);

  // ----- sahifalar -----
  if (!pathname.startsWith('/admin/api/')) {
    if (pathname === '/setup') {
      const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first())?.n ?? 0;
      if (n > 0) return Response.redirect(url.origin + '/login', 302);
      return page('setup');
    }
    if (pathname === '/login') {
      if (user) return Response.redirect(url.origin + '/admin', 302);
      const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first())?.n ?? 0;
      if (n === 0) return Response.redirect(url.origin + '/setup', 302);
      return page('login');
    }
    if (!user) return Response.redirect(url.origin + '/login', 302);
    return page('admin');
  }

  // ----- API -----
  const path = pathname.slice('/admin/api/'.length).replace(/\/$/, '');
  const seg = path.split('/');
  const method = request.method;

  // CSRF himoyasi: o'zgartiruvchi so'rovlar maxsus sarlavhani talab qiladi (cross-site forma yubora olmaydi)
  if (method !== 'GET' && request.headers.get('x-requested-with') !== 'uza') return apiErr('Forbidden', 403);

  if (path === 'login' && method === 'POST') return login(request, env, secure);
  if (path === 'setup' && method === 'POST') return setup(request, env, secure);
  if (!user) return apiErr('Unauthorized', 401);

  try {
    if (path === 'logout' && method === 'POST') return apiOk({ ok: true }, 200, { 'set-cookie': clearSessionCookie(secure) });
    if (path === 'me') return apiOk({ user });
    if (path === 'meta') return apiOk(await meta(env));
    if (path === 'dashboard') return apiOk(await dashboard(env));
    if (path === 'analytics') return apiOk(await analytics(env));
    if (path === 'upload' && method === 'POST') return upload(request, env);
    if (path === 'telegram/test' && method === 'POST') return telegramTest(request, env);
    if (path === 'profile' && method === 'PUT') return profile(request, env, user, secure);

    if (path === 'ai/translate' && method === 'POST') return aiTranslate(request, env, user);
    if (path === 'ai/image' && method === 'POST') return aiImage(request, env, user);
    if (path === 'tickets/bulk' && method === 'POST') return ticketsBulk(request, env);
    if (path === 'tickets/import' && method === 'POST') return ticketsImport(request, env);
    if (path === 'backup' && method === 'GET') return backupDownload(env);
    if (path === 'backup/list' && method === 'GET') return apiOk({ keys: env.STATIC ? (await env.STATIC.list({ prefix: 'backup/' })).keys.map((k) => k.name).sort().reverse() : [] });
    if (path === 'backup/save' && method === 'POST') { const { saveBackup } = await import('../lib/alerts.js'); return apiOk({ key: await saveBackup(env) }); }
    if (seg[0] === 'leads') return leads(request, env, url, seg, method);
    if (seg[0] === 'users') return users(request, env, seg, method, user);
    if (seg[0] === 's' && seg[1]) return single(request, env, seg[1], method);
    if (seg[0] === 'pages') return pageImages(request, env, seg[1], method);
    if (seg[0] === 'r' && seg[1]) return resource(request, env, seg, method);
  } catch (e) {
    console.error('admin api', e?.stack || e);
    return apiErr('Server error', 500);
  }
  return apiErr('Not found', 404);
}

// ---------------- auth ----------------
async function body(request) {
  try {
    return (await request.json()) ?? {};
  } catch {
    return {};
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function login(request, env, secure) {
  const ip = clientIp(request);
  if (!(await rateLimit(env, `login:${ip}`, 8, 60))) return apiErr('Juda ko‘p urinish. Bir daqiqadan so‘ng qayta urinib ko‘ring.', 429);
  const b = await body(request);
  const email = String(b.email ?? '').trim().toLowerCase();
  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first();
  // vaqt farqini kamaytirish uchun foydalanuvchi bo'lmasa ham xeshlash bajariladi
  const ok = user ? await verifyPassword(String(b.password ?? ''), user.password_hash) : (await hashPassword('x'), false);
  if (!ok) return apiErr('Email yoki parol noto‘g‘ri.', 401);
  return apiOk({ ok: true }, 200, { 'set-cookie': await createSession(env, user, secure) });
}

async function setup(request, env, secure) {
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first())?.n ?? 0;
  if (n > 0) return apiErr('Administrator allaqachon yaratilgan.', 403);
  const b = await body(request);
  if (env.SETUP_TOKEN && b.token !== env.SETUP_TOKEN) return apiErr('Sozlash kodi noto‘g‘ri.', 403);
  const name = trimOrNull(b.name, 100);
  const email = String(b.email ?? '').trim().toLowerCase();
  const password = String(b.password ?? '');
  if (!name) return apiErr('Ismni kiriting.');
  if (!EMAIL_RE.test(email)) return apiErr('Email noto‘g‘ri.');
  if (password.length < 8) return apiErr('Parol kamida 8 belgi bo‘lsin.');
  const hash = await hashPassword(password);
  // poyga holatiga qarshi: faqat jadval bo'sh bo'lsa qo'shiladi
  const res = await env.DB.prepare('INSERT INTO users (name, email, password_hash) SELECT ?1, ?2, ?3 WHERE NOT EXISTS (SELECT 1 FROM users)').bind(name, email, hash).run();
  if (!res.meta?.changes) return apiErr('Administrator allaqachon yaratilgan.', 403);
  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first();
  return apiOk({ ok: true }, 200, { 'set-cookie': await createSession(env, user, secure) });
}

async function profile(request, env, me, secure) {
  const b = await body(request);
  const cur = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(me.id).first();
  const name = trimOrNull(b.name, 100);
  const email = String(b.email ?? '').trim().toLowerCase();
  if (!name) return apiErr('Ismni kiriting.');
  if (!EMAIL_RE.test(email)) return apiErr('Email noto‘g‘ri.');
  const dup = await env.DB.prepare('SELECT id FROM users WHERE email = ?1 AND id != ?2').bind(email, me.id).first();
  if (dup) return apiErr('Bu email band.');
  let hash = cur.password_hash;
  if (b.password) {
    if (String(b.password).length < 8) return apiErr('Parol kamida 8 belgi bo‘lsin.');
    if (!(await verifyPassword(String(b.current_password ?? ''), cur.password_hash))) return apiErr('Joriy parol noto‘g‘ri.');
    hash = await hashPassword(String(b.password));
  }
  await env.DB.prepare("UPDATE users SET name = ?1, email = ?2, password_hash = ?3, updated_at = datetime('now') WHERE id = ?4").bind(name, email, hash, me.id).run();
  const headers = hash !== cur.password_hash ? { 'set-cookie': await createSession(env, { id: me.id, password_hash: hash }, secure) } : {};
  return apiOk({ ok: true }, 200, headers);
}

// ---------------- meta / dashboard ----------------
async function meta(env) {
  const cats = (await env.DB.prepare('SELECT id, name_ru, name_uz FROM direction_categories ORDER BY sort, id').all()).results ?? [];
  const strip = (res) => ({ ...res, fields: res.fields });
  return {
    resources: Object.fromEntries(Object.entries(RESOURCES).map(([k, v]) => [k, strip(v)])),
    singles: SINGLES,
    pageFields: PAGE_FIELDS,
    pageKeys: PAGE_KEYS.map((k) => ({ key: k, label: PAGE_LABELS[k] })),
    refs: { direction_categories: cats.map((c) => ({ id: c.id, label: c.name_ru || c.name_uz })) },
    statuses: STATUSES,
    langs: LANGS,
    cities: CITIES,
    ai: hasAI(env),
    maxUpload: uploadLimit(env),
  };
}

async function dashboard(env) {
  const one = async (sql) => (await env.DB.prepare(sql).first())?.n ?? 0;
  const [newLeads, todayLeads, totalLeads, offers, news, directions, flights, tickets, ticketsUpcoming] = await Promise.all([
    one("SELECT COUNT(*) AS n FROM leads WHERE status = 'new'"),
    one("SELECT COUNT(*) AS n FROM leads WHERE date(created_at) = date('now')"),
    one('SELECT COUNT(*) AS n FROM leads'),
    one("SELECT COUNT(*) AS n FROM offers WHERE is_active = 1 AND (date IS NULL OR date >= date('now', '+5 hours'))"),
    one('SELECT COUNT(*) AS n FROM news WHERE is_active = 1'),
    one('SELECT COUNT(*) AS n FROM directions WHERE is_active = 1'),
    one('SELECT COUNT(*) AS n FROM flights WHERE is_active = 1'),
    one('SELECT COUNT(*) AS n FROM tickets'),
    one("SELECT COUNT(*) AS n FROM tickets WHERE is_active = 1 AND depart_date >= date('now', '+5 hours')"),
  ]);
  const byDay = (await env.DB.prepare("SELECT date(created_at) AS d, COUNT(*) AS n FROM leads WHERE created_at >= datetime('now', '-13 days') GROUP BY date(created_at)").all()).results ?? [];
  const statusCounts = Object.fromEntries(((await env.DB.prepare('SELECT status, COUNT(*) AS n FROM leads GROUP BY status').all()).results ?? []).map((r) => [r.status, r.n]));
  const revenue = await one("SELECT COALESCE(SUM(sale_amount), 0) AS n FROM leads WHERE status = 'sold'");
  const upcoming = (await env.DB.prepare("SELECT id, from_code, to_code, depart_date, depart_time, price, currency, seats FROM tickets WHERE is_active = 1 AND depart_date >= date('now', '+5 hours') ORDER BY depart_date, depart_time LIMIT 5").all()).results ?? [];
  const topRoutes = (await env.DB.prepare("SELECT subject AS s, COUNT(*) AS n FROM leads WHERE subject IS NOT NULL AND subject <> '' GROUP BY subject ORDER BY n DESC LIMIT 5").all()).results ?? [];
  const latest = (await env.DB.prepare('SELECT id, name, phone, subject, source, status, created_at FROM leads ORDER BY id DESC LIMIT 6').all()).results ?? [];
  return { counts: { newLeads, todayLeads, totalLeads, offers, news, directions, flights, tickets, ticketsUpcoming }, latest, byDay, topRoutes, statusCounts, revenue, upcoming };
}

// ---------------- shahar lug'ati + avto-tarjima ----------------
const CITY_BY_CODE = new Map(CITIES.map((c) => [c.code, c]));
const CITY_BY_NAME = new Map();
for (const c of CITIES) for (const l of LANGS) if (c[l]) CITY_BY_NAME.set(c[l].toLowerCase(), c);

function applyCities(fields, values) {
  for (const fl of fields) {
    if (fl.t !== 'city' || !fl.names || !(fl.n in values)) continue;
    const c = CITY_BY_CODE.get(values[fl.n]);
    for (const l of LANGS) values[`${fl.names}_${l}`] = c ? c[l] : null;
  }
}

/** Bitta tilda yozilsa, qolgan tillarga avtomatik tarjima (shahar nomlari lug'atdan). */
async function fillTranslations(env, fields, values, existing, input) {
  if (input?.__tr === false || input?.__tr === 'false') return;
  const jobs = [];
  for (const fl of fields) {
    if (!fl.i18n || !['text', 'textarea'].includes(fl.t)) continue;
    const cur = (l) => { const c = `${fl.n}_${l}`; return c in values ? values[c] : existing?.[c]; };
    const edited = LANGS.filter((l) => { const c = `${fl.n}_${l}`; return c in values && values[c] && values[c] !== (existing?.[c] ?? null); });
    const filled = LANGS.filter((l) => cur(l));
    if (!filled.length) continue;
    // faqat bitta til tahrirlangan bo'lsa — boshqalar qayta tarjima qilinadi; aks holda faqat bo'shlari to'ldiriladi
    const src = edited.length === 1 ? edited[0] : ['uz', 'ru', 'en', 'ar'].find((l) => filled.includes(l));
    const targets = edited.length === 1 ? LANGS.filter((l) => l !== src) : LANGS.filter((l) => !cur(l));
    if (!targets.length) continue;
    const text = cur(src);
    const city = fl.t === 'text' ? CITY_BY_NAME.get(String(text).trim().toLowerCase()) : null;
    if (city) { for (const l of targets) values[`${fl.n}_${l}`] = city[l]; continue; }
    if (!env.AI) {
      for (const l of targets) if (!cur(l)) values[`${fl.n}_${l}`] = null;
      continue;
    }
    jobs.push(translateMany(env, text, src, targets).then((r) => { for (const [l, v] of Object.entries(r)) values[`${fl.n}_${l}`] = v; }));
  }
  await Promise.all(jobs.slice(0, 14));
}

async function finalize(env, fields, values, existing, input) {
  applyCities(fields, values);
  await fillTranslations(env, fields, values, existing, input);
}

// ---------------- qiymatlarni tozalash ----------------
const IMG_OK = /^(\/seed\/|\/media\/|https:\/\/)[^\s"'<>]+$/;

function coerce(field, raw, current) {
  const v = raw === undefined ? undefined : raw;
  if (v === undefined) return undefined; // yuborilmagan maydon o'zgarmaydi
  switch (field.t) {
    case 'number': {
      if (v === '' || v === null) return null;
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n >= 0 && n < 1e9 ? n : null;
    }
    case 'toggle':
      return v ? 1 : 0;
    case 'date':
      return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? v.trim() : null;
    case 'image': {
      const s = trimOrNull(v, 500);
      return s && IMG_OK.test(s) ? s : null;
    }
    case 'days': {
      const arr = (Array.isArray(v) ? v : String(v ?? '').split(',')).map((x) => parseInt(x, 10)).filter((x) => x >= 1 && x <= 7);
      return [...new Set(arr)].sort().join(',') || null;
    }
    case 'color': {
      const s = trimOrNull(v, 7);
      if (!s) return null;
      return /^#[0-9a-fA-F]{6}$/.test(s) ? s : current ?? null; // noto'g'ri rang — eskisi qoladi
    }
    case 'select': {
      const s = trimOrNull(v, 60);
      return s && (!field.options || field.options.includes(s)) ? s : null;
    }
    case 'city': {
      const c = String(v ?? '').trim().toUpperCase();
      return CITY_BY_CODE.has(c) ? c : null;
    }
    case 'ref': {
      const n = parseInt(v, 10);
      return Number.isInteger(n) && n > 0 ? n : null;
    }
    case 'secret': {
      const s = trimOrNull(v, 300);
      return s ?? current; // bo'sh yuborilsa — eskisi qoladi
    }
    case 'textarea':
      return trimOrNull(v, 20000);
    default:
      return trimOrNull(v, field.max ?? 500);
  }
}

function buildValues(fields, input, existing = null) {
  const out = {};
  const missing = [];
  for (const c of columnsOf(fields)) {
    const val = coerce(c, input?.[c.col], existing?.[c.col]);
    if (val !== undefined) out[c.col] = val;
    // majburiy: i18n maydonlarda kamida ru yoki biror til to'ldirilgan bo'lsin
  }
  for (const fl of fields) {
    if (!fl.req) continue;
    const cols = fl.i18n ? LANGS.map((l) => `${fl.n}_${l}`) : [fl.n];
    const has = cols.some((c) => (c in out ? out[c] : existing?.[c]) !== null && (c in out ? out[c] : existing?.[c]) !== undefined && (c in out ? out[c] : existing?.[c]) !== '');
    if (!has) missing.push(fl.l);
  }
  return { values: out, missing };
}

// ---------------- umumiy CRUD ----------------
async function resource(request, env, seg, method) {
  const def = RESOURCES[seg[1]];
  if (!def) return apiErr('Not found', 404);
  const t = def.table;
  const id = seg[2] && /^\d+$/.test(seg[2]) ? Number(seg[2]) : null;

  if (method === 'GET' && !seg[2]) {
    const rows = (await env.DB.prepare(`SELECT * FROM ${t} ORDER BY ${def.order} LIMIT 1000`).all()).results ?? [];
    return apiOk({ rows });
  }
  if (method === 'GET' && id) {
    const row = await env.DB.prepare(`SELECT * FROM ${t} WHERE id = ?1`).bind(id).first();
    return row ? apiOk({ row }) : apiErr('Not found', 404);
  }

  if (method === 'POST' && seg[2] === 'reorder') {
    const b = await body(request);
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Number.isInteger).slice(0, 1000);
    if (!def.sortable || !ids.length) return apiErr('Invalid');
    await env.DB.batch(ids.map((i, n) => env.DB.prepare(`UPDATE ${t} SET sort = ?1 WHERE id = ?2`).bind(n, i)));
    return apiOk({ ok: true });
  }

  if (method === 'POST' && id && seg[3] === 'duplicate') {
    const row = await env.DB.prepare(`SELECT * FROM ${t} WHERE id = ?1`).bind(id).first();
    if (!row) return apiErr('Not found', 404);
    const { id: _id, created_at: _c, slug: _s, ...copy } = row;
    if (t === 'news') copy.slug = await uniqueSlug(env, (row.slug || 'news') + '-copy', null);
    if (def.sortable) copy.sort = (await env.DB.prepare(`SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM ${t}`).first()).n;
    const cols = Object.keys(copy);
    const res = await env.DB.prepare(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map((_, i) => '?' + (i + 1)).join(',')})`).bind(...cols.map((c) => copy[c])).run();
    return apiOk({ id: res.meta?.last_row_id }, 201);
  }

  if (method === 'POST' && id && seg[3] === 'toggle' && def.toggle) {
    await env.DB.prepare(`UPDATE ${t} SET is_active = 1 - is_active WHERE id = ?1`).bind(id).run();
    const row = await env.DB.prepare(`SELECT id, is_active FROM ${t} WHERE id = ?1`).bind(id).first();
    return apiOk({ row });
  }

  if (method === 'POST' && !seg[2]) {
    const input = await body(request);
    const { values, missing } = buildValues(def.fields, input);
    if (missing.length) return apiErr(`To‘ldiring: ${missing.join(', ')}`, 422);
    await finalize(env, def.fields, values, null, input);
    if (def.toggle) values.is_active = input.is_active === undefined ? 1 : input.is_active ? 1 : 0;
    if (def.sortable) values.sort = (await env.DB.prepare(`SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM ${t}`).first()).n;
    if (t === 'news') values.slug = await uniqueSlug(env, values.slug || slugify(values.name_ru || values.name_uz || values.name_en || 'news'), null);
    const cols = Object.keys(values);
    const res = await env.DB.prepare(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map((_, i) => '?' + (i + 1)).join(',')})`).bind(...cols.map((c) => values[c])).run();
    return apiOk({ id: res.meta?.last_row_id }, 201);
  }

  if (method === 'PUT' && id) {
    const existing = await env.DB.prepare(`SELECT * FROM ${t} WHERE id = ?1`).bind(id).first();
    if (!existing) return apiErr('Not found', 404);
    const input = await body(request);
    const { values, missing } = buildValues(def.fields, input, existing);
    if (missing.length) return apiErr(`To‘ldiring: ${missing.join(', ')}`, 422);
    await finalize(env, def.fields, values, existing, input);
    if (def.toggle && input.is_active !== undefined) values.is_active = input.is_active ? 1 : 0;
    if (t === 'news') values.slug = await uniqueSlug(env, values.slug || slugify(values.name_ru || existing.name_ru || 'news'), id);
    const cols = Object.keys(values);
    if (cols.length) await env.DB.prepare(`UPDATE ${t} SET ${cols.map((c, i) => `${c} = ?${i + 1}`).join(', ')} WHERE id = ?${cols.length + 1}`).bind(...cols.map((c) => values[c]), id).run();
    return apiOk({ ok: true });
  }

  if (method === 'DELETE' && id) {
    if (t === 'direction_categories') await env.DB.prepare('UPDATE directions SET category_id = NULL WHERE category_id = ?1').bind(id).run();
    await env.DB.prepare(`DELETE FROM ${t} WHERE id = ?1`).bind(id).run();
    return apiOk({ ok: true });
  }
  return apiErr('Method not allowed', 405);
}

async function uniqueSlug(env, base, ignoreId) {
  let slug = slugify(base) || 'news';
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? slug : `${slug}-${i + 1}`;
    const row = await env.DB.prepare('SELECT id FROM news WHERE slug = ?1').bind(candidate).first();
    if (!row || row.id === ignoreId) return candidate;
  }
  return `${slug}-${Date.now()}`;
}

// ---------------- bitta qatorli (settings / abouts / rules) ----------------
async function single(request, env, name, method) {
  const def = SINGLES[name];
  if (!def) return apiErr('Not found', 404);
  const fields = def.groups.flatMap((g) => g.fields);
  const row = (await env.DB.prepare(`SELECT * FROM ${def.table} WHERE id = 1`).first()) ?? {};
  if (method === 'GET') {
    // maxfiy qiymatni brauzerga yubormaymiz
    const safe = { ...row };
    for (const fl of fields) if (fl.t === 'secret') safe[fl.n] = row[fl.n] ? '••••••••' : '';
    return apiOk({ row: safe });
  }
  if (method === 'PUT') {
    const input = await body(request);
    for (const fl of fields) if (fl.t === 'secret' && input[fl.n] === '••••••••') delete input[fl.n];
    const { values } = buildValues(fields, input, row);
    await finalize(env, fields, values, row, input);
    const cols = Object.keys(values);
    if (!cols.length) return apiOk({ ok: true });
    const exists = (await env.DB.prepare(`SELECT 1 AS x FROM ${def.table} WHERE id = 1`).first()) != null;
    if (exists) {
      await env.DB.prepare(`UPDATE ${def.table} SET ${cols.map((c, i) => `${c} = ?${i + 1}`).join(', ')} WHERE id = 1`).bind(...cols.map((c) => values[c])).run();
    } else {
      await env.DB.prepare(`INSERT INTO ${def.table} (id, ${cols.join(',')}) VALUES (1, ${cols.map((_, i) => '?' + (i + 1)).join(',')})`).bind(...cols.map((c) => values[c])).run();
    }
    return apiOk({ ok: true });
  }
  return apiErr('Method not allowed', 405);
}

// ---------------- sahifa bannerlari ----------------
async function pageImages(request, env, key, method) {
  if (method === 'GET' && !key) {
    const rows = (await env.DB.prepare('SELECT * FROM page_images').all()).results ?? [];
    return apiOk({ rows });
  }
  if (!key || !PAGE_KEYS.includes(key)) return apiErr('Not found', 404);
  if (method === 'GET') return apiOk({ row: (await env.DB.prepare('SELECT * FROM page_images WHERE name = ?1').bind(key).first()) ?? { name: key } });
  if (method === 'PUT') {
    const input = await body(request);
    const existing = await env.DB.prepare('SELECT * FROM page_images WHERE name = ?1').bind(key).first();
    const { values } = buildValues(PAGE_FIELDS, input, existing);
    await finalize(env, PAGE_FIELDS, values, existing, input);
    const cols = Object.keys(values);
    if (!existing) await env.DB.prepare('INSERT INTO page_images (name) VALUES (?1)').bind(key).run();
    if (cols.length) await env.DB.prepare(`UPDATE page_images SET ${cols.map((c, i) => `${c} = ?${i + 1}`).join(', ')} WHERE name = ?${cols.length + 1}`).bind(...cols.map((c) => values[c]), key).run();
    return apiOk({ ok: true });
  }
  return apiErr('Method not allowed', 405);
}

// ---------------- arizalar ----------------
async function leads(request, env, url, seg, method) {
  const id = seg[1] && /^\d+$/.test(seg[1]) ? Number(seg[1]) : null;

  if (method === 'GET' && (!seg[1] || seg[1] === 'export')) {
    const status = url.searchParams.get('status');
    const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
    const where = [];
    const binds = [];
    if (status && STATUSES.includes(status)) { binds.push(status); where.push(`status = ?${binds.length}`); }
    if (q) {
      const like = `%${q.replace(/[%_]/g, '')}%`;
      binds.push(like);
      where.push(`(name LIKE ?${binds.length} OR phone LIKE ?${binds.length} OR subject LIKE ?${binds.length} OR comment LIKE ?${binds.length})`);
    }
    const W = where.length ? 'WHERE ' + where.join(' AND ') : '';
    if (seg[1] === 'export') {
      const rows = (await env.DB.prepare(`SELECT * FROM leads ${W} ORDER BY id DESC LIMIT 20000`).bind(...binds).all()).results ?? [];
      const cols = ['id', 'created_at', 'name', 'phone', 'subject', 'comment', 'source', 'status', 'admin_note', 'page'];
      // CSV in'ektsiyasidan (=,+,-,@) himoya
      const cell = (v) => {
        let s = String(v ?? '').replace(/"/g, '""');
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return `"${s}"`;
      };
      const csv = '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
      return new Response(csv, { headers: { ...baseHeaders, 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="leads.csv"' } });
    }
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const per = 25;
    const total = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM leads ${W}`).bind(...binds).first()).n;
    const rows = (await env.DB.prepare(`SELECT * FROM leads ${W} ORDER BY id DESC LIMIT ${per} OFFSET ${(page - 1) * per}`).bind(...binds).all()).results ?? [];
    const counts = Object.fromEntries(((await env.DB.prepare('SELECT status, COUNT(*) AS n FROM leads GROUP BY status').all()).results ?? []).map((r) => [r.status, r.n]));
    return apiOk({ rows, total, page, pages: Math.max(1, Math.ceil(total / per)), counts });
  }

  if (method === 'PUT' && id) {
    const b = await body(request);
    const sets = [];
    const binds = [];
    if (b.status !== undefined) {
      if (!STATUSES.includes(b.status)) return apiErr('Status noto‘g‘ri.');
      binds.push(b.status); sets.push(`status = ?${binds.length}`);
    }
    if (b.sale_amount !== undefined) { const n = parseInt(b.sale_amount, 10); binds.push(Number.isInteger(n) && n >= 0 ? n : null); sets.push(`sale_amount = ?${binds.length}`); }
    if (b.sold_to !== undefined) {
      const c = String(b.sold_to ?? '').trim().toUpperCase();
      binds.push(CITY_BY_CODE.has(c) ? c : null); sets.push(`sold_to = ?${binds.length}`);
    }
    if (b.status !== undefined) {
      const was = await env.DB.prepare('SELECT status FROM leads WHERE id = ?1').bind(id).first();
      if (b.status === 'sold' && was?.status !== 'sold') sets.push("sold_at = datetime('now')");
      if (b.status !== 'sold' && was?.status === 'sold') sets.push('sold_at = NULL');
    }
    if (b.status === 'sold') {
      // sotilganda biriktirilgan chiptaning bo'sh o'rinlari 1 taga kamayadi (faqat birinchi marta)
      const cur = await env.DB.prepare('SELECT status, ticket_id FROM leads WHERE id = ?1').bind(id).first();
      if (cur && cur.status !== 'sold' && cur.ticket_id) await env.DB.prepare('UPDATE tickets SET seats = MAX(seats - 1, 0) WHERE id = ?1 AND seats IS NOT NULL').bind(cur.ticket_id).run();
    }
    if (b.admin_note !== undefined) { binds.push(trimOrNull(b.admin_note, 2000)); sets.push(`admin_note = ?${binds.length}`); }
    if (!sets.length) return apiOk({ ok: true });
    binds.push(id);
    await env.DB.prepare(`UPDATE leads SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?${binds.length}`).bind(...binds).run();
    return apiOk({ ok: true });
  }
  if (method === 'DELETE' && id) {
    await env.DB.prepare('DELETE FROM leads WHERE id = ?1').bind(id).run();
    return apiOk({ ok: true });
  }
  return apiErr('Not found', 404);
}

// ---------------- tahlil (sotuv statistikasi) ----------------
function guessCity(subject) {
  const t = String(subject ?? '').toLowerCase();
  let best = null, at = -1;
  for (const [name, c] of CITY_BY_NAME) { if (name.length < 3) continue; const i = t.lastIndexOf(name); if (i > at) { at = i; best = c.code; } }
  return best;
}

async function analytics(env) {
  const rows = (await env.DB.prepare(`SELECT l.id, COALESCE(l.sold_at, l.updated_at, l.created_at) AS at, l.sale_amount AS amt, l.sold_to, l.subject, t.to_code AS tk_to
    FROM leads l LEFT JOIN tickets t ON t.id = l.ticket_id WHERE l.status = 'sold' AND COALESCE(l.sold_at, l.updated_at, l.created_at) >= datetime('now', '-400 days')`).all()).results ?? [];
  const now = Date.now();
  const ts = (x) => Date.parse(String(x).replace(' ', 'T') + 'Z');
  const sales = rows.map((r) => ({ t: ts(r.at), amt: r.amt || 0, to: r.sold_to || r.tk_to || guessCity(r.subject) || '?' })).filter((x) => Number.isFinite(x.t));
  const periods = {};
  for (const [k, days] of [['week', 7], ['month', 30], ['year', 365]]) {
    const from = now - days * 864e5;
    const list = sales.filter((x) => x.t >= from);
    const prevList = sales.filter((x) => x.t < from && x.t >= from - days * 864e5);
    const cities = new Map();
    for (const x of list) { const c = cities.get(x.to) ?? { code: x.to, n: 0, rev: 0 }; c.n++; c.rev += x.amt; cities.set(x.to, c); }
    periods[k] = {
      count: list.length, revenue: list.reduce((a, x) => a + x.amt, 0),
      prevCount: prevList.length, prevRevenue: prevList.reduce((a, x) => a + x.amt, 0),
      cities: [...cities.values()].sort((a, b) => b.n - a.n || b.rev - a.rev).slice(0, 12),
    };
  }
  const day = (t) => new Date(t + 5 * 36e5).toISOString().slice(0, 10);
  const daily = [];
  for (let i = 29; i >= 0; i--) { const d = day(now - i * 864e5); const l = sales.filter((x) => day(x.t) === d); daily.push({ d, n: l.length, rev: l.reduce((a, x) => a + x.amt, 0) }); }
  const monthly = [];
  for (let i = 11; i >= 0; i--) {
    const dt = new Date(now); dt.setUTCDate(1); dt.setUTCMonth(dt.getUTCMonth() - i);
    const m = dt.toISOString().slice(0, 7);
    const l = sales.filter((x) => new Date(x.t).toISOString().slice(0, 7) === m);
    monthly.push({ m, n: l.length, rev: l.reduce((a, x) => a + x.amt, 0) });
  }
  const one = async (q) => (await env.DB.prepare(q).first())?.n ?? 0;
  const leads30 = await one("SELECT COUNT(*) AS n FROM leads WHERE created_at >= datetime('now', '-30 days')");
  const noCity = sales.filter((x) => x.to === '?').length;
  return { periods, daily, monthly, leads30, noCity, totalSold: sales.length };
}

// ---------------- administratorlar ----------------
async function users(request, env, seg, method, me) {
  const id = seg[1] && /^\d+$/.test(seg[1]) ? Number(seg[1]) : null;
  if (method === 'GET') {
    return apiOk({ rows: (await env.DB.prepare('SELECT id, name, email, created_at FROM users ORDER BY id').all()).results ?? [], me: me.id });
  }
  const b = await body(request);
  if (method === 'POST' && !id) {
    const name = trimOrNull(b.name, 100);
    const email = String(b.email ?? '').trim().toLowerCase();
    if (!name) return apiErr('Ismni kiriting.');
    if (!EMAIL_RE.test(email)) return apiErr('Email noto‘g‘ri.');
    if (String(b.password ?? '').length < 8) return apiErr('Parol kamida 8 belgi bo‘lsin.');
    if (await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first()) return apiErr('Bu email band.');
    await env.DB.prepare('INSERT INTO users (name, email, password_hash) VALUES (?1, ?2, ?3)').bind(name, email, await hashPassword(String(b.password))).run();
    return apiOk({ ok: true }, 201);
  }
  if (method === 'PUT' && id) {
    const cur = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(id).first();
    if (!cur) return apiErr('Not found', 404);
    const name = trimOrNull(b.name, 100);
    const email = String(b.email ?? '').trim().toLowerCase();
    if (!name) return apiErr('Ismni kiriting.');
    if (!EMAIL_RE.test(email)) return apiErr('Email noto‘g‘ri.');
    if (await env.DB.prepare('SELECT id FROM users WHERE email = ?1 AND id != ?2').bind(email, id).first()) return apiErr('Bu email band.');
    let hash = cur.password_hash;
    if (b.password) {
      if (String(b.password).length < 8) return apiErr('Parol kamida 8 belgi bo‘lsin.');
      hash = await hashPassword(String(b.password));
    }
    await env.DB.prepare("UPDATE users SET name = ?1, email = ?2, password_hash = ?3, updated_at = datetime('now') WHERE id = ?4").bind(name, email, hash, id).run();
    return apiOk({ ok: true });
  }
  if (method === 'DELETE' && id) {
    if (id === me.id) return apiErr('O‘zingizni o‘chira olmaysiz.');
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n;
    if (n <= 1) return apiErr('Oxirgi administratorni o‘chirib bo‘lmaydi.');
    await env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(id).run();
    return apiOk({ ok: true });
  }
  return apiErr('Not found', 404);
}

// ---------------- rasm yuklash (R2 yoki D1) ----------------
// R2 ulangan bo'lsa — R2 (6 MB gacha); bo'lmasa — D1 `media` jadvali (base64, ~1.4 MB gacha).
export const uploadLimit = (env) => (env.UPLOADS ? 6 * 1024 * 1024 : 1400 * 1024);

function sniff(buf) {
  const b = new Uint8Array(buf.slice(0, 16));
  const s = (a, o = 0) => a.every((v, i) => b[o + i] === v);
  if (s([0xff, 0xd8, 0xff])) return { type: 'image/jpeg', ext: 'jpg' };
  if (s([0x89, 0x50, 0x4e, 0x47])) return { type: 'image/png', ext: 'png' };
  if (s([0x47, 0x49, 0x46, 0x38])) return { type: 'image/gif', ext: 'gif' };
  if (s([0x52, 0x49, 0x46, 0x46]) && s([0x57, 0x45, 0x42, 0x50], 8)) return { type: 'image/webp', ext: 'webp' };
  const head = new TextDecoder().decode(buf.slice(0, 512)).toLowerCase();
  if (head.includes('<svg')) return { type: 'image/svg+xml', ext: 'svg' };
  return null;
}

export function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function backupDownload(env) {
  const { buildBackup } = await import('../lib/alerts.js');
  const data = await buildBackup(env);
  return new Response(JSON.stringify(data), { headers: { ...baseHeaders, 'content-type': 'application/json', 'content-disposition': `attachment; filename="backup-${data.created_at.slice(0, 10)}.json"` } });
}

// CSV/matn orqali chiptalarni kiritish: "MOW,TAS,2027-03-10,09:30,13:10,HY 602,21900,RUB,10"
async function ticketsImport(request, env) {
  const b = await body(request);
  const lines = String(b.text ?? '').split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !/^(from|qayerdan|#)/i.test(x)).slice(0, 500);
  if (!lines.length) return apiErr('Matn bo‘sh.');
  const def = RESOURCES.tickets, stmts = [], errors = [];
  lines.forEach((line, i) => {
    const c = line.split(/[,;\t]/).map((x) => x.trim());
    const [from, to, date, dep, arr, fn, price, cur, seats] = c;
    const { values, missing } = buildValues(def.fields, {
      from_code: from, to_code: to, depart_date: date, depart_time: dep, arrive_time: arr, flight_number: fn,
      airline: (fn || '').split(' ')[0].slice(0, 3).toUpperCase() || 'HY', airline_name: 'Uzbekistan Airways',
      price: String(price ?? '').replace(/\s/g, ''), currency: (cur || 'RUB').toUpperCase(), seats, cabin: 'economy', direct: '1', refundable: '0',
    });
    if (missing.length) { errors.push(`${i + 1}-qator: ${missing.join(', ')}`); return; }
    applyCities(def.fields, values);
    values.is_active = 1;
    const cols = Object.keys(values);
    stmts.push(env.DB.prepare(`INSERT INTO tickets (${cols.join(',')}) VALUES (${cols.map((_, k) => '?' + (k + 1)).join(',')})`).bind(...cols.map((k) => values[k])));
  });
  if (errors.length) return apiErr(errors.slice(0, 5).join('; '), 422);
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  return apiOk({ added: stmts.length }, 201);
}

async function storeMedia(env, buf, kind) {
  const d = new Date();
  const key = `uploads/${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${kind.ext}`;
  if (env.UPLOADS) await env.UPLOADS.put(key, buf, { httpMetadata: { contentType: kind.type } });
  else await env.DB.prepare('INSERT INTO media (key, type, data, size) VALUES (?1, ?2, ?3, ?4)').bind(key, kind.type, toBase64(buf), buf.byteLength).run();
  return `/media/${key}`;
}

// ---------------- AI: tarjima va rasm ----------------
async function aiTranslate(request, env, user) {
  if (!env.AI) return apiErr('AI ulanmagan.', 503);
  if (!(await rateLimit(env, `ai:${user.id}`, 120, 3600))) return apiErr('AI limiti: soatiga 120 so‘rov.', 429);
  const b = await body(request);
  const from = LANGS.includes(b.from) ? b.from : 'ru';
  const to = (Array.isArray(b.to) ? b.to : []).filter((l) => LANGS.includes(l) && l !== from);
  const items = (Array.isArray(b.items) ? b.items : [{ key: 'x', text: b.text }]).slice(0, 14);
  const out = {};
  await Promise.all(items.map(async (it) => {
    const text = String(it?.text ?? '').trim().slice(0, 8000);
    if (!text) return;
    const city = CITY_BY_NAME.get(text.toLowerCase());
    out[it.key] = city ? Object.fromEntries(to.map((l) => [l, city[l]])) : await translateMany(env, text, from, to);
  }));
  return apiOk({ translations: out });
}

async function aiImage(request, env, user) {
  if (!env.AI) return apiErr('AI ulanmagan.', 503);
  if (!(await rateLimit(env, `aiimg:${user.id}`, 30, 3600))) return apiErr('Rasm limiti: soatiga 30 ta.', 429);
  const b = await body(request);
  const subject = String(b.prompt ?? '').trim().slice(0, 400);
  if (subject.length < 3) return apiErr('Rasm tavsifini yozing (masalan: Samarqand Registon maydoni, quyosh botishi).');
  const prompt = `${subject}, professional travel photography, ultra realistic, natural light, sharp details, 35mm, no text, no watermark`;
  let buf;
  try { buf = await generateImage(env, prompt, { steps: 6 }); } catch (e) { return apiErr('Rasm yaratilmadi: ' + (e?.message || 'xato'), 502); }
  if (buf.byteLength > uploadLimit(env)) return apiErr('Yaratilgan rasm juda katta.', 413);
  return apiOk({ url: await storeMedia(env, buf, { type: 'image/jpeg', ext: 'jpg' }) }, 201);
}

// ---------------- chiptalarni ommaviy qo'shish ----------------
async function ticketsBulk(request, env) {
  const b = await body(request);
  const def = RESOURCES.tickets;
  const from = String(b.date_from ?? ''), to = String(b.date_to ?? b.date_from ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return apiErr('Sanalar oralig‘ini to‘g‘ri tanlang.');
  const days = (Array.isArray(b.days) ? b.days : []).map(Number).filter((x) => x >= 1 && x <= 7);
  const dates = [];
  for (let d = new Date(from + 'T00:00:00Z'); d <= new Date(to + 'T00:00:00Z') && dates.length < 400; d = new Date(d.getTime() + 864e5)) {
    const wd = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
    if (!days.length || days.includes(wd)) dates.push(d.toISOString().slice(0, 10));
  }
  if (!dates.length) return apiErr('Tanlangan kunlarda sana topilmadi.');
  const first = buildValues(def.fields, { ...b, depart_date: dates[0] });
  if (first.missing.filter((m) => m !== 'Uchish sanasi').length) return apiErr(`To‘ldiring: ${first.missing.filter((m) => m !== 'Uchish sanasi').join(', ')}`, 422);
  await finalize(env, def.fields, first.values, null, b);
  const stmts = dates.map((date) => {
    const v = { ...first.values, depart_date: date, is_active: 1 };
    const cols = Object.keys(v);
    return env.DB.prepare(`INSERT INTO tickets (${cols.join(',')}) VALUES (${cols.map((_, i) => '?' + (i + 1)).join(',')})`).bind(...cols.map((c) => v[c]));
  });
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  return apiOk({ added: dates.length }, 201);
}

async function upload(request, env) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return apiErr('Fayl o‘qilmadi.');
  }
  const file = form.get('file');
  if (!file || typeof file === 'string') return apiErr('Fayl tanlanmadi.');
  const max = uploadLimit(env);
  if (file.size > max) return apiErr(`Fayl ${(max / 1048576).toFixed(1)} MB dan oshmasin.`, 413);
  const buf = await file.arrayBuffer();
  const kind = sniff(buf);
  if (!kind) return apiErr('Faqat JPG, PNG, WebP, GIF yoki SVG rasm yuklash mumkin.', 415);
  return apiOk({ url: await storeMedia(env, buf, kind) }, 201);
}

// ---------------- Telegram sinov ----------------
async function telegramTest(request, env) {
  const b = await body(request);
  const s = await env.DB.prepare('SELECT telegram_bot_token AS t, telegram_chat_id AS c FROM settings WHERE id = 1').first();
  const token = trimOrNull(b.token) && b.token !== '••••••••' ? trimOrNull(b.token) : trimOrNull(s?.t) || trimOrNull(env.TELEGRAM_BOT_TOKEN);
  const chat = trimOrNull(b.chat_id) || trimOrNull(s?.c) || trimOrNull(env.TELEGRAM_CHAT_ID);
  if (!token || !chat) return apiErr('Bot token va chat ID kiritilmagan.', 422);
  try {
    await sendTelegram(token, chat, '✅ Test xabar — Uzbekistan Airways sayti ulandi.');
    return apiOk({ ok: true });
  } catch (e) {
    return apiErr(String(e.message || 'Telegram xatosi').slice(0, 200), 502);
  }
}
