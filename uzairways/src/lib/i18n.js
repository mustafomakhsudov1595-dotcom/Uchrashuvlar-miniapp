// Tillar va interfeys matnlari. Asosiy til — rus (ru); uz va en bo'sh bo'lsa ru ko'rsatiladi.

import { AR } from './i18n-ar.js';

export const LANGS = ['ru', 'uz', 'en', 'ar'];
export const RTL = ['ar'];
export const isRtl = (lang) => RTL.includes(lang);
export const DEFAULT_LANG = 'ru';
export const LANG_NAMES = { ru: 'Русский', uz: "O'zbekcha", en: 'English', ar: 'العربية' };
export const HTML_LANG = { ru: 'ru', uz: 'uz', en: 'en', ar: 'ar' };
export const OG_LOCALE = { ru: 'ru_RU', uz: 'uz_UZ', en: 'en_US', ar: 'ar_AR' };

/** Ruscha → tilga mos maydon qiymati: `${field}_${lang}` → `${field}_ru` → `${field}` */
export function loc(row, field, lang) {
  if (!row) return '';
  for (const key of [`${field}_${lang}`, `${field}_ru`, field]) {
    const v = row[key];
    if (v !== null && v !== undefined && String(v).trim() !== '') return String(v);
  }
  return '';
}

export const L = (lang, path = '/') => {
  const p = path.startsWith('/') ? path : '/' + path;
  if (lang === DEFAULT_LANG) return p;
  return p === '/' ? `/${lang}` : `/${lang}${p}`;
};

