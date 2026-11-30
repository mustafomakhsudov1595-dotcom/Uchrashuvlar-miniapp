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
    if (url.pathname === '/webhook' && request.method === 'POST') {
      if (env.WEBHOOK_SECRET && request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) return new Response('Forbidden', { status: 403 });
      return handleWebhook(request, env);
    }
    if (url.pathname === '/setup') return handleSetup(url, env);
    return new Response('Restoran boti ishlayapti ✅');
  },
};
