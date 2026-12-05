// Million Parfums — Cloudflare Worker (faqat KV): mini ilova API + Telegram bot webhook
import SEED from './products.json';

const J = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });
const err = (msg, status = 400, extra = {}) => J({ error: msg, ...extra }, status);
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const money = (n) => '$' + (Math.round(n * 100) / 100).toLocaleString('en-US').replace(/,/g, ' ');
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const now = () => Math.floor(Date.now() / 1000);

async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
}
async function sha(s) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
const safeEq = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

/* ---------- Telegram ---------- */
async function tg(env, method, body) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return { ok: false, description: String(e) }; }
}
async function verifyInitData(env, initData) {
  if (!initData || !env.BOT_TOKEN) return null;
  const p = new URLSearchParams(initData); const hash = p.get('hash'); if (!hash) return null;
  p.delete('hash');
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = await hmac('WebAppData', env.BOT_TOKEN);
  if (!safeEq(hex(await hmac(secret, check)), hash)) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86400 * 3) return null;
  try { return JSON.parse(p.get('user')); } catch { return null; }
}
const webhookSecret = async (env) => (await sha(env.BOT_TOKEN + ':wh')).slice(0, 24);

/* ---------- ma'lumotlar (KV) ---------- */
const kvGet = async (env, k, d) => { try { const v = await env.DATA.get(k, 'json'); return v ?? d; } catch { return d; } };
const kvPut = (env, k, v) => env.DATA.put(k, JSON.stringify(v));
const getProducts = (env) => kvGet(env, 'products', SEED);
const DEFAULT_CFG = {
  theme: { def: 'bordo', allow: false, accent: '', custom: { bg: '#0b3d2c', ink: '#f6f0dc', acc: '#e6bb55' } },
  hero_pid: 1, bot: 'millionparfumsbot', shop: 'Million Parfums', phone: '', contact: 'Azamparfum', channel: '', ai: true,
  types: { raspiv: 'Raspiv', razliv: 'Razliv', bottle: 'Original flakon', duplicate: 'Dublikat', set: "To'plam" },
  delivery_fee: 0, free_from: 0, min_order: 0, pickup: true, pay_cash: true, pay_card: false, pay_click: false, pay_payme: false, address: '', hours: '',
};
const getConfig = async (env) => ({ ...DEFAULT_CFG, ...(await kvGet(env, 'config', {})) });
const getUser = (env, id) => kvGet(env, `user:${id}`, {});
const publicUser = (u) => ({ id: u.id, first_name: u.first_name, last_name: u.last_name, username: u.username, photo: u.photo_url });

const STATUS_TXT = { new: '🆕 Kutilmoqda', confirmed: '✅ Tasdiqlandi', shipping: "🚚 Yo'lda", delivered: '📦 Yetib bordi', canceled: '❌ Bekor qilindi' };

async function notifyAdmins(env, text, extra = {}) {
  const admins = await kvGet(env, 'admins', []);
  await Promise.all(admins.map((id) => tg(env, 'sendMessage', { chat_id: id, text, parse_mode: 'HTML', ...extra })));
  return admins.length;
}
const orderKeyboard = (o) => ({ inline_keyboard: [
  [{ text: '✅ Tasdiqlash', callback_data: `o:${o.id}:confirmed` }, { text: "🚚 Yo'lda", callback_data: `o:${o.id}:shipping` }],
  [{ text: '📦 Yetib bordi', callback_data: `o:${o.id}:delivered` }, { text: o.paid ? '💰 To‘lanmagan' : '💰 To‘landi', callback_data: `o:${o.id}:paid` }],
  [{ text: '❌ Bekor qilish', callback_data: `o:${o.id}:canceled` }],
] });
function orderText(o, head) {
  const lines = o.items.map((i) => `• ${esc(i.name)}${i.ml ? ` ${i.ml}${i.unit || 'ml'}` : ''} × ${i.qty} = ${money(i.price * i.qty)}`).join('\n');
  return `${head} <b>#${o.id}</b>\n\n${lines}\n\n💵 Jami: <b>${money(o.total)}</b>${o.discount ? ` (chegirma −${money(o.discount)})` : ''}\n${o.delivery === 'pickup' ? '🏪 Olib ketish' : `🚚 Yetkazib berish: ${esc(o.address)}`}\n\n👤 ${esc(o.name)}\n📞 ${esc(o.phone)}${o.comment ? `\n💬 ${esc(o.comment)}` : ''}\n📌 ${STATUS_TXT[o.status]}${o.paid ? ' · 💰 To‘langan' : ''}`;
}
async function setStatus(env, id, action) {
  const o = await kvGet(env, `order:${id}`, null); if (!o) return null;
  if (action === 'paid') o.paid = !o.paid; else if (STATUS_TXT[action]) o.status = action; else return null;
  await kvPut(env, `order:${id}`, o);
  if (o.tg && action !== 'paid') await tg(env, 'sendMessage', { chat_id: o.tg, text: `Buyurtma #${id}: ${STATUS_TXT[o.status]}` });
  return o;
}