const D = {
  // navigatsiya
  'tab.home': { ru: 'Главная', uz: 'Asosiy', en: 'Home' },
  'tab.dirs': { ru: 'Города', uz: 'Shaharlar', en: 'Cities' },
  'tab.schedule': { ru: 'Рейсы', uz: 'Reyslar', en: 'Flights' },
  'tab.call': { ru: 'Звонок', uz: "Qo'ng'iroq", en: 'Call' },
  'tab.contacts': { ru: 'Контакты', uz: 'Aloqa', en: 'Contacts' },
  'nav.tickets': { ru: 'Авиабилеты', uz: 'Aviachiptalar', en: 'Flight tickets' },
  'tk.sub': { ru: 'Актуальные цены на рейсы по датам. Выберите билет и оформите онлайн или оставьте заявку.', uz: 'Sanalar bo‘yicha dolzarb narxlar. Chiptani tanlang va onlayn rasmiylashtiring yoki ariza qoldiring.', en: 'Current fares by date. Pick a ticket and book online or send a request.' },
  'tk.from': { ru: 'Откуда', uz: 'Qayerdan', en: 'From' },
  'tk.to': { ru: 'Куда', uz: 'Qayerga', en: 'To' },
  'tk.date': { ru: 'Дата вылета', uz: 'Uchish sanasi', en: 'Departure date' },
  'tk.any': { ru: 'Любой', uz: 'Istalgan', en: 'Any' },
  'tk.find': { ru: 'Найти билеты', uz: 'Chiptalarni qidirish', en: 'Find tickets' },
  'tk.reset': { ru: 'Сбросить', uz: 'Tozalash', en: 'Reset' },
  'tk.empty': { ru: 'По вашему запросу билетов пока нет. Оставьте заявку — подберём лучший вариант.', uz: 'So‘rovingiz bo‘yicha hozircha chipta yo‘q. Ariza qoldiring — eng yaxshi variantni tanlab beramiz.', en: 'No tickets found for your search yet. Send a request and we will find the best option.' },
  'tk.direct': { ru: 'Без пересадок', uz: 'Transfersiz', en: 'Direct' },
  'tk.stop': { ru: 'С пересадкой', uz: 'Transfer bilan', en: 'With a stop' },
  'tk.economy': { ru: 'Эконом', uz: 'Ekonom', en: 'Economy' },
  'tk.business': { ru: 'Бизнес', uz: 'Biznes', en: 'Business' },
  'tk.bag': { ru: 'Багаж', uz: 'Yuk', en: 'Baggage' },
  'tk.hand': { ru: 'Ручная кладь', uz: 'Qo‘l yuki', en: 'Hand baggage' },
  'tk.refund': { ru: 'Возвратный', uz: 'Qaytariladi', en: 'Refundable' },
  'tk.norefund': { ru: 'Невозвратный', uz: 'Qaytarilmaydi', en: 'Non-refundable' },
  'tk.seats': { ru: 'Осталось мест', uz: 'Qolgan o‘rinlar', en: 'Seats left' },
  'tk.per': { ru: 'за 1 пассажира', uz: '1 yo‘lovchi uchun', en: 'per passenger' },
  'tk.hot': { ru: 'Горячие авиабилеты', uz: 'Qaynoq aviachiptalar', en: 'Hot flight tickets' },
  'tk.hot_sub': { ru: 'Ближайшие вылеты по лучшим ценам', uz: 'Eng yaqin parvozlar — eng yaxshi narxlarda', en: 'Nearest departures at the best prices' },
  'tk.all': { ru: 'Все билеты', uz: 'Barcha chiptalar', en: 'All tickets' },
  'tk.kg': { ru: 'кг', uz: 'kg', en: 'kg' },
  'nav.privacy': { ru: "Политика конфиденциальности", uz: "Maxfiylik siyosati", en: "Privacy policy" },
  'nav.terms': { ru: "Условия использования", uz: "Foydalanish shartlari", en: "Terms of use" },
  'cookie.text': { ru: "Мы используем cookie и аналитику, чтобы сайт работал лучше. Продолжая пользоваться сайтом, вы соглашаетесь с политикой конфиденциальности.", uz: "Sayt yaxshiroq ishlashi uchun cookie va analitikadan foydalanamiz. Saytdan foydalanishda davom etib, maxfiylik siyosatiga rozilik bildirasiz.", en: "We use cookies and analytics to improve the site. By continuing to use it, you agree to our privacy policy." },
  'cookie.ok': { ru: "Понятно", uz: "Tushunarli", en: "Got it" },
  'al.title': { ru: "Следить за ценой", uz: "Narxni kuzatish", en: "Watch the price" },
  'al.sub': { ru: "Оставьте телефон — мы сообщим, когда появится выгодный билет на это направление.", uz: "Telefon raqamingizni qoldiring — bu yo‘nalishda qulay chipta paydo bo‘lsa, xabar beramiz.", en: "Leave your phone — we will let you know when a good fare appears on this route." },
  'al.price': { ru: "Желаемая цена до (необязательно)", uz: "Istalgan narx (ixtiyoriy, gacha)", en: "Target price up to (optional)" },
  'al.btn': { ru: "Следить за ценой", uz: "Kuzatishni boshlash", en: "Start watching" },
  'al.ok': { ru: "Готово! Мы сообщим, когда найдём подходящий билет.", uz: "Tayyor! Mos chipta topilganda xabar beramiz.", en: "Done! We will notify you when we find a suitable ticket." },
  'cal.title': { ru: "Календарь низких цен", uz: "Arzon narxlar kalendari", en: "Low-fare calendar" },
  'cal.sub': { ru: "Самая низкая цена по каждой дате вылета", uz: "Har bir uchish sanasi bo‘yicha eng arzon narx", en: "Lowest price for each departure date" },
  'rv.title': { ru: "Отзывы клиентов", uz: "Mijozlar sharhlari", en: "Customer reviews" },
  'rv.sub': { ru: "Что говорят те, кто уже летал с нами", uz: "Biz bilan uchganlar nima deydi", en: "What passengers who flew with us say" },
  'rv.write': { ru: "Оставить отзыв", uz: "Sharh qoldirish", en: "Leave a review" },
  'rf.title': { ru: "Частые вопросы: {a} — {b}", uz: "Ko‘p so‘raladigan savollar: {a} — {b}", en: "FAQ: {a} — {b}" },
  'rf.q1': { ru: "Сколько стоит билет {a} — {b}?", uz: "{a} — {b} chiptasi qancha turadi?", en: "How much is a {a} — {b} ticket?" },
  'rf.a1': { ru: "Цена билета {a} — {b}: {price}. Актуальные цены по датам — в календаре выше.", uz: "{a} — {b} chiptasi narxi: {price}. Sanalar bo‘yicha dolzarb narxlar yuqoridagi kalendarda.", en: "The {a} — {b} fare is {price}. See current prices by date in the calendar above." },
  'rf.q2': { ru: "Как купить билет {a} — {b}?", uz: "{a} — {b} chiptasini qanday xarid qilaman?", en: "How do I buy a {a} — {b} ticket?" },
  'rf.a2': { ru: "Выберите дату и нажмите «Купить билет» или оставьте заявку — менеджер свяжется с вами и оформит билет без скрытых комиссий.", uz: "Sanani tanlab «Chipta xarid qilish» tugmasini bosing yoki ariza qoldiring — menejer siz bilan bog‘lanib, chiptani yashirin komissiyalarsiz rasmiylashtiradi.", en: "Pick a date and press “Buy a ticket”, or send a request — a manager will contact you and issue the ticket with no hidden fees." },
  'rf.q3': { ru: "Какой багаж включён в билет?", uz: "Chiptaga qancha yuk kiradi?", en: "What baggage is included?" },
  'rf.a3': { ru: "Как правило, 23 кг багажа и 8 кг ручной клади. Точные условия указаны в карточке каждого билета.", uz: "Odatda 23 kg yuk va 8 kg qo‘l yuki. Aniq shartlar har bir chipta kartochkasida ko‘rsatilgan.", en: "Usually 23 kg of checked baggage and 8 kg of hand baggage. Exact terms are shown on each ticket card." },
  'rf.q4': { ru: "Можно ли вернуть билет?", uz: "Chiptani qaytarish mumkinmi?", en: "Can the ticket be refunded?" },
  'rf.a4': { ru: "Условия возврата зависят от тарифа и отмечены в карточке билета. Наши менеджеры помогут оформить возврат.", uz: "Qaytarish shartlari tarifga bog‘liq va chipta kartochkasida belgilangan. Menejerlarimiz qaytarishni rasmiylashtirishga yordam beradi.", en: "Refund terms depend on the fare and are marked on the ticket card. Our managers will help you with a refund." },
  'nav.home': { ru: 'Главная', uz: 'Bosh sahifa', en: 'Home' },
  'nav.directions': { ru: 'Направления', uz: "Yo'nalishlar", en: 'Destinations' },
  'nav.offers': { ru: 'Спецпредложения', uz: 'Maxsus takliflar', en: 'Special offers' },
  'nav.schedule': { ru: 'Расписание', uz: 'Reyslar jadvali', en: 'Schedule' },
  'nav.news': { ru: 'Новости', uz: 'Yangiliklar', en: 'News' },
  'nav.about': { ru: 'О нас', uz: 'Biz haqimizda', en: 'About us' },
  'nav.rules': { ru: 'Правила оформления', uz: 'Rasmiylashtirish qoidalari', en: 'Ticketing rules' },
  'nav.contacts': { ru: 'Контакты', uz: 'Kontaktlar', en: 'Contacts' },
  'nav.menu': { ru: 'Меню', uz: 'Menyu', en: 'Menu' },
  'nav.skip': { ru: 'Перейти к содержимому', uz: "Mazmunga o'tish", en: 'Skip to content' },

  // umumiy tugmalar
  'cta.call': { ru: 'Позвонить', uz: "Qo'ng'iroq qilish", en: 'Call us' },
  'cta.request': { ru: 'Оставить заявку', uz: 'Ariza qoldirish', en: 'Request a ticket' },
  'cta.order': { ru: 'Заказать билет', uz: 'Chipta buyurtma qilish', en: 'Order a ticket' },
  'cta.details': { ru: 'Подробнее', uz: 'Batafsil', en: 'Learn more' },
  'cta.read': { ru: 'Читать далее', uz: "Batafsil o'qish", en: 'Read more' },
  'cta.all_directions': { ru: 'Все направления', uz: "Barcha yo'nalishlar", en: 'All destinations' },
  'cta.all_offers': { ru: 'Все предложения', uz: 'Barcha takliflar', en: 'All offers' },
  'cta.all_news': { ru: 'Все новости', uz: 'Barcha yangiliklar', en: 'All news' },
  'cta.full_schedule': { ru: 'Полное расписание', uz: "To'liq jadval", en: 'Full schedule' },
  'cta.book_online': { ru: 'Забронировать онлайн', uz: 'Onlayn bron qilish', en: 'Book online' },
  'cta.back': { ru: 'Назад', uz: 'Orqaga', en: 'Back' },
  'cta.write_tg': { ru: 'Написать в Telegram', uz: 'Telegramda yozish', en: 'Message on Telegram' },
  'cta.write_wa': { ru: 'Написать в WhatsApp', uz: 'WhatsApp’da yozish', en: 'Message on WhatsApp' },

  // qidiruv / forma
  'search.title': { ru: 'Подберём билет за вас', uz: 'Chiptani siz uchun tanlaymiz', en: "We'll find your ticket" },
  'search.sub': { ru: 'Укажите маршрут — менеджер перезвонит и назовёт лучшую цену', uz: "Yo'nalishni ko'rsating — menejer qo'ng'iroq qilib, eng yaxshi narxni aytadi", en: 'Tell us your route — a manager will call back with the best price' },
  'search.from': { ru: 'Откуда', uz: 'Qayerdan', en: 'From' },
  'search.to': { ru: 'Куда', uz: 'Qayerga', en: 'To' },
  'search.date': { ru: 'Дата вылета', uz: 'Uchish sanasi', en: 'Departure date' },
  'search.submit': { ru: 'Найти билет', uz: 'Chipta topish', en: 'Find a ticket' },
  'form.title': { ru: 'Оставить заявку', uz: 'Ariza qoldirish', en: 'Send a request' },
  'form.sub': { ru: 'Перезвоним в течение 15 минут в рабочее время', uz: "Ish vaqtida 15 daqiqa ichida qo'ng'iroq qilamiz", en: "We'll call you back within 15 minutes during working hours" },
  'form.name': { ru: 'Ваше имя', uz: 'Ismingiz', en: 'Your name' },
  'form.phone': { ru: 'Телефон', uz: 'Telefon', en: 'Phone' },
  'form.message': { ru: 'Комментарий', uz: 'Izoh', en: 'Comment' },
  'form.send': { ru: 'Отправить', uz: 'Yuborish', en: 'Send' },
  'form.sending': { ru: 'Отправляем…', uz: 'Yuborilmoqda…', en: 'Sending…' },
  'form.ok_title': { ru: 'Заявка отправлена!', uz: 'Ariza yuborildi!', en: 'Request sent!' },
  'form.ok_text': { ru: 'Мы свяжемся с вами в ближайшее время.', uz: "Tez orada siz bilan bog'lanamiz.", en: 'We will contact you shortly.' },
  'form.error': { ru: 'Не удалось отправить. Проверьте данные и попробуйте ещё раз.', uz: "Yuborib bo'lmadi. Ma'lumotlarni tekshirib, qayta urinib ko'ring.", en: 'Could not send. Please check the data and try again.' },
  'form.rate': { ru: 'Слишком много попыток. Попробуйте через минуту.', uz: "Juda ko'p urinish. Bir daqiqadan so'ng qayta urinib ko'ring.", en: 'Too many attempts. Please try again in a minute.' },
  'form.privacy': { ru: 'Нажимая кнопку, вы соглашаетесь на обработку персональных данных.', uz: "Tugmani bosish orqali shaxsiy ma'lumotlarni qayta ishlashga rozilik bildirasiz.", en: 'By clicking the button you agree to the processing of personal data.' },
  'form.close': { ru: 'Закрыть', uz: 'Yopish', en: 'Close' },

  // bosh sahifa bo'limlari
  'home.why': { ru: 'Почему выбирают нас', uz: 'Nega bizni tanlashadi', en: 'Why choose us' },
  'home.directions': { ru: 'Популярные направления', uz: "Mashhur yo'nalishlar", en: 'Popular destinations' },
  'home.directions_sub': { ru: 'Выгодные авиабилеты по самым востребованным маршрутам', uz: "Eng talabgir yo'nalishlar bo'yicha qulay aviachiptalar", en: 'Great fares on the most popular routes' },
  'home.offers': { ru: 'Горячие предложения', uz: 'Qaynoq takliflar', en: 'Hot offers' },
  'home.offers_sub': { ru: 'Чартерные рейсы и акции — количество мест ограничено', uz: 'Charter reyslar va aksiyalar — joylar soni cheklangan', en: 'Charter flights and promotions — seats are limited' },
  'home.news': { ru: 'Новости и акции', uz: 'Yangiliklar va aksiyalar', en: 'News & promotions' },
  'home.partners': { ru: 'Авиакомпании-партнёры', uz: 'Hamkor aviakompaniyalar', en: 'Partner airlines' },
  'home.faq': { ru: 'Частые вопросы', uz: "Ko'p so'raladigan savollar", en: 'Frequently asked questions' },
  'home.cta_title': { ru: 'Готовы лететь?', uz: 'Uchishga tayyormisiz?', en: 'Ready to fly?' },
  'home.cta_text': { ru: 'Оставьте заявку — подберём лучший рейс и цену.', uz: "Ariza qoldiring — eng yaxshi reys va narxni tanlaymiz.", en: "Leave a request — we'll find the best flight and price." },
  'home.all': { ru: 'Все', uz: 'Barchasi', en: 'All' },

  // yo'nalish / taklif
  'dir.from_price': { ru: 'от', uz: 'dan', en: 'from' },
  'dir.empty': { ru: 'Направления скоро появятся.', uz: "Yo'nalishlar tez orada paydo bo'ladi.", en: 'Destinations coming soon.' },
  'offer.date': { ru: 'Вылет', uz: 'Uchish', en: 'Departure' },
  'offer.empty': { ru: 'Сейчас нет актуальных предложений. Оставьте заявку — подберём варианты.', uz: "Hozircha dolzarb takliflar yo'q. Ariza qoldiring — variantlarni tanlab beramiz.", en: 'No current offers right now. Leave a request and we will find options.' },
  'offer.left': { ru: 'осталось', uz: 'qoldi', en: 'left' },
  'offer.days': { ru: 'дн.', uz: 'kun', en: 'days' },
  'offer.today': { ru: 'сегодня', uz: 'bugun', en: 'today' },

  // jadval
  'sch.regular': { ru: 'Регулярные рейсы', uz: 'Muntazam reyslar', en: 'Regular flights' },
  'sch.lowcost': { ru: 'Лоукост', uz: 'Lowcost', en: 'Low-cost' },
  'sch.search': { ru: 'Поиск по городу или коду…', uz: 'Shahar yoki kod bo‘yicha qidirish…', en: 'Search by city or code…' },
  'sch.flight': { ru: 'Рейс', uz: 'Reys', en: 'Flight' },
  'sch.route': { ru: 'Маршрут', uz: "Yo'nalish", en: 'Route' },
  'sch.dep': { ru: 'Вылет', uz: 'Uchish', en: 'Departure' },
  'sch.days': { ru: 'Дни', uz: 'Kunlar', en: 'Days' },
  'sch.duration': { ru: 'В пути', uz: "Yo'lda", en: 'Duration' },
  'sch.period': { ru: 'Период', uz: 'Davr', en: 'Period' },
  'sch.daily': { ru: 'Ежедневно', uz: 'Har kuni', en: 'Daily' },
  'sch.empty': { ru: 'Рейсы не найдены.', uz: 'Reyslar topilmadi.', en: 'No flights found.' },
  'sch.over': { ru: 'период завершён', uz: 'davr tugagan', en: 'period ended' },
  'sch.h': { ru: 'ч', uz: 's', en: 'h' },
  'sch.m': { ru: 'мин', uz: 'daq', en: 'min' },
  'sch.km': { ru: 'км', uz: 'km', en: 'km' },
  'sch.note': { ru: 'Расписание может меняться. Актуальные рейсы и цены уточняйте у менеджера.', uz: "Jadval o'zgarishi mumkin. Dolzarb reys va narxlarni menejerdan so'rang.", en: 'The schedule may change. Please confirm current flights and prices with a manager.' },
  'day.1': { ru: 'Пн', uz: 'Du', en: 'Mon' },
  'day.2': { ru: 'Вт', uz: 'Se', en: 'Tue' },
  'day.3': { ru: 'Ср', uz: 'Ch', en: 'Wed' },
  'day.4': { ru: 'Чт', uz: 'Pa', en: 'Thu' },
  'day.5': { ru: 'Пт', uz: 'Ju', en: 'Fri' },
  'day.6': { ru: 'Сб', uz: 'Sh', en: 'Sat' },
  'day.7': { ru: 'Вс', uz: 'Ya', en: 'Sun' },

  // yangiliklar
  'news.empty': { ru: 'Новостей пока нет.', uz: "Hozircha yangiliklar yo'q.", en: 'No news yet.' },
  'news.related': { ru: 'Другие новости', uz: 'Boshqa yangiliklar', en: 'More news' },
  'news.prev': { ru: 'Назад', uz: 'Oldingi', en: 'Previous' },
  'news.next': { ru: 'Далее', uz: 'Keyingi', en: 'Next' },

  // sahifalar
  'about.more': { ru: 'Наши преимущества', uz: 'Bizning afzalliklarimiz', en: 'Our advantages' },
  'rules.note': { ru: 'Остались вопросы по оформлению? Мы поможем.', uz: "Rasmiylashtirish bo'yicha savollar qoldimi? Yordam beramiz.", en: 'Questions about ticketing? We will help.' },
  'contacts.phones': { ru: 'Телефоны', uz: 'Telefonlar', en: 'Phones' },
  'contacts.address': { ru: 'Адрес', uz: 'Manzil', en: 'Address' },
  'contacts.hours': { ru: 'Режим работы', uz: 'Ish vaqti', en: 'Working hours' },
  'contacts.write': { ru: 'Напишите нам', uz: 'Bizga yozing', en: 'Write to us' },
  'contacts.map': { ru: 'Мы на карте', uz: 'Xaritada biz', en: 'Find us on the map' },
  'contacts.email': { ru: 'Эл. почта', uz: 'Elektron pochta', en: 'Email' },

  // footer / boshqa
  'footer.nav': { ru: 'Навигация', uz: 'Navigatsiya', en: 'Navigation' },
  'footer.contacts': { ru: 'Контакты', uz: 'Kontaktlar', en: 'Contacts' },
  'footer.rights': { ru: 'Все права защищены.', uz: 'Barcha huquqlar himoyalangan.', en: 'All rights reserved.' },
  'footer.social': { ru: 'Мы в соцсетях', uz: 'Ijtimoiy tarmoqlarda', en: 'Follow us' },
  '404.title': { ru: 'Страница не найдена', uz: 'Sahifa topilmadi', en: 'Page not found' },
  '404.text': { ru: 'Возможно, страница была перемещена или удалена.', uz: "Sahifa ko'chirilgan yoki o'chirilgan bo'lishi mumkin.", en: 'The page may have been moved or removed.' },
  '404.home': { ru: 'На главную', uz: 'Bosh sahifaga', en: 'Back to home' },
  'lang.label': { ru: 'Язык', uz: 'Til', en: 'Language' },
  'direct': { ru: 'Прямой рейс', uz: "To'g'ridan-to'g'ri reys", en: 'Direct flight' },
  'ticket': { ru: 'Авиабилеты', uz: 'Aviachiptalar', en: 'Flights' },
  // onlayn bron, ishonch, qadamlar, yo'nalish sahifasi
  'search.online': { ru: 'Поиск авиабилетов онлайн', uz: 'Aviachiptalarni onlayn qidirish', en: 'Search flights online' },
  'search.online_sub': { ru: 'Сравните цены и купите билет за несколько минут', uz: 'Narxlarni solishtiring va chiptani bir necha daqiqada xarid qiling', en: 'Compare prices and buy a ticket in minutes' },
  'book.tab_online': { ru: 'Онлайн-поиск билетов', uz: 'Onlayn chipta qidirish', en: 'Search flights online' },
  'book.tab_request': { ru: 'Подобрать по заявке', uz: 'Ariza orqali tanlash', en: 'Request a quote' },
  'book.hot': { ru: 'Горячие даты — купить в один клик', uz: 'Qaynoq sanalar — bir bosishda xarid', en: 'Hot dates — buy in one click' },
  'book.t1': { ru: 'Без скрытых комиссий', uz: 'Yashirin komissiyalarsiz', en: 'No hidden fees' },
  'book.t2': { ru: 'Электронный билет на e-mail', uz: 'Elektron chipta e-mailga', en: 'E-ticket by e-mail' },
  'book.t3': { ru: 'Менеджер на связи', uz: 'Menejer aloqada', en: 'Manager on call' },
  'book.help': { ru: 'Нужна помощь с билетом?', uz: 'Chipta bo‘yicha yordam kerakmi?', en: 'Need help with a ticket?' },
  'cta.buy': { ru: 'Купить билет', uz: 'Chipta xarid qilish', en: 'Buy a ticket' },
  'sc.find': { ru: 'Найти билеты', uz: 'Chipta qidirish', en: 'Find tickets' },
  'sc.lead': { ru: 'Оставить заявку', uz: 'Ariza qoldirish', en: 'Send a request' },
  'trust.1.t': { ru: 'По всем направлениям', uz: "Barcha yo'nalishlar bo'yicha", en: 'All destinations' },
  'trust.1.d': { ru: 'Россия, Узбекистан, Таджикистан, Кыргызстан, ОАЭ, Турция', uz: "Rossiya, O'zbekiston, Tojikiston, Qirg'iziston, BAA, Turkiya", en: 'Russia, Uzbekistan, Tajikistan, Kyrgyzstan, UAE, Turkey' },
  'trust.2.t': { ru: 'Самые низкие цены', uz: 'Eng past narxlar', en: 'Lowest prices' },
  'trust.2.d': { ru: 'Без скрытых комиссий и сборов', uz: "Yashirin komissiya va yig'imlarsiz", en: 'No hidden fees or commissions' },
  'trust.3.t': { ru: 'Удобные маршруты', uz: 'Qulay marshrutlar', en: 'Convenient routes' },
  'trust.3.d': { ru: 'Прямые рейсы и лучшие пересадки', uz: "To'g'ridan-to'g'ri reyslar va eng yaxshi ulanishlar", en: 'Direct flights and the best connections' },
  'trust.4.t': { ru: 'Поддержка на связи', uz: "Qo'llab-quvvatlash doim aloqada", en: 'Support at hand' },
  'trust.4.d': { ru: 'Телефон, Telegram и WhatsApp', uz: 'Telefon, Telegram va WhatsApp', en: 'Phone, Telegram and WhatsApp' },
  'steps.title': { ru: 'Как купить билет', uz: 'Chiptani qanday sotib olish mumkin', en: 'How to buy a ticket' },
  'steps.sub': { ru: 'Три простых шага — и электронный билет у вас', uz: "Uch oddiy qadam — va elektron chipta sizda", en: 'Three simple steps and your e-ticket is ready' },
  'steps.1.t': { ru: 'Выберите рейс', uz: 'Reysni tanlang', en: 'Choose a flight' },
  'steps.1.d': { ru: 'Укажите маршрут и дату в форме поиска', uz: "Qidiruv shaklida yo'nalish va sanani ko'rsating", en: 'Enter your route and date in the search form' },
  'steps.2.t': { ru: 'Оформите онлайн или по заявке', uz: "Onlayn yoki ariza orqali rasmiylashtiring", en: 'Book online or by request' },
  'steps.2.d': { ru: 'Оплатите на сайте или оставьте заявку — менеджер поможет', uz: "Saytda to'lang yoki ariza qoldiring — menejer yordam beradi", en: 'Pay online or leave a request — a manager will help' },
  'steps.3.t': { ru: 'Получите электронный билет', uz: 'Elektron chiptani oling', en: 'Get your e-ticket' },
  'steps.3.d': { ru: 'Билет придёт на e-mail, менеджер на связи до вылета', uz: "Chipta e-mailingizga keladi, menejer uchishgacha aloqada", en: 'The ticket arrives by e-mail; a manager stays in touch until departure' },
  'route.h1': { ru: 'Авиабилеты {a} — {b}', uz: '{a} — {b} aviachiptalari', en: 'Flights {a} — {b}' },
  'route.sub': { ru: 'Цены, расписание и онлайн-бронирование', uz: 'Narxlar, reyslar jadvali va onlayn bron', en: 'Prices, schedule and online booking' },
  'route.price': { ru: 'Цена от', uz: 'Narx', en: 'Price from' },
  'route.find': { ru: 'Выберите дату вылета и найдите билеты', uz: 'Uchish sanasini tanlab, chiptalarni qidiring', en: 'Pick a departure date and find tickets' },
  'route.offers': { ru: 'Выгодные предложения по маршруту', uz: "Yo'nalish bo'yicha qulay takliflar", en: 'Special offers on this route' },
  'route.flights': { ru: 'Регулярные рейсы по маршруту', uz: "Yo'nalish bo'yicha muntazam reyslar", en: 'Scheduled flights on this route' },
  'route.related': { ru: 'Другие направления из {a}', uz: "{a} dan boshqa yo'nalishlar", en: 'More destinations from {a}' },
  'route.about': { ru: 'Купить авиабилеты {a} — {b}: актуальные цены и удобные рейсы. Оформите билет онлайн или оставьте заявку — менеджер подберёт лучший вариант.', uz: "{a} — {b} aviachiptalarini sotib oling: dolzarb narxlar va qulay reyslar. Onlayn rasmiylashtiring yoki ariza qoldiring — menejer eng yaxshi variantni tanlaydi.", en: 'Buy flights {a} — {b}: current prices and convenient schedules. Book online or leave a request and a manager will find the best option.' },
  // dizayn 2.0
  'cta.explore': { ru: 'Смотреть направления', uz: "Yo'nalishlarni ko'rish", en: 'Explore destinations' },
  'home.eyebrow': { ru: 'Авиакасса · с 2010 года', uz: 'Aviakassa · 2010-yildan', en: 'Flight ticket agency · since 2010' },
  'home.scroll': { ru: 'Листайте', uz: 'Pastga suring', en: 'Scroll' },
  'home.route_label': { ru: 'Наша маршрутная сеть', uz: 'Reyslar tarmog‘imiz', en: 'Our route network' },
  'home.pass_label': { ru: 'Посадочный талон', uz: 'Bort talon', en: 'Boarding pass' },
  'home.map_title': { ru: 'Из Москвы и Санкт-Петербурга по всему Узбекистану', uz: "Moskva va Sankt-Peterburgdan butun O'zbekiston bo'ylab", en: 'From Moscow & St Petersburg across Uzbekistan' },
  'offer.boarding': { ru: 'Посадочный талон', uz: 'Bort talon', en: 'Boarding pass' },
  'offer.price': { ru: 'Цена', uz: 'Narx', en: 'Price' },
  'sch.board': { ru: 'Табло вылетов', uz: 'Uchish tablosi', en: 'Departures' },
};

