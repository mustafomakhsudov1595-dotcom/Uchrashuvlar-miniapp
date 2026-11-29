import { SHOP, STATUSES } from '../server/config.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const clean = (s, n = 500) => String(s ?? '').trim().slice(0, n);
const fmt = (n) => new Intl.NumberFormat('ru-RU').format(n) + " so'm";
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const adminIds = (env) => String(env.ADMIN_IDS || '').split(',').map((s) => Number(s.trim())).filter(Boolean);
const isAdminId = (env, sql, id) =>
  adminIds(env).includes(id) || sql.exec('SELECT 1 FROM admins WHERE user_id = ?', id).toArray().length > 0;
const allAdmins = (env, sql) => [...new Set([...adminIds(env), ...sql.exec('SELECT user_id FROM admins').toArray().map((r) => r.user_id)])];
async function sha(s) { return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); }
async function passwordOk(env, given) {
  if (!env.ADMIN_PASSWORD) return false;
  const [a, b] = await Promise.all([sha(String(given)), sha(env.ADMIN_PASSWORD)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
const base = (env) => String(env.WEBAPP_URL || '').replace(/\/$/, '');

/* ---------- Telegram ---------- */
async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) console.error('tg', method, j.description);
  return j;
}
const say = (env, chat_id, text, extra = {}) =>
  tg(env, 'sendMessage', { chat_id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra });

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data));
}
async function verifyInitData(env, initData, maxAge = 86400) {
  if (!env.BOT_TOKEN || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = await hmac(new TextEncoder().encode('WebAppData'), env.BOT_TOKEN);
  const calc = hex(await hmac(secret, check));
  if (calc.length !== hash.length) return null;
  let diff = 0;
  for (let i = 0; i < calc.length; i++) diff |= calc.charCodeAt(i) ^ hash.charCodeAt(i);
  if (diff) return null;
  if (Date.now() / 1000 - Number(params.get('auth_date') || 0) > maxAge) return null;
  try { return JSON.parse(params.get('user')); } catch { return null; }
}

/* ---------- Bot ---------- */
function keyboard(env, isAdmin) {
  const rows = [
    [{ text: '🛍 Buyurtma berish', web_app: { url: base(env) + '/' } }],
    [{ text: '📍 Lokatsiya', url: SHOP.location }],
    [{ text: '✈️ Telegram', url: SHOP.telegram }, { text: '📸 Instagram', url: SHOP.instagram }],
  ];
  if (isAdmin) rows.push([{ text: '⚙️ Admin panel', web_app: { url: base(env) + '/admin.html' } }]);
  return { inline_keyboard: rows };
}
const welcome = (name) =>
  `Assalomu alaykum${name ? ', <b>' + esc(name) + '</b>' : ''}! 🎂\n\n<b>COCO</b> — <i>made with love</i>.\n` +
  `Mazali va chiroyli tortlarni shu yerning o'zida buyurtma qiling: pastdagi <b>«Buyurtma berish»</b> tugmasini bosing.\n\n📞 Telefon: ${SHOP.phone}`;

async function onMessage(env, m, sql) {
  const text = (m.text || '').trim();
  const id = m.from?.id;
  const isAdmin = isAdminId(env, sql, id);
  if (text.startsWith('/id')) return say(env, m.chat.id, `Sizning Telegram ID: <code>${id}</code>`);
  if (text.startsWith('/admin')) {
    return say(env, m.chat.id, isAdmin ? '⚙️ Admin panel' : '⚙️ Admin panel (parol kerak bo\'ladi)', { reply_markup: { inline_keyboard: [[{ text: 'Ochish', web_app: { url: base(env) + '/admin.html' } }]] } });
  }
  const caption = text.startsWith('/start') ? welcome(m.from?.first_name) : 'Buyurtma berish uchun pastdagi tugmani bosing 👇';
  return tg(env, 'sendPhoto', {
    chat_id: m.chat.id, photo: base(env) + '/img/logo.jpg', caption, parse_mode: 'HTML', reply_markup: keyboard(env, isAdmin),
  });
}

async function notifyAdmins(env, o, ids) {
  const items = o.items.map((i) => `• ${esc(i.name)} × ${i.qty} = ${fmt(i.price * i.qty)}`).join('\n');
  const text =
    `🆕 <b>Yangi buyurtma #${o.id}</b>\n\n${items}\n\n💰 Jami: <b>${fmt(o.total)}</b>\n` +
    `🚚 ${o.delivery === 'delivery' ? 'Yetkazib berish' : 'Olib ketish'}\n` +
    (o.address ? `📍 ${esc(o.address)}\n` : '') + (o.date ? `🗓 ${esc(o.date)}\n` : '') +
    `👤 ${esc(o.name)}\n📞 ${esc(o.phone)}\n` + (o.comment ? `💬 ${esc(o.comment)}\n` : '') + (o.username ? `✈️ @${esc(o.username)}` : '');
  const markup = { inline_keyboard: [[{ text: '⚙️ Admin panel', web_app: { url: base(env) + '/admin.html' } }]] };
  await Promise.all(ids.map((id) => say(env, id, text, { reply_markup: markup })));
}

/* ---------- DB helpers ---------- */
const cat = (r) => ({ id: r.id, name: r.name, sort: r.sort });
const prod = (r) => ({ id: r.id, categoryId: r.category_id, name: r.name, description: r.description || '', price: r.price, active: !!r.active, images: JSON.parse(r.images || '[]') });
const ord = (r) => ({ ...JSON.parse(r.data), id: r.id, userId: r.user_id, status: r.status, createdAt: r.created_at });
const IMG_OK = /^\/(img|uploads)\/[\w.-]+$/;

async function api(req, env, ctx, url, sql) {
  const p = url.pathname, m = req.method;
  const all = (q, ...b) => sql.exec(q, ...b).toArray();
  const first = (q, ...b) => all(q, ...b)[0];
  const run = (q, ...b) => { sql.exec(q, ...b); return first('SELECT last_insert_rowid() id').id; };
  const body = async () => { try { return await req.json(); } catch { return {}; } };

  if (p === '/api/shop' && m === 'GET') {
    const [c, pr] = await Promise.all([
      all('SELECT * FROM categories ORDER BY sort, id'),
      all('SELECT * FROM products WHERE active = 1 ORDER BY id'),
    ]);
    return json({ shop: SHOP, categories: c.map(cat), products: pr.map(prod) });
  }

  const u = await verifyInitData(env, req.headers.get('x-init-data'));
  if (!u) return json({ error: 'Telegram orqali oching' }, 401);
  const isAdmin = isAdminId(env, sql, u.id);

  if (p === '/api/me') return json({ id: u.id, isAdmin });

  if (p === '/api/orders' && m === 'POST') {
    const b = await body();
    const items = [];
    for (const it of Array.isArray(b.items) ? b.items.slice(0, 50) : []) {
      const r = await first('SELECT * FROM products WHERE id = ? AND active = 1', num(it.id));
      if (r) items.push({ id: r.id, name: r.name, price: r.price, qty: Math.min(50, Math.max(1, Math.floor(num(it.qty, 1)))) });
    }
    if (!items.length) return json({ error: "Savat bo'sh" }, 400);
    const name = clean(b.name, 80), phone = clean(b.phone, 30);
    if (!name || phone.replace(/\D/g, '').length < 9) return json({ error: "Ism va telefonni to'g'ri kiriting" }, 400);
    const delivery = b.delivery === 'delivery' ? 'delivery' : 'pickup';
    const address = clean(b.address, 300);
    if (delivery === 'delivery' && !address) return json({ error: 'Manzilni kiriting' }, 400);
    const data = { username: u.username || '', items, total: items.reduce((s, i) => s + i.price * i.qty, 0), name, phone, delivery, address, date: clean(b.date, 60), comment: clean(b.comment, 500) };
    const createdAt = new Date().toISOString();
    const r = await run('INSERT INTO orders (user_id, status, created_at, data) VALUES (?, ?, ?, ?)', u.id, 'new', createdAt, JSON.stringify(data));
    const order = { ...data, id: r, userId: u.id, status: 'new', createdAt };
    ctx.waitUntil(notifyAdmins(env, order, allAdmins(env, sql)));
    return json({ id: order.id });
  }

  if (p === '/api/my-orders' && m === 'GET') {
    const r = await all('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 30', u.id);
    return json(r.map(ord));
  }

  if (p === '/api/admin/login' && m === 'POST') {
    if (isAdmin) return json({ ok: true });
    const now = Date.now();
    const att = first('SELECT * FROM attempts WHERE user_id = ?', u.id);
    if (att && att.until > now) return json({ error: "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring" }, 429);
    if (await passwordOk(env, (await body()).password)) {
      run('INSERT OR IGNORE INTO admins (user_id, created_at) VALUES (?, ?)', u.id, new Date().toISOString());
      run('DELETE FROM attempts WHERE user_id = ?', u.id);
      return json({ ok: true });
    }
    const count = (att?.count || 0) + 1;
    run('INSERT OR REPLACE INTO attempts (user_id, count, until) VALUES (?, ?, ?)', u.id, count >= 5 ? 0 : count, count >= 5 ? now + 15 * 60000 : 0);
    return json({ error: "Parol noto'g'ri" }, 401);
  }

  if (!p.startsWith('/api/admin/')) return json({ error: 'not found' }, 404);
  if (!isAdmin) return json({ error: 'Faqat admin uchun' }, 403);

  if (p === '/api/admin/data' && m === 'GET') {
    const [c, pr, o] = await Promise.all([
      all('SELECT * FROM categories ORDER BY sort, id'),
      all('SELECT * FROM products ORDER BY id'),
      all('SELECT * FROM orders ORDER BY id DESC LIMIT 1000'),
    ]);
    return json({ categories: c.map(cat), products: pr.map(prod), orders: o.map(ord), statuses: STATUSES });
  }

  if (p === '/api/admin/upload' && m === 'POST') {
    const type = req.headers.get('content-type') || '';
    const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[type];
    if (!ext) return json({ error: 'Faqat JPG, PNG yoki WEBP' }, 400);
    const buf = await req.arrayBuffer();
    if (buf.byteLength > 1_500_000) return json({ error: 'Rasm juda katta' }, 400);
    const id = hex(crypto.getRandomValues(new Uint8Array(8))) + ext;
    await run('INSERT INTO uploads (id, type, data) VALUES (?, ?, ?)', id, type, buf);
    return json({ url: '/uploads/' + id });
  }

  let mm;
  if (p === '/api/admin/categories' && m === 'POST') {
    const name = clean((await body()).name, 60);
    if (!name) return json({ error: 'Nom kerak' }, 400);
    const r = await run('INSERT INTO categories (name, sort) VALUES (?, (SELECT COALESCE(MAX(sort),0)+1 FROM categories))', name);
    return json({ id: r, name });
  }
  if ((mm = p.match(/^\/api\/admin\/categories\/(\d+)$/))) {
    const id = +mm[1];
    if (m === 'PUT') {
      const name = clean((await body()).name, 60);
      if (name) await run('UPDATE categories SET name = ? WHERE id = ?', name, id);
      return json({ ok: true });
    }
    if (m === 'DELETE') {
      const n = await first('SELECT COUNT(*) c FROM products WHERE category_id = ?', id);
      if (n.c) return json({ error: "Bu kategoriyada mahsulotlar bor. Avval ularni boshqa kategoriyaga o'tkazing" }, 400);
      await run('DELETE FROM categories WHERE id = ?', id);
      return json({ ok: true });
    }
  }

  const fields = async (b, old = {}) => {
    const cid = num(b.categoryId);
    const okCat = cid && (await first('SELECT id FROM categories WHERE id = ?', cid));
    return {
      category_id: okCat ? cid : old.category_id ?? null,
      name: clean(b.name, 100) || old.name,
      description: b.description !== undefined ? clean(b.description, 1000) : old.description || '',
      price: Math.max(0, Math.round(num(b.price, old.price || 0))),
      active: b.active !== undefined ? (b.active ? 1 : 0) : old.active ?? 1,
      images: JSON.stringify(Array.isArray(b.images) ? b.images.filter((x) => typeof x === 'string' && IMG_OK.test(x)).slice(0, 6) : JSON.parse(old.images || '[]')),
    };
  };
  if (p === '/api/admin/products' && m === 'POST') {
    const f = await fields(await body());
    if (!f.name) return json({ error: 'Nom kerak' }, 400);
    const r = await run('INSERT INTO products (category_id, name, description, price, active, images) VALUES (?,?,?,?,?,?)', f.category_id, f.name, f.description, f.price, f.active, f.images);
    return json({ id: r });
  }
  if ((mm = p.match(/^\/api\/admin\/products\/(\d+)$/))) {
    const id = +mm[1];
    const old = await first('SELECT * FROM products WHERE id = ?', id);
    if (!old) return json({ error: 'topilmadi' }, 404);
    if (m === 'PUT') {
      const f = await fields(await body(), old);
      await run('UPDATE products SET category_id=?, name=?, description=?, price=?, active=?, images=? WHERE id=?', f.category_id, f.name, f.description, f.price, f.active, f.images, id);
      return json({ ok: true });
    }
    if (m === 'DELETE') { await run('DELETE FROM products WHERE id = ?', id); return json({ ok: true }); }
  }
  if ((mm = p.match(/^\/api\/admin\/orders\/(\d+)$/)) && m === 'PUT') {
    const id = +mm[1];
    const b = await body();
    const o = await first('SELECT * FROM orders WHERE id = ?', id);
    if (!o || !STATUSES[b.status]) return json({ error: "noto'g'ri" }, 400);
    await run('UPDATE orders SET status = ? WHERE id = ?', b.status, id);
    if (o.status !== b.status) ctx.waitUntil(say(env, o.user_id, `Buyurtma <b>#${id}</b> holati: <b>${STATUSES[b.status]}</b>`));
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}

import { DurableObject } from 'cloudflare:workers';
import SCHEMA from './schema.sql';

// Barcha ma'lumotlar bitta Durable Object ichidagi SQLite'da saqlanadi (ketma-ket, poyga holatlarisiz).
export class Store extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.sql = state.storage.sql;
    state.blockConcurrencyWhile(async () => {
      const has = this.sql.exec("SELECT name FROM sqlite_master WHERE name = 'categories'").toArray().length;
      if (!has) this.sql.exec(SCHEMA);
      this.sql.exec('CREATE TABLE IF NOT EXISTS admins (user_id INTEGER PRIMARY KEY, created_at TEXT)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS attempts (user_id INTEGER PRIMARY KEY, count INTEGER, until INTEGER)');
    });
  }
  async fetch(req) {
    const url = new URL(req.url);
    const pending = [];
    const ctx = { waitUntil: (p) => pending.push(p) };
    let res;
    try {
      if (url.pathname.startsWith('/webhook/')) {
        const upd = await req.json();
        if (upd.message) ctx.waitUntil(onMessage(this.env, upd.message, this.sql));
        res = new Response('ok');
      } else if (url.pathname.startsWith('/uploads/')) {
        const r = this.sql.exec('SELECT type, data FROM uploads WHERE id = ?', url.pathname.slice(9)).toArray()[0];
        res = r ? new Response(r.data, { headers: { 'content-type': r.type, 'cache-control': 'public, max-age=31536000, immutable' } }) : new Response('Not found', { status: 404 });
      } else {
        res = await api(req, this.env, ctx, url, this.sql);
      }
    } catch (e) {
      console.error(e);
      res = json({ error: 'server xatosi' }, 500);
    }
    await Promise.allSettled(pending);
    return res;
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/webhook/') && (url.pathname !== '/webhook/' + env.WEBHOOK_SECRET || req.method !== 'POST'))
      return new Response('no', { status: 403 });
    if (/^\/(api|uploads|webhook)\//.test(url.pathname)) {
      const stub = env.STORE.get(env.STORE.idFromName('main'));
      return stub.fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};
