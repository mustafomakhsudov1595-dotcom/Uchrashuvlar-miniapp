// Dolcina Gelato — server: API + statik fayllar + Telegram bot (hech qanday tashqi kutubxonasiz)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const DATA = path.join(ROOT, 'data');
const UPLOADS = path.join(DATA, 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });

// .env faylini (bo'lsa) o'qish
try {
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*([^#\n]*?)\s*(#.*)?$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
} catch {}

const PORT = Number(process.env.PORT) || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN || '';
const WEBAPP_URL = (process.env.WEBAPP_URL || '').replace(/\/$/, '');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'dolcina2026';
const ENV_ADMINS = (process.env.ADMIN_CHAT_IDS || '').split(',').map((s) => s.trim()).filter(Boolean).map(Number);
const SESSION_SECRET = crypto.createHash('sha256').update('dolcina|' + (BOT_TOKEN || 'dev') + '|' + ADMIN_PASSWORD).digest();

// ---------- Ma'lumotlar bazasi (JSON fayl) ----------
const DB_FILE = path.join(DATA, 'db.json');
const seed = () => ({
  seq: 0,
  settings: {
    price: 10000, minQty: 5,
    phone: '', address: 'Manzil xaritada', mapUrl: 'https://maps.app.goo.gl/W5M7Gmsiai3SV9q99',
    hours: '10:00 – 23:00', deliveryNote: "Yetkazib berish narxi manzilga qarab kelishiladi.",
  },
  categories: [
    { id: 'meva', name: 'Mevali', icon: '🍓', discountPct: 0 },
    { id: 'shokolad', name: 'Shokoladli', icon: '🍫', discountPct: 0 },
    { id: 'premium', name: 'Premium', icon: '⭐', discountPct: 0 },
  ],
  products: [
    { id: 'berry', cat: 'meva', name: 'Berry', desc: "Yumshoq reza mevali krem, tabiiy rezavor mevalar bilan.", price: 10000, salePrice: null, img: 'berry.jpg', active: true, hit: true },
    { id: 'mango', cat: 'meva', name: 'Mango', desc: "Pishgan mango ta'mi — yorqin, sersuv va tetiklantiruvchi.", price: 10000, salePrice: null, img: 'mango.jpg', active: true },
    { id: 'choc-nut', cat: 'shokolad', name: "Shokolad-yong'oq", desc: "Sutli shokolad qobig'i va qovurilgan yong'oq bo'laklari.", price: 10000, salePrice: null, img: 'choc-nut.jpg', active: true, hit: true },
    { id: 'oreo', cat: 'shokolad', name: 'Oreo', desc: "Shokolad qobig'i ustida haqiqiy Oreo pechenesi.", price: 10000, salePrice: null, img: 'oreo.jpg', active: true, hit: true },
    { id: 'biscoff', cat: 'shokolad', name: 'Karamel pechene', desc: "Karamellashtirilgan pechene (biscoff) uvoqlari bilan shokolad glazur.", price: 10000, salePrice: null, img: 'biscoff.jpg', active: true },
    { id: 'choc-crunch', cat: 'shokolad', name: 'Shokolad-krokant', desc: "Qalin shokolad glazur va xrustlovchi krokant.", price: 10000, salePrice: null, img: 'choc-crunch.jpg', active: true },
    { id: 'pista', cat: 'premium', name: 'Pista', desc: "Haqiqiy pista kremi, ustida maydalangan pista yong'oqlari.", price: 10000, salePrice: null, img: 'pista.jpg', active: true, hit: true },
    { id: 'kokos', cat: 'premium', name: 'Kokos', desc: "Oq shokolad glazur va nozik kokos qirindisi.", price: 10000, salePrice: null, img: 'kokos.jpg', active: true },
  ],
  orders: [],
  adminChats: [],
});
let db;
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { db = seed(); }
db.adminChats ||= [];
const save = () => {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
};
save();

// Samarali narx: mahsulot aksiya narxi > kategoriya chegirmasi > oddiy narx
function priced(p) {
  const cat = db.categories.find((c) => c.id === p.cat);
  let price = p.price, old = null;
  if (p.salePrice && p.salePrice < p.price) { price = p.salePrice; old = p.price; }
  else if (cat?.discountPct > 0) { price = Math.round((p.price * (100 - cat.discountPct)) / 100 / 100) * 100; old = p.price; }
  return { ...p, price, oldPrice: old };
}

// ---------- Telegram yordamchilari ----------
function checkInitData(initData) {
  if (!BOT_TOKEN || !initData) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    params.delete('hash');
    const str = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
    const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
    const calc = crypto.createHmac('sha256', secret).update(str).digest('hex');
    if (!hash || calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
    if (Date.now() / 1000 - Number(params.get('auth_date')) > 7 * 86400) return null;
    return JSON.parse(params.get('user'));
  } catch { return null; }
}
async function tgCall(method, body) {
  if (!BOT_TOKEN) return null;
  try {
    const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, body instanceof FormData ? { method: 'POST', body } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { console.error('Telegram xato:', method, e.message); return null; }
}
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const money = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ') + " so'm";

// ---------- Bot: /start ----------
const GELATO_INFO =
  `🍦 <b>Dolcina Gelato</b> — haqiqiy italyancha gelato, tayoqchada!\n\n` +
  `<b>Gelato nima?</b>\n` +
  `Gelato — Italiyadan kelgan an'anaviy muzqaymoq. Oddiy muzqaymoqdan farqi:\n` +
  `• 🥛 yog'liligi kam (4–9%, oddiy muzqaymoqda 14–25%) — yengil va mayin;\n` +
  `• 🌬 havo kam aralashtiriladi — zich va ta'mi to'yingan;\n` +
  `• 🌡 yumshoqroq haroratda (−12…−14°C) beriladi — ta'm tezroq ochiladi;\n` +
  `• 🍫 tabiiy mahsulotlar: pista, shokolad, kokos, mevalar.\n\n` +
  `🧊 <b>Narxi:</b> har bir dona — 10 000 so'm\n` +
  `📦 <b>Minimal buyurtma:</b> 5 dona\n\n` +
  `Pastdagi tugma orqali menyuni oching va buyurtma bering 👇`;

function startKeyboard() {
  const rows = [];
  if (WEBAPP_URL) rows.push([{ text: '🍦 Buyurtma berish', web_app: { url: WEBAPP_URL + '/' } }]);
  rows.push([{ text: '📍 Manzil (xarita)', url: db.settings.mapUrl }]);
  return { inline_keyboard: rows };
}
async function onStart(chatId) {
  const caption = GELATO_INFO + (db.settings.hours ? `\n\n🕘 Ish vaqti: ${esc(db.settings.hours)}` : '') + (db.settings.phone ? `\n📞 ${esc(db.settings.phone)}` : '');
  const logo = path.join(ROOT, 'public', 'img', 'logo.jpg');
  const fd = new FormData();
  fd.append('chat_id', String(chatId));
  fd.append('caption', caption);
  fd.append('parse_mode', 'HTML');
  fd.append('reply_markup', JSON.stringify(startKeyboard()));
  fd.append('photo', new Blob([fs.readFileSync(logo)], { type: 'image/jpeg' }), 'logo.jpg');
  const r = await tgCall('sendPhoto', fd);
  if (!r?.ok) await tgCall('sendMessage', { chat_id: chatId, text: caption, parse_mode: 'HTML', reply_markup: startKeyboard() });
}
async function onUpdate(u) {
  const m = u.message;
  if (!m?.text) return;
  const cmd = m.text.split(/[\s@]/)[0];
  if (cmd === '/start' || cmd === '/menu') return onStart(m.chat.id);
  if (cmd === '/admin' && WEBAPP_URL) {
    return tgCall('sendMessage', { chat_id: m.chat.id, text: '🔐 Admin panel (parol kerak)', reply_markup: { inline_keyboard: [[{ text: 'Admin panelni ochish', web_app: { url: WEBAPP_URL + '/admin.html' } }]] } });
  }
  if (cmd === '/location') return tgCall('sendMessage', { chat_id: m.chat.id, text: `📍 ${db.settings.address}\n${db.settings.mapUrl}` });
  return tgCall('sendMessage', { chat_id: m.chat.id, text: 'Menyuni ochish uchun /start ni bosing 🍦' });
}
async function startBot() {
  if (!BOT_TOKEN) return console.log('⚠️  BOT_TOKEN yo\'q — bot o\'chiq (faqat veb-ilova ishlaydi).');
  const me = await tgCall('getMe', {});
  if (!me?.ok) return console.error('Bot tokeni noto\'g\'ri yoki Telegram bilan aloqa yo\'q.');
  console.log('🤖 Bot ishga tushdi: @' + me.result.username);
  await tgCall('deleteWebhook', {});
  await tgCall('setMyCommands', { commands: [{ command: 'start', description: 'Boshlash / menyu' }, { command: 'location', description: 'Manzil' }, { command: 'admin', description: 'Admin panel' }] });
  if (WEBAPP_URL) await tgCall('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Menyu', web_app: { url: WEBAPP_URL + '/' } } });
  let offset = 0;
  for (;;) {
    const r = await tgCall('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
    if (!r?.ok) { await new Promise((s) => setTimeout(s, 5000)); continue; }
    for (const u of r.result) { offset = u.update_id + 1; onUpdate(u).catch((e) => console.error(e)); }
  }
}

function notifyAdmins(order) {
  const lines = order.items.map((i) => `• ${esc(i.name)} × ${i.qty} = ${money(i.price * i.qty)}`).join('\n');
  const text =
    `🆕 <b>Yangi buyurtma #${order.id}</b>\n\n${lines}\n\n💰 <b>Jami: ${money(order.total)}</b>\n` +
    `👤 ${esc(order.customer.name)}\n📞 ${esc(order.customer.phone)}\n` +
    (order.type === 'delivery' ? `🚚 Yetkazib berish: ${esc(order.address)}` : '🏪 Olib ketish') +
    (order.comment ? `\n💬 ${esc(order.comment)}` : '');
  for (const id of new Set([...ENV_ADMINS, ...db.adminChats])) tgCall('sendMessage', { chat_id: id, parse_mode: 'HTML', text });
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };
const send = (res, code, data) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
const readBody = (req, limit = 4e6) => new Promise((ok, no) => {
  let b = '';
  req.on('data', (c) => { b += c; if (b.length > limit) { no(Object.assign(new Error('Juda katta'), { code: 413 })); req.destroy(); } });
  req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch { no(Object.assign(new Error('Noto\'g\'ri so\'rov'), { code: 400 })); } });
});
const sign = (s) => crypto.createHmac('sha256', SESSION_SECRET).update(s).digest('hex');
const makeToken = () => { const exp = Date.now() + 12 * 3600e3; return exp + '.' + sign(String(exp)); };
const validToken = (t) => { const [exp, sig] = (t || '').split('.'); return exp && sig && Number(exp) > Date.now() && sig.length === 64 && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(sign(exp))); };
const safeEq = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(); const y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };
const fails = new Map(); // IP -> {n, until}
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const num = (v) => Math.max(0, Math.round(Number(v) || 0));
const slug = (s) => str(s, 40).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x' + Date.now().toString(36);

