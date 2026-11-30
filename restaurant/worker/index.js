// Lenzor restoran boti — Cloudflare Worker (bitta fayl, kutubxonasiz).
//   POST /order    — mini-ilovadan buyurtma qabul qiladi, admin chatga yuboradi
//   POST /webhook  — Telegram webhook (/start -> "Menyu" tugmasi)
//   GET  /setup?key=SETUP_KEY — webhook, menyu tugmasi va buyruqlarni o'rnatadi (1 marta)
// Maxfiy qiymatlar (BOT_TOKEN va h.k.) faqat `wrangler secret put` orqali beriladi — kodga yozilmaydi.

const MODES = { delivery: '🛵 Yetkazib berish', pickup: '🥡 Olib ketish', dinein: '🍽️ Zalda yeyish' };
const money = (n) => Math.round(Number(n) || 0).toLocaleString('ru-RU') + " so'm";
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const clip = (s, n) => String(s ?? '').slice(0, n);

const cors = (env) => ({
  'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Init-Data',
});
const json = (env, obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors(env) } });

async function tgApi(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return r.json();
}

const hmac = async (key, data) => {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? new TextEncoder().encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data)));
};
const hex = (u8) => [...u8].map((b) => b.toString(16).padStart(2, '0')).join('');

// Telegram Mini App initData imzosini tekshirish (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)
async function verifyInitData(initData, token) {
  if (!initData) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const check = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = await hmac('WebAppData', token);
  if (hex(await hmac(secret, check)) !== hash) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86400) return null;
  try { return JSON.parse(p.get('user') || 'null'); } catch { return null; }
}

function orderMessage(o, id, user) {
  const when = o.when === 'asap' ? 'imkon qadar tez' : /^\d+$/.test(o.when) ? `${o.when} daqiqada` : o.when;
  const L = [`🧾 <b>Yangi buyurtma #${id}</b>`, MODES[o.mode] || o.mode, ''];
  for (const i of o.items) L.push(`• ${esc(i.name)} × ${i.qty} = ${money(i.price * i.qty)}`);
  L.push('', `💰 <b>Jami: ${money(o.total)}</b>${o.fee ? ` (yetkazish ${money(o.fee)})` : ''}`);
  L.push(`💳 To'lov: ${o.pay === 'card' ? 'karta' : 'naqd'}`, `🕒 Vaqt: ${esc(when)}`);
  if (o.guests) L.push(`👥 Mehmonlar: ${o.guests}`);
  L.push('', `👤 ${esc(o.name)}`, `📞 ${esc(o.phone)}`);
  if (user?.username) L.push(`✈️ @${esc(user.username)}`);
  if (o.address) L.push(`📍 ${esc(o.address)}`);
  if (o.comment) L.push(`💬 ${esc(o.comment)}`);
  return L.join('\n');
}

// ---------- Ma'lumotlar (KV) ----------
const kget = (env, k) => env.DB.get(k, 'json');
const kput = (env, k, v) => env.DB.put(k, JSON.stringify(v));
const DEFAULT_SETTINGS = { acceptOrders: true, deliveryFee: 0, minDelivery: 0, notice: '' };
const getSettings = async (env) => ({ ...DEFAULT_SETTINGS, ...((await kget(env, 'settings')) || {}) });
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => b.toString(16).padStart(2, '0')).join('');

const STATUS = {
  new: 'Yangi', confirmed: 'Tasdiqlandi', delivering: "Yo'lda", ready: 'Tayyor', done: 'Bajarildi', cancelled: 'Bekor qilindi',
};
const CUSTOMER_MSG = {
  confirmed: '✅ Buyurtmangiz tasdiqlandi. Tayyorlashni boshladik.',
  delivering: "🛵 Buyurtmangiz yo'lga chiqdi!",
  ready: '🍽️ Buyurtmangiz tayyor.',
  done: '🙏 Rahmat! Yoqimli ishtaha.',
  cancelled: "❌ Afsus, buyurtmangiz bekor qilindi. Savollar bo'lsa, restoranga qo'ng'iroq qiling.",
};

async function adminToken(env) {
  return hex(await hmac(`${env.ADMIN_PASSWORD}|${env.BOT_TOKEN}`, 'sazan-admin-v1'));
}
async function isAdmin(request, env) {
  const h = request.headers.get('Authorization') || '';
  if (!env.ADMIN_PASSWORD || !h.startsWith('Bearer ')) return false;
  const t = await adminToken(env);
  const x = h.slice(7);
  let d = x.length ^ t.length;
  for (let i = 0; i < t.length; i++) d |= (x.charCodeAt(i) || 0) ^ t.charCodeAt(i);
  return d === 0;
}
async function adminChats(env) {
  const ids = ((await kget(env, 'admins')) || []).map((a) => a.id);
  if (env.ADMIN_CHAT_ID) ids.push(env.ADMIN_CHAT_ID);
  return [...new Set(ids)];
}

