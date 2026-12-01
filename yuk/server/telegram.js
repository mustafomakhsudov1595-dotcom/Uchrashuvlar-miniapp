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

import { parseMessage, extractFields, mergeParsed, looksLikeListing, hashtagKind, countRouteLines, TEMPLATE } from './parser.js';
import { expireGroupListings } from './db.js';
import { computeDistance } from './geo.js';
import { parseQuery, placeFromText, searchListings, formatItem, esc, placeLabel } from './search.js';
import { takeQuota, clearMemory, toHtml } from './agent.js';
import { groupPostText } from './format.js';

const LANGS = [
  ['uz', "🇺🇿 O'zbekcha"], ['uz_cyr', '🇺🇿 Ўзбекча'],
  ['ru', '🇷🇺 Русский'], ['en', '🇬🇧 English'],
  ['fa', 'فارسی 🇮🇷'], ['tr', '🇹🇷 Türkçe'],
];

// Bot matnlari (HTML). Tarjimasi bo'lmagan tillar o'zbekchaga tushadi.
const TEXT = {
  uz: {
    pick: '🌐 <b>Tilni tanlang</b>',
    contactAsk: "🔐 <b>Xavfsizlik tizimining yangilanishi</b> tufayli quyidagi tugmani bosish orqali telefon raqamingizni saqlashingizni so'raymiz.",
    contactBtn: '📱 Telefon raqamni yuborish',
    contactOther: "Iltimos, faqat <b>o'zingizning</b> raqamingizni yuboring.",
    contactTaken: "Bu raqam boshqa Telegram akkauntiga ulangan. Yordam kerak bo'lsa, «Yordam» tugmasini bosing.",
    registered: "✅ <b>Muvaffaqiyatli ro'yxatdan o'tdingiz!</b>",
    home: '🏠 <b>Asosiy menyu</b>',
    welcome: "<b>✨ YukLine — yuk va transport markazi</b>\n<i>Yuk. Yo'l. Ishonch.</i>\n\n🔍 <b>Tezkor qidiruv</b> — butun dunyo bo'ylab yuk va transport\n📢 <b>E'lonlar</b> — yuk yoki transportingizni bir daqiqada joylang\n💬 <b>Aloqa</b> — yuk egasi bilan to'g'ridan-to'g'ri\n👥 <b>Guruhlar</b> — e'lonlar Telegram guruhingizga o'zi tushadi\n\n👇 Boshlash uchun pastdagi menyudan foydalaning.",
    open: '🚀 Ilovani ochish',
    menu: { search: '🔍 Tezkor qidiruv', mine: "📢 Mening e'lonlarim", add: "➕ E'lon qo'shish", settings: '⚙️ Sozlamalar', help: '❓ Yordam' },
    help: "❓ <b>Yordam</b>\n\n• Yuk yoki transport topish uchun <b>Tezkor qidiruv</b> ni bosing.\n• E'lon berish uchun <b>E'lon qo'shish</b> ni bosing.\n• Telefon raqamlar faqat faol obunachilarga ko'rinadi: ilovada <b>Menyu → Obunalar</b>.\n• Tilni o'zgartirish: /settings",
    helpBtn: "📖 Yordam markazi",
    sHint: "🔎 <b>Yo'nalishni yozing</b>, men e'lonlarni topib beraman.\n\nMasalan:\n• <code>Buxoro Eron</code>\n• <code>Toshkent Moskva tent</code>\n• <code>Samarqanddan Hamburgga</code>\n• <code>transport Mashhad</code>\n\nIstalgan tilda yozishingiz mumkin.",
    sFound: (n, label) => `🔎 <b>${label}</b>\n${n} ta e'lon topildi:`,
    sLoose: { reverse: "↔️ Aynan shu yo'nalishda e'lon yo'q, <b>teskari yo'nalish</b> bo'yicha topdim:", from: "Aynan shu yo'nalish topilmadi. <b>Shu joydan chiqadigan</b> e'lonlar:", to: "Aynan shu yo'nalish topilmadi. <b>Shu joyga boradigan</b> e'lonlar:", text: "Matn bo'yicha topilganlar:" },
    sNone: "😕 <b>Hozircha mos e'lon topilmadi.</b>\nBoshqacha yozib ko'ring yoki o'zingiz e'lon joylang.",
    sLock: "🔒 Telefon va aloqa ma'lumotlari <b>obuna</b> bilan ochiladi.",
    sOpen: '📱 Hammasini ilovada ko\'rish', sSub: "🔓 Obuna bo'lish", sAdd: "➕ E'lon qo'shish",
  },
  ru: {
    pick: '🌐 <b>Выберите язык</b>',
    contactAsk: '🔐 В связи с <b>обновлением системы безопасности</b> нажмите кнопку ниже, чтобы сохранить ваш номер телефона.',
    contactBtn: '📱 Отправить номер телефона',
    contactOther: 'Пожалуйста, отправьте <b>свой</b> номер.',
    contactTaken: 'Этот номер привязан к другому аккаунту Telegram. Нужна помощь — нажмите «Помощь».',
    registered: '✅ <b>Вы успешно зарегистрированы!</b>',
    home: '🏠 <b>Главное меню</b>',
    welcome: '<b>✨ YukLine — центр грузов и транспорта</b>\n<i>Груз. Путь. Доверие.</i>\n\n🔍 <b>Быстрый поиск</b> — грузы и транспорт по всему миру\n📢 <b>Объявления</b> — разместите груз или транспорт за минуту\n💬 <b>Связь</b> — напрямую с владельцем груза\n👥 <b>Группы</b> — объявления сами попадут в вашу Telegram-группу\n\n👇 Используйте меню ниже, чтобы начать.',
    open: '🚀 Открыть приложение',
    menu: { search: '🔍 Быстрый поиск', mine: '📢 Мои объявления', add: '➕ Добавить объявление', settings: '⚙️ Настройки', help: '❓ Помощь' },
    help: '❓ <b>Помощь</b>\n\n• Для поиска груза или транспорта нажмите <b>Быстрый поиск</b>.\n• Чтобы разместить объявление — <b>Добавить объявление</b>.\n• Номера телефонов видны только подписчикам: <b>Меню → Подписки</b>.\n• Сменить язык: /settings',
    helpBtn: '📖 Центр помощи',
    sHint: '🔎 <b>Напишите маршрут</b>, и я найду объявления.\n\nНапример:\n• <code>Бухара Иран</code>\n• <code>Ташкент Москва тент</code>\n• <code>из Самарканда в Гамбург</code>\n\nМожно писать на любом языке.',
    sFound: (n, label) => `🔎 <b>${label}</b>\nНайдено объявлений: ${n}`,
    sLoose: { reverse: '↔️ По этому направлению нет, нашёл <b>в обратном направлении</b>:', from: 'Точного направления нет. Объявления <b>из этого места</b>:', to: 'Точного направления нет. Объявления <b>в это место</b>:', text: 'Найдено по тексту:' },
    sNone: '😕 <b>Подходящих объявлений пока нет.</b>\nПопробуйте написать иначе или разместите своё.',
    sLock: '🔒 Телефоны и контакты открываются по <b>подписке</b>.',
    sOpen: '📱 Смотреть всё в приложении', sSub: '🔓 Оформить подписку', sAdd: '➕ Добавить объявление',
  },
  en: {
    pick: '🌐 <b>Choose your language</b>',
    contactAsk: '🔐 Because of a <b>security system update</b>, please tap the button below to save your phone number.',
    contactBtn: '📱 Share phone number',
    contactOther: 'Please send <b>your own</b> number only.',
    contactTaken: 'This number is linked to another Telegram account. Tap “Help” if you need assistance.',
    registered: '✅ <b>You are registered!</b>',
    home: '🏠 <b>Main menu</b>',
    welcome: '<b>✨ YukLine — your cargo & transport hub</b>\n<i>Cargo. Route. Trust.</i>\n\n🔍 <b>Quick search</b> — cargo and trucks worldwide\n📢 <b>Listings</b> — post cargo or transport in a minute\n💬 <b>Contact</b> — talk directly to the cargo owner\n👥 <b>Groups</b> — listings are posted to your Telegram group automatically\n\n👇 Use the menu below to get started.',
    open: '🚀 Open the app',
    menu: { search: '🔍 Quick search', mine: '📢 My listings', add: '➕ Add listing', settings: '⚙️ Settings', help: '❓ Help' },
    help: '❓ <b>Help</b>\n\n• Tap <b>Quick search</b> to find cargo or trucks.\n• Tap <b>Add listing</b> to post one.\n• Phone numbers are visible to subscribers only: <b>Menu → Subscriptions</b>.\n• Change language: /settings',
    helpBtn: '📖 Help center',
    sHint: '🔎 <b>Type a route</b> and I will find listings.\n\nFor example:\n• <code>Bukhara Iran</code>\n• <code>Tashkent Moscow tent</code>\n• <code>from Samarkand to Hamburg</code>\n\nYou can write in any language.',
    sFound: (n, label) => `🔎 <b>${label}</b>\n${n} listing(s) found:`,
    sLoose: { reverse: '↔️ Nothing on this exact route, here is the <b>reverse direction</b>:', from: 'No exact route. Listings <b>departing from there</b>:', to: 'No exact route. Listings <b>going there</b>:', text: 'Matches by text:' },
    sNone: '😕 <b>No matching listings yet.</b>\nTry different words or post your own listing.',
    sLock: '🔒 Phone numbers and contacts unlock with a <b>subscription</b>.',
    sOpen: '📱 See all in the app', sSub: '🔓 Subscribe', sAdd: '➕ Add listing',
  },
};
const t = (lang) => TEXT[lang] || TEXT.uz;

