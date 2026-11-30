// Yardim boti — Cloudflare Worker (Telegram webhook).
// Sirlar (wrangler secret): BOT_TOKEN, WEBHOOK_SECRET. Kodda token YO'Q.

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

const esc = (s = '') => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const tip = () => TIPS[Math.floor(Math.random() * TIPS.length)];

const api = (env, method, body) =>
  fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const mainKeyboard = (env) => ({
  inline_keyboard: [
    [{ text: "🛍 Do'konni ochish", web_app: { url: env.APP_URL + '/' } }],
    [
      { text: '📍 Manzil', url: env.MAP_URL },
      { text: "💡 Maslahat", callback_data: 'tip' },
    ],
    [{ text: '😀 Yardim stikerlari', url: env.STICKERS_URL }],
  ],
});

function welcome(name) {
  return (
    `Assalomu alaykum, <b>${esc(name || "aziz mehmon")}</b>! 👋\n\n` +
    `<b>Yardim</b> oilasiga xush kelibsiz! ❤️\n` +
    `Bizda sog'lig'ingiz va qulayligingiz uchun ortopedik hamda tibbiy mahsulotlar: ` +
    `qadd to'g'rilagichlar, bel kamarlari, bandajlar, valgus shinalar va bolalar uchun maxsus buyumlar.\n\n` +
    `✨ <i>Sog'lom qomat — baxtli hayot sari birinchi qadam.</i>\n\n` +
    `💡 <b>Bugungi maslahat:</b>\n${tip()}\n\n` +
    `Quyidagi tugma orqali katalogni oching 👇`
  );
}

async function handle(env, update) {
  const m = update.message;
  if (m?.text) {
    const text = m.text.trim().split(/[\s@]/)[0].toLowerCase();
    const chat = m.chat.id;
    if (text === '/start') {
      await api(env, 'sendPhoto', {
        chat_id: chat,
        photo: env.APP_URL + '/img/welcome.jpg',
        caption: welcome(m.from?.first_name),
        parse_mode: 'HTML',
        reply_markup: mainKeyboard(env),
      });
    } else if (text === '/maslahat') {
      await api(env, 'sendMessage', { chat_id: chat, text: `💡 <b>Maslahat</b>\n\n${tip()}`, parse_mode: 'HTML', reply_markup: mainKeyboard(env) });
    } else if (text === '/manzil') {
      await api(env, 'sendMessage', { chat_id: chat, text: `📍 Bizning manzil xaritada:\n${env.MAP_URL}`, reply_markup: mainKeyboard(env) });
    } else {
      await api(env, 'sendMessage', {
        chat_id: chat,
        text: "Katalogni ochish uchun tugmani bosing 👇\n/start · /maslahat · /manzil",
        reply_markup: mainKeyboard(env),
      });
    }
  }
  const cb = update.callback_query;
  if (cb?.data === 'tip') {
    await api(env, 'answerCallbackQuery', { callback_query_id: cb.id });
    await api(env, 'sendMessage', { chat_id: cb.message.chat.id, text: `💡 <b>Maslahat</b>\n\n${tip()}`, parse_mode: 'HTML' });
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'POST') return new Response('Yardim bot ishlayapti ❤️');
    if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
    const update = await request.json();
    ctx.waitUntil(handle(env, update).catch((e) => console.error(e)));
    return new Response('ok');
  },
};
