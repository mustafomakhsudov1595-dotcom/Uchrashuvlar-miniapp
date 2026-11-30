// Yardim: Telegram bot webhook + API (do'kon, buyurtmalar, admin panel).
// Sirlar (wrangler secret): BOT_TOKEN, WEBHOOK_SECRET, ADMIN_PASSWORD, SESSION_SECRET. Kodda sir YO'Q.
import { YardimDB } from './db.js';
export { YardimDB };

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hmac = async (key, data, raw = false) => {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
};
const safeEq = (a, b) => { a = String(a); b = String(b); let r = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return r === 0; };

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'Access-Control-Max-Age': '86400' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS } });
const fail = (msg, status = 400) => json({ error: msg }, status);

/* ---------- admin sessiyasi ---------- */
async function makeToken(env) {
  const exp = Date.now() + 14 * 86400000;
  return `${exp}.${b64u(await hmac(env.SESSION_SECRET, 'admin.' + exp))}`;
}
async function isAdmin(request, env) {
  const t = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const [exp, sig] = t.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEq(sig, b64u(await hmac(env.SESSION_SECRET, 'admin.' + exp)));
}

/* ---------- Telegram ---------- */
const tgApi = (env, method, body) => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
const esc = (s = '') => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const money = (n) => Number(n).toLocaleString('ru-RU').replace(/ /g, ' ') + " so'm";

async function verifyInitData(env, initData) {
  try {
    const p = new URLSearchParams(initData); const hash = p.get('hash'); p.delete('hash');
    const str = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
    const secret = await hmac('WebAppData', env.BOT_TOKEN);
    const calc = [...new Uint8Array(await hmac(secret, str))].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (!safeEq(calc, hash)) return null;
    if (Date.now() / 1000 - Number(p.get('auth_date')) > 86400 * 7) return null;
    return JSON.parse(p.get('user') || 'null')?.id || null;
  } catch { return null; }
}