function sanitizeMenu(b) {
  const cats = (Array.isArray(b.categories) ? b.categories : []).slice(0, 30).map((c) => ({ id: clip(c.id, 40), name: clip(c.name, 40) })).filter((c) => c.id && c.name);
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 400).map((i) => ({
    id: clip(i.id, 40), cat: clip(i.cat, 40), name: clip(i.name, 80), desc: clip(i.desc, 400), size: clip(i.size, 40),
    price: Math.max(0, Math.round(Number(i.price) || 0)),
    images: (Array.isArray(i.images) ? i.images : []).slice(0, 10).map((x) => clip(x, 100)).filter(Boolean),
    hit: !!i.hit, isNew: !!i.isNew, hidden: !!i.hidden,
  })).filter((i) => i.id && i.name);
  return { categories: cats, items };
}

async function saveOrder(env, o) {
  await kput(env, `o:${o.id}`, o);
  await env.DB.put(`oi:${String(9e12 - o.ts).padStart(13, '0')}:${o.id}`, '', { expirationTtl: 60 * 60 * 24 * 60 });
}
async function listOrders(env, limit = 80) {
  const l = await env.DB.list({ prefix: 'oi:', limit });
  const ids = l.keys.map((k) => k.name.split(':')[2]);
  const all = await Promise.all(ids.map((id) => kget(env, `o:${id}`)));
  return all.filter(Boolean);
}

const adminKeyboard = (id, o) => ({ inline_keyboard: o.status === 'new'
  ? [[{ text: '✅ Tasdiqlash', callback_data: `st:${id}:confirmed` }, { text: '❌ Bekor qilish', callback_data: `st:${id}:cancelled` }]]
  : o.status === 'confirmed'
    ? [[{ text: o.mode === 'delivery' ? "🛵 Yo'lga chiqdi" : '🍽️ Tayyor', callback_data: `st:${id}:${o.mode === 'delivery' ? 'delivering' : 'ready'}` }, { text: '❌ Bekor', callback_data: `st:${id}:cancelled` }]]
    : o.status === 'delivering' || o.status === 'ready' ? [[{ text: '✔️ Bajarildi', callback_data: `st:${id}:done` }]] : [] });

async function setStatus(env, id, status) {
  if (!STATUS[status]) return null;
  const o = await kget(env, `o:${id}`);
  if (!o) return null;
  o.status = status; o.updated = Date.now();
  await kput(env, `o:${id}`, o);
  if (o.userId && CUSTOMER_MSG[status]) await tgApi(env, 'sendMessage', { chat_id: o.userId, text: `${CUSTOMER_MSG[status]}\n\nBuyurtma #${o.id}` });
  return o;
}

