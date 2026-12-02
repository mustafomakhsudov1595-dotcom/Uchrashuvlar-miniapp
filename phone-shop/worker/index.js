// Telefon do'koni — Cloudflare Worker: API + Telegram bot webhook + haftalik hisobot (cron)
import { calcInstallment } from '../src/installment.js';

const TZ = 5 * 3600 * 1000; // Toshkent UTC+5
const J = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });
const err = (msg, status = 400) => J({ error: msg }, status);
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64u = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US').replace(/,/g, ' ');
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
}
async function sha(s) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
const safeEq = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

// ---------- Telegram ----------
async function tg(env, method, body) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return { ok: false, description: String(e) }; }
}
// Mini App initData tekshiruvi (Telegram hujjatiga ko'ra)
async function verifyInitData(env, initData) {
  if (!initData || !env.BOT_TOKEN) return null;
  const p = new URLSearchParams(initData); const hash = p.get('hash'); if (!hash) return null;
  p.delete('hash');
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = await hmac('WebAppData', env.BOT_TOKEN);
  const sig = hex(await hmac(secret, check));
  if (!safeEq(sig, hash)) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86400 * 2) return null;
  try { return JSON.parse(p.get('user')); } catch { return null; }
}

// ---------- sozlamalar ----------
async function getSettings(env) {
  const { results } = await env.DB.prepare('SELECT key,value FROM settings').all();
  const s = Object.fromEntries(results.map((r) => [r.key, r.value]));
  return { ...s, installment_rate: Number(s.installment_rate ?? 0.02), terms: JSON.parse(s.terms || '[3,6,9,12,18,24]') };
}
const SETTING_KEYS = ['shop_name', 'seller', 'phone', 'phone_view', 'address', 'map_url', 'hours', 'docs'];

// ---------- mahsulot ----------
const parse = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
const rowToProduct = (r) => ({
  id: r.id, category_id: r.category_id, name: r.name, price: r.price, old_price: r.old_price, description: r.description || '',
  specs: parse(r.specs, {}), mem: r.mem, color: r.color, cond: r.cond, tag: r.tag, hl: parse(r.hl, []), images: parse(r.images, []),
  glow: r.glow, hit: !!r.hit, is_new: !!r.is_new, active: !!r.active, sort: r.sort,
});
function cleanProduct(b) {
  const name = str(b.name, 120); const price = num(b.price);
  if (!name) throw new Error('Nomi kerak'); if (!(price > 0)) throw new Error('Narx noto‘g‘ri');
  const images = (Array.isArray(b.images) ? b.images : []).map((x) => str(x, 200)).filter((x) => /^\/(api\/img|img)\/[\w.\-]+$/.test(x)).slice(0, 10);
  const specs = {}; for (const [k, v] of Object.entries(b.specs || {}).slice(0, 30)) { const kk = str(k, 40), vv = str(v, 200); if (kk && vv) specs[kk] = vv; }
  const hl = (Array.isArray(b.hl) ? b.hl : []).map((x) => str(x, 24)).filter(Boolean).slice(0, 4);
  return {
    category_id: Number(b.category_id) || null, name, price, old_price: num(b.old_price) > 0 ? num(b.old_price) : null,
    description: str(b.description, 3000), specs: JSON.stringify(specs), mem: str(b.mem, 30) || null, color: str(b.color, 40) || null,
    cond: str(b.cond, 30) || null, tag: str(b.tag, 30) || null, hl: JSON.stringify(hl), images: JSON.stringify(images),
    glow: /^#[0-9a-f]{6}$/i.test(b.glow || '') ? b.glow : null, hit: b.hit ? 1 : 0, is_new: b.is_new ? 1 : 0, active: b.active === false ? 0 : 1,
  };
}
async function dropImages(env, urls) {
  for (const u of urls) if (u.startsWith('/api/img/')) await env.IMG.delete(u.slice(9));
}