/* ---------- promokod ---------- */
function applyPromo(promos, code, subtotal) {
  const p = promos[String(code || '').trim().toUpperCase()];
  if (!p) return { error: 'Promokod topilmadi' };
  if (p.min && subtotal < p.min) return { error: `Minimal summa: ${money(p.min)}` };
  const discount = Math.min(subtotal, p.percent ? Math.round(subtotal * p.percent) / 100 : p.amount || 0);
  return { discount, label: p.percent ? `−${p.percent}%` : `−${money(p.amount)}` };
}

/* ---------- API ---------- */
async function api(req, env, url) {
  const path = url.pathname.replace(/^\/api/, ''); const m = req.method;
  const body = async () => (await req.json().catch(() => ({})));

  if (m === 'GET' && path === '/config') return J(await getConfig(env), 200, { 'cache-control': 'public, max-age=30' });
  if (m === 'GET' && path === '/products') return J(await getProducts(env), 200, { 'cache-control': 'public, max-age=20' });

  if (m === 'POST' && path === '/me') {
    const b = await body(); const u = await verifyInitData(env, b.initData); if (!u) return J({ tg: false });
    const rec = await getUser(env, u.id);
    const ids = await kvGet(env, `uo:${u.id}`, []);
    const orders = (await Promise.all(ids.slice(0, 30).map((i) => kvGet(env, `order:${i}`, null)))).filter(Boolean);
    return J({ tg: publicUser(u), profile: rec.profile || null, lang: rec.lang || null, orders });
  }
  if (m === 'POST' && path === '/register') {
    const b = await body(); const u = await verifyInitData(env, b.initData); if (!u) return err('Telegram orqali oching', 401);
    const name = str(b.name, 80), phone = str(b.phone, 30), address = str(b.address, 300);
    if (name.length < 2) return err('Ismingizni kiriting');
    if (phone.replace(/\D/g, '').length < 12) return err("Telefon raqamni to'liq kiriting");
    const rec = await getUser(env, u.id); rec.profile = { name, phone, address }; rec.username = u.username || null;
    await kvPut(env, `user:${u.id}`, rec);
    return J({ profile: rec.profile });
  }
  if (m === 'POST' && path === '/lang') {
    const b = await body(); const u = await verifyInitData(env, b.initData); if (!u) return J({ ok: false });
    const rec = await getUser(env, u.id); rec.lang = b.lang === 'ru' ? 'ru' : 'uz'; await kvPut(env, `user:${u.id}`, rec); return J({ ok: true });
  }
  if (m === 'POST' && path === '/promo') {
    const b = await body(); const r = applyPromo(await kvGet(env, 'promos', {}), b.code, Number(b.subtotal) || 0);
    return r.error ? err(r.error) : J(r);
  }
  if (m === 'POST' && path === '/order') return createOrder(env, await body());
  if (m === 'POST' && path === '/order/cancel') {
    const b = await body(); const u = await verifyInitData(env, b.initData); if (!u) return err('Telegram orqali oching', 401);
    const o = await kvGet(env, `order:${Number(b.id)}`, null);
    if (!o || o.tg !== u.id) return err('Buyurtma topilmadi', 404);
    if (o.status !== 'new') return err('Bu buyurtmani endi bekor qilib bo‘lmaydi');
    o.status = 'canceled'; await kvPut(env, `order:${o.id}`, o);
    await notifyAdmins(env, orderText(o, '❌ Mijoz bekor qildi:'));
    return J({ ok: true });
  }
  if (m === 'POST' && path === '/ai') return aiChat(env, await body());
  return err('Topilmadi', 404);
}