async function api(req, res, url) {
  const route = req.method + ' ' + url.pathname;

  if (route === 'GET /api/menu') {
    const s = db.settings;
    return send(res, 200, { settings: s, categories: db.categories, products: db.products.filter((p) => p.active !== false).map(priced) });
  }

  if (route === 'POST /api/orders') {
    const b = await readBody(req);
    const s = db.settings;
    const items = [];
    for (const it of Array.isArray(b.items) ? b.items.slice(0, 100) : []) {
      const p = db.products.find((x) => x.id === it.id && x.active !== false);
      const qty = Math.min(999, num(it.qty));
      if (p && qty > 0) { const pp = priced(p); items.push({ id: p.id, name: p.name, qty, price: pp.price, oldPrice: pp.oldPrice }); }
    }
    const count = items.reduce((a, i) => a + i.qty, 0);
    if (count < s.minQty) return send(res, 400, { error: `Minimal buyurtma — ${s.minQty} dona` });
    const name = str(b.name, 60), phone = str(b.phone, 20).replace(/[^\d+]/g, '');
    if (name.length < 2) return send(res, 400, { error: 'Ismingizni kiriting' });
    if (phone.replace(/\D/g, '').length < 9) return send(res, 400, { error: "Telefon raqamini to'g'ri kiriting" });
    const type = b.type === 'delivery' ? 'delivery' : 'pickup';
    const address = str(b.address, 200);
    if (type === 'delivery' && address.length < 4) return send(res, 400, { error: 'Yetkazib berish manzilini kiriting' });
    const user = checkInitData(b.initData);
    const order = {
      id: ++db.seq, createdAt: new Date().toISOString(), status: 'new',
      customer: { name, phone, tgId: user?.id || null, tgUsername: user?.username || null },
      type, address: type === 'delivery' ? address : '', comment: str(b.comment, 300),
      items, count, total: items.reduce((a, i) => a + i.qty * i.price, 0),
    };
    db.orders.push(order);
    save();
    notifyAdmins(order);
    if (user?.id) tgCall('sendMessage', { chat_id: user.id, parse_mode: 'HTML', text: `✅ <b>Buyurtmangiz #${order.id} qabul qilindi!</b>\nJami: ${money(order.total)}\nTez orada siz bilan bog'lanamiz 🍦` });
    return send(res, 200, { ok: true, id: order.id, total: order.total });
  }

  if (route === 'POST /api/my-orders') {
    const user = checkInitData((await readBody(req)).initData);
    if (!user) return send(res, 200, { orders: [], guest: true });
    return send(res, 200, { orders: db.orders.filter((o) => o.customer.tgId === user.id).slice(-30).reverse() });
  }

  if (route === 'POST /api/admin/login') {
    const ip = req.socket.remoteAddress;
    const f = fails.get(ip);
    if (f && f.n >= 5 && f.until > Date.now()) return send(res, 429, { error: "Juda ko'p urinish. Birozdan so'ng qayta urining." });
    const b = await readBody(req);
    if (!safeEq(b.password || '', ADMIN_PASSWORD)) {
      const n = (f?.n || 0) + 1;
      fails.set(ip, { n, until: Date.now() + 5 * 60e3 });
      return send(res, 401, { error: "Parol noto'g'ri" });
    }
    fails.delete(ip);
    const user = checkInitData(b.initData);
    if (user && !db.adminChats.includes(user.id)) { db.adminChats.push(user.id); save(); } // yangi buyurtma xabarlari shu admin'ga boradi
    return send(res, 200, { token: makeToken(), notifications: !!user });
  }

  if (url.pathname.startsWith('/api/admin/')) {
    if (!validToken((req.headers.authorization || '').replace('Bearer ', ''))) return send(res, 401, { error: 'Kirish kerak' });

    if (route === 'GET /api/admin/data') return send(res, 200, { settings: db.settings, categories: db.categories, products: db.products, orders: db.orders });

    if (route === 'POST /api/admin/product') {
      const b = await readBody(req);
      const name = str(b.name, 60);
      if (!name) return send(res, 400, { error: 'Nomini kiriting' });
      if (!db.categories.some((c) => c.id === b.cat)) return send(res, 400, { error: 'Kategoriyani tanlang' });
      const price = num(b.price);
      if (!price) return send(res, 400, { error: 'Narxni kiriting' });
      const sale = num(b.salePrice);
      const p = { id: b.id && db.products.some((x) => x.id === b.id) ? b.id : slug(name) + '-' + Date.now().toString(36).slice(-3), cat: b.cat, name, desc: str(b.desc, 300), price, salePrice: sale && sale < price ? sale : null, img: str(b.img, 200) || 'logo.jpg', active: b.active !== false, hit: !!b.hit };
      const i = db.products.findIndex((x) => x.id === p.id);
      if (i >= 0) db.products[i] = p; else db.products.push(p);
      save();
      return send(res, 200, { ok: true, product: p });
    }
    if (req.method === 'DELETE' && url.pathname.startsWith('/api/admin/product/')) {
      db.products = db.products.filter((p) => p.id !== url.pathname.split('/').pop());
      save();
      return send(res, 200, { ok: true });
    }

    if (route === 'POST /api/admin/category') {
      const b = await readBody(req);
      const name = str(b.name, 40);
      if (!name) return send(res, 400, { error: 'Nomini kiriting' });
      const c = { id: db.categories.some((x) => x.id === b.id) ? b.id : slug(name) + '-' + Date.now().toString(36).slice(-3), name, icon: str(b.icon, 4) || '🍦', discountPct: Math.min(90, num(b.discountPct)) };
      const i = db.categories.findIndex((x) => x.id === c.id);
      if (i >= 0) db.categories[i] = c; else db.categories.push(c);
      save();
      return send(res, 200, { ok: true });
    }
    if (req.method === 'DELETE' && url.pathname.startsWith('/api/admin/category/')) {
      const id = url.pathname.split('/').pop();
      if (db.products.some((p) => p.cat === id)) return send(res, 400, { error: "Avval bu kategoriyadagi mahsulotlarni o'chiring yoki ko'chiring" });
      db.categories = db.categories.filter((c) => c.id !== id);
      save();
      return send(res, 200, { ok: true });
    }

    if (route === 'POST /api/admin/settings') {
      const b = await readBody(req);
      const s = db.settings;
      s.minQty = Math.max(1, num(b.minQty) || s.minQty);
      for (const k of ['phone', 'address', 'hours', 'deliveryNote']) if (typeof b[k] === 'string') s[k] = str(b[k], 200);
      if (typeof b.mapUrl === 'string' && /^https:\/\//.test(b.mapUrl)) s.mapUrl = str(b.mapUrl, 300);
      save();
      return send(res, 200, { ok: true, settings: s });
    }

    const mo = url.pathname.match(/^\/api\/admin\/order\/(\d+)\/status$/);
    if (req.method === 'POST' && mo) {
      const b = await readBody(req);
      const o = db.orders.find((x) => x.id === Number(mo[1]));
      if (!o || !['new', 'accepted', 'ready', 'done', 'cancelled'].includes(b.status)) return send(res, 400, { error: 'Xato' });
      o.status = b.status;
      save();
      const msg = { accepted: '👨‍🍳 qabul qilindi va tayyorlanmoqda', ready: '🍦 tayyor!', done: '✅ yakunlandi. Yoqimli ishtaha!', cancelled: '❌ bekor qilindi' }[b.status];
      if (o.customer.tgId && msg) tgCall('sendMessage', { chat_id: o.customer.tgId, text: `Buyurtma #${o.id} ${msg}` });
      return send(res, 200, { ok: true });
    }

    if (route === 'POST /api/admin/upload') {
      const b = await readBody(req, 4e6);
      const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(b.dataUrl || '');
      if (!m) return send(res, 400, { error: 'Faqat JPG/PNG/WEBP rasm' });
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 3e6) return send(res, 400, { error: 'Rasm 3 MB dan kichik bo\'lsin' });
      const name = crypto.randomBytes(8).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
      fs.writeFileSync(path.join(UPLOADS, name), buf);
      return send(res, 200, { url: '/uploads/' + name });
    }
  }
  return send(res, 404, { error: 'Topilmadi' });
}

function serveFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    res.end(buf);
  });
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname.startsWith('/uploads/')) return serveFile(res, path.join(UPLOADS, path.basename(url.pathname)));
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.normalize(path.join(DIST, rel));
    if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    return serveFile(res, file);
  } catch (e) {
    send(res, e.code === 413 || e.code === 400 ? e.code : 500, { error: e.message });
    if (!e.code) console.error(e);
  }
}).listen(PORT, () => console.log(`🍦 Dolcina server: http://localhost:${PORT}  (parol: ${ADMIN_PASSWORD === 'dolcina2026' ? 'standart' : 'o‘zgartirilgan'})`));

startBot().catch((e) => console.error(e));
