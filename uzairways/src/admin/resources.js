// Admin panel resurslari ta'rifi. Server tekshiruvi ham, brauzerdagi formalar ham shundan quriladi.
import { ICON_NAMES } from '../site/icons.js';
import { PAGE_KEYS } from '../lib/data.js';

// maydon yordamchilari
const f = (n, l, t = 'text', extra = {}) => ({ n, l, t, ...extra });
const i18n = (n, l, t = 'text', extra = {}) => ({ n, l, t, i18n: true, ...extra });

export const PAGE_LABELS = {
  schedule: 'Reyslar jadvali', directions: "Yo'nalishlar", charters: 'Maxsus takliflar', news: 'Yangiliklar',
  rules: 'Rasmiylashtirish qoidalari', abouts: 'Biz haqimizda', contacts: 'Kontaktlar',
};

export const RESOURCES = {
  sliders: {
    table: 'sliders', title: 'Slayder', single: 'slayd', sortable: true, toggle: true, order: 'sort ASC, id DESC',
    list: ['image', 'title', 'subtitle'],
    fields: [
      f('image', 'Rasm (1920×800 tavsiya)', 'image', { req: true }),
      i18n('title', 'Sarlavha'), i18n('subtitle', 'Qisqa matn', 'textarea', { rows: 2 }),
      i18n('button_text', 'Tugma matni'), f('button_link', 'Tugma havolasi (masalan /contacts)', 'text'),
    ],
  },
  features: {
    table: 'features', title: 'Afzalliklar', single: 'afzallik', sortable: true, toggle: true, order: 'sort ASC, id DESC',
    list: ['icon', 'title', 'text'],
    fields: [f('icon', 'Ikonka', 'select', { options: ICON_NAMES }), i18n('title', 'Sarlavha', 'text', { req: true }), i18n('text', 'Matn', 'textarea', { rows: 3 })],
  },
  stats: {
    table: 'stats', title: 'Raqamlar', single: 'raqam', sortable: true, toggle: true, order: 'sort ASC, id DESC',
    list: ['value', 'label'],
    fields: [f('value', 'Qiymat', 'number', { req: true }), f('suffix', 'Qo‘shimcha (+, %, k)', 'text', { max: 10 }), f('icon', 'Ikonka', 'select', { options: ICON_NAMES }), i18n('label', 'Izoh', 'text', { req: true })],
  },
  partners: {
    table: 'partners', title: 'Hamkorlar', single: 'hamkor', sortable: true, toggle: true, order: 'sort ASC, id DESC',
    list: ['logo', 'name'],
    fields: [f('name', 'Nomi', 'text', { req: true }), f('logo', 'Logotip', 'image', { req: true }), f('url', 'Havola (ixtiyoriy)', 'text')],
  },
  faqs: {
    table: 'faqs', title: 'Savol-javob', single: 'savol', sortable: true, toggle: true, order: 'sort ASC, id DESC',
    list: ['question'],
    fields: [i18n('question', 'Savol', 'text', { req: true }), i18n('answer', 'Javob', 'textarea', { rows: 5 })],
  },
  direction_categories: {
    table: 'direction_categories', title: 'Shaharlar (kategoriyalar)', single: 'kategoriya', sortable: true, order: 'sort ASC, id ASC',
    list: ['name'],
    fields: [i18n('name', 'Nomi', 'text', { req: true })],
  },
  directions: {
    table: 'directions', title: "Yo'nalishlar", single: "yo'nalish", sortable: true, toggle: true, order: 'sort ASC, id DESC',
    list: ['image', 'from_name', 'to_name', 'price_from'],
    fields: [
      f('category_id', 'Kategoriya', 'ref', { ref: 'direction_categories', refLabel: 'name_ru' }),
      i18n('from_name', 'Qayerdan', 'text', { req: true }), i18n('to_name', 'Qayerga', 'text', { req: true }),
      f('from_code', 'IATA kodi (qayerdan)', 'text', { max: 5 }), f('to_code', 'IATA kodi (qayerga)', 'text', { max: 5 }),
      f('image', 'Rasm', 'image'), f('price_from', 'Narx (masalan 9 700 ₽)', 'text', { max: 50 }),
    ],
  },
  offers: {
    table: 'offers', title: 'Maxsus takliflar', single: 'taklif', sortable: true, toggle: true, order: 'sort ASC, id DESC',
    list: ['image', 'from', 'to', 'date', 'price'],
    fields: [
      i18n('from', 'Qayerdan', 'text', { req: true }), i18n('to', 'Qayerga', 'text', { req: true }),
      f('from_code', 'IATA kodi (qayerdan)', 'text', { max: 5 }), f('to_code', 'IATA kodi (qayerga)', 'text', { max: 5 }),
      f('date', 'Uchish sanasi (o‘tgach saytdan yashiriladi)', 'date'), f('price', 'Narx (masalan 9 700 ₽)', 'text', { max: 50, req: true }),
      f('image', 'Rasm', 'image'),
    ],
  },
  flights: {
    table: 'flights', title: 'Reyslar jadvali', single: 'reys', sortable: true, toggle: true, order: 'sort ASC, id ASC',
    list: ['airline', 'flight_number', 'from_city', 'to_city', 'departure_time', 'days'],
    fields: [
      f('type', 'Turi', 'select', { options: ['regular', 'lowcost'], labels: { regular: 'Muntazam reys', lowcost: 'Lowcost' }, req: true }),
      f('airline', 'Aviakompaniya kodi (HY)', 'text', { max: 10 }), f('flight_number', 'Reys raqami', 'text', { max: 20 }),
      f('departure_time', 'Uchish vaqti (23:00)', 'text', { max: 30 }), f('arrival_time', 'Qo‘nish vaqti', 'text', { max: 5 }),
      i18n('from_city', 'Qayerdan (shahar)', 'text', { req: true }), i18n('from_airport', 'Aeroport (qayerdan)', 'text'), f('from_code', 'IATA kodi', 'text', { max: 5 }),
      i18n('to_city', 'Qayerga (shahar)', 'text', { req: true }), i18n('to_airport', 'Aeroport (qayerga)', 'text'), f('to_code', 'IATA kodi', 'text', { max: 5 }),
      f('days', 'Uchish kunlari', 'days'),
      f('period_from', 'Davr boshlanishi', 'date'), f('period_to', 'Davr tugashi', 'date'),
      f('duration_minutes', 'Yo‘lda (daqiqa)', 'number'), f('distance_km', 'Masofa (km)', 'number'),
    ],
  },
  tickets: {
    table: 'tickets', title: 'Aviachiptalar', single: 'aviachipta', sortable: false, toggle: true, order: 'depart_date ASC, depart_time ASC, id DESC',
    list: ['from_city', 'to_city', 'depart_date', 'price'],
    fields: [
      f('from_code', 'Qayerdan (shahar)', 'city', { req: true, names: 'from_city' }),
      f('to_code', 'Qayerga (shahar)', 'city', { req: true, names: 'to_city' }),
      f('depart_date', 'Uchish sanasi', 'date', { req: true }),
      f('depart_time', 'Uchish vaqti (23:00)', 'text', { max: 5 }), f('arrive_time', 'Qo‘nish vaqti (04:30)', 'text', { max: 5 }),
      f('airline', 'Aviakompaniya kodi (HY)', 'text', { max: 3 }), f('airline_name', 'Aviakompaniya nomi', 'text', { max: 60 }), f('flight_number', 'Reys raqami (HY 602)', 'text', { max: 12 }),
      f('cabin', 'Klass', 'select', { options: ['economy', 'business'], labels: { economy: 'Ekonom', business: 'Biznes' }, req: true }),
      f('price', 'Narx', 'number', { req: true }), f('old_price', 'Eski narx (chizilib ko‘rsatiladi)', 'number'),
      f('currency', 'Valyuta', 'select', { options: ['RUB', 'USD', 'EUR', 'UZS'], labels: { RUB: '₽ rubl', USD: '$ dollar', EUR: '€ yevro', UZS: 'so‘m' }, req: true }),
      f('seats', 'Bo‘sh o‘rinlar soni', 'number'), f('baggage_kg', 'Yuk (kg)', 'number'), f('hand_kg', 'Qo‘l yuki (kg)', 'number'),
      f('direct', 'Bevosita reys', 'select', { options: ['1', '0'], labels: { 1: 'Ha, bevosita', 0: 'Transferli' }, req: true }),
      f('refundable', 'Qaytariladi', 'select', { options: ['0', '1'], labels: { 0: 'Yo‘q', 1: 'Ha' }, req: true }),
      i18n('note', 'Izoh (ixtiyoriy)', 'textarea', { rows: 2 }), f('image', 'Rasm (ixtiyoriy)', 'image'),
    ],
  },
  reviews: {
    table: 'reviews', title: 'Mijoz sharhlari', single: 'sharh', sortable: true, toggle: true, order: 'sort ASC, id DESC',
    list: ['name', 'text'],
    fields: [
      f('name', 'Mijoz ismi', 'text', { req: true, max: 80 }),
      f('rating', 'Baho (1–5)', 'select', { options: ['5', '4', '3', '2', '1'], req: true }),
      f('source', 'Manba', 'select', { options: ['yandex', 'google', '2gis', 'telegram', 'site'], labels: { yandex: 'Yandex Xaritalar', google: 'Google Maps', '2gis': '2GIS', telegram: 'Telegram', site: 'Sayt' } }),
      f('date', 'Sana', 'date'),
      i18n('text', 'Sharh matni', 'textarea', { req: true, rows: 4 }),
    ],
  },
  price_alerts: {
    table: 'price_alerts', title: 'Narx kuzatuvlari', single: 'kuzatuv', sortable: false, toggle: true, order: 'id DESC', readonlyList: true,
    list: ['from_code', 'to_code', 'phone'],
    fields: [
      f('name', 'Mijoz ismi', 'text', { req: true, max: 100 }), f('phone', 'Telefon', 'text', { req: true, max: 40 }),
      f('from_code', 'Qayerdan', 'city', { req: true }), f('to_code', 'Qayerga', 'city', { req: true }),
      f('max_price', 'Shu narxgacha (ixtiyoriy)', 'number'),
    ],
  },
  news: {
    table: 'news', title: 'Yangiliklar', single: 'yangilik', sortable: false, toggle: true, order: 'date DESC, id DESC',
    list: ['image', 'name', 'date'],
    fields: [
      i18n('name', 'Sarlavha', 'text', { req: true }), f('slug', 'Slug (bo‘sh qolsa avtomatik)', 'text', { max: 90 }),
      f('date', 'Sana', 'date', { req: true }), f('image', 'Rasm', 'image'),
      i18n('description', 'Matn', 'textarea', { rows: 10 }),
    ],
  },
};

