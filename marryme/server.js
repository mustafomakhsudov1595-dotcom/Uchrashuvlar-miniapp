// Marry Me — bron qilish serveri: mini ilova + admin panel + API + Telegram bot (bitta fayl, kutubxonasiz).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { computePrice, CATALOG, PHONE } from './catalog.js';

const __dir = path.dirname(fileURLToPath(import.meta.url));

// ---- .env (kutubxonasiz o'qish) ----
const envFile = path.join(__dir, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const TOKEN = process.env.BOT_TOKEN || '';
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, ''); // https://sizning-domen.uz
const ADMIN_IDS = (process.env.ADMIN_IDS || '').split(',').map((s) => s.trim()).filter(Boolean).map(Number);
const DEV = process.env.DEV_MODE === '1'; // faqat kompyuterda sinash uchun (Telegramsiz)
const DATA_DIR = process.env.DATA_DIR || path.join(__dir, 'data');
const DB_FILE = path.join(DATA_DIR, 'bookings.json');

if (!TOKEN && !DEV) { console.error('BOT_TOKEN topilmadi. .env faylga BOT_TOKEN=... yozing.'); process.exit(1); }

// ---- ma'lumot ombori (JSON fayl) ----
fs.mkdirSync(DATA_DIR, { recursive: true });
let db = { seq: 0, bookings: [] };
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { /* yangi */ }
function save() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
  fs.renameSync(tmp, DB_FILE);
}

// ---- Telegram API ----
async function tg(method, body) {
  if (!TOKEN) return null;
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}),
    });
    const j = await r.json();
    if (!j.ok) console.error('Telegram xato:', method, j.description);
    return j.result;
  } catch (e) { console.error('Telegram tarmoq xatosi:', method, e.message); return null; }
}
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const isAdmin = (id) => ADMIN_IDS.includes(Number(id));

// ---- initData tekshiruvi (Telegram imzosi) ----
function verifyInitData(initData) {
  if (DEV && (!initData || initData === 'dev')) {
    return { id: 1, first_name: 'Dev', username: 'dev' };
  }
  if (!initData || !TOKEN) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const str = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(str).digest('hex');
  const a = Buffer.from(calc), b = Buffer.from(hash);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86400) return null;
  try { return JSON.parse(p.get('user')); } catch { return null; }
}

// ---- bronlar mantiqi ----
const STATUS = { pending: 'Kutilmoqda', confirmed: 'Tasdiqlandi', cancelled: 'Bekor qilindi', done: 'Yakunlandi' };
const money = (n) => `${n.toLocaleString('en-US')}$`;

function summaryText(b) {
  const lines = b.price.items.map((i) => `• ${esc(i.label)}${i.negotiable ? ' — kelishiladi' : ` — ${money(i.amount)}${i.from ? ' dan' : ''}`}`);
  return [
    `<b>Bron #${b.id}</b> — ${STATUS[b.status]}`,
    `📅 ${esc(b.date)}${b.time ? ' ' + esc(b.time) : ''}${b.guests ? ` · 👥 ${b.guests} kishi` : ''}`,
    `👤 ${esc(b.name)} · ${esc(b.phone)}`,
    '', ...lines, '',
    `💰 <b>Jami: ${money(b.price.total)}${b.price.hasFrom ? ' dan' : ''}</b>${b.price.hasNegotiable ? ' (+ xonanda narxi)' : ''}`,
    b.comment ? `\n💬 ${esc(b.comment)}` : '',
    b.adminNote ? `\n📝 Admin: ${esc(b.adminNote)}` : '',
  ].filter((x) => x !== '').join('\n');
}
const adminButtons = (b) => ({
  inline_keyboard: [
    b.status !== 'confirmed' && b.status !== 'done' ? [{ text: '✅ Tasdiqlash', callback_data: `c:${b.id}` }] : [],
    b.status !== 'cancelled' ? [{ text: '❌ Bekor qilish', callback_data: `x:${b.id}` }] : [],
  ].filter((r) => r.length),
});

