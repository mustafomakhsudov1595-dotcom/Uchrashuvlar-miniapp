import './env.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SHOP, STATUSES } from './config.js';
import { getDb, save, next, uploadsDir } from './db.js';
import { TOKEN, verifyInitData, sendMessage, esc } from './telegram.js';
import { adminIds, setupBot, startPolling } from './bot.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const DEV = process.env.DEV_AUTH === '1'; // faqat kompyuterda sinash uchun

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

const json = (res, code, data) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
};
const readBody = (req, limit = 8e6) =>
  new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
const readJson = async (req) => { try { return JSON.parse((await readBody(req, 1e6)).toString() || '{}'); } catch { return {}; } };

function auth(req) {
  const initData = req.headers['x-init-data'];
  const user = verifyInitData(initData);
  if (user) return { ...user, isAdmin: adminIds().includes(user.id) };
  if (DEV) return { id: 1, first_name: 'Dev', isAdmin: true };
  return null;
}

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const clean = (s, n = 500) => String(s ?? '').trim().slice(0, n);

async function notifyAdmins(order) {
  const items = order.items.map((i) => `• ${esc(i.name)} × ${i.qty} = ${fmt(i.price * i.qty)}`).join('\n');
  const text =
    `🆕 <b>Yangi buyurtma #${order.id}</b>\n\n${items}\n\n💰 Jami: <b>${fmt(order.total)}</b>\n` +
    `🚚 ${order.delivery === 'delivery' ? 'Yetkazib berish' : 'Olib ketish'}\n` +
    (order.address ? `📍 ${esc(order.address)}\n` : '') +
    (order.date ? `🗓 ${esc(order.date)}\n` : '') +
    `👤 ${esc(order.name)}\n📞 ${esc(order.phone)}\n` +
    (order.comment ? `💬 ${esc(order.comment)}\n` : '') +
    (order.username ? `✈️ @${esc(order.username)}` : '');
  const url = (process.env.WEBAPP_URL || '').replace(/\/$/, '') + '/admin.html';
  for (const id of adminIds()) {
    sendMessage(id, text, url.startsWith('https://') ? { reply_markup: { inline_keyboard: [[{ text: '⚙️ Admin panel', web_app: { url } }]] } } : {});
  }
}
const fmt = (n) => new Intl.NumberFormat('ru-RU').format(n) + " so'm";

