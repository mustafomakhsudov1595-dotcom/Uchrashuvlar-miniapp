// Aviachipta xizmatlari sahifalari (qaytarish, bagaj, joy tanlash, sodiqlik dasturi va h.k.) — 4 tilda.
// Har bir sahifada: tavsif, qanday ishlashi, rasmiy xizmatga havola va ariza tugmasi.
export const SERVICE_GROUPS = [
  { key: 'tickets', title: { ru: 'Билеты', uz: 'Chiptalar', en: 'Tickets', ar: 'التذاكر' }, items: ['refund', 'premium-baggage', 'seat-selection', 'excess-baggage'] },
  { key: 'loyalty', title: { ru: 'Программа лояльности', uz: 'Sodiqlik dasturi', en: 'Loyalty programme', ar: 'برنامج الولاء' }, items: ['loyalty-terms', 'loyalty-join'] },
  { key: 'travel', title: { ru: 'Перевозка', uz: 'Tashish', en: 'Travel', ar: 'السفر' }, items: ['baggage-rules', 'pets', 'children', 'special-meal'] },
  { key: 'airport', title: { ru: 'В аэропорту', uz: 'Aeroportda', en: 'At the airport', ar: 'في المطار' }, items: ['online-checkin', 'baggage-status', 'flight-certificate'] },
];

const U = 'https://auxiliary.uzairways.com';
const W = 'https://www.uzairways.com';