// ---------- statistika ----------
async function stats(env, days) {
  const now = Date.now(); const D = days * 86400000;
  const { results } = await env.DB.prepare('SELECT * FROM orders WHERE created_at>=? ORDER BY created_at').bind(now - 2 * D).all();
  const cur = computeStats(results.filter((o) => o.created_at >= now - D), days, now);
  const prev = computeStats(results.filter((o) => o.created_at < now - D), days, now - D);
  return { ...cur, prev: { orders: prev.orders, revenue: prev.revenue, avg: prev.avg, customers: prev.customers } };
}
function computeStats(rows, days, now) {
  const live = rows.filter((o) => o.status !== 'cancelled');
  const revenue = live.reduce((s, o) => s + o.total, 0);
  const byDay = {}; for (let i = days - 1; i >= 0; i--) byDay[new Date(now - i * 86400000 + TZ).toISOString().slice(0, 10)] = { orders: 0, revenue: 0 };
  const wd = Array.from({ length: 7 }, () => ({ orders: 0, revenue: 0 }));
  const prod = {}, cat = {}, status = { new: 0, confirmed: 0, done: 0, cancelled: 0 }; let inst = 0; const people = new Set();
  for (const o of rows) status[o.status] = (status[o.status] || 0) + 1;
  for (const o of live) {
    const d = new Date(o.created_at + TZ).toISOString().slice(0, 10); if (byDay[d]) { byDay[d].orders++; byDay[d].revenue += o.total; }
    const w = (new Date(o.created_at + TZ).getUTCDay() + 6) % 7; wd[w].orders++; wd[w].revenue += o.total;
    if (o.pay === 'installment') inst++; people.add(o.tg_id || o.phone);
    for (const it of parse(o.items, [])) {
      const p = (prod[it.id] ||= { id: it.id, name: it.name, qty: 0, revenue: 0 }); p.qty += it.qty; p.revenue += it.qty * it.price;
      const c = (cat[it.cat || 'Boshqa'] ||= { name: it.cat || 'Boshqa', qty: 0, revenue: 0 }); c.qty += it.qty; c.revenue += it.qty * it.price;
    }
  }
  return {
    days, orders: live.length, revenue, avg: live.length ? revenue / live.length : 0, installment: inst, cash: live.length - inst, customers: people.size, status,
    weekday: wd,
    byDay: Object.entries(byDay).map(([date, v]) => ({ date, ...v })),
    topProducts: Object.values(prod).sort((a, b) => b.qty - a.qty || b.revenue - a.revenue).slice(0, 10),
    categories: Object.values(cat).sort((a, b) => b.revenue - a.revenue),
  };
}
async function weeklyReport(env) {
  const now = Date.now(); const W = 7 * 86400000;
  const { results } = await env.DB.prepare('SELECT * FROM orders WHERE created_at>=?').bind(now - 2 * W).all();
  const cur = computeStats(results.filter((o) => o.created_at >= now - W), 7, now);
  const prev = computeStats(results.filter((o) => o.created_at < now - W), 7, now - W);
  const delta = (a, b) => (b ? `${a >= b ? '📈 +' : '📉 '}${Math.round(((a - b) / b) * 100)}%` : a ? '🆕' : '—');
  const fmtD = (t) => new Date(t + TZ).toISOString().slice(5, 10).split('-').reverse().join('.');
  const best = [...cur.byDay].sort((a, b) => b.revenue - a.revenue)[0];
  const { results: [pc] } = await env.DB.prepare('SELECT COUNT(*) c FROM products WHERE active=1').all();
  let t = `📊 <b>Haftalik hisobot</b>\n🗓 ${fmtD(now - W)} – ${fmtD(now)}\n\n` +
    `🧾 Buyurtmalar: <b>${cur.orders}</b> (${delta(cur.orders, prev.orders)})\n💰 Tushum: <b>${usd(cur.revenue)}</b> (${delta(cur.revenue, prev.revenue)})\n` +
    `🧮 O‘rtacha chek: <b>${usd(cur.avg)}</b>\n👥 Mijozlar: <b>${cur.customers}</b>\n💳 Muddatli: <b>${cur.installment}</b> · 💵 Naqd: <b>${cur.cash}</b>\n` +
    `❌ Bekor qilingan: ${cur.status.cancelled || 0} · 🆕 Ko‘rilmagan: ${cur.status.new || 0}\n`;
  if (cur.topProducts.length) t += `\n🏆 <b>Eng ko‘p sotilgan</b>\n` + cur.topProducts.slice(0, 5).map((p, i) => `${i + 1}. ${esc(p.name)} — ${p.qty} ta (${usd(p.revenue)})`).join('\n') + '\n';
  if (cur.categories.length) t += `\n📂 <b>Kategoriyalar</b>\n` + cur.categories.map((c) => `• ${esc(c.name)}: ${c.qty} ta (${usd(c.revenue)})`).join('\n') + '\n';
  if (best && best.revenue) t += `\n🔥 Eng yaxshi kun: ${best.date.slice(5).split('-').reverse().join('.')} — ${usd(best.revenue)}\n`;
  t += `\n📦 Faol mahsulotlar: ${pc.c}`;
  return t;
}
async function notifyAdmins(env, text, extra = {}) {
  const { results } = await env.DB.prepare('SELECT tg_id FROM admins').all();
  await Promise.all(results.map((a) => tg(env, 'sendMessage', { chat_id: a.tg_id, text, parse_mode: 'HTML', ...extra })));
  return results.length;
}

