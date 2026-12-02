-- AVTOMATIK YARATILGAN (scripts/build-seed.mjs). Qayta ishga tushirish xavfsiz: jadvallarni tozalaydi.
DELETE FROM settings;
DELETE FROM page_images;
DELETE FROM sliders;
DELETE FROM features;
DELETE FROM stats;
DELETE FROM faqs;
DELETE FROM partners;
DELETE FROM directions;
DELETE FROM direction_categories;
DELETE FROM offers;
DELETE FROM flights;
DELETE FROM news;
DELETE FROM abouts;
DELETE FROM rules;
DELETE FROM sqlite_sequence WHERE name IN ('sliders','features','stats','faqs','partners','directions','direction_categories','offers','flights','news','page_images');
INSERT INTO settings (id, site_name, primary_color, logo, logo_footer, favicon, slogan_ru, slogan_uz, slogan_en, phone, email, location_ru, location_uz, location_en, working_ru, working_uz, working_en, foot_title_ru, foot_title_uz, foot_title_en, whatsapp, telegram, map_embed, booking_url, meta_title_ru, meta_title_uz, meta_title_en, meta_description_ru, meta_description_uz, meta_description_en, intro_title_ru, intro_title_uz, intro_title_en, intro_text_ru, intro_text_uz, intro_text_en, yandex_metrika_id) VALUES (1, 'Uzbekistan Airways', '#1E5BBA', '/seed/settings/9d55a82b51becbadc01133c8b1bd82bb.png', '/seed/settings/9d55a82b51becbadc01133c8b1bd82bb.png', '/seed/settings/9d55a82b51becbadc01133c8b1bd82bb.png', 'Быстро, качественно, надёжно!', 'Tez, sifatli, ishonchli!', 'Fast, high-quality and reliable!', '+7 903-264-55-44', 'uzairways.online@mail.ru', '115114 Москва, метро Павелецкая площадь выход 2, Павелецкая площадь дом 7', 'Moskva, Pavelets metro bekati, 2-chiqish, Pavelets maydoni, 7-uy', 'Moscow, Paveletskaya metro station, exit 2, Paveletskaya Square, 7', 'Ежедневно с 9:00 до 23:00', 'Har kuni 9:00 dan 23:00 gacha', 'Daily from 9:00 to 23:00', 'Мы предоставляем услуги, чтобы приблизить вас к далекому', 'Sizni uzoq manzillarga yaqinlashtirish uchun xizmatlar taqdim etamiz', 'We provide services to bring you closer to faraway places', 'https://wa.me/message/ZLTFJCLPJMQIF1', 'https://t.me/UZBEKISTAN_AIRWAYS_COM', 'https://yandex.ru/map-widget/v1/?mode=search&ol=biz&oid=158945330452&z=17', 'https://avia.parvoz-airways.ru', 'Авиабилеты Москва — Узбекистан | Uzbekistan Airways', 'Moskva — O''zbekiston aviachiptalari | Uzbekistan Airways', 'Moscow — Uzbekistan flights | Uzbekistan Airways', 'Авиабилеты из Москвы и Санкт-Петербурга в Ташкент, Самарканд, Бухару, Фергану и другие города Узбекистана. Расписание рейсов, спецпредложения, помощь менеджера.', 'Moskva va Sankt-Peterburgdan Toshkent, Samarqand, Buxoro, Farg''ona va O''zbekistonning boshqa shaharlariga aviachiptalar. Reyslar jadvali, maxsus takliflar, menejer yordami.', 'Flights from Moscow and Saint Petersburg to Tashkent, Samarkand, Bukhara, Fergana and other cities of Uzbekistan. Flight schedule, special offers and help from our managers.', 'Uzbekistan Airways — мы заботимся о вас!', 'Uzbekistan Airways — biz siz haqingizda qayg''uramiz!', 'Uzbekistan Airways — we care about you!', 'Быстро, качественно, надёжно!', 'Tez, sifatli, ishonchli!', 'Fast, high-quality and reliable!', '91864291');
INSERT INTO page_images (name, image, title_ru, title_uz, title_en, subtitle_ru, subtitle_uz, subtitle_en, meta_description_ru, meta_description_uz, meta_description_en) VALUES ('schedule', '/seed/page/raspisanie_banner.jpg', 'Расписание рейсов', 'Reyslar jadvali', 'Flight schedule', NULL, NULL, NULL, NULL, NULL, NULL);
INSERT INTO page_images (name, image, title_ru, title_uz, title_en, subtitle_ru, subtitle_uz, subtitle_en, meta_description_ru, meta_description_uz, meta_description_en) VALUES ('directions', '/seed/page/sammmm.jpg', 'Направления', 'Yo''nalishlar', 'Destinations', NULL, NULL, NULL, NULL, NULL, NULL);
INSERT INTO page_images (name, image, title_ru, title_uz, title_en, subtitle_ru, subtitle_uz, subtitle_en, meta_description_ru, meta_description_uz, meta_description_en) VALUES ('charters', '/seed/page/sejl.jpg', 'Специальные предложения', 'Maxsus takliflar', 'Special offers', NULL, NULL, NULL, NULL, NULL, NULL);
INSERT INTO page_images (name, image, title_ru, title_uz, title_en, subtitle_ru, subtitle_uz, subtitle_en, meta_description_ru, meta_description_uz, meta_description_en) VALUES ('news', '/seed/page/novosti.jpg', 'Новости', 'Yangiliklar', 'News', NULL, NULL, NULL, NULL, NULL, NULL);
INSERT INTO page_images (name, image, title_ru, title_uz, title_en, subtitle_ru, subtitle_uz, subtitle_en, meta_description_ru, meta_description_uz, meta_description_en) VALUES ('rules', '/seed/page/breadcrumb-bg02.jpg', 'Правила оформления', 'Rasmiylashtirish qoidalari', 'Ticketing rules', NULL, NULL, NULL, NULL, NULL, NULL);
INSERT INTO page_images (name, image, title_ru, title_uz, title_en, subtitle_ru, subtitle_uz, subtitle_en, meta_description_ru, meta_description_uz, meta_description_en) VALUES ('abouts', '/seed/page/destination_bg1.jpg', 'О нас', 'Biz haqimizda', 'About us', NULL, NULL, NULL, NULL, NULL, NULL);
INSERT INTO page_images (name, image, title_ru, title_uz, title_en, subtitle_ru, subtitle_uz, subtitle_en, meta_description_ru, meta_description_uz, meta_description_en) VALUES ('contacts', '/seed/page/kontakty.jpg', 'Контакты', 'Kontaktlar', 'Contacts', NULL, NULL, NULL, NULL, NULL, NULL);
INSERT INTO sliders (title_ru, title_uz, title_en, subtitle_ru, subtitle_uz, subtitle_en, button_text_ru, button_text_uz, button_text_en, image, button_link, sort, is_active) VALUES ('Uzbekistan Airways', 'Uzbekistan Airways', 'Uzbekistan Airways', 'Быстро, качественно, надёжно! Мы заботимся о вас!', 'Tez, sifatli, ishonchli! Biz siz haqingizda qayg''uramiz!', 'Fast, high-quality and reliable. We care about you!', 'Подробнее', 'Batafsil', 'Learn more', '/seed/sliders/00000123.jpg', '/contacts', 0, 1);
INSERT INTO features (icon, title_ru, title_uz, title_en, text_ru, text_uz, text_en, sort, is_active) VALUES ('help-circle', 'У вас есть вопросы?', 'Savollaringiz bormi?', 'Have a question?', 'Свяжитесь с нами — ответим на любой вопрос.', 'Biz bilan bog''laning — har qanday savolingizga javob beramiz.', 'Get in touch — we''ll answer any question you have.', 0, 1);
INSERT INTO features (icon, title_ru, title_uz, title_en, text_ru, text_uz, text_en, sort, is_active) VALUES ('plane', 'Не нашли билет?', 'Chipta topa olmadingizmi?', 'Can''t find a ticket?', 'Мы поможем подобрать удобный рейс.', 'Sizga qulay reysni tanlashda yordam beramiz.', 'We''ll help you find a convenient flight.', 1, 1);
INSERT INTO features (icon, title_ru, title_uz, title_en, text_ru, text_uz, text_en, sort, is_active) VALUES ('calculator', 'Рассчитать стоимость?', 'Narxini hisoblaymizmi?', 'Need a price quote?', 'Обратитесь к нам — рассчитаем быстро.', 'Bizga murojaat qiling — tezda hisoblab beramiz.', 'Contact us and we''ll calculate it quickly.', 2, 1);
INSERT INTO stats (value, suffix, icon, label_ru, label_uz, label_en, sort, is_active) VALUES (5830, '+', 'users', 'Довольных клиентов', 'Mamnun mijozlar', 'Happy customers', 0, 1);
INSERT INTO stats (value, suffix, icon, label_ru, label_uz, label_en, sort, is_active) VALUES (100, '+', 'globe', 'Авиарейсов', 'Aviareyslar', 'Flights', 1, 1);
INSERT INTO faqs (question_ru, question_uz, question_en, answer_ru, answer_uz, answer_en, sort, is_active) VALUES ('Как купить авиабилет?', 'Aviachiptani qanday sotib olsam bo''ladi?', 'How do I buy a plane ticket?', 'Выберите направление и дату в форме поиска на главной странице — система покажет доступные рейсы и цены. Если удобнее, оставьте заявку или позвоните нам: менеджер подберёт билет за вас.', 'Bosh sahifadagi qidiruv shaklida yo''nalish va sanani tanlang — tizim mavjud reyslar va narxlarni ko''rsatadi. Agar sizga qulayroq bo''lsa, ariza qoldiring yoki bizga qo''ng''iroq qiling: menejer siz uchun chipta tanlab beradi.', 'Choose a destination and date in the search form on the home page, and the system will show available flights and prices. If you prefer, leave a request or call us — a manager will find a ticket for you.', 0, 1);
INSERT INTO faqs (question_ru, question_uz, question_en, answer_ru, answer_uz, answer_en, sort, is_active) VALUES ('Есть ли дополнительные комиссии?', 'Qo''shimcha komissiyalar bormi?', 'Are there any extra fees?', 'Нет. Мы показываем только конечную стоимость билета — без скрытых комиссий и сборов.', 'Yo''q. Biz faqat chiptaning yakuniy narxini ko''rsatamiz — yashirin komissiya va yig''imlarsiz.', 'No. We show only the final ticket price, with no hidden commissions or charges.', 1, 1);
INSERT INTO faqs (question_ru, question_uz, question_en, answer_ru, answer_uz, answer_en, sort, is_active) VALUES ('Как правильно указать паспортные данные?', 'Pasport ma''lumotlarini qanday to''g''ri kiritish kerak?', 'How do I enter my passport details correctly?', 'Вводите имя и фамилию точно так, как в заграничном паспорте. Подробнее — в разделе «Правила оформления».', 'Ism va familiyangizni xorijga chiqish pasportida qanday yozilgan bo''lsa, aynan shunday kiriting. Batafsil — «Rasmiylashtirish qoidalari» bo''limida.', 'Enter your first and last name exactly as they appear in your international passport. See the “Ticketing rules” section for details.', 2, 1);
INSERT INTO faqs (question_ru, question_uz, question_en, answer_ru, answer_uz, answer_en, sort, is_active) VALUES ('Как с вами связаться?', 'Siz bilan qanday bog''lansam bo''ladi?', 'How can I contact you?', 'Позвоните нам или напишите в Telegram или WhatsApp. Адрес и режим работы — в разделе «Контакты».', 'Bizga qo''ng''iroq qiling yoki Telegram yoxud WhatsApp orqali yozing. Manzil va ish vaqti — «Kontaktlar» bo''limida.', 'Call us or message us on Telegram or WhatsApp. Our address and opening hours are in the “Contacts” section.', 3, 1);
INSERT INTO partners (name, logo, sort, is_active) VALUES ('Uzbekistan Airways', '/seed/logos/uzbekistan_airways-logo_wine.webp', 0, 1);
INSERT INTO partners (name, logo, sort, is_active) VALUES ('Azimuth', '/seed/logos/5dde5effc8dd8098735202.png', 1, 1);
INSERT INTO partners (name, logo, sort, is_active) VALUES ('Aeroflot', '/seed/logos/5dde5f1358aa9879710104.svg', 2, 1);
INSERT INTO partners (name, logo, sort, is_active) VALUES ('S7 Airlines', '/seed/logos/s7.png', 3, 1);
INSERT INTO partners (name, logo, sort, is_active) VALUES ('Red Wings', '/seed/logos/rw.png', 4, 1);
INSERT INTO partners (name, logo, sort, is_active) VALUES ('Qanot Sharq', '/seed/logos/qanot.png', 5, 1);
INSERT INTO partners (name, logo, sort, is_active) VALUES ('Armenia Aircompany', '/seed/logos/5dde5f11e5912960287082.svg', 6, 1);
INSERT INTO partners (name, logo, sort, is_active) VALUES ('Rossiya', '/seed/logos/rossia.jpg', 7, 1);
INSERT INTO partners (name, logo, sort, is_active) VALUES ('IrAero', '/seed/logos/ir.png', 8, 1);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, sort) VALUES (1, 'Москва', 'Moskva', 'Moscow', 0);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, sort) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, to_name_ru, to_name_uz, to_name_en, from_code, to_code, image, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'Ташкент', 'Toshkent', 'Tashkent', 'MOW', 'TAS', '/seed/directions/dfacfae9291ecc856b39fe8e081e50f2.jpg', 0, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, to_name_ru, to_name_uz, to_name_en, from_code, to_code, image, sort, is_active) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'Ташкент', 'Toshkent', 'Tashkent', 'LED', 'TAS', '/seed/directions/e582cb713b7fa6b4c88f14d4f8f9dee4.jpg', 1, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, to_name_ru, to_name_uz, to_name_en, from_code, to_code, image, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'Фергана', 'Farg''ona', 'Fergana', 'MOW', 'FEG', '/seed/directions/e967901f055eb97ac5dabc56343739e9.jpg', 2, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, to_name_ru, to_name_uz, to_name_en, from_code, to_code, image, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'Наманган', 'Namangan', 'Namangan', 'MOW', 'NMA', '/seed/directions/a6ef30e9db6c5fdc881559738cf162e5.jpg', 3, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, to_name_ru, to_name_uz, to_name_en, from_code, to_code, image, sort, is_active) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'Ургенч', 'Urganch', 'Urgench', 'LED', 'UGC', '/seed/directions/c644c150b3c984d2d303844bedf80c4e.jpg', 4, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, to_name_ru, to_name_uz, to_name_en, from_code, to_code, image, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'Ургенч', 'Urganch', 'Urgench', 'MOW', 'UGC', '/seed/directions/64389158fa9c6af97c25b62a5fad9979.jpg', 5, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, to_name_ru, to_name_uz, to_name_en, from_code, to_code, image, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'Самарканд', 'Samarqand', 'Samarkand', 'MOW', 'SKD', '/seed/directions/d7eb2151cf571e1c67fc88baf26a1e1a.jpg', 6, 1);
INSERT INTO offers (from_ru, from_uz, from_en, to_ru, to_uz, to_en, from_code, to_code, date, price, image, sort, is_active) VALUES ('Москва', 'Moskva', 'Moscow', 'Ташкент', 'Toshkent', 'Tashkent', 'MOW', 'TAS', '2027-01-11', '9700 руб', '/seed/charters/0d1928c51776811d1c795c311035e080.jpg', 0, 1);
INSERT INTO offers (from_ru, from_uz, from_en, to_ru, to_uz, to_en, from_code, to_code, date, price, image, sort, is_active) VALUES ('Москва', 'Moskva', 'Moscow', 'Фергана', 'Farg''ona', 'Fergana', 'MOW', 'FEG', '2027-02-10', '12500 руб', '/seed/charters/47eed77ca4e7d90494a7de92e1dae80c.jpg', 1, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '602', '23:00', NULL, 'Москва', 'Moskva', 'Moscow', 'Домодедово', 'Domodedovo', 'Domodedovo', 'DME', 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', '1,2,3,4,5,6,7', '2026-10-25', '2027-03-27', 225, 2766, 0, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '612', '09:05', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', '1,2,3,4,5,6,7', '2026-10-25', '2027-03-27', 225, 2766, 1, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '614', '20:50', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', '1,2,3,4,5,6,7', '2026-10-25', '2027-03-27', 225, 2766, 2, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '604', '11:10', NULL, 'Москва', 'Moskva', 'Moscow', 'Домодедово', 'Domodedovo', 'Domodedovo', 'DME', 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', '1,2,3,4,5,6,7', '2026-10-25', '2027-03-27', 225, 2766, 3, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '603', '07:20', NULL, 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', 'Москва', 'Moskva', 'Moscow', 'Домодедово', 'Domodedovo', 'Domodedovo', 'DME', '1,2,3,4,5,6,7', '2026-10-25', '2027-03-27', 225, 2766, 4, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '601', '19:10', NULL, 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', 'Москва', 'Moskva', 'Moscow', 'Домодедово', 'Domodedovo', 'Domodedovo', 'DME', '1,2,3,4,5,6,7', '2026-10-25', '2027-03-27', 225, 2766, 5, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '611', '05:15', NULL, 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '1,2,3,4,5,6,7', '2026-10-25', '2027-03-27', 225, 2766, 6, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '613', '17:00', NULL, 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '1,2,3,4,5,6,7', '2026-10-25', '2027-03-27', 225, 2766, 7, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '9610', '08:55', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Термез', 'Termiz', 'Termez', NULL, NULL, NULL, 'TMJ', '2,4', '2026-10-25', '2027-03-27', 255, 3023, 8, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '9609', '16:40', NULL, 'Термез', 'Termiz', 'Termez', NULL, NULL, NULL, 'TMJ', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '2,4', '2026-10-25', '2027-03-27', 255, 3023, 9, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9613', '05:05', NULL, 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '4', '2026-10-25', '2027-03-27', 225, 2766, 10, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9613', '05:30', NULL, 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '1,7', '2026-10-25', '2027-03-27', 225, 2766, 11, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9813', '23:50', NULL, 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '4', '2026-10-25', '2027-03-27', 225, 2766, 12, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '606', '01:00', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Самарканд', 'Samarqand', 'Samarkand', NULL, NULL, NULL, 'SKD', '1,2,4,5,6', '2026-10-25', '2027-03-27', 220, 2799, 13, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '605', '21:15', NULL, 'Самарканд', 'Samarqand', 'Samarkand', NULL, NULL, NULL, 'SKD', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '1,3,4,5,7', '2026-10-25', '2027-03-27', 220, 2799, 14, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9608', '21:20', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Бухара', 'Buxoro', 'Bukhara', NULL, NULL, NULL, 'BHK', '1,2,4,5,7', '2026-10-25', '2027-03-27', 220, 2651, 15, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9607', '05:10', NULL, 'Бухара', 'Buxoro', 'Bukhara', NULL, NULL, NULL, 'BHK', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '1,2,3,5,6', '2026-10-25', '2027-03-27', 220, 2651, 16, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9616', '21:55', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Ургенч', 'Urganch', 'Urgench', NULL, NULL, NULL, 'UGC', '1,3,5,6', '2026-10-25', '2027-03-27', 207, 2293, 17, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9615', '05:30', NULL, 'Ургенч', 'Urganch', 'Urgench', NULL, NULL, NULL, 'UGC', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '2,4,5,6', '2026-10-25', '2027-03-27', 207, 2293, 18, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9620', '08:50', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Наманган', 'Namangan', 'Namangan', NULL, NULL, NULL, 'NMA', '1,3,5,7', '2026-10-25', '2027-03-27', 256, 2958, 19, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9619', '16:40', NULL, 'Наманган', 'Namangan', 'Namangan', NULL, NULL, NULL, 'NMA', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '1,3,5,7', '2026-10-25', '2027-03-27', 256, 2958, 20, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9614', '20:50', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', '3', '2026-10-25', '2027-03-27', 225, 2766, 21, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9614', '21:20', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', '6', '2026-10-25', '2027-03-27', 225, 2766, 22, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9614', '21:25', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Ташкент', 'Toshkent', 'Tashkent', NULL, NULL, NULL, 'TAS', '4', '2026-10-25', '2027-03-27', 225, 2766, 23, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9618', '09:40', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Навои', 'Navoiy', 'Navoi', NULL, NULL, NULL, 'NVI', '3', '2026-10-25', '2027-03-27', 244, 2670, 24, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9617', '17:45', NULL, 'Навои', 'Navoiy', 'Navoi', NULL, NULL, NULL, 'NVI', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '3', '2026-10-25', '2027-03-27', 244, 2670, 25, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9624', '09:40', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Карши', 'Qarshi', 'Karshi', NULL, NULL, NULL, 'KSQ', '1', '2026-10-25', '2027-03-27', 235, 2800, 26, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9623', '17:40', NULL, 'Карши', 'Qarshi', 'Karshi', NULL, NULL, NULL, 'KSQ', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '1', '2026-10-25', '2027-03-27', 235, 2800, 27, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9626', '21:35', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Нукус', 'Nukus', 'Nukus', NULL, NULL, NULL, 'NCU', '2', '2026-10-25', '2027-03-27', 185, 2163, 28, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9626', '15:00', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Нукус', 'Nukus', 'Nukus', NULL, NULL, NULL, 'NCU', '5', '2026-10-25', '2027-03-27', 185, 2163, 29, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9625', '05:30', NULL, 'Нукус', 'Nukus', 'Nukus', NULL, NULL, NULL, 'NCU', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '3', '2026-10-25', '2027-03-27', 185, 2163, 30, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9625', '22:30', NULL, 'Нукус', 'Nukus', 'Nukus', NULL, NULL, NULL, 'NCU', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '5', '2026-10-25', '2027-03-27', 185, 2163, 31, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9628', '08:50', NULL, 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', 'Фергана', 'Farg''ona', 'Fergana', NULL, NULL, NULL, 'FEG', '2,4,6', '2026-10-25', '2027-03-27', 263, 3012, 32, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_airport_ru, from_airport_uz, from_airport_en, from_code, to_city_ru, to_city_uz, to_city_en, to_airport_ru, to_airport_uz, to_airport_en, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('lowcost', 'HY', '9627', '16:35', NULL, 'Фергана', 'Farg''ona', 'Fergana', NULL, NULL, NULL, 'FEG', 'Москва', 'Moskva', 'Moscow', 'Внуково', 'Vnukovo', 'Vnukovo', 'VKO', '2,4,6', '2026-10-25', '2027-03-27', 263, 3012, 33, 1);
INSERT INTO news (slug, name_ru, description_ru, date, image, is_active) VALUES ('aktsiya-ot-uzbekistan-airways-iz-andizhana-v-novosibirsk', 'Акция от Uzbekistan Airways: из Андижана в Новосибирск', 'Акция от Uzbekistan Airways: из Андижана в Новосибирск', '2025-11-07', '/seed/news/d486ac20e808c764fb002b4a07e61df6.jpg', 1);
INSERT INTO news (slug, name_ru, description_ru, date, image, is_active) VALUES ('pryamoy-stok-pobedy-tseny-snizheny', 'Прямой сток «Победы»: цены снижены!', 'Компания «АэроТур», официальный агент авиакомпании «Победа», одна из первых на российском рынке авиаперевозок, осуществила интеграцию по API с перевозчиком.

Благодаря внедрению протокол NDC (New Distribution Capability), партнёрам «АэроТура» открыт прямой доступ к стоку авиакомпании «Победа» через онлайн B2B-сервис для турагентов и авиакасс Agent.aero.

Цены в системе бронирования Agent.aero значительно ниже, чем в стандартных системах бронирования, что позволяет создавать более конкурентоспособные предложения на перелёты нашим партнёрам.

Популярные направления «Победы»:
Москва – Санкт-Петербург,
Москва – Калининград,
Москва – Махачкала,
Москва – Сочи,
Санкт-Петербург – Тюмень,
Уфа – Сочи,
и другие внутренние рейсы.
Международная сеть:
Узбекистан (Ташкент, Фергана, Самарканд, Нукус, Термез),
Турция (Стамбул, Анталья и др.),
Армения (Гюмри),
Киргизия (Ош),
Таджикистан (Худжанд),
ОАЭ (Абу-Даби, Дубай),
Беларусь (Минск).
«АэроТур» предлагает партнёрам компании использовать технологическое преимущество для бронирования перелётов у одного из крупнейших лоукостеров России на самых выгодных B2B-условиях!', '2025-12-26', '/seed/news/d4e992328e62d4b3fff17f2dfc9a55a6.png', 1);
INSERT INTO news (slug, name_ru, description_ru, date, image, is_active) VALUES ('uzbekistan-airways-idealnyy-hab-dlya-vashih-turistov', 'Uzbekistan Airways: идеальный хаб для ваших туристов', 'Логистика пассажирских перевозок продолжает меняться: привычные хабы становятся недоступными. Однако это не повод отказываться от дальних направлений — от полярных широт до Азии и США.

Надежный и комфортный маршрут предлагает Uzbekistan Airways
Авиакомпания выполняет регулярные рейсы из России через свой главный хаб — Ташкент.

Удобство в том, что вылететь можно не только из Москвы и Санкт-Петербурга, но и напрямую из регионов: Казани, Иркутска, Красноярска, Тюмени и других городов. Пассажирам больше не нужно тратить время на переезд в столицу — путешествие начинается прямо в родном городе.

Короткие стыковки в аэропорту Ташкента делают перелет максимально комфортным, а география полетов позволяет добраться туда, куда раньше летали через Париж, Франкфурт или Нью-Йорк.

Актуальные направления через Ташкент

Направление
Пересадка в Ташкенте
Москва — Токио
4 ч 35 мин
Санкт-Петербург — Сеул
2 ч. 25 мин
Нижний Новгород — Дели
5 ч 35 мин
Екатеринбург — Сеул
5 ч 55 мин
Нижний Новгород — Мюнхен
2 ч 10 мин
Иркутск — Пекин
2 ч 40 мин
Казань — Лахор
5 ч 40 мин
Хабаровск — Нью-Йорк
3 ч
Красноярск — Франкфурт
3 ч', '2026-03-08', '/seed/news/3642267f2fe65841ee929d0e5dcab811.jpg', 1);
INSERT INTO news (slug, name_ru, description_ru, date, image, is_active) VALUES ('informiruem-vas-o-dostupnosti-aviabiletov-kanot-shark-v-lichnom-kabine', 'Информируем вас о доступности авиабилетов Канот Шарк в личном кабинете https://uzbekistan-airways-online.uz/', 'Благодарю организации прямого сесанса с перевозчиком стоимость билетов является минимальной.

Прямые полеты.

Направления отправления:
Москва (MOW) → Ташкент (TAS), eed.
Ташкент (TAS) → Москва (MOW), eed.
Москва (MOW) → Самарканд (SKD), сб.
Самарканд (SKD) → Москва (MOW) и т.д.
Москва (MOW) → Фергана (FEG), пн, чт.
Фергана (FEG) → Москва (MOW), пн., пт.
Москва (MOW) → Термез (TMJ), ст., опт.
Термез (TMJ) → Москва (MOW), ср., сб.
Москва (МОВ) → Наманган (НМА), гл., вск.
Наманган (НМА) → Москва (МОВ), гл., вск.
Санкт-Петербург (ЛЕД) → Самарканд (СКД), ст., ст.
Самарканд (СКД) → Санкт-Петербург (ЛЕД), пт., ст.
Санкт-Петербург (ЛЕД) → Наманган (НМА), пн.
Наманган (НМА) → Санкт-Петербург (ЛЕД), гл.
Санкт-Петербург (ЛЕД) → Фергана (ФЭГ), пт.
Фергана (ФЭГ) → Санкт-Петербург (ЛЕД), пт.
Санкт-Петербург (ЛЕД) → Термез (ТМЖ), пн.
Термез (ТМЖ) → Санкт-Петербург (ЛЕД), пн.

Санкт-Петербург (ЛЕД) → Термез (ТМЖ) → Санкт-Петербург (ЛЕД), пн.

Обращаем ваше внимание на возможность установки агентской наценки!

Перед подтверждением заказа просим руководствоваться следующим алгоритмом:
Ознакомьтесь с блоком «Детали платежа»,
Проверте размер комиссии авиакомпании,
При нулевом или недостаточном размере комиссии создать сервисный сбор, используя соответствующий инструмент наценки,
Только после выполнения перечисленных действий перейдите к оплате.
Обращаем особое внимание: исправление наценки после выписки билата технически невозмойн, так как как как как офромленный документ изменению не подлежит.

Оставайтесь с нами и зарабатывайте больше!', '2026-06-06', '/seed/news/167db78f14492909d24137ffe7105631.jpg', 1);
INSERT INTO abouts (id, image, image2, content_ru, content2_ru) VALUES (1, '/seed/abouts/d652d08e78767132c70a18ca723b13a5.jpg', '/seed/abouts/ff83451c0e3fea11d887f98fd053f97f.jpg', 'Авиакасса «Узбекистан хаво йуллари» занимается реализацией авиабилетов по всему миру.
Компания работает в этой сфере с 2010 года.
На сегодняшний день, здесь представлен богатый выбор рейсов от известных и надежных авиаперевозчиков,
а также время от времени обновляются стоимость авиабилетов на самые популярные направления.
Поэтому всегда есть возможность сэкономить на дорожных расходах.
Мы мгновенно сравниваем стоимость перелета по всем авиакомпаниям и находим для Вас дешевые авиабилеты.

Никаких комиссий и сборов!
Мы показываем только конечную стоимость билетов.
Узбекистон хаво йуллари - Быстро, качественно, надежно!
Узбекистон хаво йуллари - Мы заботимся о вас!', 'Узбекистан хаво йуллари занимается реализацией авиа билетов по всему миру. Компания работает в этой сфере с 2010 года, имеет филиалы в Москве, Узбекистане и Санкт-Петербурге хотя зарегистрирована новым брендом 31 октября 2010 года. На сегодняшний день, здесь представлен богатый выбор рейсов от известных и надежных авиаперевозчиков, а также время от времени обновляются стоимость авиабилетов на самые популярные направления, поэтому всегда есть возможность сэкономить на дорожных расходах.');
INSERT INTO rules (id, image, image2, content_ru, content2_ru) VALUES (1, '/seed/rules/c45616b369a52c91ddfd2770071f5304.png', '/seed/rules/b0ed2a851e4ef21415c6db204d96f55e.png', 'Дорогой пассажир! В связи счастившимися случаями нерегулярного ввода паспортных данных даник крайданина в Узбекистан,
Обращаем ваше внимание на неоходимость вводить ваши данные, указанные на всей странице зграничного паспорта:

Будьте особенно внимательны и правильно заполняйте паспортные данные!
При выписке заявки на СНГ и международных направленияхx не допускается ни одной ошибки в имени или семье пасажиров.

Будьте особенно внимательны и правильно заполняйте паспортные данные!
При выписке заявок на СНГ и международных направлениях не допускается ни одной ошибки в имени или семье пасажиров.', 'Напоминаем, что согласовано п.3 УП-5156 от 16.08.2017 г. Действительный биометрический паспорт Республики Узбекистан («зеленый паспорт») действителен для получения визы в Узбекистане до 1 января 2021 года. Наконец, с указанной даты заграничный паспорт будет заменен новым биометрическим паспортом.

И в то время, Вы можете совершить поезд внутри Узбекистана, а также неприятно в Узбекистане по "зеленому паспорту" до истечения его срока действия.

Напоминаем, что согласовано п.3 УП-5156 от 16.08.2017 г. Действительный биометрический паспорт Республики Узбекистан («зеленый паспорт») действителен для получения визы в Узбекистан до 1 января 2021 года. Начало с вышеуказанной даты выезда из страны возможно только по биометрическому Загранпаспорту нового образца.

И в то же время, Вы можете совершить поезд внутри Узбекистана, а также неприятно в Узбекистане по «зеленому паспорту» до истечения его срока действия.');
ALTER TABLE settings ADD COLUMN slogan_ar TEXT;
ALTER TABLE settings ADD COLUMN location_ar TEXT;
ALTER TABLE settings ADD COLUMN working_ar TEXT;
ALTER TABLE settings ADD COLUMN foot_title_ar TEXT;
ALTER TABLE settings ADD COLUMN meta_title_ar TEXT;
ALTER TABLE settings ADD COLUMN meta_description_ar TEXT;
ALTER TABLE settings ADD COLUMN intro_title_ar TEXT;
ALTER TABLE settings ADD COLUMN intro_text_ar TEXT;
ALTER TABLE page_images ADD COLUMN title_ar TEXT;
ALTER TABLE page_images ADD COLUMN subtitle_ar TEXT;
ALTER TABLE page_images ADD COLUMN meta_description_ar TEXT;
ALTER TABLE sliders ADD COLUMN title_ar TEXT;
ALTER TABLE sliders ADD COLUMN subtitle_ar TEXT;
ALTER TABLE sliders ADD COLUMN button_text_ar TEXT;
ALTER TABLE features ADD COLUMN title_ar TEXT;
ALTER TABLE features ADD COLUMN text_ar TEXT;
ALTER TABLE stats ADD COLUMN label_ar TEXT;
ALTER TABLE faqs ADD COLUMN question_ar TEXT;
ALTER TABLE faqs ADD COLUMN answer_ar TEXT;
ALTER TABLE direction_categories ADD COLUMN name_ar TEXT;
ALTER TABLE directions ADD COLUMN from_name_ar TEXT;
ALTER TABLE directions ADD COLUMN to_name_ar TEXT;
ALTER TABLE offers ADD COLUMN from_ar TEXT;
ALTER TABLE offers ADD COLUMN to_ar TEXT;
ALTER TABLE flights ADD COLUMN from_city_ar TEXT;
ALTER TABLE flights ADD COLUMN from_airport_ar TEXT;
ALTER TABLE flights ADD COLUMN to_city_ar TEXT;
ALTER TABLE flights ADD COLUMN to_airport_ar TEXT;
ALTER TABLE news ADD COLUMN name_ar TEXT;
ALTER TABLE news ADD COLUMN description_ar TEXT;
ALTER TABLE abouts ADD COLUMN title_ar TEXT;
ALTER TABLE abouts ADD COLUMN title2_ar TEXT;
ALTER TABLE abouts ADD COLUMN content_ar TEXT;
ALTER TABLE abouts ADD COLUMN content2_ar TEXT;
ALTER TABLE rules ADD COLUMN title_ar TEXT;
ALTER TABLE rules ADD COLUMN title2_ar TEXT;
ALTER TABLE rules ADD COLUMN content_ar TEXT;
ALTER TABLE rules ADD COLUMN content2_ar TEXT;
UPDATE settings SET slogan_ar = 'سريع وبجودة عالية وموثوق!', intro_title_ar = 'Uzbekistan Airways — نهتم بك!', intro_text_ar = 'سريع وبجودة عالية وموثوق!', meta_title_ar = 'تذاكر طيران موسكو — أوزبكستان | Uzbekistan Airways', meta_description_ar = 'تذاكر طيران من موسكو وسانت بطرسبرغ إلى طشقند وسمرقند وبخارى وفرغانة ومدن أوزبكستان الأخرى. جدول الرحلات وعروض خاصة ومساعدة المدير.', location_ar = 'موسكو، محطة مترو بافيليتسكايا، المخرج 2، ساحة بافيليتسكايا 7', working_ar = 'يوميًا من 9:00 إلى 23:00', foot_title_ar = 'نقدم خدماتنا لنقرّبك من الوجهات البعيدة' WHERE id = 1;
UPDATE page_images SET title_ar = 'جدول الرحلات' WHERE name = 'schedule';
UPDATE page_images SET title_ar = 'الوجهات' WHERE name = 'directions';
UPDATE page_images SET title_ar = 'العروض الخاصة' WHERE name = 'charters';
UPDATE page_images SET title_ar = 'الأخبار' WHERE name = 'news';
UPDATE page_images SET title_ar = 'قواعد الحجز' WHERE name = 'rules';
UPDATE page_images SET title_ar = 'من نحن' WHERE name = 'abouts';
UPDATE page_images SET title_ar = 'اتصل بنا' WHERE name = 'contacts';
UPDATE sliders SET title_ar = 'Uzbekistan Airways', subtitle_ar = 'سريع وبجودة عالية وموثوق! نحن نهتم بك!', button_text_ar = 'التفاصيل' WHERE title_ru = 'Uzbekistan Airways';
UPDATE features SET title_ar = 'هل لديك أسئلة؟', text_ar = 'تواصل معنا — سنجيب على أي سؤال.' WHERE title_ru = 'У вас есть вопросы?';
UPDATE features SET title_ar = 'لم تجد تذكرة؟', text_ar = 'سنساعدك في اختيار رحلة مناسبة.' WHERE title_ru = 'Не нашли билет?';
UPDATE features SET title_ar = 'تريد حساب التكلفة؟', text_ar = 'راسلنا — سنحسب بسرعة.' WHERE title_ru = 'Рассчитать стоимость?';
UPDATE stats SET label_ar = 'عملاء سعداء' WHERE label_ru = 'Довольных клиентов';
UPDATE stats SET label_ar = 'رحلات جوية' WHERE label_ru = 'Авиарейсов';
UPDATE faqs SET question_ar = 'كيف أشتري تذكرة طيران؟', answer_ar = 'اختر الوجهة والتاريخ في نموذج البحث بالصفحة الرئيسية — سيعرض النظام الرحلات والأسعار المتاحة. وإن كان أسهل عليك، اترك طلبًا أو اتصل بنا: سيختار لك المدير التذكرة.' WHERE question_ru = 'Как купить авиабилет?';
UPDATE faqs SET question_ar = 'هل توجد رسوم إضافية؟', answer_ar = 'لا. نعرض السعر النهائي للتذكرة فقط — دون عمولات أو رسوم خفية.' WHERE question_ru = 'Есть ли дополнительные комиссии?';
UPDATE faqs SET question_ar = 'كيف أكتب بيانات جواز السفر بشكل صحيح؟', answer_ar = 'اكتب الاسم واللقب تمامًا كما في جواز السفر الدولي. للتفاصيل — راجع قسم «قواعد الحجز».' WHERE question_ru = 'Как правильно указать паспортные данные?';
UPDATE faqs SET question_ar = 'كيف أتواصل معكم؟', answer_ar = 'اتصل بنا أو راسلنا عبر Telegram أو WhatsApp. العنوان وساعات العمل — في قسم «اتصل بنا».' WHERE question_ru = 'Как с вами связаться?';
UPDATE direction_categories SET name_ar = 'موسكو' WHERE name_ru = 'Москва';
UPDATE directions SET from_name_ar = 'موسكو' WHERE from_name_ru = 'Москва';
UPDATE directions SET to_name_ar = 'موسكو' WHERE to_name_ru = 'Москва';
UPDATE offers SET from_ar = 'موسكو' WHERE from_ru = 'Москва';
UPDATE offers SET to_ar = 'موسكو' WHERE to_ru = 'Москва';
UPDATE flights SET from_city_ar = 'موسكو' WHERE from_city_ru = 'Москва';
UPDATE flights SET to_city_ar = 'موسكو' WHERE to_city_ru = 'Москва';
UPDATE direction_categories SET name_ar = 'طشقند' WHERE name_ru = 'Ташкент';
UPDATE directions SET from_name_ar = 'طشقند' WHERE from_name_ru = 'Ташкент';
UPDATE directions SET to_name_ar = 'طشقند' WHERE to_name_ru = 'Ташкент';
UPDATE offers SET from_ar = 'طشقند' WHERE from_ru = 'Ташкент';
UPDATE offers SET to_ar = 'طشقند' WHERE to_ru = 'Ташкент';
UPDATE flights SET from_city_ar = 'طشقند' WHERE from_city_ru = 'Ташкент';
UPDATE flights SET to_city_ar = 'طشقند' WHERE to_city_ru = 'Ташкент';
UPDATE direction_categories SET name_ar = 'سمرقند' WHERE name_ru = 'Самарканд';
UPDATE directions SET from_name_ar = 'سمرقند' WHERE from_name_ru = 'Самарканд';
UPDATE directions SET to_name_ar = 'سمرقند' WHERE to_name_ru = 'Самарканд';
UPDATE offers SET from_ar = 'سمرقند' WHERE from_ru = 'Самарканд';
UPDATE offers SET to_ar = 'سمرقند' WHERE to_ru = 'Самарканд';
UPDATE flights SET from_city_ar = 'سمرقند' WHERE from_city_ru = 'Самарканд';
UPDATE flights SET to_city_ar = 'سمرقند' WHERE to_city_ru = 'Самарканд';
UPDATE direction_categories SET name_ar = 'بخارى' WHERE name_ru = 'Бухара';
UPDATE directions SET from_name_ar = 'بخارى' WHERE from_name_ru = 'Бухара';
UPDATE directions SET to_name_ar = 'بخارى' WHERE to_name_ru = 'Бухара';
UPDATE offers SET from_ar = 'بخارى' WHERE from_ru = 'Бухара';
UPDATE offers SET to_ar = 'بخارى' WHERE to_ru = 'Бухара';
UPDATE flights SET from_city_ar = 'بخارى' WHERE from_city_ru = 'Бухара';
UPDATE flights SET to_city_ar = 'بخارى' WHERE to_city_ru = 'Бухара';
UPDATE direction_categories SET name_ar = 'فرغانة' WHERE name_ru = 'Фергана';
UPDATE directions SET from_name_ar = 'فرغانة' WHERE from_name_ru = 'Фергана';
UPDATE directions SET to_name_ar = 'فرغانة' WHERE to_name_ru = 'Фергана';
UPDATE offers SET from_ar = 'فرغانة' WHERE from_ru = 'Фергана';
UPDATE offers SET to_ar = 'فرغانة' WHERE to_ru = 'Фергана';
UPDATE flights SET from_city_ar = 'فرغانة' WHERE from_city_ru = 'Фергана';
UPDATE flights SET to_city_ar = 'فرغانة' WHERE to_city_ru = 'Фергана';
UPDATE direction_categories SET name_ar = 'نمنغان' WHERE name_ru = 'Наманган';
UPDATE directions SET from_name_ar = 'نمنغان' WHERE from_name_ru = 'Наманган';
UPDATE directions SET to_name_ar = 'نمنغان' WHERE to_name_ru = 'Наманган';
UPDATE offers SET from_ar = 'نمنغان' WHERE from_ru = 'Наманган';
UPDATE offers SET to_ar = 'نمنغان' WHERE to_ru = 'Наманган';
UPDATE flights SET from_city_ar = 'نمنغان' WHERE from_city_ru = 'Наманган';
UPDATE flights SET to_city_ar = 'نمنغان' WHERE to_city_ru = 'Наманган';
UPDATE direction_categories SET name_ar = 'أورغنج' WHERE name_ru = 'Ургенч';
UPDATE directions SET from_name_ar = 'أورغنج' WHERE from_name_ru = 'Ургенч';
UPDATE directions SET to_name_ar = 'أورغنج' WHERE to_name_ru = 'Ургенч';
UPDATE offers SET from_ar = 'أورغنج' WHERE from_ru = 'Ургенч';
UPDATE offers SET to_ar = 'أورغنج' WHERE to_ru = 'Ургенч';
UPDATE flights SET from_city_ar = 'أورغنج' WHERE from_city_ru = 'Ургенч';
UPDATE flights SET to_city_ar = 'أورغنج' WHERE to_city_ru = 'Ургенч';
UPDATE direction_categories SET name_ar = 'ترمذ' WHERE name_ru = 'Термез';
UPDATE directions SET from_name_ar = 'ترمذ' WHERE from_name_ru = 'Термез';
UPDATE directions SET to_name_ar = 'ترمذ' WHERE to_name_ru = 'Термез';
UPDATE offers SET from_ar = 'ترمذ' WHERE from_ru = 'Термез';
UPDATE offers SET to_ar = 'ترمذ' WHERE to_ru = 'Термез';
UPDATE flights SET from_city_ar = 'ترمذ' WHERE from_city_ru = 'Термез';
UPDATE flights SET to_city_ar = 'ترمذ' WHERE to_city_ru = 'Термез';
UPDATE direction_categories SET name_ar = 'نوائي' WHERE name_ru = 'Навои';
UPDATE directions SET from_name_ar = 'نوائي' WHERE from_name_ru = 'Навои';
UPDATE directions SET to_name_ar = 'نوائي' WHERE to_name_ru = 'Навои';
UPDATE offers SET from_ar = 'نوائي' WHERE from_ru = 'Навои';
UPDATE offers SET to_ar = 'نوائي' WHERE to_ru = 'Навои';
UPDATE flights SET from_city_ar = 'نوائي' WHERE from_city_ru = 'Навои';
UPDATE flights SET to_city_ar = 'نوائي' WHERE to_city_ru = 'Навои';
UPDATE direction_categories SET name_ar = 'قارشي' WHERE name_ru = 'Карши';
UPDATE directions SET from_name_ar = 'قارشي' WHERE from_name_ru = 'Карши';
UPDATE directions SET to_name_ar = 'قارشي' WHERE to_name_ru = 'Карши';
UPDATE offers SET from_ar = 'قارشي' WHERE from_ru = 'Карши';
UPDATE offers SET to_ar = 'قارشي' WHERE to_ru = 'Карши';
UPDATE flights SET from_city_ar = 'قارشي' WHERE from_city_ru = 'Карши';
UPDATE flights SET to_city_ar = 'قارشي' WHERE to_city_ru = 'Карши';
UPDATE direction_categories SET name_ar = 'نوكوس' WHERE name_ru = 'Нукус';
UPDATE directions SET from_name_ar = 'نوكوس' WHERE from_name_ru = 'Нукус';
UPDATE directions SET to_name_ar = 'نوكوس' WHERE to_name_ru = 'Нукус';
UPDATE offers SET from_ar = 'نوكوس' WHERE from_ru = 'Нукус';
UPDATE offers SET to_ar = 'نوكوس' WHERE to_ru = 'Нукус';
UPDATE flights SET from_city_ar = 'نوكوس' WHERE from_city_ru = 'Нукус';
UPDATE flights SET to_city_ar = 'نوكوس' WHERE to_city_ru = 'Нукус';
UPDATE direction_categories SET name_ar = 'سانت بطرسبرغ' WHERE name_ru = 'Санкт-Петербург';
UPDATE directions SET from_name_ar = 'سانت بطرسبرغ' WHERE from_name_ru = 'Санкт-Петербург';
UPDATE directions SET to_name_ar = 'سانت بطرسبرغ' WHERE to_name_ru = 'Санкт-Петербург';
UPDATE offers SET from_ar = 'سانت بطرسبرغ' WHERE from_ru = 'Санкт-Петербург';
UPDATE offers SET to_ar = 'سانت بطرسبرغ' WHERE to_ru = 'Санкт-Петербург';
UPDATE flights SET from_city_ar = 'سانت بطرسبرغ' WHERE from_city_ru = 'Санкт-Петербург';
UPDATE flights SET to_city_ar = 'سانت بطرسبرغ' WHERE to_city_ru = 'Санкт-Петербург';
UPDATE direction_categories SET name_ar = 'أنديجان' WHERE name_ru = 'Андижан';
UPDATE directions SET from_name_ar = 'أنديجان' WHERE from_name_ru = 'Андижан';
UPDATE directions SET to_name_ar = 'أنديجان' WHERE to_name_ru = 'Андижан';
UPDATE offers SET from_ar = 'أنديجان' WHERE from_ru = 'Андижан';
UPDATE offers SET to_ar = 'أنديجان' WHERE to_ru = 'Андижан';
UPDATE flights SET from_city_ar = 'أنديجان' WHERE from_city_ru = 'Андижан';
UPDATE flights SET to_city_ar = 'أنديجان' WHERE to_city_ru = 'Андижан';
UPDATE flights SET from_airport_ar = 'دوموديدوفو' WHERE from_airport_ru = 'Домодедово';
UPDATE flights SET to_airport_ar = 'دوموديدوفو' WHERE to_airport_ru = 'Домодедово';
UPDATE flights SET from_airport_ar = 'فنوكوفو' WHERE from_airport_ru = 'Внуково';
UPDATE flights SET to_airport_ar = 'فنوكوفو' WHERE to_airport_ru = 'Внуково';
UPDATE news SET name_ar = 'عرض من Uzbekistan Airways: من أنديجان إلى نوفوسيبيرسك' WHERE name_ru = 'Акция от Uzbekistan Airways: из Андижана в Новосибирск';
UPDATE news SET name_ar = 'مخزون «بوبيدا» المباشر: انخفاض الأسعار!' WHERE name_ru = 'Прямой сток «Победы»: цены снижены!';
UPDATE news SET name_ar = 'Uzbekistan Airways: مركز مثالي لسياحكم' WHERE name_ru = 'Uzbekistan Airways: идеальный хаб для ваших туристов';
DELETE FROM directions;
DELETE FROM direction_categories;
DELETE FROM offers;
DELETE FROM flights;
DELETE FROM news;
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 0);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 1);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (3, 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 2);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (4, 'Дубай', 'Dubay', 'Dubai', 'دبي', 3);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (5, 'Стамбул', 'Istanbul', 'Istanbul', 'إسطنبول', 4);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (6, 'Душанбе', 'Dushanbe', 'Dushanbe', 'دوشنبه', 5);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (7, 'Худжанд', 'Xo''jand', 'Khujand', 'خوجند', 6);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (8, 'Куляб', 'Kulob', 'Kulob', 'كولاب', 7);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (9, 'Бишкек', 'Bishkek', 'Bishkek', 'بيشكيك', 8);
INSERT INTO direction_categories (id, name_ru, name_uz, name_en, name_ar, sort) VALUES (10, 'Ош', 'Osh', 'Osh', 'أوش', 9);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (4, 'Дубай', 'Dubay', 'Dubai', 'دبي', 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'DXB', 'TAS', '/seed/live/directions/yFM2tQ4ic21MhjY6nAH7TVUii5TYb2PmZ2v5tCyt.webp', NULL, 0, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (3, 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'Москва', 'Moskva', 'Moscow', 'موسكو', 'TAS', 'MOW', '/seed/live/directions/FoUGJaErmL46IdkHXJ31bFXdZaF1CQhiY9b3m0Rc.jpg', NULL, 1, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (5, 'Стамбул', 'Istanbul', 'Istanbul', 'إسطنبول', 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'IST', 'TAS', '/seed/live/directions/PoBVrdSHq5MhsGgIH9qhcwd6h7yPrpZ6b3Bb35uo.jpg', NULL, 2, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'LED', 'TAS', '/seed/live/directions/CtbYyVi7MDNMfbndPcwaWtCw8N8DbYAZnQnlOU9t.jpg', NULL, 3, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'MOW', 'TAS', '/seed/live/directions/OaJX1J2k6tz32reWfLKU19upADuKHzqqHz5fXBxn.webp', '26 700 ₽', 4, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (4, 'Дубай', 'Dubay', 'Dubai', 'دبي', 'Москва', 'Moskva', 'Moscow', 'موسكو', 'DXB', 'MOW', '/seed/live/directions/KNBETt3Qa3UfuJvxnD1YT87qNWxX6yXSt9SFuxXP.jpg', NULL, 5, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (3, 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'TAS', 'LED', '/seed/live/directions/HPc9ufVPA8ChgvH4qPr5s0W5uUtegKFfB5QbEXcV.jpg', NULL, 6, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (5, 'Стамбул', 'Istanbul', 'Istanbul', 'إسطنبول', 'Москва', 'Moskva', 'Moscow', 'موسكو', 'IST', 'MOW', '/seed/live/directions/N3mADy7GC6eRXzp71Q82sTJC3Nha3kL7cnJNcKZe.jpg', NULL, 7, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'Фергана', 'Farg''ona', 'Fergana', 'فرغانة', 'LED', 'FEG', '/seed/live/directions/ADYClvM58cg7zaUNrTMcbqtRGxmoDbrYnS7sz2EA.jpg', NULL, 8, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Фергана', 'Farg''ona', 'Fergana', 'فرغانة', 'MOW', 'FEG', '/seed/live/directions/pl1P7hCl3SK6nT4RyVZvJV5CcagHivavcxzBH4w2.jpg', '26 500 ₽', 9, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (4, 'Дубай', 'Dubay', 'Dubai', 'دبي', 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'DXB', 'LED', '/seed/live/directions/27koVmyJJXon3lqYrwK69z0YeJNTl3RnHLtOAK2E.jpg', NULL, 10, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (3, 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'Казань', 'Qozon', 'Kazan', 'قازان', 'TAS', 'KZN', '/seed/live/directions/yjO537kGwL6XuWr4kyBx0IMnyZ9yVCsLFlFaVTt2.jpg', NULL, 11, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (5, 'Стамбул', 'Istanbul', 'Istanbul', 'إسطنبول', 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'IST', 'LED', '/seed/live/directions/Uzkk6XrmWXeHHsG6FDIpx242U0Cfc7flrZEzj0CF.jpg', NULL, 12, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'Наманган', 'Namangan', 'Namangan', 'نمنغان', 'LED', 'NMA', '/seed/live/directions/z4XCAVBZ0KS4QSJlDcIBpeFjuf4S5jNLzYN2Jk2k.jpg', NULL, 13, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Наманган', 'Namangan', 'Namangan', 'نمنغان', 'MOW', 'NMA', '/seed/live/directions/a6ef30e9db6c5fdc881559738cf162e5.jpg', '26 700 ₽', 14, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (3, 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'Новосибирск', 'Novosibirsk', 'Novosibirsk', 'نوفوسيبيرسك', 'TAS', 'OVB', '/seed/live/directions/8WDo3rlJCrbwRMqikIRQIuXpfNcqEoOJwsAgI64k.jpg', NULL, 15, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'Самарканд', 'Samarqand', 'Samarkand', 'سمرقند', 'LED', 'SKD', '/seed/live/directions/IpAASrLHfYdVlpShKjRDHhXDwNAojuyP4a1dTvYg.jpg', NULL, 16, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Андижан', 'Andijon', 'Andijan', 'أنديجان', 'MOW', 'AZN', '/seed/live/directions/bcudkrScP4obwLSO4xRekKi1MtUcr4s5moVfUHKV.jpg', '26 500 ₽', 17, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (3, 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'Стамбул', 'Istanbul', 'Istanbul', 'إسطنبول', 'TAS', 'IST', '/seed/live/directions/K7pTGFXXm3mkgYOXVpReIGhQ6KpgBIZxjKPFNJBT.jpg', NULL, 18, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'Карши', 'Qarshi', 'Karshi', 'قارشي', 'LED', 'KSQ', '/seed/live/directions/km5k5M9MHQSs7vnJpw9IMRWLjeSijAEH6vHJh3u5.jpg', NULL, 19, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Самарканд', 'Samarqand', 'Samarkand', 'سمرقند', 'MOW', 'SKD', '/seed/live/directions/d7eb2151cf571e1c67fc88baf26a1e1a.jpg', '23 500 ₽', 20, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (3, 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'Дубай', 'Dubay', 'Dubai', 'دبي', 'TAS', 'DXB', '/seed/live/directions/dTt9rluAQNEwaxTedAKSBbnOxfENvMxBqRxerriH.jpg', NULL, 21, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'Нукус', 'Nukus', 'Nukus', 'نوكوس', 'LED', 'NCU', '/seed/live/directions/qj9RZs9Fyw5n2R063ygmydn96924s4jkdSa7Ny0C.jpg', NULL, 22, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Карши', 'Qarshi', 'Karshi', 'قارشي', 'MOW', 'KSQ', '/seed/live/directions/kTqukNm3eYUNYFiQlI7iJQnQq1Hdsh3Rd3zwSDWW.jpg', NULL, 23, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (3, 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'Бангкок', 'Bangkok', 'Bangkok', 'بانكوك', 'TAS', 'BKK', '/seed/live/directions/AEY1aaJdQMOj2QikX6tiMgI3g3f8zXgIuePaU3k1.jpg', NULL, 24, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (2, 'Санкт-Петербург', 'Sankt-Peterburg', 'Saint Petersburg', 'سانت بطرسبرغ', 'Ургенч', 'Urganch', 'Urgench', 'أورغنج', 'LED', 'UGC', '/seed/live/directions/5yQ4S5zSLWPkM3wY7rwR9gSQsZP7ByOx4n3TAyYd.jpg', NULL, 25, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Бухара', 'Buxoro', 'Bukhara', 'بخارى', 'MOW', 'BHK', '/seed/live/directions/cekxrke8o0V5AAGVGeIVr71pvwvhrdGK9aDERwUm.jpg', NULL, 26, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Термез', 'Termiz', 'Termez', 'ترمذ', 'MOW', 'TMJ', '/seed/live/directions/LbV2isiTsr53XIwllDO43RUGYAahM8nzflGlo6ZW.webp', NULL, 27, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Навои', 'Navoiy', 'Navoi', 'نوائي', 'MOW', 'NVI', '/seed/live/directions/zpbuT8fUnMkeKaeNEn6KJZvHp8JtzUNdS6TafOSk.jpg', NULL, 28, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Ургенч', 'Urganch', 'Urgench', 'أورغنج', 'MOW', 'UGC', '/seed/live/directions/O7PTpXoJwdGzS57NjVTorQovDDq1RPPzjiAOqTUb.jpg', NULL, 29, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Нукус', 'Nukus', 'Nukus', 'نوكوس', 'MOW', 'NCU', '/seed/live/directions/tyKbovOvGRNtBpsnIyDjurFGaTAPZFenFawNWMXv.jpg', NULL, 30, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Гоа', 'Goa', 'Goa', 'غوا', 'MOW', 'GOI', '/seed/live/directions/2qJV1yjUdmTNs3mQUIJ8ugQ6IFMfyS59yms4ihMF.jpg', NULL, 31, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (1, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Сеул', 'Seul', 'Seoul', 'سيول', 'MOW', 'SEL', '/seed/live/directions/PIJSZ6wiNXg2LLYdJSLXgeZBmUvzvgejSvM0LsYi.jpg', NULL, 32, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (6, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Душанбе', 'Dushanbe', 'Dushanbe', 'دوشنبه', 'MOW', 'DYU', '/seed/live/directions/vPREhNqamHfQ2XpEThTmI9skpFKq34tltAlGYqLM.jpg', NULL, 33, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (6, 'Душанбе', 'Dushanbe', 'Dushanbe', 'دوشنبه', 'Москва', 'Moskva', 'Moscow', 'موسكو', 'DYU', 'MOW', '/seed/live/directions/hFbnCydOeeScORVqR1Ka7trTU3r8h00NF3VBGgx1.jpg', NULL, 34, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (6, 'Душанбе', 'Dushanbe', 'Dushanbe', 'دوشنبه', 'Казань', 'Qozon', 'Kazan', 'قازان', 'DYU', 'KZN', '/seed/live/directions/0VZSbtMPBUSBZdAUs245kV0HN3dFfGB70ybqbB0X.jpg', NULL, 35, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (6, 'Душанбе', 'Dushanbe', 'Dushanbe', 'دوشنبه', 'Новосибирск', 'Novosibirsk', 'Novosibirsk', 'نوفوسيبيرسك', 'DYU', 'OVB', '/seed/live/directions/qJ6Ronxyub9D9CiynYwUbuDBMffxGqrBs8gqH4fY.jpg', NULL, 36, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (7, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Худжанд', 'Xo''jand', 'Khujand', 'خوجند', 'MOW', 'LBD', '/seed/live/directions/VbXPvYe7ROPSOvqEBTzAjm05Q389bRGvwA04U8hU.jpg', NULL, 37, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (7, 'Худжанд', 'Xo''jand', 'Khujand', 'خوجند', 'Москва', 'Moskva', 'Moscow', 'موسكو', 'LBD', 'MOW', '/seed/live/directions/wU7r4OkxR02Kc2uT7iYgc9fXvxytYH2s8dHwrlr2.jpg', NULL, 38, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (8, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Куля', 'Kulob', 'Kulob', 'كولاب', 'MOW', 'TJU', '/seed/live/directions/v2yrDDWdxyC5K1voIkz0nlDGmPTG6ifFvjf4ayAL.jpg', NULL, 39, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (8, 'Куляб', 'Kulob', 'Kulob', 'كولاب', 'Москва', 'Moskva', 'Moscow', 'موسكو', 'TJU', 'MOW', '/seed/live/directions/Hwp1SA8MBWk2YmPf6TNGdvyOYgJPM4wYTo2PB5Oo.jpg', NULL, 40, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (9, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Бишкек', 'Bishkek', 'Bishkek', 'بيشكيك', 'MOW', 'FRU', '/seed/live/directions/X3bLaB9bUxqGfoUD9dJUIKYF1zv6bYGXwe5j53D2.jpg', NULL, 41, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (9, 'Бишкек', 'Bishkek', 'Bishkek', 'بيشكيك', 'Москва', 'Moskva', 'Moscow', 'موسكو', 'FRU', 'MOW', '/seed/live/directions/eKBS1abgp3AsT22Ly9EntNOQhyjDU5zHJD72B3Mv.jpg', NULL, 42, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (10, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Ош', 'Osh', 'Osh', 'أوش', 'MOW', 'OSS', '/seed/live/directions/upPcivcaXE0tkrR7o8YMDVsmH1g9w5kSnGouQVjE.jpg', NULL, 43, 1);
INSERT INTO directions (category_id, from_name_ru, from_name_uz, from_name_en, from_name_ar, to_name_ru, to_name_uz, to_name_en, to_name_ar, from_code, to_code, image, price_from, sort, is_active) VALUES (10, 'Ош', 'Osh', 'Osh', 'أوش', 'Москва', 'Moskva', 'Moscow', 'موسكو', 'OSS', 'MOW', '/seed/live/directions/Ju1r9eJIJ5xk5FpGFUy2NtGeySHTuAHuIwjxQXDm.jpg', NULL, 44, 1);
INSERT INTO offers (from_ru, from_uz, from_en, from_ar, to_ru, to_uz, to_en, to_ar, from_code, to_code, date, price, image, sort, is_active) VALUES ('Москва', 'Moskva', 'Moscow', 'موسكو', 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'MOW', 'TAS', '2026-12-30', '26700 руб', '/seed/live/charters/7U6X6hvIqusoB9tyccSniVVSlVuAip4aOtLwmECR.webp', 0, 1);
INSERT INTO offers (from_ru, from_uz, from_en, from_ar, to_ru, to_uz, to_en, to_ar, from_code, to_code, date, price, image, sort, is_active) VALUES ('Москва', 'Moskva', 'Moscow', 'موسكو', 'Фергана', 'Farg''ona', 'Fergana', 'فرغانة', 'MOW', 'FEG', '2026-12-30', '26500 руб', '/seed/live/charters/6wxWICO9mGfPwoCMv2eH7J9RjHKwXyFjEVbcxclf.jpg', 1, 1);
INSERT INTO offers (from_ru, from_uz, from_en, from_ar, to_ru, to_uz, to_en, to_ar, from_code, to_code, date, price, image, sort, is_active) VALUES ('Москва', 'Moskva', 'Moscow', 'موسكو', 'Наманган', 'Namangan', 'Namangan', 'نمنغان', 'MOW', 'NMA', '2026-12-30', '26700 руб', '/seed/live/charters/hw89ewRiQtynZnaEqvN0DGywyZ6DCj2Rfsfbvxpb.jpg', 2, 1);
INSERT INTO offers (from_ru, from_uz, from_en, from_ar, to_ru, to_uz, to_en, to_ar, from_code, to_code, date, price, image, sort, is_active) VALUES ('Москва', 'Moskva', 'Moscow', 'موسكو', 'Андижан', 'Andijon', 'Andijan', 'أنديجان', 'MOW', 'AZN', '2026-12-30', '26500 руб', '/seed/live/charters/lD01N9A93EMts7z5y2s2lIpEYccQ0aqT2Q00z6UK.jpg', 3, 1);
INSERT INTO offers (from_ru, from_uz, from_en, from_ar, to_ru, to_uz, to_en, to_ar, from_code, to_code, date, price, image, sort, is_active) VALUES ('Москва', 'Moskva', 'Moscow', 'موسكو', 'Самарканд', 'Samarqand', 'Samarkand', 'سمرقند', 'MOW', 'SKD', '2026-12-30', '23500 руб', '/seed/live/charters/LFPdaHCJYZDMyf2l1rLls6W8MOIzWHbLIDKhOVeE.jpg', 4, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_city_ar, from_airport_ru, from_airport_uz, from_airport_en, from_airport_ar, from_code, to_city_ru, to_city_uz, to_city_en, to_city_ar, to_airport_ru, to_airport_uz, to_airport_en, to_airport_ar, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '614', '20:50', NULL, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Внуково', 'Vnukovo', 'Vnukovo', 'فنوكوفو', 'VKO', 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'TAS', '1,2,3,4,5,6,7', NULL, NULL, NULL, NULL, 0, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_city_ar, from_airport_ru, from_airport_uz, from_airport_en, from_airport_ar, from_code, to_city_ru, to_city_uz, to_city_en, to_city_ar, to_airport_ru, to_airport_uz, to_airport_en, to_airport_ar, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '604', '22:50', NULL, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Домодедово', 'Domodedovo', 'Domodedovo', 'دوموديدوفو', 'DME', 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'Ташкент', 'Toshkent', 'Tashkent', 'طشقند', 'TAS', '1,2,3,4,5,6,7', NULL, NULL, NULL, NULL, 1, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_city_ar, from_airport_ru, from_airport_uz, from_airport_en, from_airport_ar, from_code, to_city_ru, to_city_uz, to_city_en, to_city_ar, to_airport_ru, to_airport_uz, to_airport_en, to_airport_ar, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '9628', '09:05', NULL, 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Внуково', 'Vnukovo', 'Vnukovo', 'فنوكوفو', 'VKO', 'Фергана', 'Farg''ona', 'Fergana', 'فرغانة', 'Фергана', 'Farg''ona', 'Fergana', 'فرغانة', 'FEG', '1,2,3,4,5,6,7', NULL, NULL, NULL, NULL, 2, 1);
INSERT INTO flights (type, airline, flight_number, departure_time, arrival_time, from_city_ru, from_city_uz, from_city_en, from_city_ar, from_airport_ru, from_airport_uz, from_airport_en, from_airport_ar, from_code, to_city_ru, to_city_uz, to_city_en, to_city_ar, to_airport_ru, to_airport_uz, to_airport_en, to_airport_ar, to_code, days, period_from, period_to, duration_minutes, distance_km, sort, is_active) VALUES ('regular', 'HY', '9627', '16:50', NULL, 'Фергана', 'Farg''ona', 'Fergana', 'فرغانة', 'Фергана', 'Farg''ona', 'Fergana', 'فرغانة', 'FEG', 'Москва', 'Moskva', 'Moscow', 'موسكو', 'Внуково', 'Vnukovo', 'Vnukovo', 'فنوكوفو', 'VKO', '1,2,3,4,5,6,7', NULL, NULL, NULL, NULL, 3, 1);
INSERT INTO news (slug, name_ru, name_uz, name_en, description_ru, description_uz, description_en, date, image, is_active) VALUES ('v-ooo-uchebno-trenirovochnyy-centr-ao-uzbekistan-airways-nachinaetsya-priyom-dokumentov-u-', 'В ООО «Учебно-тренировочный центр» АО “Uzbekistan Airways” начинается приём документов у кандидатов для обучения на курсах подготовки пилотов гражданской авиации', NULL, NULL, 'Кандидатам предстоит медицинское освидетельствование, профессионально-психологический отбор и экзамены по высшей математике и физике.

С более подробной информацией, можно ознакомиться на сайте www.aviatraing.uz или по телефону (71)2553403 или (71)2553402', NULL, NULL, '2026-11-21', '/seed/live/news/5Asej6Cgl2ZSPgAaYd3Q5CpvuN7YeoqIAS3p5Cev.jpg', 1);
INSERT INTO news (slug, name_ru, name_uz, name_en, description_ru, description_uz, description_en, date, image, is_active) VALUES ('uzbekistan-airways-popolnila-flot-shestym-airbus-a321neo-s-salonom-novogo-pokoleniya', 'Uzbekistan Airways пополнила флот шестым Airbus A321neo с салоном нового поколения', NULL, NULL, '20 ноября 2026 года авиапарк Uzbekistan Airways пополнился новым Airbus A321neo с регистрационным номером UK32106, который получил особое оформление в честь 35-летия независимости Республики Узбекистан. Лайнер получил обновлённую конфигурацию пассажирского салона, сочетающую современные решения и внимание к комфорту путешественников. Поступление воздушного судна стало продолжением последовательной стратегии Uzbekistan Airways по развитию и модернизации флота, внедрению передовых авиационных технологий и совершенствованию качества пассажирских перевозок.', NULL, NULL, '2026-11-20', '/seed/live/news/JbfAmcvQg41YCUrkkIfGymv66e16orPFW2TViT5X.jpg', 1);
INSERT INTO news (slug, name_ru, name_uz, name_en, description_ru, description_uz, description_en, date, image, is_active) VALUES ('18-noyabr-den-prinyatiya-gosudarstvennogo-flaga-respubliki-uzbekistan', '18 ноябрь-День принятия Государственного флага Республики Узбекистан.', NULL, NULL, 'Сегодня мы омтечаем День принятия Государсвенного флага Республика Узбекистан!

Наш флаг-не просто государсвенный символ.В нем отражены история и традиции страны,ее культурное наследие,национальная городость и стремление к новым достижениям.

Пусть флаг нашей Родины всегда гордо развается,объединяя нас общей историей,ценностями и верой в будущее!', NULL, NULL, '2026-11-18', '/seed/live/news/GtbyoiycSGCc1qSCW7Yqij3tmHbiNU2JLbiDkDL8.jpg', 1);
INSERT INTO news (slug, name_ru, name_uz, name_en, description_ru, description_uz, description_en, date, image, is_active) VALUES ('moskva-seul', 'Uzbekistan Airways: идеальный хаб для ваших туристов', '"O''zbekiston havo yo''llari": sayyohlaringiz uchun ideal markaz!', 'Uzbekistan Airways: the perfect hub for your tourists!', 'Логистика пассажирских перевозок продолжает меняться: привычные хабы становятся недоступными. Однако это не повод отказываться от дальних направлений — от полярных широт до Азии и США.

Надежный и комфортный маршрут предлагает Uzbekistan Airways

Авиакомпания выполняет регулярные рейсы из России через свой главный хаб — Ташкент.

Удобство в том, что вылететь можно не только из Москвы и Санкт-Петербурга, но и напрямую из регионов: Казани, Иркутска, Красноярска, Тюмени и других городов. Пассажирам больше не нужно тратить время на переезд в столицу — путешествие начинается прямо в родном городе.

Короткие стыковки в аэропорту Ташкента делают перелет максимально комфортным, а география полетов позволяет добраться туда, куда раньше летали через Париж, Франкфурт или Нью-Йорк.

Актуальные направления через Ташкент

Направление

Пересадка в Ташкенте

Москва — Токио

4 ч 35 мин

Санкт-Петербург — Сеул

2 ч. 25 мин

Нижний Новгород — Дели

5 ч 35 мин

Екатеринбург — Сеул

5 ч 55 мин

Нижний Новгород — Мюнхен

2 ч 10 мин

Иркутск — Пекин

2 ч 40 мин

Казань — Лахор

5 ч 40 мин

Хабаровск — Нью-Йорк

3 ч

Красноярск — Франкфурт

3 ч', 'Yo''lovchi tashish logistikasi o''zgarishda davom etmoqda: tanish markazlarga kirish imkoni bo''lmayapti. Biroq, bu uzoq masofali yo''nalishlardan — qutb kengliklaridan Osiyo va Qo''shma Shtatlargacha — voz kechish uchun sabab emas.

"O''zbekiston havo yo''llari" ishonchli va qulay yo''nalishni taklif etadi.

Aviakompaniya Rossiyadan o''zining asosiy markazi bo''lgan Toshkent orqali muntazam reyslarni amalga oshiradi.

Qulaylik shundaki, parvozlar nafaqat Moskva va Sankt-Peterburgdan, balki Qozon, Irkutsk, Krasnoyarsk, Tyumen va boshqa shaharlar kabi mintaqaviy shaharlardan ham amalga oshirilishi mumkin. Yo''lovchilar endi poytaxtga sayohat qilish uchun vaqt sarflashlari shart emas — ularning sayohati aynan o''z shaharlaridan boshlanadi.

Toshkent aeroportidagi qisqa ulanishlar parvozni iloji boricha qulay qiladi va aviakompaniyaning parvozlar tarmog''i sayohatchilarga ilgari Parij, Frankfurt yoki Nyu-York orqali yetib borgan manzillarga borish imkonini beradi.

Toshkent orqali joriy yo''nalishlar

Yo''nalish

Toshkentda transfer

Moskva — Tokio

4 soat 35 daqiqa

Sankt-Peterburg — Seul

2 soat 25 daqiqa

Nijniy Novgorod — Dehli

5 soat 35 daqiqa

Yekaterinburg — Seul

5 soat 55 daqiqa

Nijniy Novgorod — Myunxen

2 soat 10 daqiqa

Irkutsk — Pekin

2 soat 40 daqiqa

Qozon — Lahor

5 soat 40 daqiqa

Xabarovsk — Nyu-York

3 soat

Krasnoyarsk — Frankfurt

3 soat', 'Passenger transportation logistics continue to change: familiar hubs are becoming inaccessible. However, this is no reason to abandon long-distance destinations—from the polar latitudes to Asia and the United States.

Uzbekistan Airways offers a reliable and comfortable route.

The airline operates regular flights from Russia via its main hub, Tashkent.

Convenience lies in the fact that flights can be made not only from Moscow and St. Petersburg, but also directly from regional cities such as Kazan, Irkutsk, Krasnoyarsk, Tyumen, and other cities. Passengers no longer need to waste time traveling to the capital—their journey begins right in their home city.

Short connections at Tashkent Airport make the flight as comfortable as possible, and the airline''s flight network allows travelers to destinations previously reached via Paris, Frankfurt, or New York.

Current directions through Tashkent

Direction

Transfer in Tashkent

Moscow — Tokyo

4 hours 35 minutes

St. Petersburg — Seoul

2 hours 25 minutes

Nizhny Novgorod — Delhi

5 hours 35 minutes

Ekaterinburg — Seoul

5 hours 55 minutes

Nizhny Novgorod — Munich

2 h 10 min

Irkutsk — Beijing

2 hours 40 minutes

Kazan — Lahore

5 hours 40 minutes

Khabarovsk — New York

3 hours

Krasnoyarsk — Frankfurt

3 hours', '2026-11-17', '/seed/live/news/eMXTVsVdjcEYNjgTJKfafXkyAIsQag8f2bsF8x7W.jpg', 1);
INSERT INTO news (slug, name_ru, name_uz, name_en, description_ru, description_uz, description_en, date, image, is_active) VALUES ('informiruem-vas-o-dostupnosti-aviabiletov-kanot-sark', 'Информируем вас о доступности авиабилетов Канот Шарк', 'Sizga https://uzbekistan-airways-online.uz/ manzilidagi shaxsiy hisobingizda Kanot Shark aviachiptalari mavjudligi haqida ma''lumot beramiz.', 'Sizga https://uzbekistan-airways-online.uz/ manzilidagi shaxsiy hisobingizda Kanot Shark aviachiptalari mavjudligi haqida ma''lumot beramiz.', 'Благодарю организации прямого сесанса с перевозчиком стоимость билетов является минимальной.

Прямые полеты.

Направления отправления:

Москва (MOW) → Ташкент (TAS), eed.

Ташкент (TAS) → Москва (MOW), eed.

Москва (MOW) → Самарканд (SKD), сб.

Самарканд (SKD) → Москва (MOW) и т.д.

Москва (MOW) → Фергана (FEG), пн, чт.

Фергана (FEG) → Москва (MOW), пн., пт.

Москва (MOW) → Термез (TMJ), ст., опт.

Термез (TMJ) → Москва (MOW), ср., сб.

Москва (МОВ) → Наманган (НМА), гл., вск.

Наманган (НМА) → Москва (МОВ), гл., вск.

Санкт-Петербург (ЛЕД) → Самарканд (СКД), ст., ст.

Самарканд (СКД) → Санкт-Петербург (ЛЕД), пт., ст.

Санкт-Петербург (ЛЕД) → Наманган (НМА), пн.

Наманган (НМА) → Санкт-Петербург (ЛЕД), гл.

Санкт-Петербург (ЛЕД) → Фергана (ФЭГ), пт.

Фергана (ФЭГ) → Санкт-Петербург (ЛЕД), пт.

Санкт-Петербург (ЛЕД) → Термез (ТМЖ), пн.

Термез (ТМЖ) → Санкт-Петербург (ЛЕД), пн.

Санкт-Петербург (ЛЕД) → Термез (ТМЖ) → Санкт-Петербург (ЛЕД), пн.

Обращаем ваше внимание на возможность установки агентской наценки!

Перед подтверждением заказа просим руководствоваться следующим алгоритмом:

Ознакомьтесь с блоком «Детали платежа»,

Проверте размер комиссии авиакомпании,

При нулевом или недостаточном размере комиссии создать сервисный сбор, используя соответствующий инструмент наценки,

Только после выполнения перечисленных действий перейдите к оплате.

Обращаем особое внимание: исправление наценки после выписки билата технически невозмойн, так как как как как офромленный документ изменению не подлежит.

Оставайтесь с нами и зарабатывайте больше!', 'Tashuvchi bilan to''g''ridan-to''g''ri aloqalar tufayli chiptalar narxi minimal.

To''g''ridan-to''g''ri reyslar.

Yo''nalishlar va jo''nash kunlari:

Moskva (MOW) → Toshkent (TAS), har kuni

Toshkent (TAS) → Moskva (MOW), har kuni

Moskva (MOW) → Samarqand (SKD), Shanba

Samarqand (SKD) → Moskva (MOW), Yakshanba

Moskva (MOW) → Farg''ona (FEG), Dushanba, Payshanba

Farg''ona (FEG) → Moskva (MOW), Dushanba, Juma

Moskva (MOW) → Termiz (TMJ), Chorshanba, Juma

Termiz (TMJ) → Moskva (MOW), Chorshanba, Shanba

Moskva (MOW) → Namangan (NMA), Seshanba, Yakshanba

Namangan (NMA) → Moskva (MOW), Seshanba, Yakshanba

Sankt-Peterburg (LED) → Samarqand (SKD), Chorshanba, Shanba

Samarqand (SKD) → Sankt-Peterburg (LED), Juma, Shanba

Sankt-Peterburg (LED) → Namangan (NMA), Dushanba

Namangan (NMA) → Sankt-Peterburg (LED), Seshanba

Sankt-Peterburg (LED) → Farg''ona (FEG), Juma

Farg''ona (FEG) → Sankt-Peterburg (LED), Juma

Sankt-Peterburg (LED) → Termez (TMJ), Dushanba

Termez (TMJ) → Sankt-Peterburg (LED), Dushanba

Agentlik qo''shimcha to''lovi qo''llanilishi mumkinligini unutmang!

Buyurtmangizni tasdiqlashdan oldin, iltimos, quyidagi amallarni bajaring:

"To''lov tafsilotlari" bo''limini ko''rib chiqing.

Aviakompaniyaning komissiya miqdorini tekshiring.

Agar komissiya miqdori nolga teng bo''lsa yoki yetarli bo''lmasa, tegishli qo''shimcha to''lov vositasidan foydalanib, xizmat haqini belgilang.

Faqat ushbu amallarni bajargandan keyingina to''lovni davom ettirishingiz kerak.

Iltimos, e''tibor bering: chipta berilgandan keyin qo''shimcha to''lovni sozlash texnik jihatdan imkonsiz, chunki berilgan hujjatni o''zgartirib bo''lmaydi.

Biz bilan qoling va ko''proq pul ishlang!', 'Thanks to direct connections with the carrier, ticket prices are minimal.

Direct flights.

Directions and departure days:

Moscow (MOW) → Tashkent (TAS), daily

Tashkent (TAS) → Moscow (MOW), daily

Moscow (MOW) → Samarkand (SKD), Sat

Samarkand (SKD) → Moscow (MOW), Sun

Moscow (MOW) → Fergana (FEG), Mon, Thu

Fergana (FEG) → Moscow (MOW), Mon, Fri

Moscow (MOW) → Termez (TMJ), Wed, Fri

Termez (TMJ) → Moscow (MOW), Wed, Sat

Moscow (MOW) → Namangan (NMA), Tue, Sun

Namangan (NMA) → Moscow (MOW), Tue, Sun

Saint Petersburg (LED) → Samarkand (SKD), Wed, Sat

Samarkand (SKD) → Saint Petersburg (LED), Fri, Sat

Saint Petersburg (LED) → Namangan (NMA), Mon

Namangan (NMA) → Saint Petersburg (LED), Tue

Saint Petersburg (LED) → Fergana (FEG), Fri

Fergana (FEG) → Saint Petersburg (LED), Fri

Saint Petersburg (LED) → Termez (TMJ), Mon

Termez (TMJ) → Saint Petersburg (LED), Mon

Please note that an agency markup may apply!

Before confirming your order, please follow these steps:

Review the "Payment Details" section.

Check the airline''s commission amount.

If the commission amount is zero or insufficient, set the service fee using the appropriate markup tool.

Only after completing these steps should you proceed with payment.

Please note: adjusting the markup after the ticket has been issued is technically impossible, as the issued document cannot be changed.

Stay with us and earn more!', '2026-11-16', '/seed/live/news/6nahEcJNRVlm8ny9yv3g8OdOysIPlkjU3XmhLuP2.jpg', 1);
INSERT INTO news (slug, name_ru, name_uz, name_en, description_ru, description_uz, description_en, date, image, is_active) VALUES ('moskva', 'Москва-Ташкент', 'Moskva', 'Moscow', 'Акция от Uzbekistan Airways: из Москва', '“O‘zbekiston havo yo‘llari” dan aksiya: Andijondan Novosibirskgacha', 'Promotion from Uzbekistan Airways: from Andijan to Novosibirsk', '2026-11-15', '/seed/live/news/d486ac20e808c764fb002b4a07e61df6.jpg', 1);
INSERT INTO news (slug, name_ru, name_uz, name_en, description_ru, description_uz, description_en, date, image, is_active) VALUES ('pobedadan-togridan-togri-buyurtma-narxlar-pasaytirilgan', 'Прямой сток «Победы»: цены снижены!', 'Pobedadan to''g''ridan-to''g''ri buyurtma: narxlar pasaytirilgan!', 'Direct stock from Pobeda: prices reduced!', 'Компания «АэроТур», официальный агент авиакомпании «Победа», одна из первых на российском рынке авиаперевозок, осуществила интеграцию по API с перевозчиком.

Благодаря внедрению протокол NDC (New Distribution Capability), партнёрам «АэроТура» открыт прямой доступ к стоку авиакомпании «Победа» через онлайн B2B-сервис для турагентов и авиакасс Agent.aero.

Цены в системе бронирования Agent.aero значительно ниже, чем в стандартных системах бронирования, что позволяет создавать более конкурентоспособные предложения на перелёты нашим партнёрам.

Популярные направления «Победы»:

Москва – Санкт-Петербург,

Москва – Калининград,

Москва – Махачкала,

Москва – Сочи,

Санкт-Петербург – Тюмень,

Уфа – Сочи,

и другие внутренние рейсы.

Международная сеть:

Узбекистан (Ташкент, Фергана, Самарканд, Нукус, Термез),

Турция (Стамбул, Анталья и др.),

Армения (Гюмри),

Киргизия (Ош),

Таджикистан (Худжанд),

ОАЭ (Абу-Даби, Дубай),

Беларусь (Минск).

«АэроТур» предлагает партнёрам компании использовать технологическое преимущество для бронирования перелётов у одного из крупнейших лоукостеров России на самых выгодных B2B-условиях!', 'Pobeda Airlines aviakompaniyasining rasmiy agenti AeroTour Rossiya aviatashuv bozorida tashuvchi bilan API integratsiyasini amalga oshirgan birinchi kompaniyalardan biri bo''ldi.

NDC (Yangi tarqatish imkoniyati) protokolining joriy etilishi tufayli AeroTour hamkorlari sayyohlik agentliklari va chipta kassalari uchun onlayn B2B xizmati bo''lgan Agent.aero orqali Pobeda Airlines inventarizatsiyasiga to''g''ridan-to''g''ri kirish imkoniyatiga ega.

Agent.aero bron qilish tizimidagi narxlar standart bron qilish tizimlariga qaraganda ancha past, bu bizga hamkorlarimiz uchun raqobatbardoshroq parvoz takliflarini yaratish imkonini beradi.

Ommabop Pobeda yo''nalishlari:

Moskva - Sankt-Peterburg,

Moskva - Kaliningrad,

Moskva - Maxachkala,

Moskva - Sochi,

Sankt-Peterburg - Tyumen,

Ufa - Sochi va boshqa ichki reyslar. Xalqaro tarmoq:

O''zbekiston (Toshkent, Farg''ona, Samarqand, Nukus, Termiz),

Turkiya (Istanbul, Antaliya va boshqalar),

Armaniston (Gyumri),

Qirg''iziston (O''sh),

Tojikiston (Xo''jand),

BAA (Abu-Dabi, Dubay),

Belarus (Minsk). AeroTour oʻz hamkorlariga texnologik ustunligidan foydalanib, Rossiyaning eng yirik arzon aviakompaniyalaridan biri bilan eng qulay B2B shartlarida aviachiptalarni bron qilish imkoniyatini taqdim etadi!', 'AeroTour, the official agent for Pobeda Airlines, was one of the first companies in the Russian air travel market to implement API integration with the carrier.

Thanks to the implementation of the NDC (New Distribution Capability) protocol, AeroTour partners have direct access to Pobeda Airlines'' inventory through Agent.aero, an online B2B service for travel agents and ticket offices.

Prices in the Agent.aero booking system are significantly lower than in standard booking systems, allowing us to create more competitive flight offers for our partners.

Popular Pobeda routes:

Moscow - St. Petersburg,

Moscow - Kaliningrad,

Moscow - Makhachkala,

Moscow - Sochi,

St. Petersburg - Tyumen,

Ufa - Sochi,

and other domestic flights. International network:

Uzbekistan (Tashkent, Fergana, Samarkand, Nukus, Termez),

Turkey (Istanbul, Antalya, etc.),

Armenia (Gyumri),

Kyrgyzstan (Osh),

Tajikistan (Khujand),

UAE (Abu Dhabi, Dubai),

Belarus (Minsk).

AeroTour offers its partners the opportunity to use its technological advantage to book flights with one of Russia''s largest low-cost carriers on the most favorable B2B terms!', '2025-12-26', '/seed/live/news/d4e992328e62d4b3fff17f2dfc9a55a6.jpg', 1);
INSERT INTO faqs (question_ru, answer_ru, sort, is_active) VALUES ('Написать отзыв на Яндекс.Картах', 'Напишите отзыв о нас на Яндекс.Картах, отправьте письмо со скриншотом, дождитесь прохождения модерации отзыва и получите свою скидку в ответном письме

Скидка 800 руб.

https://yandex.ru/maps/-/CDXhzVzj', 100, 1);
INSERT INTO faqs (question_ru, answer_ru, sort, is_active) VALUES ('Написать отзыв в GoogleMaps', 'Напишите отзыв о нас в GoogleMaps, отправьте письмо со скриншотом, дождитесь прохождения модерации отзыва и получите свою скидку в ответном письме

Скидка 800 руб.', 101, 1);
UPDATE abouts SET content_ru = 'Uzbekistan Airways занимается реализацией авиабилетов по всему миру.

Компания работает в этой сфере с 2010 года.

На сегодняшний день, здесь представлен богатый выбор рейсов от известных и надежных авиаперевозчиков,

а также время от времени обновляются стоимость авиабилетов на самые популярные направления.

Поэтому всегда есть возможность сэкономить на дорожных расходах.

Мы мгновенно сравниваем стоимость перелета по всем авиакомпаниям и находим для Вас дешевые авиабилеты.

Никаких комиссий и сборов!

Мы показываем только конечную стоимость билетов.

Uzbekistan Airways - Быстро, качественно, надежно!

Uzbekistan Airways  - Мы заботимся о вас!', content2_ru = 'Uzbekistan Airways  занимается реализацией авиа билетов по всему миру. Компания работает в этой сфере с 2010 года, имеет филиалы в Москве, Узбекистане и Санкт-Петербурге хотя зарегистрирована новым брендом 31 октября 2010 года. На сегодняшний день, здесь представлен богатый выбор рейсов от известных и надежных авиаперевозчиков, а также время от времени обновляются стоимость авиабилетов на самые популярные направления, поэтому всегда есть возможность сэкономить на дорожных расходах.' WHERE id = 1;
UPDATE rules SET content_ru = 'Дорогой пассажир! В связи счастившимися случаями нерегулярного ввода паспортных данных даник крайданина в Узбекистан,

Обращаем ваше внимание на неоходимость вводить ваши данные, указанные на всей странице зграничного паспорта:

Будьте особенно внимательны и правильно заполняйте паспортные данные!

При выписке заявки на СНГ и международных направленияхx не допускается ни одной ошибки в имени или семье пасажиров.

Будьте особенно внимательны и правильно заполняйте паспортные данные!

При выписке заявок на СНГ и международных направлениях не допускается ни одной ошибки в имени или семье пасажиров.', content2_ru = 'Напоминаем, что согласовано п.3 УП-5156 от 16.08.2017 г. Действительный биометрический паспорт Республики Узбекистан («зеленый паспорт») действителен для получения визы в Узбекистане до 1 января 2021 года. Наконец, с указанной даты заграничный паспорт будет заменен новым биометрическим паспортом.

И в то время, Вы можете совершить поезд внутри Узбекистана, а также неприятно в Узбекистане по "зеленому паспорту" до истечения его срока действия.

Напоминаем, что согласовано п.3 УП-5156 от 16.08.2017 г. Действительный биометрический паспорт Республики Узбекистан («зеленый паспорт») действителен для получения визы в Узбекистан до 1 января 2021 года. Начало с вышеуказанной даты выезда из страны возможно только по биометрическому Загранпаспорту нового образца.

И в то же время, Вы можете совершить поезд внутри Узбекистана, а также неприятно в Узбекистане по «зеленому паспорту» до истечения его срока действия.' WHERE id = 1;
UPDATE settings SET location_ru = '115114 Москва, метро Павелецкая, выход 2, Павелецкая площадь, дом 1', location_uz = 'Moskva, Pavelets metro bekati, 2-chiqish, Pavelets maydoni, 1-uy', location_en = 'Moscow, Paveletskaya metro station, exit 2, Paveletskaya Square, 1', location_ar = 'موسكو، محطة مترو بافيليتسكايا، المخرج 2، ساحة بافيليتسكايا 1', phone2 = '+998 78 140 02 00', map_embed = 'https://yandex.ru/map-widget/v1/-/CDXhzVzj' WHERE id = 1;
CREATE TABLE IF NOT EXISTS live_import_1 (x INTEGER);
UPDATE directions SET image = CASE (id % 5) WHEN 0 THEN '/seed/live/directions/N3mADy7GC6eRXzp71Q82sTJC3Nha3kL7cnJNcKZe.jpg' WHEN 1 THEN '/seed/live/directions/FoUGJaErmL46IdkHXJ31bFXdZaF1CQhiY9b3m0Rc.jpg' WHEN 2 THEN '/seed/live/directions/hFbnCydOeeScORVqR1Ka7trTU3r8h00NF3VBGgx1.jpg' WHEN 3 THEN '/seed/live/directions/wU7r4OkxR02Kc2uT7iYgc9fXvxytYH2s8dHwrlr2.jpg' WHEN 4 THEN '/seed/live/directions/Hwp1SA8MBWk2YmPf6TNGdvyOYgJPM4wYTo2PB5Oo.jpg' END WHERE to_name_ru = 'Москва';
UPDATE offers SET image = CASE (id % 5) WHEN 0 THEN '/seed/live/directions/N3mADy7GC6eRXzp71Q82sTJC3Nha3kL7cnJNcKZe.jpg' WHEN 1 THEN '/seed/live/directions/FoUGJaErmL46IdkHXJ31bFXdZaF1CQhiY9b3m0Rc.jpg' WHEN 2 THEN '/seed/live/directions/hFbnCydOeeScORVqR1Ka7trTU3r8h00NF3VBGgx1.jpg' WHEN 3 THEN '/seed/live/directions/wU7r4OkxR02Kc2uT7iYgc9fXvxytYH2s8dHwrlr2.jpg' WHEN 4 THEN '/seed/live/directions/Hwp1SA8MBWk2YmPf6TNGdvyOYgJPM4wYTo2PB5Oo.jpg' END WHERE to_ru = 'Москва';
UPDATE directions SET image = '/seed/live/directions/HPc9ufVPA8ChgvH4qPr5s0W5uUtegKFfB5QbEXcV.jpg' WHERE to_name_ru = 'Санкт-Петербург';
UPDATE offers SET image = '/seed/live/directions/HPc9ufVPA8ChgvH4qPr5s0W5uUtegKFfB5QbEXcV.jpg' WHERE to_ru = 'Санкт-Петербург';
UPDATE directions SET image = CASE (id % 2) WHEN 0 THEN '/seed/live/directions/yjO537kGwL6XuWr4kyBx0IMnyZ9yVCsLFlFaVTt2.jpg' WHEN 1 THEN '/seed/live/directions/0VZSbtMPBUSBZdAUs245kV0HN3dFfGB70ybqbB0X.jpg' END WHERE to_name_ru = 'Казань';
UPDATE offers SET image = CASE (id % 2) WHEN 0 THEN '/seed/live/directions/yjO537kGwL6XuWr4kyBx0IMnyZ9yVCsLFlFaVTt2.jpg' WHEN 1 THEN '/seed/live/directions/0VZSbtMPBUSBZdAUs245kV0HN3dFfGB70ybqbB0X.jpg' END WHERE to_ru = 'Казань';
UPDATE directions SET image = '/seed/live/directions/KNBETt3Qa3UfuJvxnD1YT87qNWxX6yXSt9SFuxXP.jpg' WHERE to_name_ru = 'Дубай';
UPDATE offers SET image = '/seed/live/directions/KNBETt3Qa3UfuJvxnD1YT87qNWxX6yXSt9SFuxXP.jpg' WHERE to_ru = 'Дубай';
UPDATE directions SET image = '/seed/live/directions/K7pTGFXXm3mkgYOXVpReIGhQ6KpgBIZxjKPFNJBT.jpg' WHERE to_name_ru = 'Стамбул';
UPDATE offers SET image = '/seed/live/directions/K7pTGFXXm3mkgYOXVpReIGhQ6KpgBIZxjKPFNJBT.jpg' WHERE to_ru = 'Стамбул';
UPDATE directions SET image = '/seed/live/directions/2qJV1yjUdmTNs3mQUIJ8ugQ6IFMfyS59yms4ihMF.jpg' WHERE to_name_ru = 'Гоа';
UPDATE offers SET image = '/seed/live/directions/2qJV1yjUdmTNs3mQUIJ8ugQ6IFMfyS59yms4ihMF.jpg' WHERE to_ru = 'Гоа';
UPDATE directions SET image = '/seed/live/directions/PIJSZ6wiNXg2LLYdJSLXgeZBmUvzvgejSvM0LsYi.jpg' WHERE to_name_ru = 'Сеул';
UPDATE offers SET image = '/seed/live/directions/PIJSZ6wiNXg2LLYdJSLXgeZBmUvzvgejSvM0LsYi.jpg' WHERE to_ru = 'Сеул';
UPDATE directions SET image = '/seed/live/directions/vPREhNqamHfQ2XpEThTmI9skpFKq34tltAlGYqLM.jpg' WHERE to_name_ru = 'Душанбе';
UPDATE offers SET image = '/seed/live/directions/vPREhNqamHfQ2XpEThTmI9skpFKq34tltAlGYqLM.jpg' WHERE to_ru = 'Душанбе';
UPDATE directions SET image = '/seed/live/directions/VbXPvYe7ROPSOvqEBTzAjm05Q389bRGvwA04U8hU.jpg' WHERE to_name_ru = 'Худжанд';
UPDATE offers SET image = '/seed/live/directions/VbXPvYe7ROPSOvqEBTzAjm05Q389bRGvwA04U8hU.jpg' WHERE to_ru = 'Худжанд';
UPDATE directions SET image = '/seed/live/directions/v2yrDDWdxyC5K1voIkz0nlDGmPTG6ifFvjf4ayAL.jpg' WHERE to_name_ru = 'Куляб';
UPDATE offers SET image = '/seed/live/directions/v2yrDDWdxyC5K1voIkz0nlDGmPTG6ifFvjf4ayAL.jpg' WHERE to_ru = 'Куляб';
UPDATE directions SET image = '/seed/live/directions/v2yrDDWdxyC5K1voIkz0nlDGmPTG6ifFvjf4ayAL.jpg' WHERE to_name_ru = 'Куля';
UPDATE offers SET image = '/seed/live/directions/v2yrDDWdxyC5K1voIkz0nlDGmPTG6ifFvjf4ayAL.jpg' WHERE to_ru = 'Куля';
UPDATE directions SET image = '/seed/live/directions/X3bLaB9bUxqGfoUD9dJUIKYF1zv6bYGXwe5j53D2.jpg' WHERE to_name_ru = 'Бишкек';
UPDATE offers SET image = '/seed/live/directions/X3bLaB9bUxqGfoUD9dJUIKYF1zv6bYGXwe5j53D2.jpg' WHERE to_ru = 'Бишкек';
UPDATE directions SET image = '/seed/live/directions/upPcivcaXE0tkrR7o8YMDVsmH1g9w5kSnGouQVjE.jpg' WHERE to_name_ru = 'Ош';
UPDATE offers SET image = '/seed/live/directions/upPcivcaXE0tkrR7o8YMDVsmH1g9w5kSnGouQVjE.jpg' WHERE to_ru = 'Ош';
UPDATE directions SET image = CASE (id % 3) WHEN 0 THEN '/seed/art/tashkent.svg' WHEN 1 THEN '/seed/art/tashkent-b.svg' WHEN 2 THEN '/seed/art/tashkent-c.svg' END WHERE to_name_ru = 'Ташкент';
UPDATE offers SET image = CASE (id % 3) WHEN 0 THEN '/seed/art/tashkent.svg' WHEN 1 THEN '/seed/art/tashkent-b.svg' WHEN 2 THEN '/seed/art/tashkent-c.svg' END WHERE to_ru = 'Ташкент';
UPDATE directions SET image = CASE (id % 3) WHEN 0 THEN '/seed/art/samarkand.svg' WHEN 1 THEN '/seed/art/samarkand-b.svg' WHEN 2 THEN '/seed/art/samarkand-c.svg' END WHERE to_name_ru = 'Самарканд';
UPDATE offers SET image = CASE (id % 3) WHEN 0 THEN '/seed/art/samarkand.svg' WHEN 1 THEN '/seed/art/samarkand-b.svg' WHEN 2 THEN '/seed/art/samarkand-c.svg' END WHERE to_ru = 'Самарканд';
UPDATE directions SET image = CASE (id % 3) WHEN 0 THEN '/seed/art/bukhara.svg' WHEN 1 THEN '/seed/art/bukhara-b.svg' WHEN 2 THEN '/seed/art/bukhara-c.svg' END WHERE to_name_ru = 'Бухара';
UPDATE offers SET image = CASE (id % 3) WHEN 0 THEN '/seed/art/bukhara.svg' WHEN 1 THEN '/seed/art/bukhara-b.svg' WHEN 2 THEN '/seed/art/bukhara-c.svg' END WHERE to_ru = 'Бухара';
UPDATE directions SET image = CASE (id % 3) WHEN 0 THEN '/seed/art/khiva.svg' WHEN 1 THEN '/seed/art/khiva-b.svg' WHEN 2 THEN '/seed/art/khiva-c.svg' END WHERE to_name_ru = 'Ургенч';
UPDATE offers SET image = CASE (id % 3) WHEN 0 THEN '/seed/art/khiva.svg' WHEN 1 THEN '/seed/art/khiva-b.svg' WHEN 2 THEN '/seed/art/khiva-c.svg' END WHERE to_ru = 'Ургенч';
UPDATE directions SET image = '/seed/art/uzbek-day.svg' WHERE to_name_ru = 'Фергана';
UPDATE offers SET image = '/seed/art/uzbek-day.svg' WHERE to_ru = 'Фергана';
UPDATE directions SET image = '/seed/art/uzbek-sunset.svg' WHERE to_name_ru = 'Наманган';
UPDATE offers SET image = '/seed/art/uzbek-sunset.svg' WHERE to_ru = 'Наманган';
UPDATE directions SET image = '/seed/art/uzbek-teal.svg' WHERE to_name_ru = 'Андижан';
UPDATE offers SET image = '/seed/art/uzbek-teal.svg' WHERE to_ru = 'Андижан';
UPDATE directions SET image = '/seed/art/uzbek-sunset.svg' WHERE to_name_ru = 'Карши';
UPDATE offers SET image = '/seed/art/uzbek-sunset.svg' WHERE to_ru = 'Карши';
UPDATE directions SET image = '/seed/art/uzbek-day.svg' WHERE to_name_ru = 'Навои';
UPDATE offers SET image = '/seed/art/uzbek-day.svg' WHERE to_ru = 'Навои';
UPDATE directions SET image = '/seed/art/uzbek-teal.svg' WHERE to_name_ru = 'Термез';
UPDATE offers SET image = '/seed/art/uzbek-teal.svg' WHERE to_ru = 'Термез';
UPDATE directions SET image = '/seed/art/uzbek-sunset.svg' WHERE to_name_ru = 'Нукус';
UPDATE offers SET image = '/seed/art/uzbek-sunset.svg' WHERE to_ru = 'Нукус';
UPDATE directions SET image = '/seed/art/bangkok.svg' WHERE to_name_ru = 'Бангкок';
UPDATE offers SET image = '/seed/art/bangkok.svg' WHERE to_ru = 'Бангкок';
UPDATE directions SET image = '/seed/art/city.svg' WHERE to_name_ru = 'Новосибирск';
UPDATE offers SET image = '/seed/art/city.svg' WHERE to_ru = 'Новосибирск';
CREATE TABLE IF NOT EXISTS city_images_1 (x INTEGER);
