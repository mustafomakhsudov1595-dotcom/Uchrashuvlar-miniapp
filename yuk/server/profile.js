// Botning profildagi "haqida" (bio) va bo'sh chatda ko'rinadigan tavsifi (uz / ru / en).
// Qo'llash: BOT_TOKEN=... node scripts/set-profile.mjs
export const PROFILE = {
  uz: {
    short: "📦 Butun dunyo bo'ylab yuk va transport: tezkor qidiruv, aniq masofa, to'g'ridan-to'g'ri aloqa. 🚚",
    long: `🚛 Yuk va transport markazi

🔍 Yo'nalishni yozing — e'lonlarni topib beraman: «Buxoro Eron», «Toshkent Moskva tent»
📢 Yuk yoki mashinangiz e'lonini bir daqiqada joylang
🌍 O'zbekiston ichida va xalqaro yo'nalishlar, masofa km da
👥 Telegram guruhlaringizdagi yuk xabarlari avtomatik e'longa aylanadi (#yuk)
💬 Yuk egasi bilan to'g'ridan-to'g'ri aloqa

▶️ Boshlash uchun /start ni bosing`,
  },
  ru: {
    short: '📦 Грузы и транспорт по всему миру: быстрый поиск, точное расстояние, прямая связь. 🚚',
    long: `🚛 Центр грузов и транспорта

🔍 Напишите маршрут — я найду объявления: «Бухара Иран», «Ташкент Москва тент»
📢 Разместите груз или машину за минуту
🌍 Узбекистан и международные направления, расстояние в км
👥 Сообщения о грузах из ваших Telegram-групп автоматически становятся объявлениями (#yuk)
💬 Прямая связь с владельцем груза

▶️ Нажмите /start, чтобы начать`,
  },
  en: {
    short: '📦 Cargo & trucks worldwide: quick search, exact distance, direct contact. 🚚',
    long: `🚛 Cargo & transport hub

🔍 Type a route and I will find listings: “Bukhara Iran”, “Tashkent Moscow tent”
📢 Post your cargo or truck in a minute
🌍 Domestic and international routes, distance in km
👥 Cargo posts from your Telegram groups become listings automatically (#yuk)
💬 Talk directly to the cargo owner

▶️ Tap /start to begin`,
  },
};

// api(method, body) -> Telegram javobi. Birinchi til (uz) umumiy tavsif bo'ladi, qolganlari til bo'yicha.
export async function applyProfile(api) {
  const out = [];
  for (const [lang, p] of Object.entries(PROFILE)) {
    const extra = lang === 'uz' ? {} : { language_code: lang };
    out.push([`short/${lang}`, (await api('setMyShortDescription', { short_description: p.short, ...extra })).ok]);
    out.push([`long/${lang}`, (await api('setMyDescription', { description: p.long, ...extra })).ok]);
    if (lang === 'uz') { // uz uchun til kodi bilan ham yozamiz (uzbek tilidagi foydalanuvchilarga)
      out.push(['short/uz-lang', (await api('setMyShortDescription', { short_description: p.short, language_code: 'uz' })).ok]);
      out.push(['long/uz-lang', (await api('setMyDescription', { description: p.long, language_code: 'uz' })).ok]);
    }
  }
  return out;
}