// ---------- admin auth ----------
async function signKey(env) { return sha(`${env.ADMIN_PASSWORD}:${env.BOT_TOKEN}:session`); }
async function makeToken(env, tgId) {
  const body = b64u(JSON.stringify({ exp: Date.now() + 7 * 86400000, tg: tgId || 0 }));
  return `${body}.${hex(await hmac(await signKey(env), body))}`;
}
async function adminOf(env, req) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); const [body, sig] = t.split('.');
  if (!body || !sig) return null;
  if (!safeEq(hex(await hmac(await signKey(env), body)), sig)) return null;
  try { const p = JSON.parse(unb64u(body)); return p.exp > Date.now() ? p : null; } catch { return null; }
}
async function rateLimited(env, key, max = 6, win = 900000) {
  const r = await env.DB.prepare('SELECT n,ts FROM attempts WHERE k=?').bind(key).first();
  return !!(r && r.n >= max && Date.now() - r.ts < win);
}
async function bump(env, key, ok) {
  if (ok) return env.DB.prepare('DELETE FROM attempts WHERE k=?').bind(key).run();
  const r = await env.DB.prepare('SELECT n,ts FROM attempts WHERE k=?').bind(key).first(); const now = Date.now();
  const n = r && now - r.ts < 900000 ? r.n + 1 : 1;
  return env.DB.prepare('INSERT INTO attempts(k,n,ts) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET n=?,ts=?').bind(key, n, now, n, now).run();
}
const passOk = (env, p) => !!env.ADMIN_PASSWORD && safeEq(String(p || ''), env.ADMIN_PASSWORD);
async function registerAdmin(env, user) {
  if (!user?.id) return;
  await env.DB.prepare('INSERT INTO admins(tg_id,name,added_at) VALUES(?,?,?) ON CONFLICT(tg_id) DO UPDATE SET name=excluded.name')
    .bind(user.id, [user.first_name, user.last_name].filter(Boolean).join(' ') + (user.username ? ` @${user.username}` : ''), Date.now()).run();
}
const allowedAdminId = (env, id) => !env.ADMIN_IDS || env.ADMIN_IDS.split(',').map((x) => x.trim()).includes(String(id));

