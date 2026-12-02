// Telegram bot (long polling, kutubxonasiz). Ishga tushirish: BOT_TOKEN=... ADMIN_CHAT_ID=... WEBAPP_URL=... node bot/bot.js
// .env fayl bo'lsa, o'qiladi (.env gitga yuklanmaydi).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calcInstallment } from '../src/installment.js';

const dir = fileURLToPath(new URL('..', import.meta.url));
try {
  for (const line of fs.readFileSync(dir + '.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
} catch {}

const { BOT_TOKEN, ADMIN_CHAT_ID, WEBAPP_URL } = process.env;
if (!BOT_TOKEN) { console.error('BOT_TOKEN topilmadi. .env.example ga qarang.'); process.exit(1); }
if (!WEBAPP_URL) console.warn('Diqqat: WEBAPP_URL berilmagan — Do‘kon tugmasi ishlamaydi.');

const { products, installment } = JSON.parse(fs.readFileSync(dir + 'src/products.json', 'utf8'));
const API = `https://api.telegram.org/bot${BOT_TOKEN}/`;
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const usd = (n) => '$' + n.toLocaleString('en-US').replace(/,/g, ' ');

async function call(method, body) {
  const r = await fetch(API + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!j.ok) console.error(method, j.description);
  return j;
}

// Buyurtma faqat klaviatura tugmasi orqali (sendData) keladi.
const shopKeyboard = () => ({
  keyboard: [[{ text: '🛍 Do‘konni ochish', web_app: { url: WEBAPP_URL } }]],
  resize_keyboard: true,
});

async function onMessage(m) {
  const chat = m.chat.id;
  if (m.web_app_data) {
    let o; try { o = JSON.parse(m.web_app_data.data); } catch { return; }
    const p = products.find((x) => x.id === Number(o.id)); // narxni serverda qayta aniqlaymiz
    if (!p) return;
    const u = m.from;
    const months = installment.terms.includes(Number(o.term)) ? Number(o.term) : null; // faqat ruxsat etilgan muddat
    const pay = months
      ? (({ monthly, total }) => `💳 Muddatli to‘lov: <b>${months} oy</b> · oyiga <b>${usd(monthly)}</b> (jami ${usd(total)})\n📄 ${installment.docs}`)(calcInstallment(p.price, months, installment.monthlyRate))
      : '💵 To‘lov: naqd';
    const text =
      `🛒 <b>Yangi buyurtma</b>\n\n📱 <b>${esc(p.name)}</b>${p.mem ? ' · ' + esc(p.mem) : ''}${p.color ? ' · ' + esc(p.color) : ''}\n💰 ${usd(p.price)}\n${pay}\n\n` +
      `👤 ${esc(String(o.name).slice(0, 100))}\n📞 ${esc(String(o.phone).slice(0, 30))}` +
      (o.note ? `\n💬 ${esc(String(o.note).slice(0, 300))}` : '') +
      `\n\n🔗 Telegram: ${u.username ? '@' + esc(u.username) : `<a href="tg://user?id=${u.id}">${esc(u.first_name)}</a>`} (id ${u.id})`;
    if (ADMIN_CHAT_ID) await call('sendMessage', { chat_id: ADMIN_CHAT_ID, text, parse_mode: 'HTML' });
    else console.log('ADMIN_CHAT_ID yo‘q, buyurtma:\n' + text);
    await call('sendMessage', { chat_id: chat, text: '✅ Buyurtmangiz qabul qilindi! Sotuvchi tez orada siz bilan bog‘lanadi.' });
    return;
  }
  const t = (m.text || '').trim();
  if (t.startsWith('/id')) return call('sendMessage', { chat_id: chat, text: `Chat ID: ${chat}` });
  if (t.startsWith('/start') || t) {
    await call('sendMessage', {
      chat_id: chat,
      text: '📱 Telefon do‘koniga xush kelibsiz!\n\nNarxlar va modellarni ko‘rish hamda buyurtma berish uchun pastdagi tugmani bosing 👇\n\n📞 +998 97 520 16 16',
      ...(WEBAPP_URL ? { reply_markup: shopKeyboard() } : {}),
    });
  }
}

let offset = 0;
console.log('Bot ishga tushdi…');
for (;;) {
  try {
    const j = await call('getUpdates', { offset, timeout: 50, allowed_updates: ['message'] });
    for (const u of j.result || []) {
      offset = u.update_id + 1;
      if (u.message) await onMessage(u.message).catch((e) => console.error(e));
    }
    if (!j.ok) await new Promise((r) => setTimeout(r, 5000));
  } catch (e) { console.error(e.message); await new Promise((r) => setTimeout(r, 5000)); }
}