export const t = (key, lang) => (lang === 'ar' ? AR[key] : D[key]?.[lang]) ?? D[key]?.ru ?? key;
export const hasKey = (key) => key in D;
export const allKeys = () => Object.keys(D);

/** Davomiylik: 225 → "3 ч 45 мин" */
export function duration(min, lang) {
  const n = Number(min);
  if (!n) return '';
  const h = Math.floor(n / 60);
  const m = n % 60;
  return [h ? `${h} ${t('sch.h', lang)}` : '', m ? `${m} ${t('sch.m', lang)}` : ''].filter(Boolean).join(' ');
}

const UZ_M = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export function formatDateShort(iso, lang) {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(iso ?? '');
  if (lang === 'uz') return `${+m[3]} ${UZ_M[+m[2] - 1].slice(0, 3)}`;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const loc = { ru: 'ru-RU', uz: 'uz-UZ', en: 'en-GB', ar: 'ar-u-nu-latn' }[lang] || 'ru-RU';
  try {
    return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d).replace('.', '');
  } catch {
    return `${m[3]}.${m[2]}`;
  }
}

export function formatDate(iso, lang) {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(iso ?? '');
  if (lang === 'uz') return `${+m[3]}-${UZ_M[+m[2] - 1]}, ${m[1]}`;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const loc = { ru: 'ru-RU', uz: 'uz-UZ', en: 'en-GB', ar: 'ar-u-nu-latn' }[lang] || 'ru-RU';
  try {
    return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
  } catch {
    return `${m[3]}.${m[2]}.${m[1]}`;
  }
}
