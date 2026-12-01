// Oddiy Telegram bot (qo'shimcha kutubxonasiz, Node 20+).
// Token KODGA YOZILMAYDI — muhit o'zgaruvchisidan olinadi:
//   BOT_TOKEN=...  WEBAPP_URL=https://...  ADMIN_CHAT_ID=...  node bot/bot.js
// /start -> "Do'konni ochish" tugmasi. Mini App'dan kelgan buyurtma ADMIN_CHAT_ID ga yuboriladi.
// ADMIN_CHAT_ID ni bilish uchun botga /id yuboring.
const { BOT_TOKEN, WEBAPP_URL, ADMIN_CHAT_ID } = process.env;
if (!BOT_TOKEN || !WEBAPP_URL) { console.error('BOT_TOKEN va WEBAPP_URL kerak'); process.exit(1); }
const api = (m, body) => fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${m}`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
}).then((r) => r.json());
const money = (n) => Number(n).toLocaleString('ru-RU') + " so'm";

async function onMessage(m) {
  const chat = m.chat.id;
  if (m.text === '/id') return api('sendMessage', { chat_id: chat, text: `Chat ID: ${chat}` });
  if (m.web_app_data) {
    let d; try { d = JSON.parse(m.web_app_data.data); } catch { return; }
    const lines = (d.items || []).map((i, n) => `${n + 1}. ${i.name} (${i.opt}) × ${i.q} = ${money(i.price * i.q)}`).join('\n');
    const text = `🍌 Yangi buyurtma\n\n${lines}\n\n💰 Jami: ${money(d.total)}\n\n👤 ${d.name}\n📞 ${d.phone}\n📍 ${d.address}` + (d.note ? `\n💬 ${d.note}` : '') +
      `\n\nTelegram: ${m.from.username ? '@' + m.from.username : m.from.id}`;
    if (ADMIN_CHAT_ID) await api('sendMessage', { chat_id: ADMIN_CHAT_ID, text });
    return api('sendMessage', { chat_id: chat, text: "✅ Buyurtmangiz qabul qilindi! Qo'qon bo'ylab 1 soatda yetkazamiz." });
  }
  if (m.text === '/start') {
    return api('sendMessage', {
      chat_id: chat, text: "🍌 bananchi_bola — Banan bu hayot!\nQo'qon shahar ichida bepul va tez yetkazib berish.",
      reply_markup: { keyboard: [[{ text: "🛒 Do'konni ochish", web_app: { url: WEBAPP_URL } }]], resize_keyboard: true },
    });
  }
}

let offset = 0;
for (;;) {
  try {
    const r = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
    for (const u of r.result || []) { offset = u.update_id + 1; if (u.message) await onMessage(u.message); }
  } catch (e) { console.error(e.message); await new Promise((r) => setTimeout(r, 3000)); }
}
