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
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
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

async function handleOrder(request, env) {
  let o;
  try { o = await request.json(); } catch { return json(env, { ok: false, error: 'Noto‘g‘ri so‘rov' }, 400); }
  const user = await verifyInitData(o.initData, env.BOT_TOKEN);
  if (!user && env.ALLOW_UNSIGNED !== '1') return json(env, { ok: false, error: 'Buyurtmani faqat Telegram ichidan bering' }, 403);

  if (!Array.isArray(o.items) || !o.items.length || o.items.length > 50) return json(env, { ok: false, error: 'Savat bo‘sh' }, 400);
  const clean = {
    mode: MODES[o.mode] ? o.mode : 'delivery',
    name: clip(o.name, 80), phone: clip(o.phone, 30), address: clip(o.address, 300), comment: clip(o.comment, 300),
    when: clip(o.when, 10), pay: o.pay === 'card' ? 'card' : 'cash',
    guests: o.mode === 'dinein' ? Math.min(30, Math.max(1, Number(o.guests) || 1)) : undefined,
    fee: Math.max(0, Number(o.fee) || 0),
    items: o.items.map((i) => ({ name: clip(i.name, 80), qty: Math.min(99, Math.max(1, Number(i.qty) || 1)), price: Math.max(0, Number(i.price) || 0) })),
  };
  clean.total = clean.items.reduce((s, i) => s + i.price * i.qty, 0) + clean.fee;
  const id = Date.now().toString(36).slice(-5).toUpperCase();

  const text = orderMessage(clean, id, user);
  const sent = await tgApi(env, 'sendMessage', { chat_id: env.ADMIN_CHAT_ID, text, parse_mode: 'HTML' });
  if (!sent.ok) return json(env, { ok: false, error: 'Restoranga yuborib bo‘lmadi' }, 502);
  const loc = o.location;
  if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
    await tgApi(env, 'sendLocation', { chat_id: env.ADMIN_CHAT_ID, latitude: loc.lat, longitude: loc.lng });
  }
  if (user?.id) {
    await tgApi(env, 'sendMessage', { chat_id: user.id, parse_mode: 'HTML',
      text: `✅ Buyurtmangiz qabul qilindi!\n\n${text.split('\n').slice(1).join('\n')}\n\nTez orada siz bilan bog'lanamiz.` });
  }
  return json(env, { ok: true, id });
}

async function handleWebhook(request, env) {
  const upd = await request.json().catch(() => null);
  const m = upd?.message;
  if (!m?.chat) return new Response('ok');
  const text = m.text || '';
  const open = { inline_keyboard: [[{ text: '🍽️ Menyuni ochish', web_app: { url: env.WEBAPP_URL } }]] };
  if (text.startsWith('/start') || text.startsWith('/menu')) {
    await tgApi(env, 'sendMessage', { chat_id: m.chat.id, parse_mode: 'HTML', reply_markup: open,
      text: `Assalomu alaykum! <b>${esc(env.RESTAURANT_NAME || 'Restoran')}</b> botiga xush kelibsiz 👋\n\nMenyuni ko'ring va buyurtma bering:\n🛵 Yetkazib berish\n🥡 Olib ketish\n🍽️ Zalda yeyish` });
  } else if (text.startsWith('/id')) {
    await tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: `Chat ID: ${m.chat.id}` });
  } else if (text.startsWith('/location')) {
    if (env.MAP_URL) await tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: `📍 Manzil: ${env.MAP_URL}` });
  } else {
    await tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: 'Buyurtma berish uchun menyuni oching 👇', reply_markup: open });
  }
  return new Response('ok');
}

async function handleSetup(url, env) {
  if (!env.SETUP_KEY || url.searchParams.get('key') !== env.SETUP_KEY) return new Response('Forbidden', { status: 403 });
  const hook = `${url.origin}/webhook`;
  const out = {
    webhook: await tgApi(env, 'setWebhook', { url: hook, secret_token: env.WEBHOOK_SECRET || undefined, allowed_updates: ['message'] }),
    menu: await tgApi(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Menyu', web_app: { url: env.WEBAPP_URL } } }),
    commands: await tgApi(env, 'setMyCommands', { commands: [
      { command: 'start', description: 'Menyuni ochish' }, { command: 'menu', description: 'Menyu va buyurtma' }, { command: 'location', description: 'Restoran manzili' }] }),
  };
  return new Response(JSON.stringify(out, null, 2), { headers: { 'Content-Type': 'application/json' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(env) });
    if (url.pathname === '/order' && request.method === 'POST') return handleOrder(request, env);
    if (url.pathname === '/webhook' && request.method === 'POST') {
      if (env.WEBHOOK_SECRET && request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) return new Response('Forbidden', { status: 403 });
      return handleWebhook(request, env);
    }
    if (url.pathname === '/setup') return handleSetup(url, env);
    return new Response('Restoran boti ishlayapti ✅');
  },
};
