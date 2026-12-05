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
import { computeDistance, geocode } from './geo.js';
import { parseQuery, placeFromText, searchListings, formatItem, esc, placeLabel } from './search.js';
import { takeQuota, clearMemory, toHtml } from './agent.js';
import { groupPostText } from './format.js';
import { dbKind, kindOf } from './kinds.js';
import { formatCard, fmtPrice, fmtWeight, maskContacts, whenLines } from './search.js';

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

// Tezkor qidiruv oqimi (bot ichida): bo'lim tanlash -> yo'nalish yozish -> kartochkalar -> Batafsil
const FLOW = {
  uz: {
    choose: "Kerakli qidiruv bo'limini tanlang",
    sec: { cargo: '📦 Yuk topish', transport: '🚚 Moshina topish', trailer: '🚛 Prisep topish' },
    truck: '🚙 Avto turini o\'zgartirish', back: '⬅️ Orqaga', app: '📱 Ilovada ochish',
    hint: { cargo: "📦 <b>Yuk topish.</b> Yo'nalishni yozing, masalan: <code>Uzb Eron</code>", transport: "🚚 <b>Moshina topish.</b> Yo'nalishni yozing, masalan: <code>Toshkent Moskva</code>", trailer: "🚛 <b>Prisep topish.</b> Qayerdagi prisepni qidiryapsiz? Masalan: <code>Toshkent</code>" },
    found: (total, today) => `🔎 <b>${total} ta e'lon topildi</b>, ${today} tasi bugungi`,
    loose: { reverse: "↔️ Aynan shu yo'nalishda yo'q, <b>teskari yo'nalish</b>:", from: "Aynan shu yo'nalish yo'q. <b>Shu joydan</b> chiqadiganlar:", to: "Aynan shu yo'nalish yo'q. <b>Shu joyga</b> boradiganlar:", text: 'Matn bo\'yicha topilganlar:' },
    more: (a, total) => `Ko'proq ko'rsatish (${a} - ${total})`,
    detail: 'Batafsil', phone: '📞 Telefon raqam', goto: '↗️ Xabarga o\'tish', stale: '🚩 E\'lon eskirgan', up: '⬅️ Orqaga',
    none: "😕 Hech narsa topilmadi. Boshqacha yozing yoki o'zingiz e'lon joylang.", lock: "🔒 Telefon raqam <b>obuna</b> bilan ochiladi.", subBtn: "🔓 Obuna bo'lish",
    thanks: "🙏 Rahmat! E'lon tekshiriladi.", closed: "✅ Rahmat, e'lon eskirgan deb belgilandi va yopildi.", gone: "Bu e'lon endi mavjud emas.",
    pickTruck: 'Mashina turini tanlang:', truckSet: (n) => `🚙 Mashina turi: <b>${n}</b>`, truckAll: '🔁 Barchasi', truckReset: "🚙 Mashina turi tozalandi.", noContact: "Aloqa ma'lumoti ko'rsatilmagan.",
    home: '🏠 Asosiy menyu',
  },
  ru: {
    choose: 'Выберите нужный раздел поиска',
    sec: { cargo: '📦 Найти груз', transport: '🚚 Найти машину', trailer: '🚛 Найти прицеп' },
    truck: '🚙 Изменить тип авто', back: '⬅️ Назад', app: '📱 Открыть в приложении',
    hint: { cargo: '📦 <b>Поиск груза.</b> Напишите маршрут, например: <code>Узб Иран</code>', transport: '🚚 <b>Поиск машины.</b> Напишите маршрут, например: <code>Ташкент Москва</code>', trailer: '🚛 <b>Поиск прицепа.</b> Где ищете прицеп? Например: <code>Ташкент</code>' },
    found: (total, today) => `🔎 <b>Найдено объявлений: ${total}</b>, сегодняшних: ${today}`,
    loose: { reverse: '↔️ По этому направлению нет, <b>обратное направление</b>:', from: 'Точного направления нет. <b>Из этого места</b>:', to: 'Точного направления нет. <b>В это место</b>:', text: 'Найдено по тексту:' },
    more: (a, total) => `Показать ещё (${a} - ${total})`,
    detail: 'Подробнее', phone: '📞 Номер телефона', goto: '↗️ Перейти к сообщению', stale: '🚩 Объявление устарело', up: '⬅️ Назад',
    none: '😕 Ничего не найдено. Напишите иначе или разместите своё объявление.', lock: '🔒 Номер телефона открывается по <b>подписке</b>.', subBtn: '🔓 Оформить подписку',
    thanks: '🙏 Спасибо! Объявление проверят.', closed: '✅ Спасибо, объявление отмечено устаревшим и закрыто.', gone: 'Этого объявления больше нет.',
    pickTruck: 'Выберите тип машины:', truckSet: (n) => `🚙 Тип машины: <b>${n}</b>`, truckAll: '🔁 Все', truckReset: '🚙 Тип машины сброшен.', noContact: 'Контакт не указан.',
    home: '🏠 Главное меню',
  },
  en: {
    choose: 'Choose a search section',
    sec: { cargo: '📦 Find cargo', transport: '🚚 Find a truck', trailer: '🚛 Find a trailer' },
    truck: '🚙 Change truck type', back: '⬅️ Back', app: '📱 Open in app',
    hint: { cargo: '📦 <b>Find cargo.</b> Type a route, e.g.: <code>Uzb Iran</code>', transport: '🚚 <b>Find a truck.</b> Type a route, e.g.: <code>Tashkent Moscow</code>', trailer: '🚛 <b>Find a trailer.</b> Where is the trailer? E.g.: <code>Tashkent</code>' },
    found: (total, today) => `🔎 <b>${total} listing(s) found</b>, ${today} from today`,
    loose: { reverse: '↔️ Nothing on this exact route, <b>reverse direction</b>:', from: 'No exact route. <b>Departing from there</b>:', to: 'No exact route. <b>Going there</b>:', text: 'Matches by text:' },
    more: (a, total) => `Show more (${a} - ${total})`,
    detail: 'Details', phone: '📞 Phone number', goto: '↗️ Go to message', stale: '🚩 Listing is outdated', up: '⬅️ Back',
    none: '😕 Nothing found. Try different words or post your own listing.', lock: '🔒 The phone number unlocks with a <b>subscription</b>.', subBtn: '🔓 Subscribe',
    thanks: '🙏 Thanks! The listing will be checked.', closed: '✅ Thanks, the listing was marked outdated and closed.', gone: 'This listing no longer exists.',
    pickTruck: 'Choose a truck type:', truckSet: (n) => `🚙 Truck type: <b>${n}</b>`, truckAll: '🔁 All', truckReset: '🚙 Truck type cleared.', noContact: 'No contact provided.',
    home: '🏠 Main menu',
  },
};
const fl = (lang) => FLOW[lang] || FLOW.uz;

