/* Til: uz (asosiy) / ru. Matnlar DOM darajasida tarjima qilinadi, asl matn saqlanadi. */
(function () {
  var D = {
    // umumiy
    'Bosh sahifa': 'Главная', 'Katalog': 'Каталог', 'Sevimlilar': 'Избранное', 'Savat': 'Корзина', 'Profil': 'Профиль',
    'Rejim': 'Тема', 'Tanlangan atir': 'Выбранный аромат', 'Atir yoki brendni qidiring…': 'Поиск аромата или бренда…', 'Atir yoki brend...': 'Поиск аромата или бренда...',
    'Sevimli': 'В избранное', 'Tozalash': 'Очистить', 'Brendlar': 'Бренды', 'Filtr': 'Фильтр', 'Orqaga': 'Назад', 'Kattalashtirish': 'Увеличить', 'Yuborish': 'Отправить', 'Yopish': 'Закрыть',
    'Sizga xos': 'Ваш личный', 'ifor': 'аромат', 'ta atir': 'ароматов', 'Original': 'Оригинал', 'yillik tajriba': 'лет опыта',
    'Yilning yangi iforlari': 'Новинки года', 'Hammasi →': 'Все →', 'Hammasi': 'Все',
    "Nimadan boshlashni bilmayapsizmi?": 'Не знаете, с чего начать?', 'AI maslahatchi iforingizni bir necha savolda topadi': 'ИИ-консультант подберёт аромат за пару вопросов',
    'Toifalar': 'Категории', "O'z brendimiz": 'Наш бренд', 'Dubay': 'Дубай', "To'plamlar": 'Наборы', 'Flakonlar': 'Флаконы',
    "Ko'rilgan atirlar": 'Вы смотрели', "Original va elita darajadagi iforlar.": 'Оригинальные и элитные ароматы.', 'Professional maslahat · Yetkazib berish xizmati': 'Профессиональная консультация · Доставка',
    "Qo'ng'iroq": 'Позвонить', 'Kanalimiz': 'Наш канал',
    "Turiga ko'ra": 'По типу', "Jinsiga ko'ra": 'По полу', 'Ayollar': 'Женские', 'Erkaklar': 'Мужские', 'Uniseks': 'Унисекс', '✨ Yangi atirlar': '✨ Новинки', '✨ Yangi atirlar ✕': '✨ Новинки ✕',
    'Yangilari avval': 'Сначала новые', 'Arzonroq avval': 'Сначала дешевле', 'Qimmatroq avval': 'Сначала дороже', "Nomi bo'yicha": 'По названию', 'Saralash': 'Сортировка',
    'Raspiv': 'Распив', 'Razliv': 'Разлив', 'Dublikat': 'Дубликат', "To'plam": 'Набор', 'Butun flakon': 'Целый флакон', 'Original flakon': 'Оригинальный флакон',
    'Raspiv · original': 'Распив · оригинал', 'Razliv · analog': 'Разлив · аналог',
    "Original flakondan siz uchun quyiladi": 'Отливается для вас из оригинального флакона', 'Analog hid, alohida bonkadan': 'Аналог аромата, из отдельной ёмкости',
    "Butun, yopiq original flakon": 'Целый запечатанный оригинальный флакон', "Original emas — arzonroq nusxa (dublikat)": 'Не оригинал — недорогая копия (дубликат)', "Butun to'plam, sovg'a uchun ham qulay": 'Весь набор, удобно и в подарок',
    'dan': 'от', 'Tugagan': 'Нет в наличии', 'Hozircha tugagan': 'Временно нет в наличии', 'TUGAGAN': 'НЕТ В НАЛИЧИИ', 'VIDEO': 'ВИДЕО',
    'Narx (so\'m)': 'Цена (сум)', 'Turi': 'Тип', 'Raspiv bor': 'Есть распив', 'Razliv bor': 'Есть разлив', "Yig'ma": 'Подборки', '2026 top': 'Топ 2026', '2025 top': 'Топ 2025',
    'Hid oilasi': 'Семейство аромата', 'Brend': 'Бренд', 'Faqat mavjud atirlar': 'Только в наличии', 'Mavjudlar': 'В наличии',
    "Brendlar hali kiritilmagan": 'Бренды пока не добавлены',
    'Hech narsa topilmadi': 'Ничего не найдено', "Boshqa nom yozib ko'ring yoki filtrni tozalang": 'Попробуйте другое название или сбросьте фильтр',
    "Sevimlilar bo'sh": 'Избранное пусто', 'Yurakcha tugmasini bosib atirlarni saqlang': 'Нажмите на сердечко, чтобы сохранить аромат',
    "Katalog tez orada to'ldiriladi": 'Каталог скоро пополнится', "Yangi atirlar kanalimizdan avtomatik qo'shiladi": 'Новинки автоматически добавляются из нашего канала',
    // mahsulot
    'Turini tanlang': 'Выберите тип', 'Hajmni tanlang': 'Выберите объём', 'Hajmi': 'Объём', 'Mavjudlik va yakuniy narx buyurtmada aniqlanadi': 'Наличие и окончательная цена уточняются при заказе',
    'AI xulosasi': 'Вывод ИИ', 'Bu atir sizga mosmi? Qisqa tahlil oling': 'Подойдёт ли вам этот аромат? Получите краткий разбор', 'Tahlil qilinmoqda…': 'Анализирую…',
    "Sovg'a haqida ishora qilish": 'Намекнуть о подарке', 'Iforni yaqin insoningizga yuboring': 'Отправьте аромат близкому человеку', 'Kanaldagi asl post': 'Оригинальный пост в канале',
    'Tavsif': 'Описание', 'Batafsil ▾': 'Подробнее ▾', 'Hid haqida': 'Об аромате', 'Barqarorlik': 'Стойкость', 'Shleyf': 'Шлейф', 'Davlat': 'Страна', 'Chiqarilgan yili': 'Год выпуска',
    'Notalar': 'Ноты', 'Yuqori nota': 'Верхние ноты', 'Yurak nota': 'Ноты сердца', 'Asosiy nota': 'Базовые ноты', 'Birinchi taassurot': 'Первое впечатление', 'Asosiy xarakter': 'Основной характер', 'Qolgan iz': 'Шлейф-послевкусие',
    'Qaysi faslga mos?': 'На какое время года?', '🍃 Bahor': '🍃 Весна', '☀️ Yoz': '☀️ Лето', '🍂 Kuz': '🍂 Осень', '❄️ Qish': '❄️ Зима', '🌤 Kunduz': '🌤 День', '🌙 Kechqurun': '🌙 Вечер',
    "Yana ko'rib chiqing": 'Посмотрите ещё', "SAVATGA QO'SHISH": 'В КОРЗИНУ', "✓ YANA QO'SHISH": '✓ ДОБАВИТЬ ЕЩЁ', "Savatga qo'shildi ✓": 'Добавлено в корзину ✓',
    "Kanalda ko'rish": 'Смотреть в канале', 'Video kanalda ochiladi': 'Видео откроется в канале', 'Bu mahsulotlar hozir mavjud emas': 'Эти товары сейчас недоступны',
    'Davomiyligi': 'Стойкость', 'Juda yuqori': 'Очень высокая', "O'rta": 'Средняя', 'Yuqori': 'Высокая', 'Past': 'Низкая', 'Yengil': 'Лёгкий', "O'rtacha": 'Умеренный', 'Kuchli': 'Сильный', 'Juda kuchli': 'Очень сильный',
    'soat': 'ч', 'Uniseks uchun': 'Унисекс', 'Erkaklar uchun': 'Для мужчин', 'Ayollar uchun': 'Для женщин',
    // savat
    "O'chirish": 'Удалить', 'Qanday olasiz?': 'Как получите?', '🚚 Yetkazib berish': '🚚 Доставка', '🏪 Olib ketish': '🏪 Самовывоз', 'Bepul': 'Бесплатно', 'Olib ketish': 'Самовывоз',
    "To'lov usuli": 'Способ оплаты', '💵 Naqd pul': '💵 Наличные', 'Naqd pul': 'Наличные', 'Qabul qilganda': 'При получении', "Onlayn to'lov": 'Онлайн-оплата', 'Karta': 'Карта', "O'tkazma": 'Перевод',
    'Promokod': 'Промокод', "Qo'llash": 'Применить', 'Olib tashlash': 'Убрать', 'Kodni kiriting': 'Введите код', 'Chegirma': 'Скидка', 'Jami': 'Итого', 'Yetkazib berish': 'Доставка',
    'Buyurtmachi': 'Покупатель', 'Ism': 'Имя', 'Telefon': 'Телефон', 'Manzil': 'Адрес', 'Izoh': 'Комментарий', 'Ixtiyoriy': 'Необязательно', 'Ism familiya': 'Имя Фамилия', "Shahar, tuman, ko'cha, uy": 'Город, район, улица, дом',
    "✓ Buyurtma berish": '✓ Оформить заказ', "Ro'yxatdan o'tish": 'Зарегистрироваться', "Savat bo'sh": 'Корзина пуста', "Katalogdan o'zingizga mos atirni tanlang": 'Выберите подходящий аромат в каталоге', 'Katalogga qaytish': 'Вернуться в каталог',
    '🎉 Yetkazib berish bepul!': '🎉 Доставка бесплатна!', '🚚 Bepul yetkazish uchun yana': '🚚 До бесплатной доставки ещё', 'Yuborilmoqda…': 'Отправка…',
    'Buyurtma qabul qilindi!': 'Заказ принят!', "To'lov uchun karta": 'Карта для оплаты', 'Raqamni nusxalash': 'Скопировать номер', 'Nusxalandi ✓': 'Скопировано ✓', 'Olib ketish manzili': 'Адрес самовывоза',
    '① Admin buyurtmani tasdiqlaydi': '① Администратор подтвердит заказ', '② Holatini Telegramda yozamiz': '② Статус пришлём в Telegram', "Tayyor bo'lgach olib ketasiz 🏪": 'Заберёте, когда будет готов 🏪', 'Yetkazib beramiz 🚚': 'Доставим 🚚',
    "Buyurtmadan keyin karta raqami ko'rsatiladi. To'lov chekini adminga yuborasiz.": 'После заказа появится номер карты. Чек об оплате отправьте администратору.', "Buyurtmadan keyin to'lov havolasi ochiladi.": 'После заказа откроется ссылка для оплаты.',
    // ro'yxat, profil
    'Xush kelibsiz!': 'Добро пожаловать!', "Buyurtma berish uchun bir marta ro'yxatdan o'ting. Bu 20 soniya oladi.": 'Зарегистрируйтесь один раз, чтобы оформлять заказы. Это займёт 20 секунд.',
    'Buyurtma holati Telegramda': 'Статус заказа в Telegram', 'Keyingi safar tezroq': 'В следующий раз быстрее', 'Buyurtmalar tarixi': 'История заказов', 'Ismingiz': 'Ваше имя', 'Telefon raqam': 'Номер телефона', 'Manzil (ixtiyoriy)': 'Адрес (необязательно)',
    "Ma'lumotlaringiz faqat buyurtmani yetkazish uchun ishlatiladi.": 'Ваши данные используются только для доставки заказа.', "Yetkazib berish manzili": 'Адрес доставки', "Ma'lumotlarim": 'Мои данные', "Ma'lumotlarni yangilash": 'Обновить данные',
    "Ism, telefon va manzilingizni o'zgartiring.": 'Измените имя, телефон и адрес.', 'Saqlash': 'Сохранить', 'Saqlanmoqda…': 'Сохранение…', 'Saqlandi ✓': 'Сохранено ✓', "Ro'yxatdan o'tdingiz ✓": 'Вы зарегистрированы ✓',
    'Mehmon': 'Гость', "Ro'yxatdan o'tmagan": 'Не зарегистрирован', 'Million mijozi': 'Клиент Elita', "Ro'yxatdan o'ting": 'Зарегистрируйтесь',
    "Buyurtma berish va buyurtma holatini kuzatish uchun ro'yxatdan o'tish kerak. Bu bir daqiqa ham olmaydi.": 'Чтобы заказывать и следить за статусом заказа, нужно зарегистрироваться. Это займёт меньше минуты.',
    "Ko'rinish": 'Оформление', 'Avto': 'Авто', 'Qora': 'Тёмная', 'Sut': 'Молочная', "O'rmon": 'Лесная', 'Maxsus': 'Своя', 'Krem': 'Кремовая', 'Bordo': 'Бордо', 'Aloqa': 'Контакты', 'AI maslahatchi': 'ИИ-консультант', 'Telegram kanalimiz': 'Наш Telegram-канал',
    'Buyurtmalarim': 'Мои заказы', 'Buyurtmalar': 'Заказы', 'Faol': 'Активные', 'Xarid, so\'m': 'Покупки, сум', 'Tahrirlash': 'Редактировать', 'Kiritilmagan': 'Не указано', 'Qabul': 'Принят', 'Tasdiq': 'Подтв.', "Yo'lda": 'В пути', 'Yetdi': 'Доставлен',
    'Kutilmoqda': 'Ожидает', 'Tasdiqlandi': 'Подтверждён', 'Yetib bordi': 'Доставлен', 'Bekor qilindi': 'Отменён', "💰 To'langan": '💰 Оплачен', "To'lov kutilmoqda": 'Ожидается оплата', '🔁 Qayta buyurtma': '🔁 Повторить заказ', 'Bekor qilish': 'Отменить',
    "Hali buyurtma yo'q. Katalogdan atir tanlang 🤎": 'Заказов пока нет. Выберите аромат в каталоге 🤎', "Buyurtmalar tarixi faqat Telegram ichida ko'rinadi.": 'История заказов видна только внутри Telegram.',
    'Buyurtma bekor qilinsinmi?': 'Отменить заказ?', 'Buyurtma bekor qilindi': 'Заказ отменён',
    // AI chat
    '✨ AI maslahatchi': '✨ ИИ-консультант', 'Assalomu alaykum! Men Million Parfums maslahatchisiman. Qanday atir qidiryapsiz? Yozing yoki tanlang:': 'Здравствуйте! Я консультант Million Parfums. Какой аромат ищете? Напишите или выберите:',
    'Erkaklar uchun kuchli hid': 'Сильный аромат для мужчин', 'Ayollar uchun shirin': 'Сладкий аромат для женщин', 'Yozga yengil atir': 'Лёгкий аромат на лето', "Sovg'a uchun": 'В подарок', 'Savolingizni yozing…': 'Напишите ваш вопрос…', 'Yozmoqda…': 'Печатает…',
    "Hozir javob bera olmadi, keyinroq urinib ko'ring": 'Сейчас не удалось ответить, попробуйте позже', "Xatolik, qayta urinib ko'ring": 'Ошибка, попробуйте ещё раз', 'Xatolik': 'Ошибка', 'Internet bilan muammo': 'Проблема с интернетом',
    // xatolar (server)
    "Juda ko'p urinish": 'Слишком много попыток', "Avval ro'yxatdan o'ting": 'Сначала зарегистрируйтесь', "Ism va telefon raqamini to'g'ri kiriting": 'Введите корректные имя и телефон', 'Yetkazib berish manzilini kiriting': 'Введите адрес доставки',
    'Biroz kuting': 'Подождите немного', 'Buyurtma topilmadi': 'Заказ не найден', "Tasdiqlangan buyurtmani bekor qilib bo'lmaydi. Admin bilan bog'laning.": 'Подтверждённый заказ нельзя отменить. Свяжитесь с администратором.',
    'Ismingizni kiriting': 'Введите имя', "Telefon raqamini to'g'ri kiriting: +998 XX XXX XX XX": 'Введите корректный номер: +998 XX XXX XX XX', "Telefon raqamni to'liq kiriting": 'Введите номер телефона полностью',
    'Tanlangan mahsulotlar tugagan': 'Выбранные товары закончились', "Savat bo'sh yoki narx o'zgargan": 'Корзина пуста или цена изменилась', 'Promokod topilmadi': 'Промокод не найден', 'Promokod muddati tugagan': 'Срок действия промокода истёк', 'Promokod limiti tugagan': 'Лимит промокода исчерпан',
    // nota, davlat, oila
    'sandal': 'сандал', 'teri': 'кожа', 'kardamon': 'кардамон', 'binafsha': 'фиалка', 'sedir': 'кедр', 'amber': 'амбра', 'ambra': 'амбра', 'ananas': 'ананас', 'atirgul': 'роза', 'avocado': 'авокадо', 'bergamot': 'бергамот', 'greypfrut': 'грейпфрут', 'hinoki': 'хиноки', 'jasmin': 'жасмин', 'labdanum': 'лабданум', 'lilak': 'сирень', 'limon': 'лимон', 'mox': 'мох', 'mushk': 'мускус', 'muskus': 'мускус', 'olma guli': 'яблоневый цвет', 'oud': 'уд', "qora murch": 'чёрный перец', 'sesame': 'кунжут', 'shaftoli': 'персик', 'tamaki': 'табак', 'vanil': 'ваниль', 'zanjabil': 'имбирь',
    'AQSH': 'США', 'BAA': 'ОАЭ', 'Fransiya': 'Франция', 'Fransiya uslubi': 'Французский стиль', 'Italiya': 'Италия', 'Saudiya Arabistoni': 'Саудовская Аравия', 'Turkiya': 'Турция', 'Angliya': 'Англия', 'Buyuk Britaniya': 'Великобритания', 'Germaniya': 'Германия', 'Ispaniya': 'Испания', 'Shveytsariya': 'Швейцария', 'Rossiya': 'Россия', "O'zbekiston": 'Узбекистан', 'Yaponiya': 'Япония',
    'original': 'оригинал', 'gacha': 'до', 'Chypre‑Fruity (passionfruit, raspberry, pear, vanilla, musk)': 'Шипрово-фруктовый (маракуйя, малина, груша, ваниль, мускус)', 'Fujerli-gulli': 'Фужерно-цветочный', 'Gulli-Mevali (Floral Fruity)': 'Цветочно-фруктовый (Floral Fruity)', 'Sharqiy-Gulli (Oriental Floral)': 'Восточно-цветочный (Oriental Floral)', "Sharqiy-Yog'ochli (Oriental Woody)": 'Восточно-древесный (Oriental Woody)', 'Teri': 'Кожаный', 'Woody-Aromatic': 'Древесно-ароматический (Woody-Aromatic)', "Yog'ochli (Woody)": 'Древесный (Woody)', "Yog'ochli-sitrus (Woody Citrus)": 'Древесно-цитрусовый (Woody Citrus)', "yog'ochli-achchiq (yog'ochsimon-achchiq)": 'древесно-пряный', "Yog'ochli": 'Древесный', 'Gulli': 'Цветочный', 'Sharqiy': 'Восточный', 'Sitrus': 'Цитрусовый', 'Mevali': 'Фруктовый', 'Shirin': 'Сладкий'
  };
  var TOK = [[/\bRASPIV\b/g, 'РАСПИВ'], [/\bRAZLIV\b/g, 'РАЗЛИВ'], [/\bRaspiv\b/g, 'Распив'], [/\bRazliv\b/g, 'Разлив'], [/\b(\d+)\s*ML\b/g, '$1 МЛ'], [/\b(\d+)\s*ml\b/g, '$1 мл'], [/\b(\d+)\s*GR\b/g, '$1 Г'], [/\b(\d+)\s*gr\b/g, '$1 г'], [/^dan$/, 'от']];
  var plur = function (n, a, b, c) { n = Math.abs(n) % 100; var m = n % 10; return n > 10 && n < 20 ? c : m > 1 && m < 5 ? b : m === 1 ? a : c; };
  var P = [
    [/^(\d+) ta atir$/, function (m) { return m[1] + ' ' + plur(+m[1], 'аромат', 'аромата', 'ароматов'); }],
    [/^Mahsulotlar \((\d+) ta\)$/, function (m) { return 'Товары (' + m[1] + ' шт.)'; }],
    [/^Natijani ko'rish \((\d+)\)$/, function (m) { return 'Показать (' + m[1] + ')'; }],
    [/^Sevimlilarim \((\d+)\)$/, function (m) { return 'Избранное (' + m[1] + ')'; }],
    [/^(\d+) dona qoldi$/, function (m) { return 'Осталось ' + m[1] + ' шт.'; }],
    [/^Buyurtma #(\d+)$/, function (m) { return 'Заказ #' + m[1]; }],
    [/^Rejim: (.+)$/, function (m) { return 'Тема: ' + tr(m[1]); }],
    [/^Minimal buyurtma: (.+)$/, function (m) { return 'Минимальный заказ: ' + tr(m[1]); }],
    [/^(.+): faqat (\d+) dona qolgan$/, function (m) { return m[1] + ': осталось только ' + m[2] + ' шт.'; }],
    [/^Promokod uchun kamida (.+) xarid kerak$/, function (m) { return 'Для промокода нужна покупка от ' + tr(m[1]); }],
    [/^✓ Promokod qo'llandi: (.+)$/, function (m) { return '✓ Промокод применён: ' + m[1]; }],
    [/^(\d{4})-yil kolleksiyamizga qo'shilgan eng sara aromatlar$/, function (m) { return 'Лучшие ароматы, добавленные в нашу коллекцию в ' + m[1] + ' году'; }],
    [/^(.+) top$/, function (m) { return 'Топ ' + m[1]; }],
    [/^(.+) uchun$/, function (m) { return tr(m[1]); }]
  ];
  var lang = 'uz', cfgd = {}, node0 = new WeakMap(), attr0 = new WeakMap(), obs = null, busy = false;
  function seg(s) { // bitta bo'lak
    if (D[s] != null) return D[s];
    var low = s.toLowerCase();
    if (D[low] != null) return D[low];
    for (var i = 0; i < P.length; i++) { var m = P[i][0].exec(s); if (m) return P[i][1](m); }
    var r = s, ch = false; for (var j = 0; j < TOK.length; j++) { var n = r.replace(TOK[j][0], TOK[j][1]); if (n !== r) { r = n; ch = true; } }
    return ch ? r : null;
  }
  function tr(s) {
    s = String(s); var t = s.trim(); if (!t) return s;
    var lead = s.slice(0, s.indexOf(t)), tail = s.slice(s.indexOf(t) + t.length);
    var r = t.indexOf(' · ') > 0 && D[t] == null ? null : seg(t);
    if (r == null && t.indexOf(' · ') > 0) { var parts = t.split(' · '), any = false; parts = parts.map(function (x) { var y = seg(x.trim()); if (y != null) { any = true; return y; } return x; }); if (any) r = parts.join(' · '); }
    if (r == null) { var m = /^([^\p{L}\p{N}]+)(.+)$/u.exec(t); if (m) { var y2 = seg(m[2]); if (y2 != null) r = m[1] + y2; } }
    if (r == null && t.indexOf(', ') > 0) { var ps = t.split(', '), an = false; ps = ps.map(function (x) { var y = seg(x); if (y != null) { an = true; return y; } return x; }); if (an) r = ps.join(', '); }
    return r == null ? s : lead + r + tail;
  }
  function doNode(n) {
    if (n.nodeType === 3) {
      var p = n.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return;
      if (p.closest && p.closest('[data-notr]')) return;
      var m0 = node0.get(n);
      if (lang === 'ru') { var o = m0 && n.nodeValue === m0.t ? m0.o : n.nodeValue, v = tr(o); node0.set(n, { o: o, t: v }); if (v !== n.nodeValue) n.nodeValue = v; }
      else if (m0 && n.nodeValue === m0.t) n.nodeValue = m0.o;
    } else if (n.nodeType === 1) {
      if (/^(SCRIPT|STYLE)$/.test(n.nodeName) || (n.hasAttribute && n.hasAttribute('data-notr'))) return;
      ['placeholder', 'aria-label', 'title'].forEach(function (a) {
        if (!n.hasAttribute(a)) return; var m = attr0.get(n) || {}, cur = n.getAttribute(a), e = m[a];
        if (lang === 'ru') { var o = e && cur === e.t ? e.o : cur, v = tr(o); m[a] = { o: o, t: v }; attr0.set(n, m); if (v !== cur) n.setAttribute(a, v); }
        else if (e && cur === e.t) n.setAttribute(a, e.o);
      });
      for (var c = n.firstChild; c; c = c.nextSibling) doNode(c);
    }
  }
  function run(root) { busy = true; try { doNode(root || document.body); } finally { busy = false; } }
  function watch() {
    if (obs) return;
    obs = new MutationObserver(function (list) {
      if (busy || lang !== 'ru') return; busy = true;
      try { list.forEach(function (r) { if (r.type === 'characterData') doNode(r.target); else r.addedNodes.forEach(doNode); if (r.type === 'attributes') doNode(r.target); }); } finally { busy = false; }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title'] });
  }
  function set(l) {
    lang = l === 'ru' ? 'ru' : 'uz'; try { localStorage.setItem('lang', lang); } catch (e) {}
    document.documentElement.lang = lang === 'ru' ? 'ru' : 'uz';
    run(); document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
  }
  function init() {
    var s = null; try { s = localStorage.getItem('lang'); } catch (e) {}
    if (!s) { var tgl = window.Telegram && Telegram.WebApp && Telegram.WebApp.initDataUnsafe && Telegram.WebApp.initDataUnsafe.user && Telegram.WebApp.initDataUnsafe.user.language_code; s = /^ru/i.test(tgl || navigator.language || '') ? 'ru' : 'uz'; }
    lang = s === 'ru' ? 'ru' : 'uz'; document.documentElement.lang = lang;
    watch(); if (lang === 'ru') run();
  }
  window.I18N = { get lang() { return lang; }, set: set, tr: tr, t: function (s) { return lang === 'ru' ? tr(s) : s; }, run: run, init: init, add: function (o) { for (var k in o) D[k] = o[k]; } };
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);
})();