// ---------- buyurtma ----------
const STATUS_TXT = { new: '🆕 Yangi', confirmed: '✅ Tasdiqlandi', done: '📦 Topshirildi', cancelled: '❌ Bekor qilindi' };
async function createOrder(env, req, origin) {
  const b = await req.json().catch(() => null); if (!b) return err('Noto‘g‘ri so‘rov');
  const user = await verifyInitData(env, req.headers.get('x-init-data'));
  if (!user && env.REQUIRE_TELEGRAM === '1') return err('Telegram orqali oching', 401);
  const name = str(b.name, 100), phone = str(b.phone, 30), note = str(b.note, 300);
  if (!name || phone.replace(/\D/g, '').length < 9) return err('Ism va telefonni to‘ldiring');
  const want = (Array.isArray(b.items) ? b.items : []).slice(0, 30).map((i) => ({ id: Number(i.id), qty: Math.max(1, Math.min(20, Number(i.qty) || 1)) }));
  if (!want.length) return err('Savat bo‘sh');
  const ids = [...new Set(want.map((i) => i.id))];
  const { results } = await env.DB.prepare(`SELECT p.*, c.name AS cat FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.active=1 AND p.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
  const map = Object.fromEntries(results.map((r) => [r.id, r]));
  const items = want.filter((i) => map[i.id]).map((i) => ({ id: i.id, name: map[i.id].name, price: map[i.id].price, qty: i.qty, cat: map[i.id].cat || 'Boshqa', img: parse(map[i.id].images, [])[0] || '' }));
  if (!items.length) return err('Mahsulot topilmadi');
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const S = await getSettings(env);
  let pay = 'cash', term = null, monthly = null, grand = total;
  if (b.pay?.type === 'installment' && S.terms.includes(Number(b.pay.term))) {
    pay = 'installment'; term = Number(b.pay.term);
    const c = calcInstallment(total, term, S.installment_rate); monthly = c.monthly; grand = c.total;
  }
  const r = await env.DB.prepare('INSERT INTO orders(created_at,tg_id,tg_user,name,phone,note,items,total,pay,term,monthly,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(Date.now(), user?.id || null, user?.username || null, name, phone, note, JSON.stringify(items), grand, pay, term, monthly, 'new').run();
  const id = r.meta.last_row_id;
  const lines = items.map((i) => `• ${esc(i.name)} × ${i.qty} = ${usd(i.price * i.qty)}`).join('\n');
  const payTxt = pay === 'installment' ? `💳 Muddatli: <b>${term} oy</b> · oyiga <b>${usd(monthly)}</b> (jami ${usd(grand)})\n📄 ${esc(S.docs)}` : `💵 Naqd: <b>${usd(grand)}</b>`;
  const who = user ? (user.username ? `@${esc(user.username)}` : `<a href="tg://user?id=${user.id}">${esc(user.first_name)}</a>`) : 'sayt orqali';
  await notifyAdmins(env, `🛒 <b>Yangi buyurtma #${id}</b>\n\n${lines}\n\n${payTxt}\n\n👤 ${esc(name)}\n📞 ${esc(phone)}${note ? `\n💬 ${esc(note)}` : ''}\n🔗 ${who}`, {
    reply_markup: { inline_keyboard: [[{ text: '✅ Tasdiqlash', callback_data: `o:${id}:confirmed` }, { text: '❌ Bekor', callback_data: `o:${id}:cancelled` }]] },
  });
  if (user) await tg(env, 'sendMessage', { chat_id: user.id, text: `✅ Buyurtmangiz #${id} qabul qilindi!\nSotuvchi tez orada siz bilan bog‘lanadi.\n📞 ${S.phone_view}` });
  return J({ id, total: grand, monthly, pay, term });
}
async function setStatus(env, id, status) {
  if (!STATUS_TXT[status]) return null;
  const o = await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(id).first(); if (!o) return null;
  await env.DB.prepare('UPDATE orders SET status=? WHERE id=?').bind(status, id).run();
  if (o.tg_id && o.status !== status && status !== 'new') await tg(env, 'sendMessage', { chat_id: o.tg_id, text: `Buyurtma #${id}: ${STATUS_TXT[status]}` });
  return { ...o, status };
}