// Menyudagi "Mening e'lonlarim / E'lon qo'shish / Sozlamalar" — mini ilovasiz, bot ichida
const BX = {
  uz: {
    gotoAsk: "↗️ Qayerga o'tamiz?", toGroup: '💬 Guruhdagi xabar',
    joinAsk: (title) => `👥 Botdan foydalanish uchun avval guruhimizga qo'shiling (hammasiga):\n<b>${title}</b>\n\nQo'shilgach «✅ Tekshirish» tugmasini bosing.`, joinBtn: "👥 Guruhga qo'shilish", chkBtn: '✅ Tekshirish', notYet: "Siz hali guruhga qo'shilmagansiz. Avval «Guruhga qo'shilish» ni bosing.",
    roleStart: "👤 <b>Ro'yxatdan o'tishni yakunlang:</b> rolingizni tanlang. Shundan keyin botdan foydalana olasiz.", needReg: "Avval ro'yxatdan o'ting: /start",
    adminAsk: '🔐 Admin parolini yozing:', supportTitle: "🆘 Savol yoki muammo bo'lsa bog'laning", supportBtn: '✈️ Adminga yozish',
    mineTitle: (n) => `📢 <b>Mening e'lonlarim</b> — faol: ${n}`, mineEmpty: "Sizda hali faol e'lon yo'q. <b>➕ E'lon qo'shish</b> tugmasini bosing.",
    close: '🔒 Yopish', del: "🗑 O'chirish", closedOk: "🔒 E'lon yopildi.", deleted: "🗑 E'lon o'chirildi.",
    addSec: { cargo: "📦 Yuk e'loni", transport: "🚚 Transport e'loni", trailer: "🚛 Prisep e'loni" },
    addPick: "Qaysi turdagi e'lon qo'shmoqchisiz?",
    addAsk: {
      cargo: "📦 <b>Yuk e'loni.</b> Yukni bitta xabarda yozing:\n<code>Toshkent Moskva 20 tonna tent 1500$</code>\n\nYo'nalish, og'irlik, mashina turi va narx (ixtiyoriy) — istalgan tartibda.",
      transport: "🚚 <b>Transport e'loni.</b> Mashinangiz haqida yozing:\n<code>Samarqand Toshkent tent 20 tonna bo'sh</code>",
      trailer: "🚛 <b>Prisep e'loni.</b> Prisep turgan joyni yozing (mashina borib olib ketadi):\n<code>Olot Buxorodan Toshkentga prisep tent 20 tonna</code>",
    },
    addBad: "😕 Yo'nalishni tushunmadim. Shahar nomlarini yozing, masalan: <code>Buxoro Eron 22 tonna tent</code>",
    addBadTrailer: "😕 Prisep turgan shaharni tushunmadim. Masalan: <code>Olot Buxorodan Toshkentga prisep 20 tonna</code>",
    draft: "📝 <b>E'lon loyihasi</b>", ok: "✅ E'lon qilish", no: '✖ Bekor qilish',
    settingsTitle: '⚙️ <b>Sozlamalar</b>', langBtn: "🌐 Tilni o'zgartirish", phoneBtn: '📞 Telefon raqamim', roleBtn: '👤 Rolim', subBtn: '💳 Obuna holati',
    phoneIs: (p) => (p ? `📞 Telefon raqamingiz: <b>${p}</b>` : "📞 Telefon raqam saqlanmagan."), phoneChange: "📲 Raqamni yangilash",
    roleAsk: 'Rolingizni tanlang:', roles: { shipper: '📦 Yuk egasi', carrier: '🚚 Haydovchi', dispatcher: '💼 Dispetcher' }, roleSet: (r) => `✅ Rolingiz: <b>${r}</b>`,
    subActive: (d) => `💳 Obuna <b>faol</b>: ${d} kun qoldi.`, subNone: "💳 Faol obuna yo'q. Telefon raqamlarni ko'rish uchun obuna bo'ling.", subBuy: "🔓 Obuna bo'lish",
    loc: '📍 Lokatsiya', locFrom: '📍 Yuklash joyi', locTo: '🏁 Tushirish joyi', noLoc: 'Lokatsiyani aniqlab bo‘lmadi.',
  },
  ru: {
    gotoAsk: "↗️ Куда перейти?", toGroup: '💬 Сообщение в группе',
    joinAsk: (title) => `👥 Чтобы пользоваться ботом, сначала вступите в нашу группу:\n<b>${title}</b>\n\nПосле вступления нажмите «✅ Проверить».`, joinBtn: '👥 Вступить в группу', chkBtn: '✅ Проверить', notYet: 'Вы ещё не вступили в группу. Сначала нажмите «Вступить в группу».',
    roleStart: '👤 <b>Завершите регистрацию:</b> выберите свою роль. После этого можно пользоваться ботом.', needReg: 'Сначала зарегистрируйтесь: /start',
    adminAsk: '🔐 Введите пароль администратора:', supportTitle: '🆘 Есть вопрос или проблема — свяжитесь', supportBtn: '✈️ Написать админу',
    mineTitle: (n) => `📢 <b>Мои объявления</b> — активных: ${n}`, mineEmpty: 'У вас пока нет активных объявлений. Нажмите <b>➕ Добавить объявление</b>.',
    close: '🔒 Закрыть', del: '🗑 Удалить', closedOk: '🔒 Объявление закрыто.', deleted: '🗑 Объявление удалено.',
    addSec: { cargo: '📦 Объявление о грузе', transport: '🚚 Объявление о транспорте', trailer: '🚛 Объявление о прицепе' },
    addPick: 'Какое объявление хотите добавить?',
    addAsk: {
      cargo: '📦 <b>Груз.</b> Напишите одним сообщением:\n<code>Ташкент Москва 20 тонн тент 1500$</code>\n\nМаршрут, вес, тип машины и цена (необязательно) — в любом порядке.',
      transport: '🚚 <b>Транспорт.</b> Напишите о вашей машине:\n<code>Самарканд Ташкент тент 20 тонн свободна</code>',
      trailer: '🚛 <b>Прицеп.</b> Напишите, где стоит прицеп (машина приедет и заберёт):\n<code>Олот из Бухары в Ташкент прицеп тент 20 тонн</code>',
    },
    addBad: '😕 Не понял маршрут. Напишите города, например: <code>Бухара Иран 22 тонны тент</code>',
    addBadTrailer: '😕 Не понял город, где стоит прицеп. Например: <code>Ташкент прицеп 20 тонн</code>',
    draft: '📝 <b>Черновик объявления</b>', ok: '✅ Опубликовать', no: '✖ Отмена',
    settingsTitle: '⚙️ <b>Настройки</b>', langBtn: '🌐 Сменить язык', phoneBtn: '📞 Мой телефон', roleBtn: '👤 Моя роль', subBtn: '💳 Статус подписки',
    phoneIs: (p) => (p ? `📞 Ваш номер: <b>${p}</b>` : '📞 Номер не сохранён.'), phoneChange: '📲 Обновить номер',
    roleAsk: 'Выберите роль:', roles: { shipper: '📦 Грузовладелец', carrier: '🚚 Водитель', dispatcher: '💼 Диспетчер' }, roleSet: (r) => `✅ Ваша роль: <b>${r}</b>`,
    subActive: (d) => `💳 Подписка <b>активна</b>: осталось ${d} дн.`, subNone: '💳 Активной подписки нет. Оформите подписку, чтобы видеть номера.', subBuy: '🔓 Оформить подписку',
    loc: '📍 Локация', locFrom: '📍 Место погрузки', locTo: '🏁 Место выгрузки', noLoc: 'Не удалось определить локацию.',
  },
  en: {
    gotoAsk: "↗️ Where to go?", toGroup: '💬 Group message',
    joinAsk: (title) => `👥 To use the bot, first join our group:\n<b>${title}</b>\n\nAfter joining, tap “✅ Check”.`, joinBtn: '👥 Join the group', chkBtn: '✅ Check', notYet: 'You have not joined the group yet. Tap “Join the group” first.',
    roleStart: '👤 <b>Finish registration:</b> choose your role. Then you can use the bot.', needReg: 'Please register first: /start',
    adminAsk: '🔐 Enter the admin password:', supportTitle: '🆘 Questions or problems? Contact us', supportBtn: '✈️ Message admin',
    mineTitle: (n) => `📢 <b>My listings</b> — active: ${n}`, mineEmpty: 'You have no active listings yet. Tap <b>➕ Add listing</b>.',
    close: '🔒 Close', del: '🗑 Delete', closedOk: '🔒 Listing closed.', deleted: '🗑 Listing deleted.',
    addSec: { cargo: '📦 Cargo listing', transport: '🚚 Truck listing', trailer: '🚛 Trailer listing' },
    addPick: 'Which listing do you want to add?',
    addAsk: {
      cargo: '📦 <b>Cargo.</b> Write it in one message:\n<code>Tashkent Moscow 20 tons tent 1500$</code>\n\nRoute, weight, truck type and price (optional) — in any order.',
      transport: '🚚 <b>Truck.</b> Tell me about your truck:\n<code>Samarkand Tashkent tent 20 tons empty</code>',
      trailer: '🚛 <b>Trailer.</b> Write where the trailer is (a truck will come and haul it):\n<code>Olot Bukhara to Tashkent trailer tent 20 tons</code>',
    },
    addBad: '😕 I could not understand the route. Write city names, e.g. <code>Bukhara Iran 22 tons tent</code>',
    addBadTrailer: '😕 I could not understand the trailer city. E.g. <code>Tashkent trailer 20 tons</code>',
    draft: '📝 <b>Listing draft</b>', ok: '✅ Publish', no: '✖ Cancel',
    settingsTitle: '⚙️ <b>Settings</b>', langBtn: '🌐 Change language', phoneBtn: '📞 My phone', roleBtn: '👤 My role', subBtn: '💳 Subscription',
    phoneIs: (p) => (p ? `📞 Your number: <b>${p}</b>` : '📞 No phone saved.'), phoneChange: '📲 Update number',
    roleAsk: 'Choose your role:', roles: { shipper: '📦 Shipper', carrier: '🚚 Driver', dispatcher: '💼 Dispatcher' }, roleSet: (r) => `✅ Your role: <b>${r}</b>`,
    subActive: (d) => `💳 Subscription <b>active</b>: ${d} day(s) left.`, subNone: '💳 No active subscription. Subscribe to see phone numbers.', subBuy: '🔓 Subscribe',
    loc: '📍 Location', locFrom: '📍 Loading place', locTo: '🏁 Unloading place', noLoc: 'Could not locate it.',
  },
};
const bx = (lang) => BX[lang] || BX.uz;
const menuIs = (key) => (text) => Object.values(TEXT).some((x) => x.menu[key] === text);
const isMineLabel = menuIs('mine'), isAddLabel = menuIs('add'), isSettingsLabel = menuIs('settings');
const addKindOfLabel = (text) => { for (const x of Object.values(BX)) for (const [k, v] of Object.entries(x.addSec)) if (v === text) return k; return null; };

