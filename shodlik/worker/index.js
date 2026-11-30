// Cloudflare Worker: mini ilova (statik fayllar) + Telegram bot webhook (/webhook)
// Maxfiy qiymatlar (Cloudflare secrets): BOT_TOKEN, WEBHOOK_SECRET
import { PRODUCTS } from '../src/products.js';
import { MAP_URL, PHONE, SHOP_NAME } from '../src/config.js';

const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + " so'm";
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  return r.json();
}

const priceList = () => PRODUCTS.map((p) => `• ${esc(p.name)} — <b>${fmt(p.price)}</b>`).join('\n');

function keyboard(app) {
  return { inline_keyboard: [
    [{ text: "🛒 Do'konni ochish", web_app: { url: app } }],
    [{ text: '📍 Lokatsiya', url: MAP_URL }],
  ] };
}

async function handle(env, msg, origin) {
  const chat = msg.chat.id;
  const app = origin + '/';
  const text = (msg.text || '').trim().toLowerCase().split('@')[0];
  const name = esc(msg.from?.first_name || "do'stim");

  if (text === '/start' || text.startsWith('/start ')) {
    return tg(env, 'sendPhoto', {
      chat_id: chat, photo: origin + '/bot-logo.jpg', parse_mode: 'HTML', reply_markup: keyboard(app),
      caption:
        `Assalomu alaykum, <b>${name}</b>! 👋\n\n` +
        `<b>${SHOP_NAME}</b> do'koniga xush kelibsiz! 🛍\n` +
        `Kundalik mahsulotlar — yog', ichimliklar, shirinliklar va yangi non — qulay narxlarda.\n\n` +
        `🛒 Pastdagi tugma orqali katalogni oching, kerakli mahsulotlarni savatga qo'shing va buyurtma bering.\n\n` +
        `📞 Aloqa: ${PHONE}\n\n` +
        `Buyruqlar: /narxlar · /lokatsiya · /aloqa`,
    });
  }
  if (text === '/narxlar' || text === '/katalog') {
    return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', reply_markup: keyboard(app),
      text: `💰 <b>Narxlar</b>\n\n${priceList()}\n\nBuyurtma berish uchun do'konni oching 👇` });
  }
  if (text === '/lokatsiya') {
    return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', disable_web_page_preview: true,
      text: `📍 <b>${SHOP_NAME}</b> do'koni lokatsiyasi:\n${MAP_URL}`,
      reply_markup: { inline_keyboard: [[{ text: '📍 Xaritada ochish', url: MAP_URL }]] } });
  }
  if (text === '/aloqa') {
    return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML',
      text: `📞 <b>Aloqa</b>\nTelefon: ${PHONE}\n\nSavollar va buyurtmalar uchun qo'ng'iroq qiling yoki do'konni oching 👇`, reply_markup: keyboard(app) });
  }
  return tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', reply_markup: keyboard(app),
    text: `Savolingiz uchun rahmat! 🙏\nMahsulot va narxlarni ko'rish uchun do'konni oching yoki ${PHONE} raqamiga qo'ng'iroq qiling.` });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== '/webhook') return env.ASSETS.fetch(req);
    if (req.method !== 'POST' || req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) {
      return new Response('forbidden', { status: 403 });
    }
    const update = await req.json();
    if (update.message) await handle(env, update.message, url.origin);
    return new Response('ok');
  },
};
