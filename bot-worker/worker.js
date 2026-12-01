// Cloudflare Worker: Telegram bot webhook. Maxfiy ma'lumotlar (BOT_TOKEN, WEBHOOK_SECRET, ADMIN_CHAT_ID)
// kodda emas, Worker secrets'da saqlanadi.
const money = (n) => Number(n).toLocaleString('ru-RU') + " so'm";

export default {
  async fetch(req, env) {
    if (req.method !== 'POST') return new Response('bananchi_bola bot ok');
    if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
    const u = await req.json();
    const m = u.message;
    if (!m) return new Response('ok');
    const api = (method, body) => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const chat = m.chat.id;

    if (m.web_app_data) {
      let d; try { d = JSON.parse(m.web_app_data.data); } catch { return new Response('ok'); }
      const lines = (d.items || []).map((i, n) => `${n + 1}. ${i.name} (${i.opt}) × ${i.q} = ${money(i.price * i.q)}`).join('\n');
      const text = `🍌 Yangi buyurtma\n\n${lines}\n\n💰 Jami: ${money(d.total)}\n🚚 Qo'qon ichida bepul\n\n👤 ${d.name}\n📞 ${d.phone}\n📍 ${d.address}` +
        (d.note ? `\n💬 ${d.note}` : '') + `\n\nTelegram: ${m.from.username ? '@' + m.from.username : m.from.id}`;
      if (env.ADMIN_CHAT_ID) await api('sendMessage', { chat_id: env.ADMIN_CHAT_ID, text });
      await api('sendMessage', { chat_id: chat, text: "✅ Buyurtmangiz qabul qilindi! Qo'qon bo'ylab 1 soat ichida yetkazib beramiz.\n📞 94 858 07 77" });
    } else if (m.text === '/id') {
      await api('sendMessage', { chat_id: chat, text: `Chat ID: ${chat}` });
    } else {
      // /start va istalgan boshqa xabar -> do'kon tugmasi
      await api('sendMessage', {
        chat_id: chat,
        text: "🍌 bananchi_bola — Banan bu hayot!\n\nTabiiy · Mazali · Sifatli\n🚚 Qo'qon shahar ichida bepul yetkazib berish, 1 soatda.\n\nDo'konni ochish uchun pastdagi tugmani bosing 👇",
        reply_markup: { keyboard: [[{ text: "🛒 Do'konni ochish", web_app: { url: env.WEBAPP_URL } }]], resize_keyboard: true },
      });
    }
    return new Response('ok');
  },
};