const labelIs = (pick) => (text) => Object.values(FLOW).some((x) => pick(x) === text);
const isBackLabel = labelIs((x) => x.back), isTruckLabel = labelIs((x) => x.truck);
const sectionOfLabel = (text) => { for (const x of Object.values(FLOW)) for (const [k, v] of Object.entries(x.sec)) if (v === text) return k; return null; };
const TRUCK_LIST = ['Tent', 'Ref', 'Izoterm', 'Konteyner', 'Platforma', 'Samosval', 'Sisterna', 'Labo', 'Gazel', 'Kia Bongo', 'Sprinter', 'Kichkina Isuzu'];
const PAGE = 5;
const ADMIN_LABEL = '🛠 Admin panel';
const BROADCAST_LABEL = '📣 Guruhlarga yuborish';
const isAiLabel = (text) => Object.values(AI_TEXT).some((x) => x.label === text);
// Oddiy yo'nalish so'rovi (tez qidiruv, AI xarajatisiz) yoki savol/amal (AI agent)?
const AGENT_INTENT = /[?？؟]|(necha|qancha|km|masofa|narx|qanday|nima|kim\b|qaysi|nega|maslahat|bojxona|hujjat|e'lon\s*(qo'sh|ber|joyla)|joylamoq|qo'shmoq|chiqarmoq|publish|post|how|what|price|cost|distance|why|can you|help|customs|сколько|как|что|почему|цена|стоимость|расстояни|разместить|добавить|помог|хочу|таможн|документ|rahmat|salom|assalom|привет|hello|hi\b|thanks)/iu;
const needsAgent = (text) => text.length > 60 || AGENT_INTENT.test(text);
const isHelpLabel = (text) => Object.values(TEXT).some((x) => x.menu.help === text);
const isSearchLabel = (text) => Object.values(TEXT).some((x) => x.menu.search === text);

const normPhone = (v) => {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length === 9) return '+998' + d;
  return d.length >= 11 && d.length <= 15 ? '+' + d : null;
};

