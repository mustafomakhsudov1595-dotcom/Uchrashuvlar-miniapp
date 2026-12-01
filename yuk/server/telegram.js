import crypto from 'node:crypto';

// Telegram Mini App initData imzosini tekshiradi.
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
export function validateInitData(initData, botToken, maxAgeSec = 86400) {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const calc = crypto.createHmac('sha256', secret).update(check).digest('hex');
  const a = Buffer.from(calc, 'hex'), b = Buffer.from(hash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const age = Date.now() / 1000 - Number(params.get('auth_date') || 0);
  if (age > maxAgeSec) return null;
  try { return JSON.parse(params.get('user')); } catch { return null; }
}

export function createBot(token, webAppUrl) {
  const api = (method, body) =>
    fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }).then((r) => r.json()).catch((e) => ({ ok: false, description: String(e) }));

  const notify = (chatId, text) => api('sendMessage', { chat_id: chatId, text });

  async function handle(update) {
    const m = update.message;
    if (!m?.text) return;
    if (m.text.startsWith('/start') || m.text.startsWith('/help')) {
      await api('sendMessage', {
        chat_id: m.chat.id,
        text: "Yuk Logistika botiga xush kelibsiz!\nYuk e'lon qiling, yuk toping va reyslarni kuzating.",
        reply_markup: webAppUrl
          ? { inline_keyboard: [[{ text: 'Ilovani ochish', web_app: { url: webAppUrl } }]] }
          : undefined,
      });
    }
  }

  async function start() {
    const me = await api('getMe', {});
    if (!me.ok) { console.error('Bot token noto‘g‘ri yoki Telegramga ulanib bo‘lmadi:', me.description); return; }
    console.log(`Bot ishga tushdi: @${me.result.username}`);
    await api('deleteWebhook', {});
    if (webAppUrl) {
      await api('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Ochish', web_app: { url: webAppUrl } } });
    }
    let offset = 0;
    for (;;) {
      const r = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
      if (!r.ok) { await new Promise((s) => setTimeout(s, 5000)); continue; }
      for (const u of r.result) { offset = u.update_id + 1; handle(u).catch(console.error); }
    }
  }
  return { start, notify };
}
