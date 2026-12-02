-- Uzbekistan Airways — D1 sxemasi (Laravel bazasining soddalashtirilgan, birlashtirilgan ko'rinishi)
-- Tillar: ru (asosiy), uz, en. Bo'sh uz/en qiymatlar ru ga qaytadi.

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  site_name TEXT, primary_color TEXT,
  logo TEXT, logo_footer TEXT, favicon TEXT,
  slogan_ru TEXT, slogan_uz TEXT, slogan_en TEXT,
  phone TEXT, phone2 TEXT, email TEXT,
  location_ru TEXT, location_uz TEXT, location_en TEXT,
  working_ru TEXT, working_uz TEXT, working_en TEXT,
  foot_title_ru TEXT, foot_title_uz TEXT, foot_title_en TEXT,
  whatsapp TEXT, telegram TEXT, instagram TEXT, facebook TEXT, youtube TEXT, vk TEXT,
  map_embed TEXT, booking_url TEXT,
  meta_title_ru TEXT, meta_title_uz TEXT, meta_title_en TEXT,
  meta_description_ru TEXT, meta_description_uz TEXT, meta_description_en TEXT,
  intro_title_ru TEXT, intro_title_uz TEXT, intro_title_en TEXT,
  intro_text_ru TEXT, intro_text_uz TEXT, intro_text_en TEXT,
  intro_image TEXT,
  yandex_metrika_id TEXT, telegram_bot_token TEXT, telegram_chat_id TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE page_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  image TEXT,
  title_ru TEXT, title_uz TEXT, title_en TEXT,
  subtitle_ru TEXT, subtitle_uz TEXT, subtitle_en TEXT,
  meta_description_ru TEXT, meta_description_uz TEXT, meta_description_en TEXT
);

CREATE TABLE sliders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  image TEXT,
  title_ru TEXT, title_uz TEXT, title_en TEXT,
  subtitle_ru TEXT, subtitle_uz TEXT, subtitle_en TEXT,
  button_text_ru TEXT, button_text_uz TEXT, button_text_en TEXT,
  button_link TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE features (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  icon TEXT,
  title_ru TEXT, title_uz TEXT, title_en TEXT,
  text_ru TEXT, text_uz TEXT, text_en TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  value INTEGER NOT NULL DEFAULT 0,
  suffix TEXT,
  icon TEXT,
  label_ru TEXT, label_uz TEXT, label_en TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE faqs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question_ru TEXT, question_uz TEXT, question_en TEXT,
  answer_ru TEXT, answer_uz TEXT, answer_en TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE partners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  logo TEXT,
  url TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE direction_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name_ru TEXT, name_uz TEXT, name_en TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE directions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER REFERENCES direction_categories(id) ON DELETE SET NULL,
  from_name_ru TEXT, from_name_uz TEXT, from_name_en TEXT,
  to_name_ru TEXT, to_name_uz TEXT, to_name_en TEXT,
  from_code TEXT, to_code TEXT,
  image TEXT,
  price_from TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_ru TEXT, from_uz TEXT, from_en TEXT,
  to_ru TEXT, to_uz TEXT, to_en TEXT,
  from_code TEXT, to_code TEXT,
  date TEXT,           -- ISO YYYY-MM-DD (muddati o'tganlar saytda ko'rinmaydi)
  price TEXT,
  image TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE flights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL DEFAULT 'regular',
  airline TEXT, flight_number TEXT,
  departure_time TEXT, arrival_time TEXT,
  from_city_ru TEXT, from_city_uz TEXT, from_city_en TEXT,
  from_airport_ru TEXT, from_airport_uz TEXT, from_airport_en TEXT,
  from_code TEXT,
  to_city_ru TEXT, to_city_uz TEXT, to_city_en TEXT,
  to_airport_ru TEXT, to_airport_uz TEXT, to_airport_en TEXT,
  to_code TEXT,
  days TEXT,           -- "1,2,3" (1 = dushanba)
  period_from TEXT, period_to TEXT,
  duration_minutes INTEGER, distance_km INTEGER,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX flights_type_active ON flights(type, is_active);

CREATE TABLE news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_ru TEXT, name_uz TEXT, name_en TEXT,
  description_ru TEXT, description_uz TEXT, description_en TEXT,
  date TEXT,
  image TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE abouts (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  image TEXT, image2 TEXT,
  title_ru TEXT, title_uz TEXT, title_en TEXT,
  title2_ru TEXT, title2_uz TEXT, title2_en TEXT,
  content_ru TEXT, content_uz TEXT, content_en TEXT,
  content2_ru TEXT, content2_uz TEXT, content2_en TEXT
);

CREATE TABLE rules (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  image TEXT, image2 TEXT,
  title_ru TEXT, title_uz TEXT, title_en TEXT,
  title2_ru TEXT, title2_uz TEXT, title2_en TEXT,
  content_ru TEXT, content_uz TEXT, content_en TEXT,
  content2_ru TEXT, content2_uz TEXT, content2_en TEXT
);

CREATE TABLE leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  comment TEXT,
  source TEXT,
  subject TEXT,
  page TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  admin_note TEXT,
  ip TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX leads_status ON leads(status);

CREATE TABLE rate_limits (
  key TEXT NOT NULL,
  window INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window)
);