// opts: { ai(text) -> e'lon|null (qoida tushunmagan xabarlar uchun), defer(promise), distance }
export function createBot(token, webAppUrl, db, opts = {}) {
  // Telegram so'rovi osilib qolmasin (12 soniya), vaqtinchalik xatoda (429/5xx/tarmoq) 2 marta qayta uriniladi
  const api = async (method, body, tries = 3) => {
    let last = { ok: false, description: 'no response' };
    for (let i = 0; i < tries; i++) {
      try {
        const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000),
        });
        const j = await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }));
        if (j.ok || (r.status !== 429 && r.status < 500)) return j; // muvaffaqiyat yoki qayta urinish foydasiz xato (masalan, foydalanuvchi botni bloklagan)
        last = j;
        await new Promise((res) => setTimeout(res, Math.min(((j.parameters?.retry_after) || 1) * 1000, 4000)));
      } catch (e) {
        last = { ok: false, description: String(e) };
        await new Promise((res) => setTimeout(res, 400 * (i + 1)));
      }
    }
    return last;
  };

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
      keyboard: [[{ text: m.search }], [{ text: m.mine }, { text: m.add }], [{ text: at(lang).label }, { text: m.help }], [{ text: m.settings }],
        ...(admin ? [[{ text: BROADCAST_LABEL }]] : []), [{ text: ADMIN_LABEL }]],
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
  // Majburiy guruh: a'zo bo'lmaguncha bot ishlamaydi (bot o'sha guruhda administrator bo'lishi kerak). Tekshiruv 10 daqiqa eslab qolinadi.
  // Bir nechta guruh bo'lishi mumkin: "@guruh1,@guruh2" — hammasiga a'zo bo'lish kerak.
  const requiredChats = String(opts.requiredChat || '').split(',').map((x) => x.trim()).filter(Boolean);
  const requiredChat = requiredChats.join(',');
  const linkOf = (c) => `https://t.me/${c.replace(/^@/, '')}`;
  const requiredLinks = requiredChats.map(linkOf);
  const requiredLink = requiredLinks[0] || '';
  const memberCache = new Map(); // `${tgId}|${chat}` -> { ok, at }
  const titles = new Map();
  let lastMemberAlert = 0;
  // Foydalanuvchi hali a'zo bo'lmagan guruhlar ro'yxati (bo'sh = hammasiga a'zo)
  async function missingChats(tgId, force = false) {
    if (!requiredChats.length || isAdminTg(tgId)) return [];
    const missing = [];
    for (const chat of requiredChats) {
      const k = `${tgId}|${chat}`, c = memberCache.get(k);
      let ok;
      if (!force && c && Date.now() - c.at < (c.ok ? 600000 : 15000)) ok = c.ok;
      else {
        const r = await api('getChatMember', { chat_id: chat, user_id: tgId }, 2);
        if (r.ok) ok = ['creator', 'administrator', 'member'].includes(r.result?.status) || (r.result?.status === 'restricted' && r.result?.is_member !== false);
        else if (/user not found|PARTICIPANT_ID_INVALID/i.test(r.description || '')) ok = false;
        else { // bot a'zolikni tekshira olmayapti (guruhda admin emas): hammani to'sib qo'ymaymiz, adminlarga bildiramiz
          ok = true;
          if (Date.now() - lastMemberAlert > 3600000) {
            lastMemberAlert = Date.now();
            for (const a of db.prepare('SELECT tg_id FROM users WHERE is_admin = 1 AND tg_id IS NOT NULL').all()) notify(a.tg_id, `⚠️ Majburiy guruh (${chat}) a'zoligini tekshira olmayapman: botni shu guruhda administrator qiling, aks holda bu guruhga qo'shilish talab qilinmaydi.`);
          }
        }
        memberCache.set(k, { ok, at: Date.now() });
        if (memberCache.size > 40000) memberCache.clear();
      }
      if (!ok) missing.push(chat);
    }
    return missing;
  }
  const isMember = async (tgId, force = false) => (await missingChats(tgId, force)).length === 0;
  async function askJoin(chatId, lang, tgId = chatId) {
    const missing = await missingChats(tgId);
    const list = missing.length ? missing : requiredChats;
    const names = [];
    for (const c of list) {
      if (!titles.has(c)) { const r = await api('getChat', { chat_id: c }, 1); titles.set(c, r.ok ? r.result.title : c); }
      names.push(titles.get(c));
    }
    const B = bx(lang);
    return say(chatId, B.joinAsk(names.map((n) => esc(n)).join('\n')), { inline_keyboard: [...list.map((c, i) => [{ text: `${B.joinBtn}${list.length > 1 ? ` ${i + 1}` : ''}`, url: linkOf(c) }]), [{ text: B.chkBtn, callback_data: 'chk' }]] });
  }

  // Ro'yxatdan o'tish qadamlari: til -> guruhga qo'shilish -> telefon -> rol. Hammasi tugamaguncha bot ishlamaydi.
  const setupStep = (u) => (!u || !u.lang ? 'lang' : !u.onboarded && !u.phone ? 'phone' : !u.role ? 'role' : null); // onboarded (veb orqali ham) bo'lsa telefon shart emas
  const roleOfLabel = (text) => { for (const x of Object.values(BX)) for (const [k, v] of Object.entries(x.roles)) if (v === text) return k; return null; };
  const askRole = (chatId, lang) => { const R = bx(lang).roles; return say(chatId, bx(lang).roleStart, { keyboard: [[{ text: R.shipper }], [{ text: R.carrier }], [{ text: R.dispatcher }]], resize_keyboard: true, one_time_keyboard: true }); };
  async function nextStep(chatId, from, lang, firstTime = false) {
    const u = getUser(from.id), step = setupStep(u);
    if (step === 'lang') return askLang(chatId, lang);
    if (!(await isMember(from.id))) return askJoin(chatId, lang, from.id);
    if (step === 'phone') return askContact(chatId, lang);
    if (step === 'role') return askRole(chatId, lang);
    if (!u.onboarded) { db.prepare('UPDATE users SET onboarded = 1 WHERE id = ?').run(u.id); if (u.referred_by) opts.onOnboarded?.(u.referred_by); firstTime = true; }
    return sendHome(chatId, lang, firstTime);
  }
  async function afterLang(chatId, from, lang) { return nextStep(chatId, from, lang); }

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
    return nextStep(m.chat.id, m.from, lang, true);
  }

  // Telegram bir xil update'ni qayta yuborishi mumkin: so'nggi 500 tasi eslab qolinadi; bir odamdan juda ko'p xabar kelsa ortiqchasi e'tiborsiz
  const seenUpdates = new Set();
  const userRate = new Map();
  function allowUpdate(update) {
    if (update.update_id != null) {
      if (seenUpdates.has(update.update_id)) return false;
      seenUpdates.add(update.update_id);
      if (seenUpdates.size > 500) seenUpdates.delete(seenUpdates.values().next().value);
    }
    const m = update.message || update.callback_query;
    const uid = m?.from?.id;
    if (uid && (update.callback_query || m.chat?.type === 'private')) {
      const now = Date.now(), arr = (userRate.get(uid) || []).filter((t) => now - t < 60000);
      if (arr.length >= 40) return false; // daqiqada 40 tadan ortiq harakat
      arr.push(now); userRate.set(uid, arr);
      if (userRate.size > 5000) userRate.clear();
    }
    return true;
  }
  async function handle(update) {
    if (!allowUpdate(update)) return;
    if (update.callback_query) return handleCallback(update.callback_query);
    if (update.my_chat_member) return handleMyChat(update.my_chat_member);
    if (update.edited_message?.chat && update.edited_message.chat.type !== 'private') return handleGroup(update.edited_message, true); // tuzatilgan xabar e'lonni yangilaydi
    const m = update.message;
    if (!m) return;
    if (m.chat.type !== 'private') return handleGroup(m);
    if (m.contact) return handleContact(m);
    if (await broadcastMessage(m)) return; // admin guruhlarga yuboriladigan xabarni yozmoqda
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
    if (m.text.startsWith('/admin')) return claimAdmin(m); // /admin PAROL, /adminchiqish
    if (m.text.startsWith('/settings')) return askLang(m.chat.id, lang);
    const picked = LANGS.find(([, label]) => label === m.text);
    if (picked) {
      setLang(m.from, picked[0]);
      return afterLang(m.chat.id, m.from, picked[0]);
    }
    const stA = getState(m.from.id);
    if (stA?.mode === 'adminpw' && !m.text.startsWith('/')) { // parol kutilmoqda
      setState(m.from.id, { mode: null });
      const known = isMineLabel(m.text) || isAddLabel(m.text) || isSettingsLabel(m.text) || isSearchLabel(m.text) || isHelpLabel(m.text) || isAiLabel(m.text) || isBackLabel(m.text) || m.text === ADMIN_LABEL;
      if (!known) return claimAdmin({ ...m, text: `/admin ${m.text}` });
    }
    if (m.text === ADMIN_LABEL) {
      if (isAdminTg(m.from.id)) return say(m.chat.id, '🛠 <b>Admin panel</b>', origin ? { inline_keyboard: [[{ text: '🛠 Admin panel', web_app: { url: appUrl('admin') } }]] } : undefined);
      setState(m.from.id, { mode: 'adminpw', kind: null, q: null });
      return say(m.chat.id, bx(lang).adminAsk);
    }
    // Ro'yxatdan to'liq o'tmaguncha (til, telefon, rol) hech narsa ishlamaydi
    if (!isAdminTg(m.from.id)) {
      ensureUser(m.from);
      const gu = getUser(m.from.id), step = setupStep(gu);
      if (gu.lang && !(await isMember(m.from.id))) return askJoin(m.chat.id, gu.lang, m.from.id); // guruhga a'zo bo'lmaguncha hech narsa ishlamaydi
      if (step || !gu.onboarded) {
        const rk = step === 'role' ? roleOfLabel(m.text) : null;
        if (rk) { db.prepare('UPDATE users SET role = ? WHERE id = ?').run(rk, gu.id); return nextStep(m.chat.id, m.from, lang, true); }
        return nextStep(m.chat.id, m.from, gu.lang || lang);
      }
    }
    if (isMineLabel(m.text)) return showMine(m, lang);
    if (isAddLabel(m.text)) return openAdd(m, lang);
    if (isSettingsLabel(m.text)) return showSettings(m, lang);
    const addKind = addKindOfLabel(m.text);
    if (addKind) return pickAddKind(m, lang, addKind);
    if (isSearchLabel(m.text)) return openSearchMenu(m, lang);
    const sec = sectionOfLabel(m.text);
    if (sec) return openSection(m, lang, sec);
    if (isBackLabel(m.text)) return goBack(m, lang);
    if (isTruckLabel(m.text)) return askTruck(m, lang);
    if (!m.text.startsWith('/') && !isHelpLabel(m.text) && !isAiLabel(m.text)) {
      const st = getState(m.from.id);
      if (st?.mode === 'search' && st.kind) return searchInSection(m, lang, st); // bo'lim ichida yozilgan har qanday matn — qidiruv
      if (st?.mode === 'add' && st.kind) return addFromText(m, lang, st); // e'lon qo'shish: yozilgan matn — e'lon loyihasi
    }
    if (m.text === '/ai' || m.text.startsWith('/ai ') || isAiLabel(m.text)) return say(m.chat.id, at(lang).intro);
    if (m.text.startsWith('/reset')) { clearMemory(db, m.from.id); return say(m.chat.id, at(lang).reset); }
    if (!m.text.startsWith('/') && !isHelpLabel(m.text)) {
      if (!getUser(m.from.id)?.lang) return askLang(m.chat.id, lang);
      return opts.agent && needsAgent(m.text) ? agentChat(m, lang) : searchByText(m, lang);
    }
    if (isHelpLabel(m.text) || m.text.startsWith('/help')) {
      const rows = [...(origin ? [[{ text: t(lang).helpBtn, web_app: { url: appUrl('faq') } }]] : []), ...supportRows(lang)];
      return say(m.chat.id, `${t(lang).help}${supportText(lang)}`, rows.length ? { inline_keyboard: rows } : undefined);
    }
  }

  // ---- Botga yozilgan matn bo'yicha e'lon qidirish (qoida + sun'iy intellekt) ----
  const searchLog = new Map(); // foydalanuvchi bo'yicha so'nggi so'rovlar (suiiste'molga qarshi)
  let aiQHour = [];
  function searchAllowed(uid, ai) {
    const now = Date.now();
    const mine = (searchLog.get(uid) || []).filter((x) => now - x < 60000);
    if (mine.length >= (opts.searchPerMin || 12)) return { ok: false };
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

  // Qo'llab-quvvatlash: savol yoki muammo bo'lsa adminga yozish / qo'ng'iroq
  const supportUser = (opts.supportUrl || '').split('/').pop();
  const supportText = (lang) => (supportUser || opts.supportPhone ? `\n\n${bx(lang).supportTitle}:\n${supportUser ? `✈️ @${supportUser}\n` : ''}${opts.supportPhone ? `📞 ${opts.supportPhone}` : ''}` : '');
  const supportRows = (lang) => (opts.supportUrl ? [[{ text: bx(lang).supportBtn, url: opts.supportUrl }]] : []);
  const isSubscribed = (user) => !!opts.freeAccess || !!(user && db.prepare("SELECT 1 FROM subscriptions WHERE user_id = ? AND status = 'active' AND ends_at > ?").get(user.id, new Date().toISOString()));

  // Topilgan e'lonlar (erkin matn va AI agent uchun ham): har biri alohida kartochka, "Batafsil" va guruhdagi xabarga o'tish tugmasi bilan
  async function sendResults(chatId, lang, q, { items }, user) {
    const L = t(lang);
    if (!items.length) {
      const qs = new URLSearchParams({ go: 'search', ...(q.from && { from: q.from.name }), ...(q.to && { to: q.to.name }), ...(!q.from && !q.to && q.any && { from: q.any.name }), ...(q.kind && { kind: q.kind }), ...(q.truck && { truck: q.truck }) });
      const kb = origin ? { inline_keyboard: [[{ text: L.sAdd, web_app: { url: appUrl('new') } }, { text: L.sOpen, web_app: { url: `${origin}/?${qs}` } }]] } : undefined;
      return say(chatId, `${L.sNone}`, kb);
    }
    const keep = { from: q.from || null, to: q.to || null, any: q.any || null, rest: q.rest || [], truck: q.truck || null };
    setState(chatId, { mode: 'results', kind: q.kind || null, truck: q.truck || null, q: JSON.stringify(keep) });
    return showResults(chatId, lang, chatId, 0);
  }

  // ================= Adminning xabarini bot admin bo'lgan HAMMA guruhga yuborish =================
  // Qidiruv bilan adashmaslik uchun faqat aniq tugma/komanda bilan yoqiladi ("📣 Guruhlarga yuborish" yoki /send); keyin yozilgan xabar tasdiqlangandan so'ng yuboriladi.
  const botId = Number(String(token).split(':')[0]);
  async function adminGroups() {
    const out = [], skipped = [];
    for (const g of db.prepare('SELECT chat_id, title FROM groups').all()) {
      const r = await api('getChatMember', { chat_id: g.chat_id, user_id: botId }, 1);
      const st = r.result?.status;
      if (r.ok && ['administrator', 'creator'].includes(st)) out.push(g); else skipped.push({ ...g, why: r.ok ? st : String(r.description || '').slice(0, 50) });
    }
    return { out, skipped };
  }
  const MENU_TEXTS = () => [...Object.values(TEXT).flatMap((x) => Object.values(x.menu)), ADMIN_LABEL, BROADCAST_LABEL, ...Object.values(FLOW).map((x) => x.back)];
  async function broadcastMessage(m) {
    if (m.chat.type !== 'private' || !m.from || !isAdminTg(m.from.id)) return false;
    const text = m.text || '';
    if (text === BROADCAST_LABEL || /^\/send(@\w+)?$/.test(text)) {
      setState(m.from.id, { mode: 'broadcast', kind: null, truck: null, q: null });
      const n = db.prepare('SELECT COUNT(*) AS n FROM groups').get().n;
      await say(m.chat.id, `📣 <b>Guruhlarga yuborish</b>\n\nBot administrator bo'lgan <b>hamma guruhga</b> bittada yuboriladigan xabarni yozing (matn, rasm, video, fayl — istalgani). Ulangan guruhlar: <b>${n}</b>.\n\nBekor qilish: /cancel`);
      return true;
    }
    const st = getState(m.from.id);
    if (st?.mode !== 'broadcast') return false;
    if (/^\/cancel/.test(text)) { setState(m.from.id, { mode: null, q: null }); await say(m.chat.id, '✖ Bekor qilindi.'); return true; }
    if (text && (MENU_TEXTS().includes(text) || text.startsWith('/'))) { setState(m.from.id, { mode: null, q: null }); return false; } // menyu tugmasi bosildi: rejimdan chiqamiz, oddiy ishlaydi
    // xabar qabul qilindi: oldindan ko'rsatamiz va tasdiq so'raymiz (hali yuborilmaydi)
    setState(m.from.id, { mode: 'broadcast', q: JSON.stringify({ msg: m.message_id }) });
    await api('copyMessage', { chat_id: m.chat.id, from_chat_id: m.chat.id, message_id: m.message_id });
    const { out, skipped } = await adminGroups();
    await say(m.chat.id, `👆 Shu xabar <b>${out.length} ta guruhga</b> yuboriladi${skipped.length ? `\n(${skipped.length} ta guruhda bot administrator emas — o'tkazib yuboriladi)` : ''}.\nYuboraymi?`, { inline_keyboard: [[{ text: `✅ Yuborish (${out.length})`, callback_data: `bc:go:${m.message_id}` }, { text: '✖ Bekor', callback_data: 'bc:no' }]] });
    return true;
  }
  async function broadcastCallback(cb) {
    const ack = (text, alert = false) => api('answerCallbackQuery', { callback_query_id: cb.id, ...(text && { text, show_alert: alert }) });
    if (!isAdminTg(cb.from.id) || !cb.message) return ack();
    const [, what, id] = String(cb.data).split(':');
    const chatId = cb.message.chat.id, msgId = cb.message.message_id;
    const edit = (text) => api('editMessageText', { chat_id: chatId, message_id: msgId, text, parse_mode: 'HTML' });
    if (what === 'no') { setState(cb.from.id, { mode: null, q: null }); await ack(); return edit('✖ Bekor qilindi.'); }
    const st = getState(cb.from.id);
    let draft = null; try { draft = st?.q ? JSON.parse(st.q) : null; } catch { /* */ }
    if (st?.mode !== 'broadcast' || !draft || String(draft.msg) !== String(id)) { await ack('Bu xabar allaqachon yuborilgan yoki eskirgan', true); return edit('Bu yuborish allaqachon bajarilgan yoki eskirgan.'); }
    setState(cb.from.id, { mode: null, q: null }); // ikki marta bosilsa takror yuborilmaydi
    await ack('Yuborilmoqda…');
    await edit('⏳ Yuborilmoqda…');
    const { out, skipped } = await adminGroups();
    const failed = [];
    let ok = 0;
    for (let i = 0; i < out.length; i += 5) { // 5 tadan parallel, Telegram chegarasiga zid kelmaslik uchun oraliq bilan
      await Promise.all(out.slice(i, i + 5).map(async (g) => {
        const r = await api('copyMessage', { chat_id: g.chat_id, from_chat_id: chatId, message_id: Number(id) });
        if (r.ok) ok++; else failed.push(`${g.title || g.chat_id}: ${String(r.description || '').slice(0, 60)}`);
      }));
      if (i + 5 < out.length) await new Promise((res) => setTimeout(res, 400));
    }
    const lines = [`✅ <b>Yuborildi: ${ok} / ${out.length} ta guruh</b>`];
    if (failed.length) lines.push(`\n⚠️ Yuborilmadi (${failed.length}):\n${failed.slice(0, 10).map((x) => `• ${esc(x)}`).join('\n')}`);
    if (skipped.length) lines.push(`\nBot administrator emas (${skipped.length}): ${skipped.slice(0, 8).map((g) => esc(g.title || g.chat_id)).join(', ')}`);
    return edit(lines.join('\n'));
  }

  // ================= Bot ichidagi bo'limlar: e'lonlarim, e'lon qo'shish, sozlamalar =================
  const kindIcon = (k) => (k === 'cargo' ? '📦' : k === 'trailer' ? '🚛' : '🚚');
  async function showMine(m, lang) {
    const B = bx(lang);
    setState(m.from.id, { mode: null, kind: null, q: null });
    ensureUser(m.from);
    const u = getUser(m.from.id);
    const items = db.prepare("SELECT * FROM listings WHERE owner_id = ? AND status = 'active' ORDER BY id DESC LIMIT 10").all(u.id);
    await say(m.chat.id, items.length ? B.mineTitle(items.length) : B.mineEmpty, mainMenu(lang, isAdminTg(m.from.id)));
    for (const [i, l] of items.entries()) await say(m.chat.id, formatCard(l, i + 1), { inline_keyboard: [[{ text: B.close, callback_data: `cl:${l.id}` }, { text: B.del, callback_data: `rm:${l.id}` }]] });
  }

  async function openAdd(m, lang) {
    const B = bx(lang), F = fl(lang);
    setState(m.from.id, { mode: 'add', kind: null, truck: null, q: null });
    return say(m.chat.id, B.addPick, { keyboard: [[{ text: B.addSec.cargo }], [{ text: B.addSec.transport }], [{ text: B.addSec.trailer }], [{ text: F.back }]], resize_keyboard: true, is_persistent: true });
  }
  async function pickAddKind(m, lang, kind) {
    const B = bx(lang), F = fl(lang);
    const u = getUser(m.from.id);
    if (u && ((kind === 'cargo' && u.role === 'carrier') || (kind !== 'cargo' && u.role === 'shipper'))) return say(m.chat.id, at(lang).forbidden);
    setState(m.from.id, { mode: 'add', kind, truck: null, q: null });
    return say(m.chat.id, B.addAsk[kind], { keyboard: [[{ text: F.back }]], resize_keyboard: true, is_persistent: true });
  }
  // Yozilgan matndan e'lon loyihasi: qoidalar (guruh parseri) -> yo'nalish qidiruv parseri -> (kerak bo'lsa) AI
  async function addFromText(m, lang, st) {
    const B = bx(lang), kind = st.kind;
    ensureUser(m.from);
    const gate = searchAllowed(m.from.id, !!opts.aiQuery);
    if (!gate.ok) return;
    const p = parseMessage(m.text, { explicit: true })[0] || null;
    const q = parseQuery(m.text);
    const place = (x) => (x && x.type === 'city' ? { city: x.name, country: x.country } : x && x.type === 'free' ? { city: x.name, country: "O'zbekiston" } : null);
    let from = p && p.from_city !== '—' ? { city: p.from_city, country: p.from_country } : place(q.from) || place(q.any);
    let to = p && p.to_city !== '—' ? { city: p.to_city, country: p.to_country } : place(q.to);
    if (!from && gate.useAi && opts.aiQuery) { // qoida tushunmadi: sun'iy intellekt
      const a = await opts.aiQuery(m.text);
      if (a) { const f = placeFromText(a.from), t2 = placeFromText(a.to); from = place(f); to = place(t2) || to; }
    }
    const trailer = kind === 'trailer';
    if (!from || (!trailer && !to)) return say(m.chat.id, trailer ? B.addBadTrailer : B.addBad);
    const id = `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const draft = {
      id, kind, via: 'bot', from_city: from.city, from_country: from.country, to_city: to?.city || '—', to_country: to?.country || '—',
      weight: p?.weight ?? q.weight ?? null, truck_type: trailer ? null : p?.truck_type || q.truck || null, price: p?.price ?? null, currency: p?.currency || 'UZS',
      title: p?.title || null, description: String(m.text).slice(0, 700), contact: p?.contact || null,
      trailer_type: trailer ? p?.trailer_type || p?.truck_type || null : p?.trailer_type || null, trailer_capacity: p?.trailer_capacity ?? (trailer ? p?.weight ?? null : null),
    };
    db.prepare('DELETE FROM ai_drafts WHERE tg_id = ? OR at < ?').run(m.from.id, new Date(Date.now() - 3600000).toISOString());
    db.prepare('INSERT INTO ai_drafts (id, tg_id, data, at) VALUES (?, ?, ?, ?)').run(id, m.from.id, JSON.stringify(draft), new Date().toISOString());
    const fake = { ...draft, kind: kind === 'cargo' ? 'cargo' : 'transport', is_trailer: trailer ? 1 : 0, source: 'app', created_at: new Date().toISOString() };
    return say(m.chat.id, `${B.draft}\n\n${formatCard(fake, 1).replace(/\n🕒.*$/, '')}`, { inline_keyboard: [[{ text: B.ok, callback_data: `pub:${id}` }, { text: B.no, callback_data: `drf:${id}` }]] });
  }

  async function showSettings(m, lang) {
    const B = bx(lang);
    setState(m.from.id, { mode: null, kind: null, q: null });
    ensureUser(m.from);
    const u = getUser(m.from.id);
    const rows = [[{ text: B.langBtn, callback_data: 'set:lang' }], [{ text: B.phoneBtn, callback_data: 'set:phone' }], [{ text: B.roleBtn, callback_data: 'set:role' }], [{ text: B.subBtn, callback_data: 'set:sub' }], ...supportRows(lang)];
    return say(m.chat.id, `${B.settingsTitle}\n\n${B.phoneIs(u.phone ? esc(u.phone) : null)}${u.role ? `\n👤 ${B.roles[u.role]}` : ''}`, { inline_keyboard: rows });
  }
  async function settingsCallback(cb, lang, ack) {
    const B = bx(lang), chatId = cb.message.chat.id;
    const [, what, val] = String(cb.data).split(':');
    ensureUser(cb.from);
    const u = getUser(cb.from.id);
    await ack();
    if (what === 'lang') return askLang(chatId, lang);
    if (what === 'phone') { await say(chatId, B.phoneIs(u.phone ? esc(u.phone) : null)); return askContact(chatId, lang); }
    if (what === 'role' && !val) return say(chatId, B.roleAsk, { inline_keyboard: [Object.entries(B.roles).map(([k, label]) => ({ text: label, callback_data: `set:role:${k}` }))] });
    if (what === 'role' && B.roles[val]) { db.prepare('UPDATE users SET role = ? WHERE id = ?').run(val, u.id); return say(chatId, B.roleSet(B.roles[val])); }
    if (what === 'sub') {
      const s = db.prepare("SELECT ends_at FROM subscriptions WHERE user_id = ? AND status = 'active' AND ends_at > ? ORDER BY ends_at DESC LIMIT 1").get(u.id, new Date().toISOString());
      if (s) return say(chatId, B.subActive(Math.max(0, Math.ceil((new Date(s.ends_at) - Date.now()) / 86400000))));
      return say(chatId, B.subNone, origin ? { inline_keyboard: [[{ text: B.subBuy, web_app: { url: appUrl('subs') } }]] } : undefined);
    }
  }

  // ================= Tezkor qidiruv oqimi (videodagi kabi) =================
  const getState = (tgId) => {
    const st = db.prepare('SELECT * FROM bot_state WHERE tg_id = ?').get(tgId);
    return st && st.at > new Date(Date.now() - 6 * 3600000).toISOString() ? st : null; // 6 soatdan keyin eskiradi
  };
  const setState = (tgId, patch) => {
    const cur = db.prepare('SELECT * FROM bot_state WHERE tg_id = ?').get(tgId) || {};
    const n = { mode: null, kind: null, truck: null, q: null, ...cur, ...patch };
    db.prepare('INSERT INTO bot_state (tg_id, mode, kind, truck, q, at) VALUES (?,?,?,?,?,?) ON CONFLICT(tg_id) DO UPDATE SET mode=excluded.mode, kind=excluded.kind, truck=excluded.truck, q=excluded.q, at=excluded.at')
      .run(tgId, n.mode, n.kind, n.truck, n.q, new Date().toISOString());
  };

  async function openSearchMenu(m, lang) {
    const F = fl(lang);
    setState(m.from.id, { mode: 'menu', kind: null, truck: null, q: null });
    return say(m.chat.id, F.choose, { keyboard: [[{ text: F.sec.cargo }], [{ text: F.sec.transport }], [{ text: F.sec.trailer }], [{ text: F.back }]], resize_keyboard: true, is_persistent: true });
  }
  async function openSection(m, lang, kind) {
    const F = fl(lang);
    setState(m.from.id, { mode: 'search', kind, truck: null, q: null });
    // hamma e'lonni tashlamaymiz: foydalanuvchi yo'nalish yozgach, faqat o'sha yo'nalish bo'yicha chiqadi
    return say(m.chat.id, F.hint[kind], { keyboard: [[{ text: F.truck }], [{ text: F.back }]], resize_keyboard: true, is_persistent: true });
  }
  async function goBack(m, lang) {
    setState(m.from.id, { mode: null, kind: null, truck: null, q: null });
    return say(m.chat.id, fl(lang).home, mainMenu(lang, isAdminTg(m.from.id)));
  }
  async function askTruck(m, lang) {
    const F = fl(lang);
    const rows = [];
    for (let i = 0; i < TRUCK_LIST.length; i += 2) rows.push(TRUCK_LIST.slice(i, i + 2).map((n, j) => ({ text: n, callback_data: `t:${i + j}` })));
    rows.push([{ text: F.truckAll, callback_data: 't:-' }]);
    return say(m.chat.id, F.pickTruck, { inline_keyboard: rows });
  }

  // Foydalanuvchi bo'lim ichida yo'nalish yozdi: tushunib, qidiramiz
  async function searchInSection(m, lang, st) {
    const gate = searchAllowed(m.from.id, !!opts.aiQuery);
    if (!gate.ok) return;
    api('sendChatAction', { chat_id: m.chat.id, action: 'typing' });
    let q = parseQuery(m.text);
    if ((!q.found || (q.found === 1 && q.rest.length)) && gate.useAi && opts.aiQuery) {
      const a = await opts.aiQuery(m.text);
      if (a && (a.from || a.to)) {
        const f = placeFromText(a.from), to = placeFromText(a.to);
        q = { ...q, from: f && to ? f : null, to: f && to ? to : null, any: f && to ? null : f || to, truck: q.truck || a.truck_type };
      }
    }
    const hasQuery = q.found || q.from || q.to || q.any || q.rest.length;
    if (!hasQuery) return say(m.chat.id, fl(lang).none);
    // so'rovni saqlaymiz (keyingi sahifalar uchun); aniq turi bo'lim bilan belgilanadi
    const keep = { from: q.from, to: q.to, any: q.any, rest: q.rest, truck: q.truck || null };
    setState(m.from.id, { q: JSON.stringify(keep), truck: q.truck || st.truck || null });
    return showResults(m.chat.id, lang, m.from.id, 0);
  }

  // Natijalar: sarlavha + 5 tadan kartochka (har biri alohida xabar, "Batafsil" tugmasi bilan) + "Ko'proq ko'rsatish"
  async function showResults(chatId, lang, tgId, offset) {
    const F = fl(lang);
    const st = getState(tgId);
    if (!st || (!st.kind && !st.q)) return;
    const saved = st.q ? JSON.parse(st.q) : null;
    const q = { ...(saved || {}), kind: st.kind || undefined, truck: st.truck || saved?.truck || null, latest: !saved, found: saved ? 1 : 0, rest: saved?.rest || [] };
    const res = searchListings(db, q, PAGE, offset);
    if (offset === 0) {
      if (!res.total) return say(chatId, F.none, origin ? { inline_keyboard: [[{ text: F.app, web_app: { url: `${origin}/?go=search&kind=${st.kind}` } }, { text: '➕', web_app: { url: appUrl('new') } }]] } : undefined);
      if (res.mode !== 'latest') { // yo'nalish yozilganda sarlavha; bo'lim ochilganda (eng yangilar) videodagidek to'g'ridan-to'g'ri ro'yxat
        const loose = F.loose[res.mode] ? `\n${F.loose[res.mode]}` : '';
        await say(chatId, `${F.found(res.total, res.today)}${loose}`);
      }
    }
    for (const [i, l] of res.items.entries()) {
      const rows = [[{ text: F.detail, callback_data: `d:${l.id}:${offset + i + 1}` }]];
      const last = i === res.items.length - 1;
      if (last && offset + res.items.length < res.total) rows.push([{ text: F.more(offset + res.items.length + 1, res.total), callback_data: `more:${offset + PAGE}` }]);
      await say(chatId, formatCard(l, offset + i + 1), { inline_keyboard: rows });
    }
  }

  // Batafsil ko'rinish: asl matn, hisoblagichlar va amallar
  const eventCount = (id, kind) => db.prepare('SELECT COUNT(*) AS n FROM listing_events WHERE listing_id = ? AND kind = ?').get(id, kind).n;
  const msgLink = (l) => (l.source === 'group' && String(l.source_chat).startsWith('-100') && l.source_msg ? `https://t.me/c/${String(l.source_chat).slice(4)}/${l.source_msg}` : null); // yozgan odamning guruhdagi xabari
  function detailView(l, idx, lang, phone, places) {
    const F = fl(lang);
    const card = formatCard(l, idx);
    const original = l.description ? `\n\n${esc((phone === undefined ? maskContacts(l.description) : l.description).slice(0, 700))}` : ''; // raqam bosilgandagina asl matn ochiladi
    const text = `${card}\n${whenLines(l)}${original}\n\n👀 ${eventCount(l.id, 'view')}   📞 ${eventCount(l.id, 'phone')}${phone === undefined || (phone && String(l.description || '').replace(/\D/g, '').includes(String(phone).replace(/\D/g, '').slice(-9))) ? '' : `\n\n📞 <b>${phone ? esc(phone) : esc(F.noContact)}</b>`}`;
    const msgUrl = msgLink(l);
    // Batafsil: telefon, xabarga o'tish (ikki tugma ochadi: mini ilova / guruh), lokatsiya, eskirgan, orqaga
    const rows = [[...(phone === undefined ? [{ text: F.phone, callback_data: `ph:${l.id}:${idx}` }] : []), { text: F.goto, callback_data: `gt:${l.id}:${idx}` }],
      [{ text: F.stale, callback_data: `old:${l.id}` }],
      [{ text: F.up, callback_data: `bk:${l.id}:${idx}` }]];
    if (places) { // lokatsiya ko'rinishi: shu xabarning o'zida joylar va xarita havolalari (Google Maps, Yandex Navigator) + Orqaga
      const lines = places.map((p) => `${p.label}: <b>${esc(p.city)}</b>`).join('\n');
      const links = places.map((p) => [
        { text: `🗺 Google Maps · ${p.city}`, url: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}` },
        { text: `🧭 Yandex · ${p.city}`, url: `https://yandex.com/maps/?rtext=~${p.lat},${p.lon}&rtt=auto` }]);
      return { text: `${text}\n\n${lines || bx(lang).noLoc}`, rows: [...links, [{ text: F.up, callback_data: `d:${l.id}:${idx}` }]] };
    }
    if (phone !== undefined) return { text, rows: [[{ text: F.up, callback_data: `d:${l.id}:${idx}` }]] }; // raqam ko'rinishida faqat Orqaga: oldingi (yashirin) ko'rinishga qaytaradi
    return { text, rows };
  }

  // Yangi tugma bosilishlari. true — qayta ishlandi.
  const lastPress = new Map();
  async function flowCallback(cb) {
    const [action, a1, a2] = String(cb.data || '').split(':');
    if (!['more', 'd', 'bk', 'ph', 'old', 't', 'loc', 'cl', 'rm', 'set', 'gt'].includes(action) || !cb.message) return false;
    const now = Date.now();
    if (now - (lastPress.get(cb.from.id) || 0) < 600) { await api('answerCallbackQuery', { callback_query_id: cb.id }); return true; } // tez-tez bosishdan himoya
    lastPress.set(cb.from.id, now);
    const lang = getUser(cb.from.id)?.lang || 'uz', F = fl(lang);
    const chatId = cb.message.chat.id, msgId = cb.message.message_id;
    const ack = (text, alert = false) => api('answerCallbackQuery', { callback_query_id: cb.id, ...(text && { text, show_alert: alert }) });
    const edit = (text, rows) => api('editMessageText', { chat_id: chatId, message_id: msgId, text, parse_mode: 'HTML', ...(rows && { reply_markup: { inline_keyboard: rows } }) });

    if (action === 'set') { await settingsCallback(cb, lang, ack); return true; }
    if (action === 't') { // mashina turini tanlash
      const name = a1 === '-' ? null : TRUCK_LIST[Number(a1)];
      setState(cb.from.id, { truck: name });
      await ack();
      await api('editMessageText', { chat_id: chatId, message_id: msgId, text: name ? F.truckSet(name) : F.truckReset, parse_mode: 'HTML' });
      if (!getState(cb.from.id)?.q) { await say(chatId, F.hint[getState(cb.from.id)?.kind || 'cargo']); return true; } // yo'nalish yozilmagan: avval yo'nalish so'raymiz
      await showResults(chatId, lang, cb.from.id, 0);
      return true;
    }
    if (action === 'more') {
      await ack();
      const keep = cb.message.reply_markup?.inline_keyboard?.slice(0, 1); // "Ko'proq" tugmasini olib tashlaymiz, "Batafsil" qoladi
      if (keep) await api('editMessageReplyMarkup', { chat_id: chatId, message_id: msgId, reply_markup: { inline_keyboard: keep } });
      await showResults(chatId, lang, cb.from.id, Number(a1) || 0);
      return true;
    }
    const l = db.prepare('SELECT l.*, u.name AS owner_name, u.phone AS owner_phone FROM listings l JOIN users u ON u.id = l.owner_id WHERE l.id = ?').get(Number(a1));
    if (!l || l.status !== 'active') { await ack(F.gone, true); return true; }
    const user = getUser(cb.from.id);
    if (action === 'cl' || action === 'rm') { // faqat o'z e'loni
      if (!user || user.id !== l.owner_id) { await ack(); return true; }
      if (action === 'cl') db.prepare("UPDATE listings SET status = 'closed' WHERE id = ?").run(l.id); else db.prepare('DELETE FROM listings WHERE id = ?').run(l.id);
      await ack(); await edit(`${formatCard(l, 1)}\n\n<i>${action === 'cl' ? bx(lang).closedOk : bx(lang).deleted}</i>`);
      return true;
    }
    if (action === 'gt') { // xabarga o'tish: ikkita tugma — mini ilova va guruhdagi xabar
      await ack();
      const link = msgLink(l);
      const rows = [...(origin ? [[{ text: F.app, web_app: { url: `${origin}/?go=listing&id=${l.id}` } }]] : []), ...(link ? [[{ text: bx(lang).toGroup, url: link }]] : [])];
      const v = detailView(l, Number(a2) || 1, lang); // alohida xabar yo'q: shu xabar tahrirlanadi, tugmalar almashadi; Orqaga oldingi tugmalarni qaytaradi
      await edit(v.text, [...rows, [{ text: F.up, callback_data: `d:${l.id}:${Number(a2) || 1}` }]]);
      return true;
    }
    if (action === 'loc') { // lokatsiya: shu xabar tahrirlanadi (alohida xabar yuborilmaydi)
      await ack();
      const places = [];
      for (const [city, country, label] of [[l.from_city, l.from_country, bx(lang).locFrom], [l.to_city, l.to_country, bx(lang).locTo]]) {
        if (!city || city === '—') continue;
        const g = await geocode(db, city, country).catch(() => null);
        if (g) places.push({ label, city, lat: g.lat, lon: g.lon });
      }
      const v = detailView(l, Number(a2) || 1, lang, undefined, places);
      await edit(v.text, v.rows);
      return true;
    }
    const markEvent = (kind) => db.prepare('INSERT OR IGNORE INTO listing_events (listing_id, tg_id, kind, at) VALUES (?,?,?,?)').run(l.id, cb.from.id, kind, new Date().toISOString());
    if (action === 'd' || action === 'bk') {
      await ack();
      if (action === 'bk') { await edit(formatCard(l, Number(a2) || 1), [[{ text: F.detail, callback_data: `d:${l.id}:${Number(a2) || 1}` }]]); return true; }
      markEvent('view');
      const v = detailView(l, Number(a2) || 1, lang);
      await edit(v.text, v.rows);
      return true;
    }
    if (action === 'ph') { // telefon: faqat obunachiga (yoki e'lon egasiga)
      const owner = user && user.id === l.owner_id;
      if (!owner && !isSubscribed(user)) {
        await ack(undefined);
        await say(chatId, F.lock, origin ? { inline_keyboard: [[{ text: F.subBtn, web_app: { url: appUrl('subs') } }]] } : undefined);
        return true;
      }
      await ack();
      markEvent('phone');
      const v = detailView(l, Number(a2) || 1, lang, l.contact || l.owner_phone || null); // xabar tahrirlanadi: raqam shu xabarning o'zida chiqadi
      await edit(v.text, v.rows);
      return true;
    }
    if (action === 'old') { // "e'lon eskirgan": 2 xil foydalanuvchi bildirsa e'lon yopiladi
      markEvent('stale');
      const n = eventCount(l.id, 'stale');
      if (n >= 2 || isAdminTg(cb.from.id)) { // admin bossa darhol yopiladi (boshqalarga ko'rinmaydi), oddiy foydalanuvchilardan 2 ta bildirish kerak
         db.prepare("UPDATE listings SET status = 'closed' WHERE id = ?").run(l.id); await ack(F.closed, true); await edit(`${formatCard(l, Number(a2) || 1)}\n\n<i>${F.closed}</i>`); }
      else await ack(F.thanks, true);
      return true;
    }
    return false;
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
    if (String(cb.data || '').startsWith('bc:')) return broadcastCallback(cb);
    if (cb.data === 'chk' && cb.message) { // "Tekshirish": guruhga qo'shilganmi
      const gu = getUser(cb.from.id), lang = gu?.lang || 'uz';
      if (!(await isMember(cb.from.id, true))) return api('answerCallbackQuery', { callback_query_id: cb.id, text: bx(lang).notYet, show_alert: true });
      await api('answerCallbackQuery', { callback_query_id: cb.id });
      api('deleteMessage', { chat_id: cb.message.chat.id, message_id: cb.message.message_id });
      return nextStep(cb.message.chat.id, cb.from, lang);
    }
    if (cb.message && !isAdminTg(cb.from.id) && !(await isMember(cb.from.id))) return api('answerCallbackQuery', { callback_query_id: cb.id, text: bx(getUser(cb.from.id)?.lang || 'uz').notYet, show_alert: true });
    if (cb.message && !isAdminTg(cb.from.id)) { // ro'yxatdan o'tmaganlar tugmalardan ham foydalana olmaydi
      const gu = getUser(cb.from.id);
      if (setupStep(gu) || !gu.onboarded) return api('answerCallbackQuery', { callback_query_id: cb.id, text: bx(gu?.lang || 'uz').needReg, show_alert: true });
    }
    if (await flowCallback(cb)) return;
    const [action, id] = String(cb.data || '').split(':');
    if (!['pub', 'drf'].includes(action) || !cb.message) return api('answerCallbackQuery', { callback_query_id: cb.id });
    const lang = getUser(cb.from.id)?.lang || 'uz', L = at(lang);
    const chatId = cb.message.chat.id, msgId = cb.message.message_id;
    const finish = (text, kb) => api('editMessageText', { chat_id: chatId, message_id: msgId, text, parse_mode: 'HTML', ...(kb && { reply_markup: kb }) });
    const row = db.prepare('SELECT * FROM ai_drafts WHERE id = ? AND tg_id = ?').get(id, cb.from.id);
    if (!row || row.at < new Date(Date.now() - 3600000).toISOString()) { await api('answerCallbackQuery', { callback_query_id: cb.id }); return finish(L.expired); }
    if (action === 'drf') { db.prepare('DELETE FROM ai_drafts WHERE id = ?').run(id); await api('answerCallbackQuery', { callback_query_id: cb.id }); return finish(L.cancelled); }
    const user = getUser(cb.from.id), d = JSON.parse(row.data);
    if (!user?.onboarded && d.via !== 'bot') return api('answerCallbackQuery', { callback_query_id: cb.id, text: L.notReg, show_alert: true });
    if ((d.kind === 'cargo' && user.role === 'carrier') || (d.kind !== 'cargo' && user.role === 'shipper')) return api('answerCallbackQuery', { callback_query_id: cb.id, text: L.forbidden, show_alert: true });
    db.prepare('DELETE FROM ai_drafts WHERE id = ?').run(id); // ikki marta bosilsa takror e'lon bo'lmasin
    const dk = dbKind(d.kind);
    const r = db.prepare(`INSERT INTO listings (kind, is_trailer, owner_id, from_city, from_country, to_city, to_country, weight, truck_type, price, currency, title, description, contact, trailer_type, trailer_capacity) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(dk.kind, dk.is_trailer, user.id, d.from_city, d.from_country, d.to_city, d.to_country, d.weight ?? null, d.truck_type ?? null, d.price ?? null, d.currency || 'UZS', d.title ?? null, d.description ?? null, d.contact || user.phone || null, d.trailer_type ?? null, d.trailer_capacity ?? null);
    await api('answerCallbackQuery', { callback_query_id: cb.id });
    const listingId = r.lastInsertRowid;
    if (opts.distance !== false) { const job = computeDistance(db, listingId).catch(() => {}); if (opts.defer) opts.defer(job); else await job; }
    // ulangan guruhlarga avtomatik yuborish (ilovadagi e'lon bilan bir xil)
    const row2 = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId);
    const markup = opts.botUsername ? { inline_keyboard: [[{ text: 'Ilovada ochish', url: `https://t.me/${opts.botUsername}` }]] } : undefined;
    for (const g of db.prepare('SELECT chat_id FROM groups WHERE owner_id = ? AND autopost = 1').all(user.id)) await notify(g.chat_id, groupPostText(row2, d.contact || user.phone), markup);
    return finish(`${L.published}\n${kindIcon(d.kind)} ${esc(d.from_city)}${d.to_city && d.to_city !== '—' ? ` → ${esc(d.to_city)}` : ''}`, origin ? { inline_keyboard: [[{ text: L.open, web_app: { url: `${origin}/?go=listing&id=${listingId}` } }]] } : undefined);
  }

  // Admin panelga kirish: faqat bitta umumiy parol bilan — botga /admin PAROL (parol Worker sirri ADMIN_PASSWORD).
  // Parol xabari chatdan o'chiriladi; noto'g'ri urinishlar cheklanadi; /adminchiqish — adminlikni qaytarib berish.
  const adminTries = new Map();
  async function claimAdmin(m) {
    const [cmd, ...rest] = m.text.trim().split(/\s+/);
    const code = rest.join(' ');
    const lang = getUser(m.from.id)?.lang || 'uz';
    if (cmd.split('@')[0] === '/adminchiqish') {
      db.prepare('UPDATE users SET is_admin = 0 WHERE tg_id = ?').run(m.from.id);
      return say(m.chat.id, "🔒 Admin huquqi o'chirildi.", mainMenu(lang, (opts.adminIds || []).includes(m.from.id)));
    }
    if (!code && isAdminTg(m.from.id)) return say(m.chat.id, '🛠 <b>Admin menyu yoqildi.</b>\nPastdagi «Admin panel» tugmasi boshqaruv bo\'limini ochadi.', mainMenu(lang, true));
    api('deleteMessage', { chat_id: m.chat.id, message_id: m.message_id }); // parol chatda qolmasin
    const secret = opts.adminClaim;
    if (!secret || !code) return;
    const now = Date.now();
    const tries = (adminTries.get(m.from.id) || []).filter((x) => now - x < 15 * 60000);
    if (tries.length >= 5) return say(m.chat.id, "⏳ Ko'p urinish. 15 daqiqadan keyin qayta urinib ko'ring.");
    const ok = code.length === secret.length && [...code].every((ch, i) => ch === secret[i]);
    if (!ok) { tries.push(now); adminTries.set(m.from.id, tries); return say(m.chat.id, "❌ Parol noto'g'ri."); }
    adminTries.delete(m.from.id);
    ensureUser(m.from);
    db.prepare('UPDATE users SET is_admin = 1 WHERE tg_id = ?').run(m.from.id);
    await say(m.chat.id, "✅ <b>Admin panelga kirdingiz.</b> Chiqish: /adminchiqish", mainMenu(lang, true));
    return say(m.chat.id, '🛠 <b>Admin panel</b>', origin ? { inline_keyboard: [[{ text: '🛠 Admin panelni ochish', web_app: { url: appUrl('admin') } }]] } : undefined);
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

  // Guruhni avtomatik ulash: egasi — xabar yozgan ro'yxatdan o'tgan odam, bo'lmasa umumiy tizim akkaunti (e'lonlar baribir guruhdan olinadi)
  function autoConnect(chat, from) {
    let owner = from && !from.is_bot ? db.prepare('SELECT id FROM users WHERE tg_id = ?').get(from.id) : null;
    if (!owner) {
      owner = db.prepare("SELECT id FROM users WHERE email = 'guruhlar@yukfargo.local'").get();
      if (!owner) { db.prepare("INSERT INTO users (email, name, role, onboarded, lang) VALUES ('guruhlar@yukfargo.local', 'Guruhlar', 'dispatcher', 1, 'uz')").run(); owner = db.prepare("SELECT id FROM users WHERE email = 'guruhlar@yukfargo.local'").get(); }
    }
    db.prepare('INSERT OR IGNORE INTO groups (chat_id, title, owner_id) VALUES (?,?,?)').run(chat.id, chat.title || null, owner.id);
  }
  async function ingest(m, body, edited = false, force = false) {
    const isAnon = m.from?.username === 'GroupAnonymousBot';
    if (!m.from || (m.from.is_bot && !isAnon)) return; // botlarning (shu jumladan o'z) xabarlari e'lon emas
    if (!db.prepare('SELECT 1 FROM groups WHERE chat_id = ?').get(m.chat.id)) autoConnect(m.chat, m.from); // bot xabarni ko'rayotgan ekan, guruh o'zi ulanadi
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
      const kind = ['cargo', 'transport', 'trailer'].includes(tag) ? tag : it.kind;
      const dk = dbKind(kind);
      const contact = it.contact || fallbackContact;
      // Takrorlar: bir xil yo'nalish/yuk/aloqa 48 soat ichida (bir nechta guruhga yoki qayta yozilgan) bir marta saqlanadi
      const same = db.prepare(`SELECT 1 FROM listings WHERE source = 'group' AND kind = ? AND from_city = ? AND to_city = ? AND COALESCE(weight, 0) = COALESCE(?, 0)
        AND COALESCE(truck_type, '') = COALESCE(?, '') AND COALESCE(contact, '') = COALESCE(?, '') AND created_at > datetime('now', '-48 hours')
        AND (? = 0 OR description = ?) LIMIT 1`)   // yo'nalishsiz e'lonlar matni bo'yicha solishtiriladi
        .get(dk.kind, it.from_city, it.to_city, it.weight, it.truck_type, contact, it.from_city === '—' && it.to_city === '—' ? 1 : 0, (it.text || body).slice(0, 1000));
      if (same) { dup++; continue; }
      const r = db.prepare(`INSERT OR IGNORE INTO listings (kind, is_trailer, owner_id, from_city, from_country, to_city, to_country, weight, truck_type, price, currency, title, description,
          source, source_chat, source_msg, source_part, source_title, author, contact, posted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'group',?,?,?,?,?,?,?)`)
        .run(dk.kind, dk.is_trailer, poster?.id || g.owner_id, it.from_city, it.from_country, it.to_city, it.to_country, it.weight, it.truck_type, it.price, it.currency || 'UZS', it.title || null, (it.text || body).slice(0, 1000),
          m.chat.id, m.message_id, i, m.chat.title || null, author || null, contact, m.date ? new Date(m.date * 1000).toISOString() : null);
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
    const existing = db.prepare('SELECT owner_id FROM groups WHERE chat_id = ?').get(ev.chat.id);
    if (!existing) autoConnect(ev.chat, ev.from);
    else if (owner && db.prepare("SELECT 1 FROM users WHERE id = ? AND email = 'guruhlar@yukfargo.local'").get(existing.owner_id)) db.prepare('UPDATE groups SET owner_id = ? WHERE chat_id = ?').run(owner.id, ev.chat.id); // tizim egasidan haqiqiy foydalanuvchiga o'tadi // ro'yxatdan o'tmagan bo'lsa ham ulanadi: yuklar o'zi saqlanaveradi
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
  return { start, setup, notify, api, sendDocument, reingest, handleUpdate: handle, template: TEMPLATE, isMember, requiredLink, requiredLinks };
}