async function notifyAdmins(b) {
  for (const id of ADMIN_IDS) {
    await tg('sendMessage', { chat_id: id, text: '🆕 Yangi bron!\n\n' + summaryText(b), parse_mode: 'HTML', reply_markup: adminButtons(b) });
  }
}
async function notifyClient(b) {
  const msg = {
    confirmed: `✅ Bron #${b.id} tasdiqlandi! Sizni ${b.date} kuni kutamiz. Savollar uchun: ${PHONE}`,
    cancelled: `❌ Bron #${b.id} bekor qilindi.${b.adminNote ? '\nSabab: ' + b.adminNote : ''}\nBatafsil: ${PHONE}`,
    done: `🎉 Bron #${b.id} yakunlandi. Marry Me xizmatidan foydalanganingiz uchun rahmat!`,
  }[b.status];
  if (msg) await tg('sendMessage', { chat_id: b.userId, text: msg });
}
async function setStatus(id, status, note) {
  const b = db.bookings.find((x) => x.id === id);
  if (!b || !STATUS[status]) return null;
  if (status === 'confirmed' && db.bookings.some((x) => x.id !== b.id && x.status === 'confirmed' && x.date === b.date)) {
    return { error: 'Bu sanada boshqa bron allaqachon tasdiqlangan' };
  }
  b.status = status;
  if (note !== undefined) b.adminNote = String(note).slice(0, 300);
  b.updatedAt = new Date().toISOString();
  save();
  notifyClient(b);
  return b;
}

// ---- HTTP ----
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
const readBody = (req) => new Promise((ok, no) => {
  let s = ''; req.on('data', (c) => { s += c; if (s.length > 20000) { no(new Error('katta')); req.destroy(); } });
  req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { no(e); } });
});
const clip = (v, n) => String(v ?? '').trim().slice(0, n);

async function api(req, res, url) {
  const initData = req.headers['x-init-data'] || '';
  const user = verifyInitData(initData);
  const route = url.pathname;

  if (route === '/api/busy' && req.method === 'GET') {
    return send(res, 200, db.bookings.filter((b) => b.status === 'confirmed').map((b) => b.date));
  }
  if (!user) return send(res, 401, { error: 'Telegram orqali oching' });
  const admin = isAdmin(user.id) || (DEV && ADMIN_IDS.length === 0);

  if (route === '/api/me') return send(res, 200, { id: user.id, admin });

  if (route === '/api/bookings' && req.method === 'POST') {
    const body = await readBody(req);
    const price = computePrice(body.selection);
    if (!price.items.length) return send(res, 400, { error: 'Kamida bitta xizmat tanlang' });
    const date = clip(body.date, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < new Date().toISOString().slice(0, 10)) return send(res, 400, { error: 'Sanani to‘g‘ri tanlang' });
    const name = clip(body.name, 60), phone = clip(body.phone, 20);
    if (name.length < 2) return send(res, 400, { error: 'Ismingizni kiriting' });
    if (phone.replace(/\D/g, '').length < 9) return send(res, 400, { error: 'Telefon raqamni to‘g‘ri kiriting' });
    if (db.bookings.some((b) => b.status === 'confirmed' && b.date === date)) return send(res, 409, { error: 'Bu sana band, boshqa sanani tanlang' });
    if (db.bookings.filter((b) => b.userId === user.id && b.status === 'pending').length >= 5) return send(res, 429, { error: 'Juda ko‘p kutilayotgan bron bor' });
    const b = {
      id: ++db.seq, userId: user.id, tgName: [user.first_name, user.last_name].filter(Boolean).join(' '), tgUsername: user.username || '',
      name, phone, date, time: clip(body.time, 5), guests: Math.min(5000, Math.max(0, Math.floor(Number(body.guests) || 0))),
      comment: clip(body.comment, 500), selection: body.selection, price, status: 'pending', adminNote: '',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    db.bookings.push(b); save();
    notifyAdmins(b);
    tg('sendMessage', { chat_id: user.id, text: `✅ Arizangiz qabul qilindi!\n\n${summaryText(b)}\n\nTez orada administrator siz bilan bog‘lanadi.`, parse_mode: 'HTML' });
    return send(res, 201, b);
  }

  if (route === '/api/my' && req.method === 'GET') {
    return send(res, 200, db.bookings.filter((b) => b.userId === user.id).sort((a, b) => b.id - a.id));
  }
  const cancelMine = route.match(/^\/api\/my\/(\d+)\/cancel$/);
  if (cancelMine && req.method === 'POST') {
    const b = db.bookings.find((x) => x.id === Number(cancelMine[1]) && x.userId === user.id);
    if (!b || b.status !== 'pending') return send(res, 400, { error: 'Bekor qilib bo‘lmaydi' });
    await setStatus(b.id, 'cancelled', 'Mijoz bekor qildi');
    notifyAdmins({ ...b }).catch(() => {});
    return send(res, 200, b);
  }

  // ---- admin ----
  if (route.startsWith('/api/admin')) {
    if (!admin) return send(res, 403, { error: 'Ruxsat yo‘q' });
    if (route === '/api/admin/bookings' && req.method === 'GET') {
      return send(res, 200, [...db.bookings].sort((a, b) => b.id - a.id));
    }
    const m = route.match(/^\/api\/admin\/bookings\/(\d+)$/);
    if (m && req.method === 'PATCH') {
      const body = await readBody(req);
      const r = await setStatus(Number(m[1]), body.status, body.note);
      if (!r) return send(res, 404, { error: 'Topilmadi' });
      if (r.error) return send(res, 409, r);
      return send(res, 200, r);
    }
    if (m && req.method === 'DELETE') {
      const i = db.bookings.findIndex((x) => x.id === Number(m[1]));
      if (i < 0) return send(res, 404, { error: 'Topilmadi' });
      db.bookings.splice(i, 1); save();
      return send(res, 200, { ok: true });
    }
  }
  send(res, 404, { error: 'Topilmadi' });
}

function serveStatic(res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/catalog.js') p = null;
  const file = p === null ? path.join(__dir, 'catalog.js')
    : path.join(__dir, 'public', p === '/' ? 'index.html' : p === '/admin' ? 'admin.html' : p);
  const root = p === null ? __dir : path.join(__dir, 'public');
  if (!path.resolve(file).startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Topilmadi');
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else serveStatic(res, url);
  } catch (e) { console.error(e); send(res, 500, { error: 'Server xatosi' }); }
}).listen(PORT, () => console.log(`Server: http://localhost:${PORT}  (admin: /admin)`));