async function handleOrder(request, env) {
  let o;
  try { o = await request.json(); } catch { return json(env, { ok: false, error: 'Noto‘g‘ri so‘rov' }, 400); }
  const user = await verifyInitData(o.initData, env.BOT_TOKEN);
  if (!user && env.ALLOW_UNSIGNED !== '1') return json(env, { ok: false, error: 'Buyurtmani faqat Telegram ichidan bering' }, 403);
  const settings = await getSettings(env);
  if (!settings.acceptOrders) return json(env, { ok: false, error: settings.notice || 'Hozir buyurtma qabul qilinmaydi' }, 403);

  if (!Array.isArray(o.items) || !o.items.length || o.items.length > 50) return json(env, { ok: false, error: 'Savat bo‘sh' }, 400);
  const menu = await kget(env, 'menu');
  const price = (i) => { const m = menu?.items?.find((x) => x.id === i.id && !x.hidden); return m ? m.price : Math.max(0, Number(i.price) || 0); };
  const mode = MODES[o.mode] ? o.mode : 'delivery';
  const clean = {
    mode, name: clip(o.name, 80), phone: clip(o.phone, 30), address: clip(o.address, 300), comment: clip(o.comment, 300),
    when: clip(o.when, 10), pay: o.pay === 'card' ? 'card' : 'cash',
    guests: mode === 'dinein' ? Math.min(30, Math.max(1, Number(o.guests) || 1)) : undefined,
    fee: mode === 'delivery' ? settings.deliveryFee : 0,
    items: o.items.map((i) => ({ id: clip(i.id, 40), name: clip(i.name, 80), qty: Math.min(99, Math.max(1, Number(i.qty) || 1)), price: price(i) })),
  };
  const sub = clean.items.reduce((s, i) => s + i.price * i.qty, 0);
  if (mode === 'delivery' && settings.minDelivery && sub < settings.minDelivery) return json(env, { ok: false, error: `Minimal buyurtma ${money(settings.minDelivery)}` }, 400);
  clean.total = sub + clean.fee;
  const loc = o.location && Number.isFinite(o.location.lat) && Number.isFinite(o.location.lng) ? { lat: o.location.lat, lng: o.location.lng } : null;
  const order = { ...clean, id: rid().slice(0, 6).toUpperCase(), ts: Date.now(), status: 'new', userId: user?.id || null, username: user?.username || '', location: loc };
  await saveOrder(env, order);

  const text = orderMessage(clean, order.id, user);
  for (const chat of await adminChats(env)) {
    await tgApi(env, 'sendMessage', { chat_id: chat, text, parse_mode: 'HTML', reply_markup: adminKeyboard(order.id, order) });
    if (loc) await tgApi(env, 'sendLocation', { chat_id: chat, latitude: loc.lat, longitude: loc.lng });
  }
  if (user?.id) {
    await tgApi(env, 'sendMessage', { chat_id: user.id, parse_mode: 'HTML',
      text: `Buyurtmangiz qabul qilindi. Tasdiqlanishi bilan xabar beramiz.\n\n${text.split('\n').slice(1).join('\n')}` });
  }
  return json(env, { ok: true, id: order.id });
}

