import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHOP } from './config.js';
import { TOKEN, call, sendMessage } from './telegram.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const logoPath = path.join(here, '..', 'public', 'img', 'logo.jpg');
const WEBAPP = () => (process.env.WEBAPP_URL || '').replace(/\/$/, '');
export const adminIds = () =>
  (process.env.ADMIN_IDS || '').split(',').map((s) => s.trim()).filter(Boolean).map(Number);

const hasHttps = () => WEBAPP().startsWith('https://');

function keyboard(isAdmin) {
  const rows = [];
  if (hasHttps()) rows.push([{ text: '🛍 Buyurtma berish', web_app: { url: WEBAPP() + '/' } }]);
  rows.push([{ text: '📍 Lokatsiya', url: SHOP.location }]);
  rows.push([
    { text: '✈️ Telegram', url: SHOP.telegram },
    { text: '📸 Instagram', url: SHOP.instagram },
  ]);
  if (isAdmin && hasHttps()) rows.push([{ text: '⚙️ Admin panel', web_app: { url: WEBAPP() + '/admin.html' } }]);
  return { inline_keyboard: rows };
}

const welcome = (name) =>
  `Assalomu alaykum${name ? ', <b>' + String(name).replace(/[&<>]/g, '') + '</b>' : ''}! 🎂\n\n` +
  `<b>COCO</b> — <i>made with love</i>.\n` +
  `Mazali va chiroyli tortlarni shu yerning o'zida buyurtma qiling: pastdagi <b>«Buyurtma berish»</b> tugmasini bosing.\n\n` +
  `📞 Telefon: ${SHOP.phone}`;

async function sendLogo(chat_id, caption, reply_markup) {
  const form = new FormData();
  form.set('chat_id', String(chat_id));
  form.set('caption', caption);
  form.set('parse_mode', 'HTML');
  form.set('reply_markup', JSON.stringify(reply_markup));
  form.set('photo', new Blob([fs.readFileSync(logoPath)], { type: 'image/jpeg' }), 'logo.jpg');
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendPhoto`, { method: 'POST', body: form });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) console.error('[tg] sendPhoto:', j.description);
}

async function onMessage(m) {
  const text = (m.text || '').trim();
  const id = m.from?.id;
  const isAdmin = adminIds().includes(id);
  if (text.startsWith('/start')) return sendLogo(m.chat.id, welcome(m.from?.first_name), keyboard(isAdmin));
  if (text.startsWith('/id')) return sendMessage(m.chat.id, `Sizning Telegram ID: <code>${id}</code>`);
  if (text.startsWith('/admin')) {
    if (!isAdmin) return sendMessage(m.chat.id, 'Bu buyruq faqat adminlar uchun.');
    if (!hasHttps()) return sendMessage(m.chat.id, 'WEBAPP_URL (https) sozlanmagan.');
    return sendMessage(m.chat.id, '⚙️ Admin panel', {
      reply_markup: { inline_keyboard: [[{ text: 'Ochish', web_app: { url: WEBAPP() + '/admin.html' } }]] },
    });
  }
  return sendLogo(m.chat.id, 'Buyurtma berish uchun pastdagi tugmani bosing 👇', keyboard(isAdmin));
}

export async function setupBot() {
  await call('setMyCommands', {
    commands: [
      { command: 'start', description: 'Boshlash' },
      { command: 'id', description: 'Telegram ID ni bilish' },
    ],
  });
  await call('setMyDescription', { description: "COCO — made with love. Mazali tortlarni buyurtma qiling 🎂" });
  await call('setMyShortDescription', { short_description: 'COCO — made with love 🎂 Tort buyurtmasi' });
  if (hasHttps()) {
    await call('setChatMenuButton', {
      menu_button: { type: 'web_app', text: 'Buyurtma', web_app: { url: WEBAPP() + '/' } },
    });
  }
  // Bot profil rasmi (logo)
  try {
    const form = new FormData();
    form.set('photo', JSON.stringify({ type: 'static', photo: 'attach://logo' }));
    form.set('logo', new Blob([fs.readFileSync(logoPath)], { type: 'image/jpeg' }), 'logo.jpg');
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/setMyProfilePhoto`, { method: 'POST', body: form });
    const j = await r.json().catch(() => ({}));
    console.log(j.ok ? '[bot] logo o\'rnatildi' : '[bot] logo o\'rnatilmadi: ' + (j.description || r.status) + " — @BotFather → /setuserpic orqali qo'lda qo'ying");
  } catch (e) { console.error(e.message); }
}

export async function startPolling() {
  await call('deleteWebhook');
  let offset = 0;
  for (;;) {
    try {
      const j = await call('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
      for (const u of j.result || []) {
        offset = u.update_id + 1;
        if (u.message) onMessage(u.message).catch((e) => console.error('[bot]', e));
      }
      if (!j.ok) await new Promise((r) => setTimeout(r, 3000));
    } catch (e) {
      console.error('[bot] poll:', e.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}