const AI_TEXT = {
  uz: {
    label: '🤖 AI yordamchi',
    intro: "🤖 <b>Men AI yordamchiman.</b>\n\nMenga erkin yozing:\n• «Toshkentdan Moskvagacha necha km?»\n• «Buxoro Eron tent mashina bormi?»\n• «Samarqanddan Hamburgga yuk e'loni qo'shmoqchiman, 22 t ref»\n• bojxona va hujjatlar bo'yicha savollar\n\nYo'nalishni shunchaki yozsangiz ham e'lonlarni topaman.\n/reset — suhbatni tozalash",
    limit: (n) => `⏳ Bugungi bepul AI limitingiz tugadi (${n} ta xabar). Ertaga yana ishlaydi. Yo'nalish bo'yicha qidiruv cheklovsiz ishlayveradi.`,
    budget: "⏳ AI yordamchining bugungi umumiy bepul limiti tugadi, ertaga qaytib keling. Qidiruv ishlayveradi: yo'nalishni yozing (masalan «Buxoro Eron»).",
    error: "😕 Hozir javob bera olmadim. Birozdan keyin qayta urinib ko'ring.",
    reset: '🧹 Suhbat tozalandi.',
    draft: "📝 <b>E'lon loyihasi</b>", publish: "✅ E'lon qilish", cancel: '✖ Bekor qilish', published: "✅ <b>E'lon joylandi!</b>", cancelled: 'Bekor qilindi.',
    expired: "Loyiha eskirgan. AI dan qayta so'rang.", notReg: "E'lon joylash uchun avval ilovada ro'yxatdan o'ting.", forbidden: "Bu rol bunday e'lon joylay olmaydi.", open: '📱 Ilovada ochish',
  },
  ru: {
    label: '🤖 AI помощник',
    intro: '🤖 <b>Я AI помощник.</b>\n\nПишите свободно:\n• «Сколько км от Ташкента до Москвы?»\n• «Есть тент Бухара Иран?»\n• «Хочу добавить груз из Самарканда в Гамбург, 22 т реф»\n• вопросы по таможне и документам\n\nМожно просто написать маршрут — найду объявления.\n/reset — очистить диалог',
    limit: (n) => `⏳ Ваш бесплатный лимит AI на сегодня исчерпан (${n} сообщений). Завтра снова заработает. Поиск по маршруту работает без ограничений.`,
    budget: '⏳ Общий бесплатный лимит AI на сегодня исчерпан, возвращайтесь завтра. Поиск работает: напишите маршрут (например «Бухара Иран»).',
    error: '😕 Не получилось ответить. Попробуйте чуть позже.',
    reset: '🧹 Диалог очищен.',
    draft: '📝 <b>Черновик объявления</b>', publish: '✅ Опубликовать', cancel: '✖ Отмена', published: '✅ <b>Объявление опубликовано!</b>', cancelled: 'Отменено.',
    expired: 'Черновик устарел. Попросите AI заново.', notReg: 'Чтобы публиковать объявления, сначала зарегистрируйтесь в приложении.', forbidden: 'Эта роль не может публиковать такое объявление.', open: '📱 Открыть в приложении',
  },
  en: {
    label: '🤖 AI assistant',
    intro: '🤖 <b>I am your AI assistant.</b>\n\nWrite freely:\n• “How many km from Tashkent to Moscow?”\n• “Any tent trucks Bukhara Iran?”\n• “I want to post cargo Samarkand to Hamburg, 22 t reefer”\n• customs and documents questions\n\nOr just type a route and I will find listings.\n/reset — clear the chat',
    limit: (n) => `⏳ Your free AI limit for today is used up (${n} messages). It works again tomorrow. Route search stays unlimited.`,
    budget: '⏳ The shared free AI limit for today is used up, please come back tomorrow. Search still works: type a route (e.g. “Bukhara Iran”).',
    error: '😕 I could not answer right now. Please try again shortly.',
    reset: '🧹 Chat cleared.',
    draft: '📝 <b>Listing draft</b>', publish: '✅ Publish', cancel: '✖ Cancel', published: '✅ <b>Listing published!</b>', cancelled: 'Cancelled.',
    expired: 'The draft expired. Ask the AI again.', notReg: 'Please register in the app first to publish listings.', forbidden: 'This role cannot publish such a listing.', open: '📱 Open in app',
  },
};
const at = (lang) => AI_TEXT[lang] || AI_TEXT.uz;
const isAiLabel = (text) => Object.values(AI_TEXT).some((x) => x.label === text);
// Oddiy yo'nalish so'rovi (tez qidiruv, AI xarajatisiz) yoki savol/amal (AI agent)?
const AGENT_INTENT = /[?？؟]|(necha|qancha|km|masofa|narx|qanday|nima|kim\b|qaysi|nega|maslahat|bojxona|hujjat|e'lon\s*(qo'sh|ber|joyla)|joylamoq|qo'shmoq|chiqarmoq|publish|post|how|what|price|cost|distance|why|can you|help|customs|сколько|как|что|почему|цена|стоимость|расстояни|разместить|добавить|помог|хочу|таможн|документ|rahmat|salom|assalom|привет|hello|hi\b|thanks)/iu;
const needsAgent = (text) => text.length > 60 || AGENT_INTENT.test(text);
const isHelpLabel = (text) => Object.values(TEXT).some((x) => x.menu.help === text);