// ---- Bot (long polling: webhook va domen shart emas) ----
async function startBot() {
  if (!TOKEN) return;
  const me = await tg('getMe');
  if (!me) { console.error('Bot tokeni noto‘g‘ri yoki Telegramga ulanib bo‘lmadi'); }
  else console.log(`Bot: @${me.username}`);
  await tg('deleteWebhook');
  if (PUBLIC_URL) {
    await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Bron qilish', web_app: { url: PUBLIC_URL + '/' } } });
  }
  await tg('setMyCommands', { commands: [{ command: 'start', description: 'Bron qilishni boshlash' }, { command: 'id', description: 'Telegram ID ni ko‘rish' }, { command: 'admin', description: 'Admin panel' }] });
  let offset = 0;
  for (;;) {
    const updates = await tg('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'callback_query'] });
    if (!updates) { await new Promise((r) => setTimeout(r, 3000)); continue; }
    for (const u of updates) { offset = u.update_id + 1; handle(u).catch((e) => console.error(e)); }
  }
}

async function handle(u) {
  if (u.message) {
    const m = u.message, id = m.from.id, text = m.text || '';
    if (text.startsWith('/id')) return tg('sendMessage', { chat_id: id, text: `Sizning Telegram ID: ${id}` });
    if (text.startsWith('/admin')) {
      if (!isAdmin(id)) return tg('sendMessage', { chat_id: id, text: 'Sizda admin huquqi yo‘q. /id ni yuborib, ID ni egasiga bering.' });
      if (!PUBLIC_URL) return tg('sendMessage', { chat_id: id, text: 'PUBLIC_URL sozlanmagan.' });
      return tg('sendMessage', { chat_id: id, text: 'Admin panel:', reply_markup: { inline_keyboard: [[{ text: '🛠 Admin panelni ochish', web_app: { url: PUBLIC_URL + '/admin' } }]] } });
    }
    const kb = PUBLIC_URL ? { inline_keyboard: [[{ text: '💍 Bron qilish', web_app: { url: PUBLIC_URL + '/' } }]] } : undefined;
    return tg('sendMessage', {
      chat_id: id, reply_markup: kb,
      text: `Assalomu alaykum, ${esc(m.from.first_name)}! 💍\n<b>Marry Me</b> xizmatiga xush kelibsiz.\n\nFotograf, videograf, dron, bezak, salyut, svet, ovoz, skripka va estrada xonandalarini tanlang — narx avtomatik hisoblanadi.\n\nAloqa: ${PHONE}`,
      parse_mode: 'HTML',
    });
  }
  if (u.callback_query) {
    const q = u.callback_query;
    if (!isAdmin(q.from.id)) return tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Ruxsat yo‘q', show_alert: true });
    const [act, idStr] = q.data.split(':');
    const r = await setStatus(Number(idStr), act === 'c' ? 'confirmed' : 'cancelled');
    if (!r || r.error) return tg('answerCallbackQuery', { callback_query_id: q.id, text: r?.error || 'Topilmadi', show_alert: true });
    await tg('answerCallbackQuery', { callback_query_id: q.id, text: STATUS[r.status] });
    await tg('editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text: summaryText(r), parse_mode: 'HTML', reply_markup: adminButtons(r) });
  }
}
startBot();