// ---------- API ----------
async function handleApi(request, env, url) {
  const path = url.pathname;
  const m = request.method;
  const bad = (e, s = 400) => json(env, { ok: false, error: e }, s);

  if (path === '/api/menu' && m === 'GET') {
    const menu = await kget(env, 'menu');
    return json(env, { menu, settings: await getSettings(env) });
  }
  if (path.startsWith('/api/img/') && m === 'GET') {
    const { value, metadata } = await env.DB.getWithMetadata(`img:${path.slice(9)}`, { type: 'arrayBuffer' });
    if (!value) return new Response('Not found', { status: 404, headers: cors(env) });
    return new Response(value, { headers: { 'Content-Type': metadata?.ct || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', ...cors(env) } });
  }
  if (path === '/api/orders/status' && m === 'POST') {
    const user = await verifyInitData(request.headers.get('X-Init-Data'), env.BOT_TOKEN);
    if (!user) return json(env, { ok: true, statuses: {} });
    const { ids } = await request.json().catch(() => ({ ids: [] }));
    const out = {};
    for (const id of (ids || []).slice(0, 30)) { const o = await kget(env, `o:${clip(id, 10)}`); if (o && o.userId === user.id) out[o.id] = o.status; }
    return json(env, { ok: true, statuses: out });
  }
  if (path === '/api/admin/login' && m === 'POST') {
    const { password } = await request.json().catch(() => ({}));
    if (!env.ADMIN_PASSWORD || password !== env.ADMIN_PASSWORD) { await new Promise((r) => setTimeout(r, 700)); return bad('Parol noto‘g‘ri', 401); }
    return json(env, { ok: true, token: await adminToken(env) });
  }
  if (path.startsWith('/api/admin/')) {
    if (!(await isAdmin(request, env))) return bad('Ruxsat yo‘q', 401);
    const sub = path.slice(11);
    if (sub === 'me' && m === 'GET') {
      const user = await verifyInitData(request.headers.get('X-Init-Data'), env.BOT_TOKEN);
      const admins = (await kget(env, 'admins')) || [];
      return json(env, { ok: true, inTelegram: !!user, notify: !!user && admins.some((a) => a.id === user.id) });
    }
    if (sub === 'notify' && m === 'POST') {
      const user = await verifyInitData(request.headers.get('X-Init-Data'), env.BOT_TOKEN);
      if (!user) return bad('Telegram ichida oching');
      const { on } = await request.json().catch(() => ({}));
      let admins = ((await kget(env, 'admins')) || []).filter((a) => a.id !== user.id);
      if (on) admins.push({ id: user.id, name: user.first_name || '' });
      await kput(env, 'admins', admins);
      if (on) await tgApi(env, 'sendMessage', { chat_id: user.id, text: '🔔 Yangi buyurtmalar haqida shu yerga xabar keladi.' });
      return json(env, { ok: true, notify: !!on });
    }
    if (sub === 'menu' && m === 'PUT') { const b = sanitizeMenu(await request.json().catch(() => ({}))); await kput(env, 'menu', b); return json(env, { ok: true, menu: b }); }
    if (sub === 'settings' && m === 'PUT') {
      const b = await request.json().catch(() => ({}));
      const st = { acceptOrders: b.acceptOrders !== false, deliveryFee: Math.max(0, Math.round(Number(b.deliveryFee) || 0)), minDelivery: Math.max(0, Math.round(Number(b.minDelivery) || 0)), notice: clip(b.notice, 200) };
      await kput(env, 'settings', st);
      return json(env, { ok: true, settings: st });
    }
    if (sub === 'upload' && m === 'POST') {
      const ct = request.headers.get('Content-Type') || '';
      if (!/^image\/(jpeg|png|webp)$/.test(ct)) return bad('Faqat rasm (jpg/png/webp)');
      const buf = await request.arrayBuffer();
      if (buf.byteLength > 2_500_000) return bad('Rasm juda katta');
      const id = rid() + rid();
      await env.DB.put(`img:${id}`, buf, { metadata: { ct } });
      return json(env, { ok: true, id: `u:${id}` });
    }
    if (sub.startsWith('img/') && m === 'DELETE') { await env.DB.delete(`img:${sub.slice(4)}`); return json(env, { ok: true }); }
    if (sub === 'orders' && m === 'GET') return json(env, { ok: true, orders: await listOrders(env) });
    const st = sub.match(/^orders\/([A-Za-z0-9]+)\/status$/);
    if (st && m === 'POST') {
      const { status } = await request.json().catch(() => ({}));
      const o = await setStatus(env, st[1], status);
      return o ? json(env, { ok: true, order: o }) : bad('Topilmadi', 404);
    }
  }
  return bad('Topilmadi', 404);
}

const greet = () => {
  const h = (new Date().getUTCHours() + 5) % 24; // Toshkent vaqti
  return h < 5 ? 'Xayrli tun' : h < 12 ? 'Xayrli tong' : h < 18 ? 'Xayrli kun' : 'Xayrli kech';
};

function keyboard(env) {
  const u = (mode) => ({ url: `${env.WEBAPP_URL}${mode ? `?mode=${mode}` : ''}` });
  return { inline_keyboard: [
    [{ text: '🍽️  Menyuni ochish', web_app: u() }],
    [{ text: '🛵 Dastavka', web_app: u('delivery') }, { text: '🥡 Olib ketish', web_app: u('pickup') }],
    [{ text: '🍽️ Zalda yeyish', web_app: u('dinein') }],
    [{ text: '📍 Manzil', url: env.MAP_URL || env.WEBAPP_URL }, { text: '📞 Aloqa', callback_data: 'contact' }],
  ] };
}

async function sendWelcome(env, chat, user) {
  const name = esc(user?.first_name || '');
  const caption =
    `✨ <b>${greet()}${name ? ', ' + name : ''}!</b>\n\n` +
    `<b>${esc(env.RESTAURANT_NAME || 'Restoran')}</b> botiga xush kelibsiz.\n` +
    `Mazali milliy taomlar — sazan, kabob, kofte, manti va yangi salatlar.\n\n` +
    `Qanday qulay bo'lsa, shunday buyurtma bering:\n` +
    `🛵 <b>Dastavka</b> — uyingizgacha yetkazamiz\n` +
    `🥡 <b>Olib ketish</b> — tayyor bo'lganda olib keting\n` +
    `🍽️ <b>Zalda</b> — oldindan joy band qiling\n\n` +
    `👇 Boshlash uchun <b>Menyuni ochish</b> tugmasini bosing`;
  await tgApi(env, 'sendChatAction', { chat_id: chat, action: 'upload_photo' });
  const r = await tgApi(env, 'sendPhoto', { chat_id: chat, photo: `${env.WEBAPP_URL}img/welcome.jpg`, caption, parse_mode: 'HTML', reply_markup: keyboard(env) });
  if (!r.ok) await tgApi(env, 'sendMessage', { chat_id: chat, text: caption, parse_mode: 'HTML', reply_markup: keyboard(env) });
}

async function handleWebhook(request, env) {
  const upd = await request.json().catch(() => null);
  if (upd?.callback_query) {
    const q = upd.callback_query;
    const sm = (q.data || '').match(/^st:([A-Za-z0-9]+):(\w+)$/);
    if (sm) {
      const admins = ((await kget(env, 'admins')) || []).map((a) => a.id);
      if (!admins.includes(q.from.id) && String(q.from.id) !== String(env.ADMIN_CHAT_ID)) { await tgApi(env, 'answerCallbackQuery', { callback_query_id: q.id, text: 'Ruxsat yo‘q' }); return new Response('ok'); }
      const o = await setStatus(env, sm[1], sm[2]);
      await tgApi(env, 'answerCallbackQuery', { callback_query_id: q.id, text: o ? STATUS[o.status] : 'Topilmadi' });
      if (o && q.message) await tgApi(env, 'editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: adminKeyboard(o.id, o) });
      return new Response('ok');
    }
    await tgApi(env, 'answerCallbackQuery', { callback_query_id: q.id });
    if (q.data === 'contact' && q.message?.chat) {
      await tgApi(env, 'sendMessage', { chat_id: q.message.chat.id, parse_mode: 'HTML',
        text: `📞 <b>Aloqa</b>\nTelefon: ${esc(env.PHONE_VIEW || env.PHONE)}\n📍 Manzil: ${esc(env.MAP_URL || '')}` });
      if (env.PHONE) await tgApi(env, 'sendContact', { chat_id: q.message.chat.id, phone_number: env.PHONE, first_name: env.RESTAURANT_NAME || 'Restoran' });
    }
    return new Response('ok');
  }
  const m = upd?.message;
  if (!m?.chat) return new Response('ok');
  const text = (m.text || '').trim();
  const cmd = text.split(/[\s@]/)[0];
  if (cmd === '/start' || cmd === '/menu') await sendWelcome(env, m.chat.id, m.from);
  else if (cmd === '/admin') await tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: 'Admin panel (parol kerak):',
    reply_markup: { inline_keyboard: [[{ text: 'Admin panelni ochish', web_app: { url: `${env.WEBAPP_URL}admin.html` } }]] } });
  else if (cmd === '/id') await tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: `Chat ID: ${m.chat.id}` });
  else if (cmd === '/location') await tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: `📍 Manzil: ${env.MAP_URL || ''}`, reply_markup: keyboard(env) });
  else if (cmd === '/contact' || cmd === '/help') await tgApi(env, 'sendMessage', { chat_id: m.chat.id, parse_mode: 'HTML', reply_markup: keyboard(env),
    text: `📞 <b>${esc(env.RESTAURANT_NAME)}</b>\nTelefon: ${esc(env.PHONE_VIEW || env.PHONE)}\n\nBuyurtma berish uchun menyuni oching 👇` });
  else if (m.chat.type === 'private') await tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: 'Buyurtma berish uchun menyuni oching 👇', reply_markup: keyboard(env) });
  return new Response('ok');
}