// Bitta qatorli resurslar (id = 1)
export const SINGLES = {
  settings: {
    table: 'settings', title: 'Sozlamalar',
    groups: [
      { key: 'main', label: 'Asosiy', fields: [
        f('site_name', 'Sayt nomi', 'text'), f('primary_color', 'Asosiy rang', 'color'),
        f('logo', 'Logotip (header)', 'image'), f('logo_footer', 'Logotip (footer)', 'image'), f('favicon', 'Favicon', 'image'),
        i18n('slogan', 'Shior'),
      ] },
      { key: 'contact', label: 'Aloqa', fields: [
        f('phone', 'Telefon', 'text'), f('phone2', 'Telefon 2', 'text'), f('email', 'Email', 'text'),
        i18n('location', 'Manzil', 'textarea', { rows: 2 }), i18n('working', 'Ish vaqti'), i18n('foot_title', 'Footer matni', 'textarea', { rows: 2 }),
        f('map_embed', 'Xarita (iframe havolasi)', 'text', { help: 'Yandex/Google xaritasining https:// havolasi (iframe src).' }),
      ] },
      { key: 'social', label: 'Ijtimoiy tarmoqlar', fields: [
        f('telegram', 'Telegram (to‘liq havola)', 'text'), f('whatsapp', 'WhatsApp (to‘liq havola)', 'text'),
        f('instagram', 'Instagram', 'text'), f('facebook', 'Facebook', 'text'), f('youtube', 'YouTube', 'text'), f('vk', 'VK', 'text'),
      ] },
      { key: 'home', label: 'Bosh sahifa', fields: [
        f('intro_image', 'Intro rasmi', 'image'), i18n('intro_title', 'Intro sarlavhasi'), i18n('intro_text', 'Intro matni', 'textarea', { rows: 3 }),
      ] },
      { key: 'seo', label: 'SEO va analitika', fields: [
        f('yandex_metrika_id', 'Yandex Metrika ID', 'text', { max: 30 }), f('booking_url', 'Bron havolasi', 'text'),
        i18n('meta_title', 'Meta sarlavha'), i18n('meta_description', 'Meta tavsif', 'textarea', { rows: 3 }),
      ] },
      { key: 'telegram', label: 'Telegram bildirishnoma', fields: [
        f('telegram_bot_token', 'Bot token', 'secret', { help: 'Saqlangan token ko‘rsatilmaydi. Yangi qiymat kiritsangina almashadi.' }),
        f('telegram_chat_id', 'Chat ID', 'text', { max: 100 }),
      ], telegramTest: true },
    ],
  },
  abouts: { table: 'abouts', title: 'Biz haqimizda', groups: [{ key: 'a', label: '', fields: pageFields() }] },
  rules: { table: 'rules', title: 'Rasmiylashtirish qoidalari', groups: [{ key: 'a', label: '', fields: pageFields() }] },
};

function pageFields() {
  return [
    f('image', '1-rasm', 'image'), i18n('title', '1-sarlavha'), i18n('content', '1-matn', 'textarea', { rows: 9 }),
    f('image2', '2-rasm', 'image'), i18n('title2', '2-sarlavha'), i18n('content2', '2-matn', 'textarea', { rows: 9 }),
  ];
}

export const PAGE_FIELDS = [
  f('image', 'Banner rasmi', 'image'), i18n('title', 'Sarlavha'), i18n('subtitle', 'Qisqa matn', 'textarea', { rows: 2 }),
  i18n('meta_description', 'Meta tavsif (SEO)', 'textarea', { rows: 2 }),
];
export { PAGE_KEYS };

export const LANGS = ['ru', 'uz', 'en', 'ar'];

/** Maydonlarni haqiqiy ustunlarga yoyadi: i18n → name_ru, name_uz, name_en */
export function columnsOf(fields) {
  const cols = [];
  for (const fl of fields) {
    if (fl.i18n) for (const l of LANGS) cols.push({ ...fl, col: `${fl.n}_${l}`, lang: l });
    else cols.push({ ...fl, col: fl.n });
  }
  return cols;
}