async function setupAdminChat(env, chat) {
  await tgApi(env, 'setChatMenuButton', { chat_id: chat, menu_button: { type: 'web_app', text: 'Admin', web_app: { url: env.ADMIN_URL + '/' } } });
  await tgApi(env, 'sendMessage', {
    chat_id: chat, parse_mode: 'HTML',
    text: '✅ <b>Admin rejimi yoqildi.</b>\nYangi buyurtmalar shu yerga keladi.\n\nAdmin panel mini ilova sifatida ochiladi — pastdagi <b>Admin</b> tugmasini yoki quyidagi tugmani bosing 👇',
    reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panelni ochish', web_app: { url: env.ADMIN_URL + '/' } }], [{ text: "🛍 Do'kon (mijoz ko'rinishi)", web_app: { url: env.APP_URL + '/' } }]] },
  });
}

const STATUS_TEXT = {
  new: 'Qabul qilindi', confirmed: 'Tasdiqlandi ✅', shipping: "Yo'lga chiqdi 🚚", delivered: 'Yetkazildi 🎉', cancelled: 'Bekor qilindi ❌',
};
function orderText(o, shop) {
  return `🛒 <b>Yangi buyurtma ${o.id}</b>\n\n` + o.items.map((i, n) => `${n + 1}. ${esc(i.name)} (${esc(i.model)}) × ${i.q} = ${money(i.price * i.q)}`).join('\n') +
    `\n\n🚚 ${o.mode === 'pickup' ? 'Olib ketish' : 'Yetkazib berish: ' + money(o.delivery)}\n💳 ${o.pay === 'card' ? 'Karta' : 'Naqd'}\n💰 <b>Jami: ${money(o.total)}</b>\n\n👤 ${esc(o.name)}\n📞 ${esc(o.phone)}` +
    (o.address ? `\n📍 ${esc(o.address)}` : '') + (o.note ? `\n💬 ${esc(o.note)}` : '');
}

const TIPS = [
  "🧍 To'g'ri qomat — sog'lom umurtqaning asosi. Qadd to'g'rilagichni birinchi kunlarda kuniga 15–20 daqiqadan boshlang, keyin asta-sekin (taxminan 5 daqiqadan) oshiring.",
  "⏱️ Korrektor yoki korsetni bir kunda 10 soatdan ortiq taqmang — mushaklar o'z kuchi bilan ishlashi ham muhim.",
  "👕 Ortopedik mahsulotni yalang'och tanaga emas, yupqa ichki kiyim ustidan kiying — ishqalanish va qizarish bo'lmaydi.",
  "🏊 Bandaj yolg'iz o'zi emas, mashqlar, massaj va suzish bilan birga eng yaxshi natija beradi.",
  "⚠️ Teri yallig'langan, yarasi bor yoki material allergiya qilsa, ortopedik mahsulotni taqmang.",
  "👶 Bolalar uchun mahsulotni tanlashdan oldin ortoped shifokor bilan maslahatlashing — o'sish davrida to'g'ri o'lcham juda muhim.",
  "🪑 Ish stolida har 45–60 daqiqada o'rningizdan turib, 2–3 daqiqa cho'zilib oling — belingiz rahmat aytadi.",
  "🌿 Sog'liq — eng katta boylik. O'zingizni asrang, Yardim doim yoningizda! ❤️",
];
const tip = () => TIPS[Math.floor(Math.random() * TIPS.length)];
const mainKeyboard = (env) => ({ inline_keyboard: [
  [{ text: "🛍 Do'konni ochish", web_app: { url: env.APP_URL + '/' } }],
  [{ text: '📍 Manzil', url: env.MAP_URL }, { text: '💡 Maslahat', callback_data: 'tip' }],
  [{ text: '😀 Yardim stikerlari', url: env.STICKERS_URL }],
] });
const welcome = (name) => `Assalomu alaykum, <b>${esc(name || 'aziz mehmon')}</b>! 👋\n\n<b>Yardim</b> oilasiga xush kelibsiz! ❤️\nBizda sog'lig'ingiz va qulayligingiz uchun ortopedik hamda tibbiy mahsulotlar: qadd to'g'rilagichlar, bel kamarlari, bandajlar, valgus shinalar va bolalar uchun maxsus buyumlar.\n\n✨ <i>Sog'lom qomat — baxtli hayot sari birinchi qadam.</i>\n\n💡 <b>Bugungi maslahat:</b>\n${tip()}\n\nQuyidagi tugma orqali katalogni oching 👇`;

async function handleBot(env, db, update) {
  const m = update.message;
  if (m?.text) {
    const [cmd, ...rest] = m.text.trim().split(/\s+/); const text = cmd.split('@')[0].toLowerCase(); const chat = m.chat.id;
    if (text === '/start') await tgApi(env, 'sendPhoto', { chat_id: chat, photo: env.APP_URL + '/img/welcome.jpg', caption: welcome(m.from?.first_name), parse_mode: 'HTML', reply_markup: mainKeyboard(env) });
    else if (text === '/maslahat') await tgApi(env, 'sendMessage', { chat_id: chat, text: `💡 <b>Maslahat</b>\n\n${tip()}`, parse_mode: 'HTML', reply_markup: mainKeyboard(env) });
    else if (text === '/manzil') await tgApi(env, 'sendMessage', { chat_id: chat, text: `📍 Bizning manzil xaritada:\n${env.MAP_URL}`, reply_markup: mainKeyboard(env) });
    else if (text === '/admin') {
      // /admin <parol> — shu chatni yangi buyurtma bildirishnomalariga ulaydi
      tgApi(env, 'deleteMessage', { chat_id: chat, message_id: m.message_id });
      if (rest[0] && safeEq(rest[0], env.ADMIN_PASSWORD)) {
        await db.addAdmin(chat);
        await setupAdminChat(env, chat);
      } else await tgApi(env, 'sendMessage', { chat_id: chat, text: "Format: /admin <parol>" });
    } else await tgApi(env, 'sendMessage', { chat_id: chat, text: 'Katalogni ochish uchun tugmani bosing 👇\n/start · /maslahat · /manzil', reply_markup: mainKeyboard(env) });
  }
  const cb = update.callback_query;
  if (cb?.data === 'tip') {
    await tgApi(env, 'answerCallbackQuery', { callback_query_id: cb.id });
    await tgApi(env, 'sendMessage', { chat_id: cb.message.chat.id, text: `💡 <b>Maslahat</b>\n\n${tip()}`, parse_mode: 'HTML' });
  }
}

/* ---------- API ---------- */
async function api(request, env, ctx, db, url) {
  const path = url.pathname.replace(/^\/api/, '');
  const method = request.method;
  const body = async () => { try { return await request.json(); } catch { return {}; } };

  if (method === 'GET' && path === '/shop') return json(await db.shop());
  if (method === 'GET' && path.startsWith('/img/')) {
    const im = await db.getImage(path.slice(5));
    if (!im) return new Response('not found', { status: 404, headers: CORS });
    const bin = Uint8Array.from(atob(im.data), (c) => c.charCodeAt(0));
    return new Response(bin, { headers: { 'Content-Type': im.mime, 'Cache-Control': 'public, max-age=31536000, immutable', ...CORS } });
  }
  if (method === 'POST' && path === '/orders') {
    const b = await body();
    const tgUser = b.initData ? await verifyInitData(env, b.initData) : null;
    let order;
    try { order = await db.createOrder({ ...b, tgUser }); } catch (e) { return fail(e.message); }
    ctx.waitUntil((async () => {
      for (const chat of await db.adminChats()) await tgApi(env, 'sendMessage', { chat_id: chat, text: orderText(order), parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panelda ochish', web_app: { url: env.ADMIN_URL + '/#orders' } }]] } });
      if (tgUser) await tgApi(env, 'sendMessage', { chat_id: tgUser, text: `✅ Buyurtmangiz qabul qilindi!\n№ <b>${order.id}</b> · ${money(order.total)}\n\nTez orada siz bilan bog'lanamiz. Rahmat! ❤️`, parse_mode: 'HTML' });
    })());
    return json({ id: order.id, total: order.total, status: order.status });
  }
  if (method === 'POST' && path === '/orders/status') return json(await db.statuses((await body()).ids));

  if (method === 'POST' && path === '/admin/login') {
    const ip = request.headers.get('CF-Connecting-IP') || 'x';
    if (!(await db.loginAllowed(ip))) return fail("Juda ko'p urinish. 10 daqiqadan so'ng qayta urining.", 429);
    const { password } = await body();
    if (!password || !safeEq(password, env.ADMIN_PASSWORD)) { await db.loginFailed(ip); return fail("Parol noto'g'ri", 401); }
    return json({ token: await makeToken(env) });
  }

  if (method === 'POST' && path === '/admin/login-tg') {
    const { initData } = await body();
    const uid = initData ? await verifyInitData(env, initData) : null;
    if (!uid || !(await db.isAdminChat(uid))) return fail('Bu Telegram akkaunt admin sifatida ulanmagan. Botga /admin <parol> yozing yoki parol bilan kiring.', 401);
    return json({ token: await makeToken(env) });
  }

  if (!path.startsWith('/admin/')) return fail('Topilmadi', 404);
  if (!(await isAdmin(request, env))) return fail('Ruxsat yo‘q', 401);
  const p = path.slice(6); const seg = p.split('/').filter(Boolean);

  try {
    if (p === '/stats' && method === 'GET') return json(await db.stats());
    if (p === '/orders' && method === 'GET') return json({ orders: await db.listOrders({ status: url.searchParams.get('status'), q: url.searchParams.get('q') }), newCount: await db.countNew() });
    if (seg[0] === 'orders' && seg[1]) {
      if (method === 'PATCH') {
        const b = await body(); const before = await db.getOrder(seg[1]);
        const o = await db.setOrder(seg[1], b);
        if (b.status && before && before.status !== b.status && o.tgUser) ctx.waitUntil(tgApi(env, 'sendMessage', { chat_id: o.tgUser, text: `📦 Buyurtma <b>${o.id}</b>: ${STATUS_TEXT[o.status]}`, parse_mode: 'HTML' }));
        return json(o);
      }
      if (method === 'DELETE') return json({ ok: await db.deleteOrder(seg[1]) });
    }
    if (p === '/products' && method === 'GET') return json(await db.adminProducts());
    if (p === '/products' && method === 'POST') return json({ id: await db.saveProduct(await body()) });
    if (seg[0] === 'products' && seg[1]) {
      if (method === 'PUT') return json({ id: await db.saveProduct({ ...(await body()), id: seg[1] }) });
      if (method === 'PATCH') return json({ ok: await db.patchProduct(seg[1], await body()) });
      if (method === 'DELETE') return json({ ok: await db.deleteProduct(seg[1]) });
    }
    if (p === '/categories' && method === 'GET') return json((await db.shop()).categories);
    if (p === '/categories' && method === 'POST') return json({ id: await db.saveCategory(await body()) });
    if (seg[0] === 'categories' && seg[1] && method === 'DELETE') return json({ ok: await db.deleteCategory(seg[1]) });
    if (p === '/tg-setup' && method === 'POST') { for (const c of await db.adminChats()) await setupAdminChat(env, c); return json({ ok: true }); }
    if (p === '/settings' && method === 'GET') return json({ settings: await db.getSettings(), admins: (await db.adminChats()).length });
    if (p === '/settings' && method === 'PUT') return json({ settings: await db.setSettings(await body()) });
    if (p === '/upload' && method === 'POST') { const b = await body(); return json({ img: 'u:' + (await db.saveImage(b.mime, b.data)) }); }
  } catch (e) { return fail(e.message); }
  return fail('Topilmadi', 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const db = env.DB.get(env.DB.idFromName('main'));
    if (url.pathname.startsWith('/api/')) return api(request, env, ctx, db, url);
    if (request.method !== 'POST') return new Response('Yardim bot ishlayapti ❤️');
    if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
    const update = await request.json();
    ctx.waitUntil(handleBot(env, db, update).catch((e) => console.error(e)));
    return new Response('ok');
  },
};