async function handleSetup(url, env) {
  if (!env.SETUP_KEY || url.searchParams.get('key') !== env.SETUP_KEY) return new Response('Forbidden', { status: 403 });
  const name = env.RESTAURANT_NAME || 'Restoran';
  const out = {
    webhook: await tgApi(env, 'setWebhook', { url: `${url.origin}/webhook`, secret_token: env.WEBHOOK_SECRET || undefined, allowed_updates: ['message', 'callback_query'] }),
    menu: await tgApi(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Menyu', web_app: { url: env.WEBAPP_URL } } }),
    commands: await tgApi(env, 'setMyCommands', { commands: [
      { command: 'start', description: 'Boshlash va menyuni ochish' }, { command: 'menu', description: 'Menyu va buyurtma' },
      { command: 'contact', description: 'Telefon va aloqa' }, { command: 'location', description: 'Restoran manzili' }] }),
    description: await tgApi(env, 'setMyDescription', { description:
      `${name} — milliy taomlar menyusi va onlayn buyurtma.\n\n🛵 Dastavka · 🥡 Olib ketish · 🍽️ Zalda yeyish\n\nBoshlash uchun START tugmasini bosing.` }),
    short: await tgApi(env, 'setMyShortDescription', { short_description: `${name}: menyu, dastavka, olib ketish va joy band qilish 🍽️` }),
  };
  return new Response(JSON.stringify(out, null, 2), { headers: { 'Content-Type': 'application/json' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(env) });
    if (url.pathname === '/order' && request.method === 'POST') return handleOrder(request, env);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env, url);
    if (url.pathname === '/webhook' && request.method === 'POST') {
      if (env.WEBHOOK_SECRET && request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) return new Response('Forbidden', { status: 403 });
      return handleWebhook(request, env);
    }
    if (url.pathname === '/setup') return handleSetup(url, env);
    return new Response('Restoran boti ishlayapti ✅');
  },
};