async function api(req, res, url) {
  const db = getDb();
  const p = url.pathname;
  const m = req.method;

  if (p === '/api/shop' && m === 'GET') {
    const categories = [...db.categories].sort((a, b) => a.sort - b.sort);
    return json(res, 200, { shop: SHOP, categories, products: db.products.filter((x) => x.active) });
  }

  const user = auth(req);
  if (!user) return json(res, 401, { error: 'Telegram orqali oching' });

  if (p === '/api/me') return json(res, 200, { id: user.id, isAdmin: user.isAdmin });

  if (p === '/api/orders' && m === 'POST') {
    const b = await readJson(req);
    const items = [];
    for (const it of Array.isArray(b.items) ? b.items.slice(0, 50) : []) {
      const pr = db.products.find((x) => x.id === it.id && x.active);
      const qty = Math.min(50, Math.max(1, Math.floor(num(it.qty, 1))));
      if (pr) items.push({ id: pr.id, name: pr.name, price: pr.price, qty }); // narx serverdan olinadi
    }
    if (!items.length) return json(res, 400, { error: "Savat bo'sh" });
    const name = clean(b.name, 80), phone = clean(b.phone, 30);
    if (!name || phone.replace(/\D/g, '').length < 9) return json(res, 400, { error: "Ism va telefonni to'g'ri kiriting" });
    const delivery = b.delivery === 'delivery' ? 'delivery' : 'pickup';
    const address = clean(b.address, 300);
    if (delivery === 'delivery' && !address) return json(res, 400, { error: 'Manzilni kiriting' });
    const order = {
      id: next('order'), userId: user.id, username: user.username || '', status: 'new', createdAt: new Date().toISOString(),
      items, total: items.reduce((s, i) => s + i.price * i.qty, 0),
      name, phone, delivery, address, date: clean(b.date, 60), comment: clean(b.comment, 500),
    };
    db.orders.push(order); save();
    notifyAdmins(order).catch(() => {});
    return json(res, 200, { id: order.id });
  }

  if (p === '/api/my-orders' && m === 'GET')
    return json(res, 200, db.orders.filter((o) => o.userId === user.id).reverse().slice(0, 30));

  // ---- Admin ----
  if (!p.startsWith('/api/admin/')) return json(res, 404, { error: 'not found' });
  if (!user.isAdmin) return json(res, 403, { error: 'Faqat admin uchun' });

  if (p === '/api/admin/data' && m === 'GET')
    return json(res, 200, { categories: db.categories, products: db.products, orders: [...db.orders].reverse(), statuses: STATUSES });

  if (p === '/api/admin/upload' && m === 'POST') {
    const type = req.headers['content-type'] || '';
    const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[type];
    if (!ext) return json(res, 400, { error: 'Faqat JPG, PNG yoki WEBP' });
    const buf = await readBody(req, 6e6);
    const name = crypto.randomBytes(8).toString('hex') + ext;
    fs.writeFileSync(path.join(uploadsDir, name), buf);
    return json(res, 200, { url: '/uploads/' + name });
  }

  let mm;
  if (p === '/api/admin/categories' && m === 'POST') {
    const b = await readJson(req);
    const name = clean(b.name, 60);
    if (!name) return json(res, 400, { error: 'Nom kerak' });
    const c = { id: next('category'), name, sort: db.categories.length + 1 };
    db.categories.push(c); save();
    return json(res, 200, c);
  }
  if ((mm = p.match(/^\/api\/admin\/categories\/(\d+)$/))) {
    const c = db.categories.find((x) => x.id === +mm[1]);
    if (!c) return json(res, 404, { error: 'topilmadi' });
    if (m === 'PUT') {
      const b = await readJson(req);
      if (clean(b.name, 60)) c.name = clean(b.name, 60);
      if (b.sort !== undefined) c.sort = num(b.sort, c.sort);
      save(); return json(res, 200, c);
    }
    if (m === 'DELETE') {
      if (db.products.some((x) => x.categoryId === c.id)) return json(res, 400, { error: "Bu kategoriyada mahsulotlar bor. Avval ularni boshqa kategoriyaga o'tkazing" });
      db.categories = db.categories.filter((x) => x !== c); save();
      return json(res, 200, { ok: true });
    }
  }

  const readProduct = (b, old = {}) => ({
    categoryId: db.categories.some((c) => c.id === num(b.categoryId)) ? num(b.categoryId) : old.categoryId ?? db.categories[0]?.id,
    name: clean(b.name, 100) || old.name,
    description: b.description !== undefined ? clean(b.description, 1000) : old.description || '',
    price: Math.max(0, Math.round(num(b.price, old.price || 0))),
    active: b.active !== undefined ? !!b.active : old.active ?? true,
    images: Array.isArray(b.images) ? b.images.filter((u) => typeof u === 'string' && /^\/(img|uploads)\/[\w.-]+$/.test(u)).slice(0, 6) : old.images || [],
  });
  if (p === '/api/admin/products' && m === 'POST') {
    const b = await readJson(req);
    const pr = { id: next('product'), ...readProduct(b) };
    if (!pr.name) return json(res, 400, { error: 'Nom kerak' });
    db.products.push(pr); save();
    return json(res, 200, pr);
  }
  if ((mm = p.match(/^\/api\/admin\/products\/(\d+)$/))) {
    const pr = db.products.find((x) => x.id === +mm[1]);
    if (!pr) return json(res, 404, { error: 'topilmadi' });
    if (m === 'PUT') { Object.assign(pr, readProduct(await readJson(req), pr)); save(); return json(res, 200, pr); }
    if (m === 'DELETE') { db.products = db.products.filter((x) => x !== pr); save(); return json(res, 200, { ok: true }); }
  }
  if ((mm = p.match(/^\/api\/admin\/orders\/(\d+)$/)) && m === 'PUT') {
    const o = db.orders.find((x) => x.id === +mm[1]);
    const b = await readJson(req);
    if (!o || !STATUSES[b.status]) return json(res, 400, { error: 'noto\'g\'ri' });
    const changed = o.status !== b.status;
    o.status = b.status; save();
    if (changed) sendMessage(o.userId, `Buyurtma <b>#${o.id}</b> holati: <b>${STATUSES[o.status]}</b>`).catch(() => {});
    return json(res, 200, o);
  }
  return json(res, 404, { error: 'not found' });
}

function serveFile(res, file, cache) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return false;
    res.writeHead(200, {
      'content-type': MIME[path.extname(file)] || 'application/octet-stream',
      'cache-control': cache,
    });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') rel = '/index.html';
    const inUploads = rel.startsWith('/uploads/');
    const base = inUploads ? uploadsDir : dist;
    const file = path.normalize(path.join(base, inUploads ? rel.slice(9) : rel));
    if (!file.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      if (path.extname(rel)) { res.writeHead(404); return res.end('Not found'); }
      return serveFile(res, path.join(dist, 'index.html'), 'no-cache');
    }
    serveFile(res, file, rel.includes('/assets/') || inUploads ? 'public, max-age=31536000, immutable' : 'no-cache');
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: 'server xatosi' });
  }
});

server.listen(PORT, () => console.log(`COCO server: http://localhost:${PORT}`));

if (TOKEN) {
  setupBot().catch(console.error);
  startPolling();
  if (!adminIds().length) console.warn("[!] ADMIN_IDS bo'sh — botga /id yuboring va ID ni .env ga yozing");
} else {
  console.warn("[!] BOT_TOKEN yo'q — bot o'chiq, Telegram orqali kirish ishlamaydi (DEV_AUTH=1 bilan sinash mumkin)");
}