async function createOrder(env, b) {
  const user = await verifyInitData(env, b.initData);
  if (!user && env.ALLOW_WEB !== '1') return err('Buyurtma berish uchun do‘konni Telegram ichida oching', 401);
  const rec = user ? await getUser(env, user.id) : {};
  if (user && !rec.profile) return err("Avval ro'yxatdan o'ting", 403, { code: 'register' });
  const cfg = await getConfig(env); const products = await getProducts(env);
  const name = str(b.name, 80), phone = str(b.phone, 30), address = str(b.address, 300), comment = str(b.comment, 300);
  if (name.length < 2 || phone.replace(/\D/g, '').length < 9) return err("Ism va telefonni to'ldiring");
  const delivery = b.delivery === 'pickup' ? 'pickup' : 'delivery';
  if (delivery === 'delivery' && address.length < 5) return err('Yetkazib berish manzilini kiriting');
  const items = [];
  for (const c of (Array.isArray(b.items) ? b.items : []).slice(0, 40)) {
    const p = products.find((x) => x.id === Number(c.pid)); if (!p || p.soldout) continue;
    const v = p.variants.find((x) => x.type === c.type && (x.ml ?? 0) === (Number(c.ml) || 0)); if (!v) continue;
    items.push({ pid: p.id, name: `${p.brand ? p.brand + ' ' : ''}${p.name}`.slice(0, 120), type: v.type, ml: v.ml ?? 0, unit: v.unit || 'ml', price: v.price, qty: Math.max(1, Math.min(50, Number(c.qty) || 1)) });
  }
  if (!items.length) return err('Savat bo‘sh yoki mahsulot mavjud emas');
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  if (cfg.min_order && subtotal < cfg.min_order) return err(`Minimal buyurtma: ${money(cfg.min_order)}`);
  let discount = 0; if (b.promo) { const r = applyPromo(await kvGet(env, 'promos', {}), b.promo, subtotal); if (r.error) return err(r.error); discount = r.discount; }
  const fee = delivery === 'delivery' && !(cfg.free_from && subtotal >= cfg.free_from) ? cfg.delivery_fee || 0 : 0;
  const total = Math.max(0, subtotal - discount + fee);
  const id = (Number(await env.DATA.get('seq')) || 0) + 1; await env.DATA.put('seq', String(id));
  const o = { id, created_at: now(), tg: user?.id || null, tg_user: user?.username || null, name, phone, address, comment, delivery, payment: 'cash', promo: b.promo || '', items, subtotal, discount, fee, total, status: 'new', paid: false };
  await kvPut(env, `order:${id}`, o);
  if (user) { const ids = await kvGet(env, `uo:${user.id}`, []); ids.unshift(id); await kvPut(env, `uo:${user.id}`, ids.slice(0, 50)); }
  await notifyAdmins(env, orderText(o, '🛒 Yangi buyurtma'), { reply_markup: orderKeyboard(o) });
  return J({ id, total, pickup: delivery === 'pickup' ? cfg.address || 'Do‘konda' : '' });
}

/* ---------- AI maslahatchi (Cloudflare Workers AI) ---------- */
async function aiChat(env, b) {
  if (!env.AI) return err('AI maslahatchi vaqtincha mavjud emas', 503);
  const products = await getProducts(env);
  const catalog = products.filter((p) => !p.soldout).map((p) => `#${p.id} ${p.brand ? p.brand + ' ' : ''}${p.name} (${p.gender}) — ${p.variants.map((v) => `${v.ml || ''}${v.ml ? v.unit : ''} ${money(v.price)}`).join(', ')}. ${str(p.description, 160).replace(/\n/g, ' ')}`).join('\n');
  const ru = b.lang === 'ru';
  const sys = `You are the perfume advisor of "Million Parfums" shop. Answer in ${ru ? 'Russian' : 'Uzbek (Latin script)'}, warm and brief (2-4 sentences). Recommend ONLY perfumes from this catalog and never invent others or facts about notes you are not sure of. If you recommend products, finish with a last line exactly like: IDS: 1,2 (product ids). Catalog:\n${catalog}`;
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: str(m.content, 600) }));
  try {
    const r = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', { messages: [{ role: 'system', content: sys }, ...msgs], max_tokens: 350 });
    const text = String(r.response || '').trim();
    const mm = /IDS:\s*([\d,\s]+)/i.exec(text);
    const ids = mm ? mm[1].split(',').map((x) => Number(x)).filter((x) => products.some((p) => p.id === x)).slice(0, 4) : [];
    return J({ reply: text.replace(/IDS:.*$/im, '').trim() || (ru ? 'Попробуйте уточнить запрос.' : 'Iltimos, so‘rovingizni aniqroq yozing.'), ids });
  } catch (e) { console.error(e); return err('AI maslahatchi hozir band. Birozdan keyin urinib ko‘ring', 503); }
}