// ---------- bot ----------
const appUrl = (env, origin) => (env.WEBAPP_URL ? env.WEBAPP_URL.replace(/\/?$/, '/') : origin + '/'); // ilova manzili (Pages bo'lsa shu)
async function handleUpdate(env, u, origin) {
  const S = await getSettings(env);
  if (u.callback_query) {
    const cq = u.callback_query; const m = /^o:(\d+):(\w+)$/.exec(cq.data || '');
    const adm = await env.DB.prepare('SELECT 1 FROM admins WHERE tg_id=?').bind(cq.from.id).first();
    if (m && adm) { const o = await setStatus(env, Number(m[1]), m[2]); await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: o ? STATUS_TXT[m[2]] : 'Topilmadi' }); if (o && cq.message) await tg(env, 'editMessageReplyMarkup', { chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } }); }
    else await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id });
    return;
  }
  const m = u.message; if (!m?.text) return;
  const chat = m.chat.id; const t = m.text.trim();
  const shopBtn = { inline_keyboard: [[{ text: '🛍 Do‘konni ochish', web_app: { url: appUrl(env, origin) } }]] };
  if (t.startsWith('/admin')) {
    const pw = t.replace(/^\/admin(@\w+)?\s*/, '');
    if (await rateLimited(env, `bot:${m.from.id}`)) return tg(env, 'sendMessage', { chat_id: chat, text: 'Ko‘p urinish. Keyinroq qayta urinib ko‘ring.' });
    const ok = passOk(env, pw) && allowedAdminId(env, m.from.id); await bump(env, `bot:${m.from.id}`, ok);
    tg(env, 'deleteMessage', { chat_id: chat, message_id: m.message_id });
    if (!ok) return tg(env, 'sendMessage', { chat_id: chat, text: '🔒 Parol noto‘g‘ri.\nFoydalanish: /admin <parol>' });
    await registerAdmin(env, m.from);
    return tg(env, 'sendMessage', { chat_id: chat, text: '🔐 Admin sifatida tasdiqlandingiz. Buyurtmalar va haftalik hisobot shu yerga keladi.', reply_markup: { inline_keyboard: [[{ text: '⚙️ Admin panel', web_app: { url: appUrl(env, origin) + 'admin.html' } }]] } });
  }
  if (t.startsWith('/id')) return tg(env, 'sendMessage', { chat_id: chat, text: `Chat ID: ${chat}` });
  if (t.startsWith('/hisobot')) { const a = await env.DB.prepare('SELECT 1 FROM admins WHERE tg_id=?').bind(m.from.id).first(); if (a) return tg(env, 'sendMessage', { chat_id: chat, text: await weeklyReport(env), parse_mode: 'HTML' }); }
  const name = m.from.first_name ? `, <b>${esc(m.from.first_name)}</b>` : '';
  return tg(env, 'sendMessage', {
    chat_id: chat, parse_mode: 'HTML', reply_markup: shopBtn,
    text: `✨ Assalomu alaykum${name}!\n\n<b>${esc(S.shop_name)}</b> — zamonaviy texnologiyalar maskaniga xush kelibsiz.\n\n` +
      `Bizda eng sara yangi smartfonlar: iPhone, Samsung, Honor va boshqa mashhur brendlar. Har bir tanlov — sizning did va ehtiyojingizga munosib.\n\n` +
      `💳 <b>Muddatli to‘lov</b> — ${Math.min(...S.terms)} oydan ${Math.max(...S.terms)} oygacha, ${esc(S.docs.toLowerCase())} bilan. Orzuingizdagi telefon bugunoq sizniki bo‘lishi mumkin.\n\n` +
      `Katalogni ko‘rish uchun pastdagi tugmani bosing 👇\n\n📞 ${esc(S.phone_view)}\n🕘 ${esc(S.hours)}`,
  });
}
async function setupBot(env, origin) {
  const secret = (await sha(env.BOT_TOKEN + ':wh')).slice(0, 24);
  const wh = await tg(env, 'setWebhook', { url: `${origin}/api/tg/webhook/${secret}`, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  const menu = await tg(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Do‘kon', web_app: { url: appUrl(env, origin) } } });
  await tg(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Do‘konni ochish' }, { command: 'admin', description: 'Admin kirishi: /admin <parol>' }] });
  return { webhook: wh, menu };
}

// ---------- router ----------
async function api(req, env, url) {
  const path = url.pathname.replace(/^\/api/, ''); const method = req.method; const origin = url.origin;
  // rasm
  if (method === 'GET' && path.startsWith('/img/')) {
    const { value, metadata } = await env.IMG.getWithMetadata(path.slice(5), 'arrayBuffer');
    if (!value) return new Response('yo‘q', { status: 404 });
    return new Response(value, { headers: { 'content-type': metadata?.type || 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' } });
  }
  if (method === 'GET' && path === '/catalog') {
    const [c, p, S] = await Promise.all([env.DB.prepare('SELECT * FROM categories ORDER BY sort,id').all(), env.DB.prepare('SELECT * FROM products WHERE active=1 ORDER BY sort,id DESC').all(), getSettings(env)]);
    const { admin_hidden, ...pub } = S;
    return J({ settings: pub, categories: c.results, products: p.results.map(rowToProduct) }, 200, { 'cache-control': 'public, max-age=20' });
  }
  if (method === 'POST' && path === '/orders') return createOrder(env, req, origin);
  if (method === 'GET' && path === '/orders/mine') {
    const user = await verifyInitData(env, req.headers.get('x-init-data')); if (!user) return J({ orders: [] });
    const { results } = await env.DB.prepare('SELECT * FROM orders WHERE tg_id=? ORDER BY id DESC LIMIT 30').bind(user.id).all();
    return J({ orders: results.map((o) => ({ ...o, items: parse(o.items, []) })) });
  }
  if (method === 'POST' && path.startsWith('/tg/webhook/')) {
    if (path.split('/')[3] !== (await sha(env.BOT_TOKEN + ':wh')).slice(0, 24)) return err('x', 403);
    const u = await req.json().catch(() => null); if (u) await handleUpdate(env, u, origin).catch((e) => console.error(e)); return J({ ok: true });
  }
  if (method === 'POST' && path === '/admin/login') {
    const ip = req.headers.get('cf-connecting-ip') || 'x'; const b = await req.json().catch(() => ({}));
    const user = await verifyInitData(env, req.headers.get('x-init-data'));
    if (!user && env.ALLOW_BROWSER_ADMIN !== '1') return err('Admin panelga faqat Telegram ichidan kiriladi', 403);
    if (user && !allowedAdminId(env, user.id)) return err('Sizga ruxsat yo‘q', 403);
    const key = `login:${user?.id || ip}`;
    if (await rateLimited(env, key)) return err('Ko‘p urinish. 15 daqiqadan keyin urinib ko‘ring.', 429);
    const ok = passOk(env, b.password); await bump(env, key, ok);
    if (!ok) return err('Parol noto‘g‘ri', 401);
    await registerAdmin(env, user);
    return J({ token: await makeToken(env, user?.id), user: user ? { id: user.id, name: user.first_name } : null });
  }
  if (path.startsWith('/admin/')) return adminApi(req, env, url, path.slice(6), origin);
  return err('Topilmadi', 404);
}

async function adminApi(req, env, url, path, origin) {
  const me = await adminOf(env, req); if (!me) return err('Avtorizatsiya kerak', 401);
  const method = req.method; const body = async () => (await req.json().catch(() => ({})));
  let m;
  if (method === 'GET' && path === '/me') return J({ ok: true, next_report: (await ensureSchedule(env))?.next, admins: (await env.DB.prepare('SELECT * FROM admins').all()).results });
  if (method === 'GET' && path === '/data') {
    const [c, p, S] = await Promise.all([env.DB.prepare('SELECT * FROM categories ORDER BY sort,id').all(), env.DB.prepare('SELECT * FROM products ORDER BY id DESC').all(), getSettings(env)]);
    const n = await env.DB.prepare("SELECT COUNT(*) c FROM orders WHERE status='new'").first();
    return J({ categories: c.results, products: p.results.map(rowToProduct), settings: S, new_orders: n.c });
  }
  if (method === 'POST' && path === '/upload') {
    const type = (req.headers.get('content-type') || '').split(';')[0];
    if (!/^image\/(webp|jpeg|png)$/.test(type)) return err('Faqat rasm (webp/jpg/png)');
    const buf = await req.arrayBuffer(); if (buf.byteLength > 1_500_000 || buf.byteLength < 100) return err('Rasm hajmi 1.5 MB dan oshmasin');
    const key = crypto.randomUUID().replace(/-/g, '') + '.' + type.split('/')[1];
    await env.IMG.put(key, buf, { metadata: { type } });
    return J({ url: `/api/img/${key}` });
  }
  if (method === 'POST' && path === '/products') {
    const c = cleanProduct(await body()); const mx = await env.DB.prepare('SELECT COALESCE(MIN(sort),0) m FROM products').first();
    const r = await env.DB.prepare('INSERT INTO products(category_id,name,price,old_price,description,specs,mem,color,cond,tag,hl,images,glow,hit,is_new,active,sort,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(c.category_id, c.name, c.price, c.old_price, c.description, c.specs, c.mem, c.color, c.cond, c.tag, c.hl, c.images, c.glow, c.hit, c.is_new, c.active, mx.m - 1, Date.now()).run();
    return J({ id: r.meta.last_row_id });
  }
  if ((m = /^\/products\/(\d+)$/.exec(path))) {
    const id = Number(m[1]);
    if (method === 'PUT') {
      const old = await env.DB.prepare('SELECT images FROM products WHERE id=?').bind(id).first(); if (!old) return err('Topilmadi', 404);
      let c; try { c = cleanProduct(await body()); } catch (e) { return err(e.message); }
      await env.DB.prepare('UPDATE products SET category_id=?,name=?,price=?,old_price=?,description=?,specs=?,mem=?,color=?,cond=?,tag=?,hl=?,images=?,glow=?,hit=?,is_new=?,active=? WHERE id=?')
        .bind(c.category_id, c.name, c.price, c.old_price, c.description, c.specs, c.mem, c.color, c.cond, c.tag, c.hl, c.images, c.glow, c.hit, c.is_new, c.active, id).run();
      const keep = new Set(JSON.parse(c.images)); await dropImages(env, parse(old.images, []).filter((u) => !keep.has(u)));
      return J({ ok: true });
    }
    if (method === 'PATCH') { const b = await body(); if ('active' in b) await env.DB.prepare('UPDATE products SET active=? WHERE id=?').bind(b.active ? 1 : 0, id).run(); return J({ ok: true }); }
    if (method === 'DELETE') {
      const old = await env.DB.prepare('SELECT images FROM products WHERE id=?').bind(id).first();
      await env.DB.prepare('DELETE FROM products WHERE id=?').bind(id).run(); if (old) await dropImages(env, parse(old.images, []));
      return J({ ok: true });
    }
  }
  if (method === 'POST' && path === '/categories') {
    const b = await body(); const name = str(b.name, 40); if (!name) return err('Nomi kerak');
    const r = await env.DB.prepare('INSERT INTO categories(name,icon,sort) VALUES(?,?,(SELECT COALESCE(MAX(sort),0)+1 FROM categories))').bind(name, str(b.icon, 8) || '📱').run();
    return J({ id: r.meta.last_row_id });
  }
  if ((m = /^\/categories\/(\d+)$/.exec(path))) {
    const id = Number(m[1]);
    if (method === 'PUT') { const b = await body(); const name = str(b.name, 40); if (!name) return err('Nomi kerak'); await env.DB.prepare('UPDATE categories SET name=?,icon=? WHERE id=?').bind(name, str(b.icon, 8) || '📱', id).run(); return J({ ok: true }); }
    if (method === 'DELETE') {
      const n = await env.DB.prepare('SELECT COUNT(*) c FROM products WHERE category_id=?').bind(id).first();
      if (n.c) return err(`Bu kategoriyada ${n.c} ta mahsulot bor. Avval ularni ko‘chiring yoki o‘chiring.`);
      await env.DB.prepare('DELETE FROM categories WHERE id=?').bind(id).run(); return J({ ok: true });
    }
  }
  if (method === 'GET' && path === '/orders') {
    const st = url.searchParams.get('status'); const q = st ? ['SELECT * FROM orders WHERE status=? ORDER BY id DESC LIMIT 200', [st]] : ['SELECT * FROM orders ORDER BY id DESC LIMIT 200', []];
    const { results } = await env.DB.prepare(q[0]).bind(...q[1]).all();
    return J({ orders: results.map((o) => ({ ...o, items: parse(o.items, []) })) });
  }
  if ((m = /^\/orders\/(\d+)$/.exec(path))) {
    const id = Number(m[1]);
    if (method === 'PUT') { const o = await setStatus(env, id, (await body()).status); return o ? J({ ok: true }) : err('Topilmadi', 404); }
    if (method === 'DELETE') { await env.DB.prepare('DELETE FROM orders WHERE id=?').bind(id).run(); return J({ ok: true }); }
  }
  if (method === 'GET' && path === '/stats') return J(await stats(env, Math.min(365, Math.max(1, Number(url.searchParams.get('days')) || 30))));
  if (method === 'PUT' && path === '/settings') {
    const b = await body(); const stmts = [];
    for (const k of SETTING_KEYS) if (k in b) stmts.push(env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k, str(b[k], 200)));
    if ('installment_rate' in b) { const r = Math.max(0, Math.min(0.2, num(b.installment_rate))); stmts.push(env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('installment_rate', String(r))); }
    if (stmts.length) await env.DB.batch(stmts); return J({ ok: true });
  }
  if (method === 'POST' && path === '/report') return J({ sent: await notifyAdmins(env, await weeklyReport(env)) });
  if (method === 'POST' && path === '/setup-bot') return J(await setupBot(env, origin));
  if ((m = /^\/admins\/(\d+)$/.exec(path)) && method === 'DELETE') { await env.DB.prepare('DELETE FROM admins WHERE tg_id=?').bind(Number(m[1])).run(); return J({ ok: true }); }
  return err('Topilmadi', 404);
}

// Haftalik hisobot: Durable Object signali (cron limiti o'rniga). Har yakshanba 20:00 Toshkent = 15:00 UTC
const nextRun = () => {
  const n = new Date(); let days = (7 - n.getUTCDay()) % 7;
  if (days === 0 && n.getUTCHours() >= 15) days = 7;
  return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + days, 15, 0, 0);
};
export class Scheduler {
  constructor(state, env) { this.state = state; this.env = env; }
  async fetch() {
    const a = await this.state.storage.getAlarm();
    if (!a) await this.state.storage.setAlarm(nextRun());
    return J({ next: new Date((await this.state.storage.getAlarm()) || 0).toISOString() });
  }
  async alarm() {
    try { await notifyAdmins(this.env, await weeklyReport(this.env)); } catch (e) { console.error(e); }
    await this.state.storage.setAlarm(nextRun());
  }
}
const ensureSchedule = (env) => env.SCHED.get(env.SCHED.idFromName('weekly')).fetch('https://sched/ensure').then((r) => r.json()).catch(() => null);

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type,x-init-data', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'access-control-max-age': '86400' };
const withCors = (r) => { const x = new Response(r.body, r); for (const [k, v] of Object.entries(CORS)) x.headers.set(k, v); return x; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    try { ensureSchedule(env); return withCors(await api(req, env, url)); } catch (e) { console.error(e); return withCors(err('Server xatosi', 500)); }
  },
};