const normPhone = (v) => {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length === 9) return '+998' + d;
  return d.length >= 11 && d.length <= 15 ? '+' + d : null;
};

// opts: { ai(text) -> e'lon|null (qoida tushunmagan xabarlar uchun), defer(promise), distance }
export function createBot(token, webAppUrl, db, opts = {}) {
  const api = (method, body) =>
    fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }).then((r) => r.json()).catch((e) => ({ ok: false, description: String(e) }));

  const notify = (chatId, text, markup) => api('sendMessage', { chat_id: chatId, text, ...(markup && { reply_markup: markup }) });
  const say = (chatId, text, markup) => api('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', ...(markup && { reply_markup: markup }) });

  const origin = webAppUrl ? new URL(webAppUrl).origin : '';
  const appUrl = (go) => `${origin}/?go=${go}`;

  const getUser = (tgId) => db.prepare('SELECT * FROM users WHERE tg_id = ?').get(tgId);
  const fullName = (from) => [from.first_name, from.last_name].filter(Boolean).join(' ');
  const ensureUser = (from) => db.prepare('INSERT OR IGNORE INTO users (tg_id, name, lang) VALUES (?, ?, NULL)').run(from.id, fullName(from));
  const setLang = (from, lang) => {
    ensureUser(from);
    db.prepare('UPDATE users SET lang = ? WHERE tg_id = ?').run(lang, from.id);
  };

  const langKeyboard = () => {
    const rows = [];
    for (let i = 0; i < LANGS.length; i += 2) rows.push(LANGS.slice(i, i + 2).map(([, label]) => ({ text: label })));
    return { keyboard: rows, resize_keyboard: true, one_time_keyboard: true, input_field_placeholder: 'Til / Язык / Language' };
  };
  const askLang = (chatId, lang) => say(chatId, t(lang).pick, langKeyboard());

  const askContact = (chatId, lang) => say(chatId, t(lang).contactAsk, {
    keyboard: [[{ text: t(lang).contactBtn, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true,
  });

  // Admin: bazadagi belgi yoki ADMIN_TG_IDS ro'yxati
  const isAdminTg = (tgId) => (opts.adminIds || []).includes(tgId) || !!db.prepare('SELECT 1 FROM users WHERE tg_id = ? AND is_admin = 1').get(tgId);

  // Doimiy asosiy menyu: har bir tugma ilovaning kerakli bo'limini ochadi (adminlarga qo'shimcha "Admin panel" tugmasi)
  const mainMenu = (lang, admin = false) => {
    const m = t(lang).menu;
    const web = (label, go) => (origin ? { text: label, web_app: { url: appUrl(go) } } : { text: label });
    return {
      keyboard: [[web(m.search, 'search')], [web(m.mine, 'mine'), web(m.add, 'new')], [{ text: at(lang).label }, { text: m.help }], [web(m.settings, 'settings')],
        ...(admin && origin ? [[{ text: '🛠 Admin panel', web_app: { url: appUrl('admin') } }]] : [])],
      resize_keyboard: true, is_persistent: true,
    };
  };

  async function sendHome(chatId, lang, firstTime) {
    await say(chatId, firstTime ? t(lang).registered : t(lang).home, mainMenu(lang, isAdminTg(chatId)));
    const markup = origin ? { inline_keyboard: [[{ text: t(lang).open, web_app: { url: appUrl('home') } }]] } : undefined;
    if (origin) {
      const photo = await api('sendPhoto', { chat_id: chatId, photo: `${origin}/banner.png`, caption: t(lang).welcome, parse_mode: 'HTML', reply_markup: markup });
      if (photo.ok) return;
    }
    return say(chatId, t(lang).welcome, markup);
  }

  // Til tanlangandan keyin: telefon yo'q bo'lsa so'raymiz, bo'lsa menyuga o'tamiz
  async function afterLang(chatId, from, lang) {
    const u = getUser(from.id);
    return u?.phone ? sendHome(chatId, lang, false) : askContact(chatId, lang);
  }

  async function handleContact(m) {
    const lang = getUser(m.from.id)?.lang || 'uz';
    if (m.contact.user_id !== m.from.id) return say(m.chat.id, t(lang).contactOther);
    const phone = normPhone(m.contact.phone_number);
    if (!phone) return say(m.chat.id, t(lang).contactOther);
    ensureUser(m.from);
    const me = getUser(m.from.id);
    const other = db.prepare('SELECT * FROM users WHERE phone = ? AND id != ?').get(phone, me.id);
    if (other) {
      // Shu raqam bilan veb orqali ro'yxatdan o'tgan akkaunt bor va unga Telegram hali ulanmagan: ulaymiz
      if (other.tg_id || me.onboarded) return say(m.chat.id, t(lang).contactTaken);
      db.prepare('DELETE FROM users WHERE id = ?').run(me.id);
      db.prepare('UPDATE users SET tg_id = ?, lang = COALESCE(lang, ?), referred_by = COALESCE(referred_by, ?) WHERE id = ?').run(m.from.id, me.lang, me.referred_by, other.id);
    } else {
      db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone, me.id);
    }
    return sendHome(m.chat.id, lang, true);
  }

  async function handle(update) {
    if (update.callback_query) return handleCallback(update.callback_query);
    if (update.my_chat_member) return handleMyChat(update.my_chat_member);
    if (update.edited_message?.chat && update.edited_message.chat.type !== 'private') return handleGroup(update.edited_message, true); // tuzatilgan xabar e'lonni yangilaydi
    const m = update.message;
    if (!m) return;
    if (m.chat.type !== 'private') return handleGroup(m);
    if (m.contact) return handleContact(m);
    if (!m.text) return;
    const lang = getUser(m.from.id)?.lang || 'uz';
    if (m.text.startsWith('/start')) {
      const code = m.text.split(/\s+/)[1];
      ensureUser(m.from);
      if (code) { // taklif havolasi: ?start=KOD
        const ref = db.prepare('SELECT id FROM users WHERE referral_code = ?').get(code.toUpperCase().slice(0, 12));
        if (ref) db.prepare('UPDATE users SET referred_by = ? WHERE tg_id = ? AND referred_by IS NULL AND id != ?').run(ref.id, m.from.id, ref.id);
      }
      const u = getUser(m.from.id);
      if (!u.lang) return askLang(m.chat.id, lang);
      return afterLang(m.chat.id, m.from, u.lang);
    }
    if (m.text.startsWith('/admin')) return claimAdmin(m);
    if (m.text.startsWith('/settings')) return askLang(m.chat.id, lang);
    const picked = LANGS.find(([, label]) => label === m.text);
    if (picked) {
      setLang(m.from, picked[0]);
      return afterLang(m.chat.id, m.from, picked[0]);
    }
    if (m.text === '/ai' || m.text.startsWith('/ai ') || isAiLabel(m.text)) return say(m.chat.id, at(lang).intro);
    if (m.text.startsWith('/reset')) { clearMemory(db, m.from.id); return say(m.chat.id, at(lang).reset); }
    if (!m.text.startsWith('/') && !isHelpLabel(m.text)) {
      if (!getUser(m.from.id)?.lang) return askLang(m.chat.id, lang);
      return opts.agent && needsAgent(m.text) ? agentChat(m, lang) : searchByText(m, lang);
    }
    if (isHelpLabel(m.text) || m.text.startsWith('/help')) {
      return say(m.chat.id, t(lang).help, origin ? { inline_keyboard: [[{ text: t(lang).helpBtn, web_app: { url: appUrl('faq') } }]] } : undefined);
    }
  }

  // ---- Botga yozilgan matn bo'yicha e'lon qidirish (qoida + sun'iy intellekt) ----
  const searchLog = new Map(); // foydalanuvchi bo'yicha so'nggi so'rovlar (suiiste'molga qarshi)
  let aiQHour = [];
  function searchAllowed(uid, ai) {
    const now = Date.now();
    const mine = (searchLog.get(uid) || []).filter((x) => now - x < 60000);
    if (mine.length >= 12) return { ok: false };
    mine.push(now); searchLog.set(uid, mine);
    aiQHour = aiQHour.filter((x) => now - x < 3600000);
    const useAi = ai && aiQHour.length < 300 && mine.length <= 6;
    if (useAi) aiQHour.push(now);
    return { ok: true, useAi };
  }
  async function searchByText(m, lang) {
    const L = t(lang);
    const gate = searchAllowed(m.from.id, !!opts.aiQuery);
    if (!gate.ok) return;
    api('sendChatAction', { chat_id: m.chat.id, action: 'typing' });
    let q = parseQuery(m.text);
    // Qoida joy topa olmasa yoki faqat bitta so'z bo'lsa (boshqa til, imlo xatosi): sun'iy intellekt
    if ((!q.found || (q.found === 1 && q.rest.length)) && gate.useAi) { // joy topilmadi yoki bittasi topilib, boshqa so'z tushunilmadi
      const a = await opts.aiQuery(m.text);
      if (a && (a.from || a.to)) {
        const f = placeFromText(a.from), to = placeFromText(a.to);
        q = { ...q, from: f && to ? f : null, to: f && to ? to : null, any: f && to ? null : f || to, kind: q.kind || a.kind, truck: q.truck || a.truck_type };
      }
    }
    if (!q.found && !q.from && !q.to && !q.any && !q.rest.length && !q.truck) return say(m.chat.id, L.sHint);
    const res = searchListings(db, q);
    if (!res.items.length && !q.found && !q.from && !q.to && !q.any) return say(m.chat.id, L.sHint); // joy topilmadi va matn bo'yicha ham yo'q: qanday yozishni o'rgatamiz
    return sendResults(m.chat.id, lang, q, res, getUser(m.from.id));
  }

  const isSubscribed = (user) => !!(user && db.prepare("SELECT 1 FROM subscriptions WHERE user_id = ? AND status = 'active' AND ends_at > ?").get(user.id, new Date().toISOString()));

  // Topilgan e'lonlar kartalari (qidiruv va AI agent uchun umumiy)
  async function sendResults(chatId, lang, q, { items, mode }, user) {
    const L = t(lang);
    const label = esc(q.from && q.to ? `${placeLabel(q.from)} → ${placeLabel(q.to)}` : q.from || q.to || q.any ? placeLabel(q.from || q.to || q.any) : String(q.text || '').slice(0, 40));
    const subscribed = isSubscribed(user);
    const qs = new URLSearchParams({ go: 'search', ...(q.from && { from: q.from.name }), ...(q.to && { to: q.to.name }), ...(!q.from && !q.to && q.any && { from: q.any.name }), ...(q.kind && { kind: q.kind }), ...(q.truck && { truck: q.truck }) });
    if (!items.length) {
      const kb = origin ? { inline_keyboard: [[{ text: L.sAdd, web_app: { url: appUrl('new') } }, { text: L.sOpen, web_app: { url: `${origin}/?${qs}` } }]] } : undefined;
      return say(chatId, `${L.sNone}`, kb);
    }
    const loose = L.sLoose[mode] ? `${L.sLoose[mode]}\n\n` : '';
    const body = items.map((l, i) => formatItem(l, i, subscribed)).join('\n\n');
    let text = `${L.sFound(items.length, label)}\n\n${loose}${body}${subscribed ? '' : `\n\n${L.sLock}`}`;
    if (text.length > 3900) text = text.slice(0, 3900) + '…';
    const rows = [];
    if (origin) {
      for (let i = 0; i < items.length; i += 3) rows.push(items.slice(i, i + 3).map((l, j) => ({ text: `${i + j + 1} ›`, web_app: { url: `${origin}/?go=listing&id=${l.id}` } })));
      rows.push([{ text: L.sOpen, web_app: { url: `${origin}/?${qs}` } }]);
      if (!subscribed) rows.push([{ text: L.sSub, web_app: { url: appUrl('subs') } }]);
    }
    return say(chatId, text, rows.length ? { inline_keyboard: rows } : undefined);
  }

  // ---- AI agent bilan suhbat ----
  async function agentChat(m, lang) {
    const L = at(lang);
    const user = getUser(m.from.id);
    const subscribed = isSubscribed(user);
    const limit = isAdminTg(m.from.id) ? null : subscribed ? 100 : 25; // kunlik bepul xabarlar (adminga cheklov yo'q)
    const quota = takeQuota(db, m.from.id, limit);
    if (!quota.ok) return say(m.chat.id, L.limit(quota.limit));
    api('sendChatAction', { chat_id: m.chat.id, action: 'typing' });
    let res;
    try { res = await opts.agent({ tgId: m.from.id, user, lang, text: m.text, subscribed }); }
    catch (e) {
      if (e?.code === 'BUDGET') { await say(m.chat.id, L.budget); return searchByText(m, lang); } // AI limiti tugadi: oddiy qidiruv ishlayveradi
      console.error('agent failed', String(e).slice(0, 200));
      return say(m.chat.id, L.error);
    }
    if (res.reply) await say(m.chat.id, toHtml(res.reply));
    if (res.search?.items.length) await sendResults(m.chat.id, lang, res.search.q, res.search, user);
    if (res.draft) await sendDraft(m.chat.id, lang, res.draft);
  }

  // E'lon loyihasi: foydalanuvchi tugmani bossagina joylanadi
  async function sendDraft(chatId, lang, d) {
    const L = at(lang);
    const body = [`${d.kind === 'cargo' ? '📦' : '🚚'} <b>${esc(d.from_city)} → ${esc(d.to_city)}</b> <i>(${esc(d.from_country)} → ${esc(d.to_country)})</i>`,
      [d.weight && `${d.weight} t`, d.truck_type, d.price && `${Number(d.price).toLocaleString('ru')} so'm`].filter(Boolean).join(' · ')].filter(Boolean).join('\n');
    return say(chatId, `${L.draft}\n\n${body}`, { inline_keyboard: [[{ text: L.publish, callback_data: `pub:${d.id}` }, { text: L.cancel, callback_data: `drf:${d.id}` }]] });
  }

  async function handleCallback(cb) {
    const [action, id] = String(cb.data || '').split(':');
    if (!['pub', 'drf'].includes(action) || !cb.message) return api('answerCallbackQuery', { callback_query_id: cb.id });
    const lang = getUser(cb.from.id)?.lang || 'uz', L = at(lang);
    const chatId = cb.message.chat.id, msgId = cb.message.message_id;
    const finish = (text, kb) => api('editMessageText', { chat_id: chatId, message_id: msgId, text, parse_mode: 'HTML', ...(kb && { reply_markup: kb }) });
    const row = db.prepare('SELECT * FROM ai_drafts WHERE id = ? AND tg_id = ?').get(id, cb.from.id);
    if (!row || row.at < new Date(Date.now() - 3600000).toISOString()) { await api('answerCallbackQuery', { callback_query_id: cb.id }); return finish(L.expired); }
    if (action === 'drf') { db.prepare('DELETE FROM ai_drafts WHERE id = ?').run(id); await api('answerCallbackQuery', { callback_query_id: cb.id }); return finish(L.cancelled); }
    const user = getUser(cb.from.id), d = JSON.parse(row.data);
    if (!user?.onboarded) return api('answerCallbackQuery', { callback_query_id: cb.id, text: L.notReg, show_alert: true });
    if ((d.kind === 'cargo' && user.role === 'carrier') || (d.kind === 'transport' && user.role === 'shipper')) return api('answerCallbackQuery', { callback_query_id: cb.id, text: L.forbidden, show_alert: true });
    db.prepare('DELETE FROM ai_drafts WHERE id = ?').run(id); // ikki marta bosilsa takror e'lon bo'lmasin
    const r = db.prepare(`INSERT INTO listings (kind, owner_id, from_city, from_country, to_city, to_country, weight, truck_type, price) VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(d.kind, user.id, d.from_city, d.from_country, d.to_city, d.to_country, d.weight, d.truck_type, d.price);
    await api('answerCallbackQuery', { callback_query_id: cb.id });
    const listingId = r.lastInsertRowid;
    if (opts.distance !== false) { const job = computeDistance(db, listingId).catch(() => {}); if (opts.defer) opts.defer(job); else await job; }
    // ulangan guruhlarga avtomatik yuborish (ilovadagi e'lon bilan bir xil)
    const row2 = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId);
    const markup = opts.botUsername ? { inline_keyboard: [[{ text: 'Ilovada ochish', url: `https://t.me/${opts.botUsername}` }]] } : undefined;
    for (const g of db.prepare('SELECT chat_id FROM groups WHERE owner_id = ? AND autopost = 1').all(user.id)) await notify(g.chat_id, groupPostText(row2), markup);
    return finish(`${L.published}\n${d.kind === 'cargo' ? '📦' : '🚚'} ${esc(d.from_city)} → ${esc(d.to_city)}`, origin ? { inline_keyboard: [[{ text: L.open, web_app: { url: `${origin}/?go=listing&id=${listingId}` } }]] } : undefined);
  }

  // Birinchi adminni belgilash: /admin KOD (kod Worker sirri sifatida beriladi; admin tayinlangach ishlamaydi)
  async function claimAdmin(m) {
    const code = m.text.trim().split(/\s+/)[1];
    const lang = getUser(m.from.id)?.lang || 'uz';
    if (!code && isAdminTg(m.from.id)) return say(m.chat.id, '🛠 <b>Admin menyu yoqildi.</b>\nPastdagi «Admin panel» tugmasi mini ilovani boshqaruv bo\'limida ochadi.', mainMenu(lang, true));
    api('deleteMessage', { chat_id: m.chat.id, message_id: m.message_id }); // kod chatda qolmasin
    const secret = opts.adminClaim;
    const ok = secret && code && code.length === secret.length && [...code].every((ch, i) => ch === secret[i]);
    if (!ok) return;
    if (db.prepare('SELECT 1 FROM users WHERE is_admin = 1').get()) return say(m.chat.id, 'Admin allaqachon tayinlangan.');
    ensureUser(m.from);
    db.prepare('UPDATE users SET is_admin = 1 WHERE tg_id = ?').run(m.from.id);
    return say(m.chat.id, "✅ <b>Siz administratorsiz.</b>\nPastdagi menyudan <b>🛠 Admin panel</b> tugmasini bosing.", mainMenu(lang, true));
  }

  // Guruhda: /connect KOD — guruhni foydalanuvchi akkauntiga ulaydi (faqat guruh admini)
  async function handleGroup(m, edited = false) {
    const body = m.text || m.caption;
    if (!body) return;
    const [cmd, code] = body.trim().split(/\s+/);
    if (cmd.split('@')[0] !== '/connect') return ingest(m, body, edited);
    const reply = (text) => api('sendMessage', { chat_id: m.chat.id, text, reply_to_message_id: m.message_id });
    if (!code) return reply("Ilovadagi Menyu → Guruhlar bo'limidan kod oling va yuboring: /connect KOD");
    const row = db.prepare('SELECT * FROM group_codes WHERE code = ?').get(code.toUpperCase());
    if (!row || row.expires_at < new Date().toISOString()) return reply("Kod noto'g'ri yoki muddati tugagan. Ilovadan yangi kod oling.");
    const member = await api('getChatMember', { chat_id: m.chat.id, user_id: m.from.id });
    if (!member.ok || !['creator', 'administrator'].includes(member.result?.status)) return reply('Guruhni faqat uning administratori ulay oladi.');
    db.prepare('INSERT INTO groups (chat_id, title, owner_id) VALUES (?,?,?) ON CONFLICT(chat_id) DO UPDATE SET title = excluded.title, owner_id = excluded.owner_id')
      .run(m.chat.id, m.chat.title || null, row.user_id);
    db.prepare('DELETE FROM group_codes WHERE code = ?').run(row.code);
    return reply("✅ Guruh ulandi. Endi yangi e'lonlaringiz shu guruhga avtomatik yuboriladi.");
  }

  // Ulangan guruhga tashlangan yuk/transport xabarini ilovadagi e'lonlarga saqlaydi
  // Ulangan guruhga tashlangan xabarni e'lon(lar)ga aylantiradi: qoidalar -> (kerak bo'lsa) AI -> birlashtirish -> takrorlarni tekshirish -> saqlash.
  // opts.force: admin qo'lda import qilganda (guruh rejimi/belgi shart emas, AI ruxsat)
  const MAX_PER_MESSAGE = 12;
  const weakItem = (x) => x.weight == null || x.truck_type == null || x.contact == null || x.from_country === '—' || x.to_country === '—' || x.from_city === '—' || x.to_city === '—';
  function logIngest(m, body, reason, saved = 0) {
    try {
      db.prepare('INSERT INTO ingest_log (at, chat_id, message_id, title, from_id, author, username, text, reason, saved) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(new Date().toISOString(), m.chat.id, m.message_id, m.chat.title || null, m.from?.id ?? null, m.from ? fullName(m.from) : null, m.from?.username || null, String(body).slice(0, 600), reason, saved);
      db.prepare('DELETE FROM ingest_log WHERE id <= (SELECT MAX(id) FROM ingest_log) - 300').run(); // eng so'nggi 300 ta
    } catch (e) { console.error('ingest log', String(e).slice(0, 120)); }
  }
  // Qoida va AI natijalarini bitta ro'yxatga birlashtiradi (AI ko'proq e'lon topgan bo'lsa, AI'ni afzal ko'radi)
  function combine(rule, ai, body, shared) {
    if (!ai.length) return rule;
    const withText = (x, i) => ({ ...x, contact: x.contact ?? shared ?? null, text: (x.text || body).slice(0, 500), part: i });
    if (!rule.length) return ai.map(withText);
    if (ai.length > rule.length) return ai.map(withText);
    if (ai.length === rule.length) return rule.map((r, i) => ({ ...mergeParsed(r, ai[i]), text: r.text, part: i }));
    return rule;
  }

  async function ingest(m, body, edited = false, force = false) {
    const isAnon = m.from?.username === 'GroupAnonymousBot';
    if (!m.from || (m.from.is_bot && !isAnon)) return; // botlarning (shu jumladan o'z) xabarlari e'lon emas
    const g = db.prepare('SELECT * FROM groups WHERE chat_id = ? AND ingest = 1').get(m.chat.id);
    if (!g) { opts.onSkip?.(m.chat.id, body, 'group-not-connected'); return; }
    expireGroupListings(db); // eskirgan guruh e'lonlarini yopish (10 daqiqada bir marta)
    const tag = hashtagKind(body) || (force ? 'any' : null);
    const candidate = !!tag || looksLikeListing(body);
    const log = (reason, saved = 0) => { if (candidate || saved) logIngest(m, body, reason, saved); }; // oddiy suhbat jurnalga yozilmaydi (maxfiylik)
    if (g.mode === 'hashtag' && !tag) { log('no-hashtag'); return; }

    let items = parseMessage(body, { explicit: !!tag });
    const routes = countRouteLines(body);
    const complex = routes >= 2 && items.length < routes;                // ro'yxat, lekin qoida hammasini ololmadi
    const wantAi = tag ? (!items.length || items.some(weakItem) || complex) : ((!items.length && looksLikeListing(body)) || complex);
    let ai = [];
    if (opts.ai && wantAi) {
      if (aiAllowed(m.chat.id, !!tag)) ai = [].concat(await opts.ai(body, { explicit: !!tag }) || []);
      else log('ai-limit');
    }
    const shared = extractFields(body).contact;
    items = combine(items, ai, body, shared).slice(0, MAX_PER_MESSAGE);
    const how = ai.length ? (items.some((x) => x.part != null) ? 'rule+ai' : 'ai') : 'rule';

    if (!items.length && tag) { // # belgisi bor, lekin yo'nalish topilmadi: baribir saqlaymiz (matn e'londa turadi), tuzatish so'raymiz
      const f = extractFields(body);
      items = [{ kind: f.kind, from_city: '—', from_country: '—', to_city: '—', to_country: '—', weight: f.weight, truck_type: f.truck_type, price: f.price, contact: f.contact, text: body.slice(0, 500), part: 0 }];
      if (!edited) await hint(m);
    }
    if (!items.length) { log(ai.length === 0 && opts.ai && wantAi ? 'ai-rejected' : 'not-listing'); return; }

    const poster = isAnon ? null : db.prepare('SELECT id FROM users WHERE tg_id = ?').get(m.from.id);
    const author = isAnon ? (m.sender_chat?.title || m.chat.title) : fullName(m.from);
    const fallbackContact = m.from.username && !isAnon ? `@${m.from.username}` : null;
    if (edited) db.prepare('DELETE FROM listings WHERE source_chat = ? AND source_msg = ?').run(m.chat.id, m.message_id); // tuzatilgan xabar: eskilari qayta yoziladi
    let saved = 0, dup = 0;
    const ids = [];
    for (const [i, it] of items.entries()) {
      const kind = tag === 'cargo' || tag === 'transport' ? tag : it.kind;
      const contact = it.contact || fallbackContact;
      // Takrorlar: bir xil yo'nalish/yuk/aloqa 48 soat ichida (bir nechta guruhga yoki qayta yozilgan) bir marta saqlanadi
      const same = db.prepare(`SELECT 1 FROM listings WHERE source = 'group' AND kind = ? AND from_city = ? AND to_city = ? AND COALESCE(weight, 0) = COALESCE(?, 0)
        AND COALESCE(truck_type, '') = COALESCE(?, '') AND COALESCE(contact, '') = COALESCE(?, '') AND created_at > datetime('now', '-48 hours')
        AND (? = 0 OR description = ?) LIMIT 1`)   // yo'nalishsiz e'lonlar matni bo'yicha solishtiriladi
        .get(kind, it.from_city, it.to_city, it.weight, it.truck_type, contact, it.from_city === '—' && it.to_city === '—' ? 1 : 0, (it.text || body).slice(0, 1000));
      if (same) { dup++; continue; }
      const r = db.prepare(`INSERT OR IGNORE INTO listings (kind, owner_id, from_city, from_country, to_city, to_country, weight, truck_type, price, description,
          source, source_chat, source_msg, source_part, source_title, author, contact) VALUES (?,?,?,?,?,?,?,?,?,?,'group',?,?,?,?,?,?)`)
        .run(kind, poster?.id || g.owner_id, it.from_city, it.from_country, it.to_city, it.to_country, it.weight, it.truck_type, it.price, (it.text || body).slice(0, 1000),
          m.chat.id, m.message_id, i, m.chat.title || null, author || null, contact);
      if (r.changes) { saved++; ids.push(r.lastInsertRowid); }
    }
    // shu xabar avval qayta ishlanganmi (Telegram qayta yuborishi)? Unda jurnal va reaksiya takrorlanmaydi
    const seenBefore = !saved && !edited && (db.prepare('SELECT 1 FROM listings WHERE source_chat = ? AND source_msg = ?').get(m.chat.id, m.message_id)
      || db.prepare("SELECT 1 FROM ingest_log WHERE chat_id = ? AND message_id = ? AND reason = 'duplicate'").get(m.chat.id, m.message_id));
    if (seenBefore) return;
    log(saved ? `saved-${how}${items.length > 1 ? `-x${items.length}` : ''}` : dup ? 'duplicate' : 'saved-none', saved);
    opts.onSkip?.(m.chat.id, body, saved ? `saved-${how}` : 'duplicate');
    if (!saved && !dup) return;
    if (!edited) await api('setMessageReaction', { chat_id: m.chat.id, message_id: m.message_id, reaction: [{ type: 'emoji', emoji: '👍' }] });
    if (opts.distance !== false) {
      for (const id of ids) { const job = computeDistance(db, id).catch(() => {}); if (opts.defer) opts.defer(job); else await job; }
    }
  }

  // Admin jurnaldan o'tkazib yuborilgan xabarni qo'lda e'longa aylantiradi (AI ruxsat, shartlarsiz)
  async function reingest(logId) {
    const row = db.prepare('SELECT * FROM ingest_log WHERE id = ?').get(logId);
    if (!row) return { ok: false, error: 'Topilmadi' };
    const before = db.prepare("SELECT COUNT(*) AS n FROM listings WHERE source_chat = ? AND source_msg = ?").get(row.chat_id, row.message_id).n;
    await ingest({ chat: { id: row.chat_id, title: row.title, type: 'supergroup' }, message_id: row.message_id, from: { id: row.from_id || 1, first_name: row.author || 'admin', username: row.username || undefined } }, row.text, before > 0, true);
    const after = db.prepare("SELECT COUNT(*) AS n FROM listings WHERE source_chat = ? AND source_msg = ?").get(row.chat_id, row.message_id).n;
    if (after) db.prepare("UPDATE ingest_log SET saved = ?, reason = 'saved-manual' WHERE id = ?").run(after, logId);
    return { ok: true, saved: after };
  }

  // Tushunilmagan # xabarga javob: namuna ko'rsatadi (bir foydalanuvchiga 10 daqiqada bir marta)
  const hinted = new Map();
  async function hint(m) {
    const now = Date.now(), k = `${m.chat.id}:${m.from.id}`;
    if (now - (hinted.get(k) || 0) < 600000) return;
    hinted.set(k, now);
    await api('sendMessage', {
      chat_id: m.chat.id, reply_to_message_id: m.message_id, parse_mode: 'HTML',
      text: `✅ E'lon saqlandi, lekin <b>yo'nalishni aniqlay olmadim</b>. Xabaringizni tahrirlab (✏️) quyidagicha yozing, e'lon o'zi yangilanadi:\n\n<code>${TEMPLATE}</code>`,
    });
  }

  // Sun'iy intellektdan ortiqcha foydalanmaslik: har guruhga daqiqada 15 ta, jami soatiga 200 ta
  const aiLog = new Map();
  let aiHour = [];
  function aiAllowed(chatId, tagged = false) {
    const now = Date.now();
    const mine = (aiLog.get(chatId) || []).filter((x) => now - x < 60000);
    aiHour = aiHour.filter((x) => now - x < 3600000);
    if (mine.length >= (tagged ? 30 : 15) || aiHour.length >= (tagged ? 400 : 200)) return false;
    mine.push(now); aiHour.push(now); aiLog.set(chatId, mine);
    return true;
  }

  // Bot guruhga qo'shilsa (yoki admin qilinsa) guruh qo'shgan foydalanuvchi akkauntiga o'zi ulanadi
  async function handleMyChat(ev) {
    if (!['group', 'supergroup'].includes(ev.chat.type)) return;
    const now = ev.new_chat_member?.status, was = ev.old_chat_member?.status;
    const say = (text) => api('sendMessage', { chat_id: ev.chat.id, text, parse_mode: 'HTML' });
    if (['left', 'kicked'].includes(now)) { db.prepare('DELETE FROM groups WHERE chat_id = ?').run(ev.chat.id); return; }
    if (!['member', 'administrator'].includes(now)) return;
    const owner = db.prepare('SELECT id FROM users WHERE tg_id = ?').get(ev.from.id);
    const existing = db.prepare('SELECT 1 FROM groups WHERE chat_id = ?').get(ev.chat.id);
    if (!existing) {
      if (!owner) return say("Guruhni ulash uchun avval botda ro'yxatdan o'ting (/start), so'ng ilovadagi <b>Menyu → Guruhlar</b> bo'limidan kod olib, shu yerda <b>/connect KOD</b> yozing.");
      db.prepare('INSERT INTO groups (chat_id, title, owner_id) VALUES (?,?,?)').run(ev.chat.id, ev.chat.title || null, owner.id);
    }
    if (now === 'administrator') {
      if (existing && was === 'administrator') return;
      return say("✅ <b>Guruh ulandi.</b>\nEndi guruhga tashlangan yuk va transport xabarlari avtomatik <b>e'lonlarga</b> saqlanadi, ilovadagi e'lonlaringiz esa shu guruhga yuboriladi.");
    }
    if (now === 'member' && was !== 'member') return say("👋 Men guruhdagi yuklarni o'qiy olishim uchun meni <b>administrator</b> qiling.");
  }

  async function setup() {
    const me = await api('getMe', {});
    if (!me.ok) { console.error('Bot token noto‘g‘ri yoki Telegramga ulanib bo‘lmadi:', me.description); return null; }
    await api('setMyCommands', { commands: [{ command: 'start', description: 'Botni qayta ishga tushirish' }, { command: 'settings', description: 'Til va sozlamalar' }, { command: 'help', description: 'Yordam' }] });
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
      const r = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'edited_message', 'my_chat_member', 'callback_query'] });
      if (!r.ok) { await new Promise((s) => setTimeout(s, 5000)); continue; }
      for (const u of r.result) { offset = u.update_id + 1; Promise.resolve().then(() => handle(u)).catch(console.error); }
    }
  }
  // CSV kabi matnli faylni hujjat sifatida yuboradi
  async function sendDocument(chatId, filename, text) {
    const fd = new FormData();
    fd.append('chat_id', String(chatId));
    fd.append('document', new Blob([text], { type: 'text/csv' }), filename);
    return fetch(`https://api.telegram.org/bot${token}/sendDocument`, { method: 'POST', body: fd }).then((r) => r.json()).catch((e) => ({ ok: false, description: String(e) }));
  }
  return { start, setup, notify, api, sendDocument, reingest, handleUpdate: handle, template: TEMPLATE };
}