/* ---------- Telegram bot ---------- */
const appUrl = (env, origin) => (env.WEBAPP_URL ? env.WEBAPP_URL.replace(/\/?$/, '/') : origin + '/');
const isAdmin = async (env, id) => (await kvGet(env, 'admins', [])).includes(id);
async function handleUpdate(env, u, origin) {
  if (u.callback_query) {
    const cq = u.callback_query; const mm = /^o:(\d+):(\w+)$/.exec(cq.data || '');
    if (mm && (await isAdmin(env, cq.from.id))) {
      const o = await setStatus(env, Number(mm[1]), mm[2]);
      await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: o ? 'Saqlandi' : 'Topilmadi' });
      if (o && cq.message) await tg(env, 'editMessageText', { chat_id: cq.message.chat.id, message_id: cq.message.message_id, text: orderText(o, '🛒 Buyurtma'), parse_mode: 'HTML', reply_markup: orderKeyboard(o) });
    } else await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id });
    return;
  }
  const msg = u.message; if (!msg?.text) return;
  const chat = msg.chat.id; const t = msg.text.trim(); const send = (text, extra = {}) => tg(env, 'sendMessage', { chat_id: chat, text, parse_mode: 'HTML', ...extra });
  const cfg = await getConfig(env);
  if (t.startsWith('/admin')) {
    const pw = t.replace(/^\/admin(@\w+)?\s*/, '');
    tg(env, 'deleteMessage', { chat_id: chat, message_id: msg.message_id });
    if (!env.ADMIN_PASSWORD || !safeEq(pw, env.ADMIN_PASSWORD)) return send('🔒 Parol noto‘g‘ri.\nFoydalanish: <code>/admin parol</code>');
    const admins = await kvGet(env, 'admins', []); if (!admins.includes(msg.from.id)) { admins.push(msg.from.id); await kvPut(env, 'admins', admins); }
    return send('🔐 Admin sifatida tasdiqlandingiz. Yangi buyurtmalar shu yerga keladi.\n\n/orders — oxirgi buyurtmalar\n/products — mahsulotlar\n/price <id> <narx> — narxni o‘zgartirish\n/hide <id> · /show <id> — yashirish / ko‘rsatish\n/promo KOD 10 — promokod (10%)');
  }
  if (t.startsWith('/id')) return send(`Chat ID: <code>${chat}</code>`);
  if (/^\/(orders|products|price|hide|show|promo)\b/.test(t)) {
    if (!(await isAdmin(env, msg.from.id))) return;
    const [cmd, ...a] = t.split(/\s+/); const c = cmd.replace(/@\w+$/, '');
    if (c === '/orders') {
      const seq = Number(await env.DATA.get('seq')) || 0; const out = [];
      for (let i = seq; i > Math.max(0, seq - 8); i--) { const o = await kvGet(env, `order:${i}`, null); if (o) out.push(`#${o.id} · ${STATUS_TXT[o.status]} · ${money(o.total)} · ${esc(o.name)} ${esc(o.phone)}`); }
      return send(out.join('\n') || 'Buyurtmalar yo‘q');
    }
    const prods = await getProducts(env);
    if (c === '/products') return send(prods.map((p) => `#${p.id} ${esc(p.brand)} ${esc(p.name)} — ${p.variants.map((v) => money(v.price)).join(' / ')}${p.soldout ? ' (yashirin)' : ''}`).join('\n'));
    if (c === '/promo') { const code = (a[0] || '').toUpperCase(); const pc = Number(a[1]); if (!code || !(pc > 0 && pc <= 90)) return send('Foydalanish: <code>/promo KOD 10</code>'); const pr = await kvGet(env, 'promos', {}); pr[code] = { percent: pc }; await kvPut(env, 'promos', pr); return send(`✅ ${code}: −${pc}%`); }
    const p = prods.find((x) => x.id === Number(a[0])); if (!p) return send('Mahsulot topilmadi. /products');
    if (c === '/price') { const n = Number(String(a[1] || '').replace(',', '.')); if (!(n > 0)) return send('Foydalanish: <code>/price 1 21</code>'); p.variants[0].price = n; await kvPut(env, 'products', prods); return send(`✅ ${esc(p.name)}: ${money(n)}`); }
    p.soldout = c === '/hide'; await kvPut(env, 'products', prods); return send(`✅ ${esc(p.name)}: ${p.soldout ? 'yashirildi' : 'ko‘rsatiladi'}`);
  }
  const name = msg.from.first_name ? `, <b>${esc(msg.from.first_name)}</b>` : '';
  return send(`✨ Assalomu alaykum${name}!\n\n<b>${esc(cfg.shop)}</b> — 1997-yildan beri sara aromatlar maskani.\n\nOriginal va elita darajadagi iforlar: Lattafa, Johan.b, Maison Alhambra va boshqa mashhur brendlar. Professional maslahat va yetkazib berish xizmati.\n\n🎁 Katalogni ko‘rish uchun pastdagi tugmani bosing 👇\n\n💬 Murojaat: @${esc(cfg.contact)}`,
    { reply_markup: { inline_keyboard: [[{ text: '🛍 Katalogni ochish', web_app: { url: appUrl(env, origin) } }]] } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/tg' && req.method === 'POST') {
      if (!safeEq(req.headers.get('x-telegram-bot-api-secret-token') || '', await webhookSecret(env))) return err('x', 403);
      const u = await req.json().catch(() => null); if (u) await handleUpdate(env, u, url.origin).catch((e) => console.error(e));
      return J({ ok: true });
    }
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await api(req, env, url); } catch (e) { console.error(e); return err('Server xatosi', 500); }
  },
};