export const SERVICES = {
  refund: {
    url: `${U}/ru/refund.php`,
    title: { ru: 'Возврат билета', uz: 'Chiptani qaytarish', en: 'Ticket refund', ar: 'استرداد التذكرة' },
    text: {
      ru: 'Поможем оформить возврат авиабилета: проверим тариф, рассчитаем сумму к возврату и подадим заявку. Условия возврата зависят от тарифа и правил авиакомпании.',
      uz: 'Aviachiptani qaytarishda yordam beramiz: tarifni tekshiramiz, qaytariladigan summani hisoblaymiz va ariza topshiramiz. Qaytarish shartlari tarif va aviakompaniya qoidalariga bog‘liq.',
      en: 'We will help you refund an air ticket: check the fare, calculate the refundable amount and file the request. Refund conditions depend on the fare and the airline’s rules.',
      ar: 'نساعدك في استرداد تذكرة الطيران: نتحقق من التعرفة ونحسب المبلغ المسترد ونقدّم الطلب. تعتمد شروط الاسترداد على التعرفة وقواعد شركة الطيران.',
    },
  },
  'premium-baggage': {
    url: `${U}/ru/?aux=plusbag`,
    title: { ru: 'Премиальный багаж', uz: 'Premium bagaj', en: 'Premium baggage', ar: 'الأمتعة المميزة' },
    text: {
      ru: 'Дополнительное багажное место на выгодных условиях, которое можно заказать заранее. Подскажем стоимость и оформим услугу к вашему билету.',
      uz: 'Oldindan buyurtma qilish mumkin bo‘lgan qulay shartlardagi qo‘shimcha bagaj o‘rni. Narxini aytamiz va xizmatni chiptangizga rasmiylashtiramiz.',
      en: 'An extra baggage piece on favourable terms that you can order in advance. We will tell you the price and add the service to your ticket.',
      ar: 'قطعة أمتعة إضافية بشروط ميسّرة يمكن طلبها مسبقًا. نخبرك بالسعر ونضيف الخدمة إلى تذكرتك.',
    },
  },
  'seat-selection': {
    url: `${U}/ru/?aux=seat`,
    title: { ru: 'Выбор места', uz: 'O‘rindiq tanlash', en: 'Seat selection', ar: 'اختيار المقعد' },
    text: {
      ru: 'Выберите место в салоне заранее — у окна, у прохода или с большим пространством для ног. Поможем выбрать и оформить услугу.',
      uz: 'Salondagi o‘rindiqni oldindan tanlang: deraza yonida, yo‘lak yonida yoki oyoq uchun keng joyli. Tanlash va rasmiylashtirishda yordam beramiz.',
      en: 'Choose your seat in advance — by the window, on the aisle or with extra legroom. We will help you pick and book it.',
      ar: 'اختر مقعدك مسبقًا — بجانب النافذة أو الممر أو مع مساحة أكبر للساقين. نساعدك في الاختيار والحجز.',
    },
  },
  'excess-baggage': {
    url: `${U}/ru/?aux=baggage`,
    title: { ru: 'Сверхнормативный багаж', uz: 'Me’yordan ortiq bagaj', en: 'Excess baggage', ar: 'الأمتعة الزائدة' },
    text: {
      ru: 'Если багаж превышает норму тарифа, оплатить его заранее обычно выгоднее, чем в аэропорту. Рассчитаем стоимость и оформим услугу.',
      uz: 'Bagaj tarif me’yoridan oshsa, uni oldindan to‘lash odatda aeroportdagidan arzonroq bo‘ladi. Narxini hisoblab, xizmatni rasmiylashtiramiz.',
      en: 'If your baggage exceeds the fare allowance, paying in advance is usually cheaper than at the airport. We will calculate the price and arrange it.',
      ar: 'إذا تجاوزت أمتعتك الحد المسموح للتعرفة فالدفع المسبق أرخص عادةً من الدفع في المطار. نحسب التكلفة ونرتّب الخدمة.',
    },
  },
  'loyalty-terms': {
    url: `${W}/ru/uzairplus`,
    title: { ru: 'Условия участия', uz: 'Ishtirok shartlari', en: 'Terms of participation', ar: 'شروط المشاركة' },
    text: {
      ru: 'Программа лояльности UzAirPlus: участники накапливают мили за полёты и тратят их на билеты и услуги. Полные условия программы опубликованы на сайте авиакомпании.',
      uz: 'UzAirPlus sodiqlik dasturi: ishtirokchilar parvozlar uchun millar to‘plab, ularni chiptalar va xizmatlarga sarflaydi. Dasturning to‘liq shartlari aviakompaniya saytida e’lon qilingan.',
      en: 'The UzAirPlus loyalty programme: members earn miles for flights and spend them on tickets and services. The full terms are published on the airline’s website.',
      ar: 'برنامج الولاء UzAirPlus: يجمع الأعضاء أميالًا عن الرحلات وينفقونها على التذاكر والخدمات. الشروط الكاملة منشورة على موقع شركة الطيران.',
    },
  },
  'loyalty-join': {
    url: 'https://ffp.uzairways.com/auth/register?lang=ru',
    title: { ru: 'Стать участником', uz: 'Ishtirokchi bo‘lish', en: 'Become a member', ar: 'انضم إلى البرنامج' },
    text: {
      ru: 'Регистрация в программе лояльности занимает несколько минут. Зарегистрируйтесь на сайте программы или оставьте заявку — поможем заполнить анкету.',
      uz: 'Sodiqlik dasturida ro‘yxatdan o‘tish bir necha daqiqa oladi. Dastur saytida ro‘yxatdan o‘ting yoki ariza qoldiring — anketani to‘ldirishda yordam beramiz.',
      en: 'Joining the loyalty programme takes a few minutes. Register on the programme website or leave a request — we will help you fill in the form.',
      ar: 'التسجيل في برنامج الولاء يستغرق دقائق. سجّل على موقع البرنامج أو اترك طلبًا وسنساعدك في تعبئة الاستمارة.',
    },
  },
  'baggage-rules': {
    url: `${W}/ru/baggage`,
    title: { ru: 'Правила перевозки багажа', uz: 'Bagaj tashish qoidalari', en: 'Baggage rules', ar: 'قواعد نقل الأمتعة' },
    text: {
      ru: 'Норма провозимого багажа и ручной клади зависит от тарифа и направления и указана в вашем билете. Актуальные правила — на сайте авиакомпании; менеджер подскажет по вашему тарифу.',
      uz: 'Tashiladigan bagaj va qo‘l yuki me’yori tarif va yo‘nalishga bog‘liq va chiptangizda ko‘rsatilgan. Dolzarb qoidalar aviakompaniya saytida; menejer sizning tarifingiz bo‘yicha aytib beradi.',
      en: 'Checked and hand baggage allowance depends on the fare and route and is shown in your ticket. Current rules are on the airline’s website; our manager will advise on your fare.',
      ar: 'يعتمد الحد المسموح للأمتعة المسجلة وأمتعة اليد على التعرفة والوجهة ويظهر في تذكرتك. القواعد الحالية على موقع شركة الطيران، ويوضح لك مديرنا ما يخص تعرفتك.',
    },
  },
  pets: {
    url: `${U}/ru/?aux=pets`,
    title: { ru: 'Перевозка животных', uz: 'Hayvonlarni tashish', en: 'Travelling with pets', ar: 'السفر مع الحيوانات الأليفة' },
    text: {
      ru: 'Перевозка домашних животных возможна на определённых условиях: переноска, документы и предварительное согласование. Поможем оформить заявку заранее.',
      uz: 'Uy hayvonlarini tashish ma’lum shartlarda mumkin: konteyner, hujjatlar va oldindan kelishish. Arizani oldindan rasmiylashtirishda yordam beramiz.',
      en: 'Pets can be carried under certain conditions: a carrier, documents and prior approval. We will help you submit the request in advance.',
      ar: 'يمكن نقل الحيوانات الأليفة بشروط معينة: حاوية ووثائق وموافقة مسبقة. نساعدك في تقديم الطلب مسبقًا.',
    },
  },
  children: {
    url: `${W}/ru/puteshestvie-s-detmi`,
    title: { ru: 'Путешествие с детьми', uz: 'Bolalar bilan sayohat', en: 'Travelling with children', ar: 'السفر مع الأطفال' },
    text: {
      ru: 'Для детей и младенцев действуют особые тарифы и правила оформления. Подскажем, какие документы нужны, и оформим билеты для всей семьи.',
      uz: 'Bolalar va chaqaloqlar uchun maxsus tariflar va rasmiylashtirish qoidalari amal qiladi. Qanday hujjatlar kerakligini aytamiz va butun oila uchun chiptalarni rasmiylashtiramiz.',
      en: 'Special fares and booking rules apply to children and infants. We will tell you which documents you need and book tickets for the whole family.',
      ar: 'تنطبق تعرفات وقواعد حجز خاصة على الأطفال والرضّع. نخبرك بالوثائق المطلوبة ونحجز التذاكر لكل العائلة.',
    },
  },
  'special-meal': {
    url: `${U}/ru/?aux=meal`,
    title: { ru: 'Специальное питание', uz: 'Maxsus ovqat', en: 'Special meal', ar: 'وجبة خاصة' },
    text: {
      ru: 'Заранее закажите специальное питание на борту: детское, вегетарианское, диетическое. Оставьте заявку — оформим заказ к вашему рейсу.',
      uz: 'Bortda maxsus ovqatni oldindan buyurtma qiling: bolalar, vegetarian, parhez. Ariza qoldiring — reysingizga buyurtmani rasmiylashtiramiz.',
      en: 'Order a special meal on board in advance: children’s, vegetarian or dietary. Leave a request and we will arrange it for your flight.',
      ar: 'اطلب وجبة خاصة على متن الطائرة مسبقًا: للأطفال أو نباتية أو حمية. اترك طلبًا وسنرتّبها لرحلتك.',
    },
  },
  'online-checkin': {
    url: 'https://pss.silk-avia.com/ibe/checkin/search?lang=ru',
    title: { ru: 'Онлайн-регистрация', uz: 'Onlayn ro‘yxatdan o‘tish', en: 'Online check-in', ar: 'تسجيل الوصول عبر الإنترنت' },
    text: {
      ru: 'Зарегистрируйтесь на рейс онлайн и сэкономьте время в аэропорту. Понадобятся фамилия и номер бронирования или билета. Не получается — оставьте заявку, поможем.',
      uz: 'Reysga onlayn ro‘yxatdan o‘ting va aeroportda vaqtni tejang. Familiya va bron yoki chipta raqami kerak bo‘ladi. Chiqmasa — ariza qoldiring, yordam beramiz.',
      en: 'Check in for your flight online and save time at the airport. You will need your surname and the booking or ticket number. If it does not work, leave a request and we will help.',
      ar: 'سجّل وصولك للرحلة عبر الإنترنت ووفّر الوقت في المطار. ستحتاج إلى اسم العائلة ورقم الحجز أو التذكرة. إن لم ينجح الأمر فاترك طلبًا وسنساعدك.',
    },
  },
  'baggage-status': {
    url: `${W}/ru/check-baggage`,
    title: { ru: 'Статус багажа', uz: 'Bagaj holati', en: 'Baggage status', ar: 'حالة الأمتعة' },
    text: {
      ru: 'Проверьте, где ваш багаж, на сайте авиакомпании. Если багаж задерживается или повреждён, оставьте заявку — поможем составить обращение.',
      uz: 'Bagajingiz qayerdaligini aviakompaniya saytida tekshiring. Bagaj kechiksa yoki shikastlansa, ariza qoldiring — murojaat tuzishda yordam beramiz.',
      en: 'Check where your baggage is on the airline’s website. If it is delayed or damaged, leave a request and we will help you file a claim.',
      ar: 'تحقق من مكان أمتعتك على موقع شركة الطيران. إذا تأخرت أو تضررت فاترك طلبًا وسنساعدك في تقديم المطالبة.',
    },
  },
  'flight-certificate': {
    url: `${W}/ru/spravka-o-podtverzhdenii-pereleta`,
    title: { ru: 'Справка о подтверждении перелёта', uz: 'Parvozni tasdiqlovchi ma’lumotnoma', en: 'Flight confirmation certificate', ar: 'شهادة تأكيد الرحلة' },
    text: {
      ru: 'Справка о выполненном перелёте нужна для отчётности или компенсаций. Оставьте заявку с номером билета — поможем её получить.',
      uz: 'Bajarilgan parvoz haqidagi ma’lumotnoma hisobot yoki kompensatsiya uchun kerak. Chipta raqami bilan ariza qoldiring — olishda yordam beramiz.',
      en: 'A certificate of a completed flight is needed for reporting or compensation. Leave a request with your ticket number and we will help you get it.',
      ar: 'شهادة الرحلة المنفذة مطلوبة للتقارير أو التعويضات. اترك طلبًا مع رقم تذكرتك وسنساعدك في الحصول عليها.',
    },
  },
};

