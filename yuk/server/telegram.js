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

const LANGS = [
  ['uz', "🇺🇿 O'zbekcha"], ['uz_cyr', '🇺🇿 Ўзбекча'],
  ['ru', '🇷🇺 Русский'], ['en', '🇬🇧 English'],
  ['fa', 'فارسی 🇮🇷'], ['tr', '🇹🇷 Türkçe'],
];
const TEXT = {
  uz: { pick: 'Tilni tanlang', open: 'Ilovani ochish', welcome: "Bizning botimizga xush kelibsiz! Bu bot yuklarni topish va boshqarishda yordam beradi.\n\n/start - Botni qayta ishga tushiradi.\n/settings - Sozlamalar bo'limida ilova tilini o'zgartirishingiz mumkin." },
  ru: { pick: 'Выберите язык', open: 'Открыть приложение', welcome: 'Добро пожаловать! Бот помогает находить грузы и управлять ими.\n\n/start - перезапуск бота.\n/settings - смена языка.' },
  en: { pick: 'Choose your language', open: 'Open app', welcome: 'Welcome! This bot helps you find and manage cargo.\n\n/start - restart the bot.\n/settings - change the language.' },
};
const t = (lang) => TEXT[lang] || TEXT.uz;

export function createBot(token, webAppUrl, db) {
  const api = (method, body) =>
    fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }).then((r) => r.json()).catch((e) => ({ ok: false, description: String(e) }));

  const notify = (chatId, text) => api('sendMessage', { chat_id: chatId, text });

  const userLang = (tgId) => db.prepare('SELECT lang FROM users WHERE tg_id = ?').get(tgId)?.lang;
  const setLang = (from, lang) => {
    db.prepare('INSERT INTO users (tg_id, name, lang) VALUES (?, ?, ?) ON CONFLICT(tg_id) DO UPDATE SET lang = excluded.lang')
      .run(from.id, [from.first_name, from.last_name].filter(Boolean).join(' '), lang);
  };
  const ensureUser = (from) => {
    db.prepare('INSERT OR IGNORE INTO users (tg_id, name, lang) VALUES (?, ?, NULL)').run(from.id, [from.first_name, from.last_name].filter(Boolean).join(' '));
  };
  const langKeyboard = () => {
    const rows = [];
    for (let i = 0; i < LANGS.length; i += 2) rows.push(LANGS.slice(i, i + 2).map(([, label]) => ({ text: label })));
    return { keyboard: rows, resize_keyboard: true, one_time_keyboard: true };
  };
  const askLang = (chatId, lang) => api('sendMessage', { chat_id: chatId, text: t(lang).pick, reply_markup: langKeyboard() });

  async function handle(update) {
    const m = update.message;
    if (!m?.text || m.chat.type !== 'private') return;
    const lang = userLang(m.from.id) || 'uz';
    if (m.text.startsWith('/start')) {
      const code = m.text.split(/\s+/)[1];
      ensureUser(m.from);
      if (code) { // taklif havolasi: ?start=KOD
        const ref = db.prepare('SELECT id FROM users WHERE referral_code = ?').get(code.toUpperCase().slice(0, 12));
        if (ref) db.prepare('UPDATE users SET referred_by = ? WHERE tg_id = ? AND referred_by IS NULL AND id != ?').run(ref.id, m.from.id, ref.id);
      }
      return userLang(m.from.id) ? sendWelcome(m.chat.id, lang) : askLang(m.chat.id, lang);
    }
    if (m.text.startsWith('/settings')) return askLang(m.chat.id, lang);
    const picked = LANGS.find(([, label]) => label === m.text);
    if (picked) {
      setLang(m.from, picked[0]);
      return sendWelcome(m.chat.id, picked[0]);
    }
  }
  const sendWelcome = (chatId, lang) => api('sendMessage', {
    chat_id: chatId, text: t(lang).welcome,
    reply_markup: webAppUrl
      ? { inline_keyboard: [[{ text: t(lang).open, web_app: { url: webAppUrl } }]] }
      : { remove_keyboard: true },
  });

  async function setup() {
    const me = await api('getMe', {});
    if (!me.ok) { console.error('Bot token noto‘g‘ri yoki Telegramga ulanib bo‘lmadi:', me.description); return null; }
    await api('setMyCommands', { commands: [{ command: 'start', description: 'Botni qayta ishga tushirish' }, { command: 'settings', description: 'Sozlamalar' }] });
    if (webAppUrl) {
      await api('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Ochish', web_app: { url: webAppUrl } } });
    }
    return me.result;
  }

  async function start() {
    const me = await setup();
    if (!me) return;
    console.log(`Bot ishga tushdi: @${me.username}`);
    await api('deleteWebhook', {});
    let offset = 0;
    for (;;) {
      const r = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
      if (!r.ok) { await new Promise((s) => setTimeout(s, 5000)); continue; }
      for (const u of r.result) { offset = u.update_id + 1; Promise.resolve().then(() => handle(u)).catch(console.error); }
    }
  }
  return { start, setup, notify, api, handleUpdate: handle };
}