export const SERVICE_COMMON = {
  how: { ru: 'Как это работает', uz: 'Qanday ishlaydi', en: 'How it works', ar: 'كيف يعمل' },
  steps: {
    ru: ['Оставьте заявку — укажите имя и телефон, номер билета или бронирования.', 'Менеджер свяжется с вами, уточнит детали и сообщит стоимость.', 'Мы оформим услугу и подтвердим её. Либо воспользуйтесь официальным сервисом по кнопке ниже.'],
    uz: ['Ariza qoldiring — ism, telefon, chipta yoki bron raqamini yozing.', 'Menejer siz bilan bog‘lanadi, tafsilotlarni aniqlaydi va narxni aytadi.', 'Biz xizmatni rasmiylashtirib, tasdiqlaymiz. Yoki quyidagi tugma orqali rasmiy xizmatdan foydalaning.'],
    en: ['Leave a request — your name, phone and ticket or booking number.', 'A manager will contact you, clarify the details and tell you the price.', 'We will arrange the service and confirm it. Or use the official service via the button below.'],
    ar: ['اترك طلبًا — اسمك وهاتفك ورقم التذكرة أو الحجز.', 'سيتواصل معك أحد المديرين ويوضح التفاصيل والسعر.', 'سنرتّب الخدمة ونؤكدها. أو استخدم الخدمة الرسمية عبر الزر أدناه.'],
  },
  note: { ru: 'Важно', uz: 'Muhim', en: 'Please note', ar: 'تنبيه' },
  noteText: {
    ru: 'Стоимость и условия определяются авиакомпанией и могут меняться. Окончательные условия мы подтверждаем при оформлении.',
    uz: 'Narx va shartlarni aviakompaniya belgilaydi va ular o‘zgarishi mumkin. Yakuniy shartlarni rasmiylashtirishda tasdiqlaymiz.',
    en: 'Prices and conditions are set by the airline and may change. We confirm the final terms when arranging the service.',
    ar: 'تحدد شركة الطيران الأسعار والشروط وقد تتغير. نؤكد الشروط النهائية عند ترتيب الخدمة.',
  },
  lead: { ru: 'Оставить заявку', uz: 'Ariza qoldirish', en: 'Leave a request', ar: 'اترك طلبًا' },
  official: { ru: 'Официальный сервис', uz: 'Rasmiy xizmat', en: 'Official service', ar: 'الخدمة الرسمية' },
  services: { ru: 'Услуги', uz: 'Xizmatlar', en: 'Services', ar: 'الخدمات' },
};
