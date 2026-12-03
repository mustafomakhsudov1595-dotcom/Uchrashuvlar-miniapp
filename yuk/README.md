# Yuk Logistika — Telegram bot + Mini App

Rollar: **Yuk tashovchi**, **Dispatcher / Logist**, **Yuk egasi**. Interfeys o'zbek tilida (lotin).

## Ekranlar
- Kirish / ro'yxatdan o'tish (telefon yoki email + parol). Telegram ichida avtomatik kiradi.
- 4 qadamli onboarding: parol → rol va ism → transport (yuk tashovchi uchun) → tashkilot (INN, ixtiyoriy)
- Asosiy (haqiqiy statistika), Izlash ("Toshkentdan Samarqandga"), e'lon qo'shish, E'lonlarim
- Menyu: Transport, Xabarlar, Saralangan e'lonlar, Saqlangan filtr, Obunalar, Sozlamalar
- Bot: `/start`, `/settings`, 6 tilni tanlash (uz, ўз, ru, en, fa, tr)

## Ishga tushirish (Node.js 22.13+)

```bash
cd yuk
npm install
cp .env.example .env     # BOT_TOKEN ni o'zingiz yozing
npm run build
npm start
```

Telegram Mini App faqat **https** manzildan ochiladi: serverni hostingga qo'ying va manzilni `.env` dagi `WEBAPP_URL` ga yozing.

## Cloudflare'ga joylash (hozirgi holat)
Ilova Cloudflare Workers'da ishlaydi: sayt Workers Assets orqali, ma'lumotlar Durable Object ichidagi SQLite'da, bot esa webhook orqali.
Manzil: https://yuk-logistika.uchrashuvlar-mini-app.workers.dev

```bash
npm run build
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... npx wrangler deploy
# sirlar (bir marta, faylga yozilmaydi):
printf %s "$BOT_TOKEN" | npx wrangler secret put BOT_TOKEN
printf %s "$(openssl rand -hex 24)" | npx wrangler secret put WEBHOOK_SECRET   # shu qiymatni setWebhook'ga ham bering
```
Webhook: `setWebhook?url=<manzil>/telegram/webhook&secret_token=<WEBHOOK_SECRET>`. Admin ID'larni `wrangler.toml` dagi `ADMIN_TG_IDS` ga yozing.
Node.js'da (VPS) ishga tushirish uchun pastdagi "Ishga tushirish" bo'limi ham ishlaydi (polling bilan).


## Guruhdan e'lonlarni avtomatik saqlash
Botni Telegram guruhiga qo'shib **administrator** qiling: bot guruhni o'zi sizning akkauntingizga ulaydi (yoki ilovadagi Menyu → Guruhlar dan kod olib `/connect KOD`).
Guruhga tashlangan xabarlar tahlil qilinadi (`server/parser.js`) va e'lon bo'lib saqlanadi. Til muhim emas:
lotin/kirill o'zbekcha, ruscha, inglizcha, turkcha, forscha, arabcha, xitoycha yozuvlar qoidalar bilan, qolganlari Cloudflare Workers AI (`server/ai.js`) zaxirasi bilan o'qiladi.
Telefon/@username e'londa saqlanadi, lekin faqat faol obunachiga ko'rsatiladi.

Masofa (km): shaharlar lug'atdan yoki Open-Meteo orqali topiladi (bazada keshlanadi), yo'l masofasi OSRM'dan olinadi; ishlamasa to'g'ri chiziq x 1.3 taxmini (`≈` belgisi bilan).
Izlash sahifasida **O'zbekiston** (ichki) va **Xalqaro** bo'limlari, xalqaro bo'limda davlat bo'yicha filtr bor.

Diagnostika: `DIAG_KEY` sirri o'rnatilsa `/diag/state` (header `x-diag-key`) guruhlar holati va so'nggi xabarlar qarorini ko'rsatadi.
**Ish tugagach sirrni o'chiring:** `npx wrangler secret delete DIAG_KEY`.


## Admin panel va karta orqali to'lov
- **Admin panelga kirish:** faqat bitta parol bilan. Botga `/admin PAROL` yuboriladi (parol Worker sirri `ADMIN_PASSWORD`; xabar chatdan o'chiriladi, 5 ta xato urinishdan keyin 15 daqiqa bloklanadi). Botda menyudagi **🛠 Admin panel** tugmasi (yoki mini ilovada Menyu → Admin panel) parolni so'raydi; to'g'ri parol yozgan odam administrator bo'ladi, ro'yxatdan o'tish shart emas. Chiqish: `/adminchiqish`. Parolni almashtirish: `npx wrangler secret put ADMIN_PASSWORD`.
- **Admin panel** (Menyu → Admin panel): statistika (foydalanuvchilar, e'lonlar, daromad, grafiklar), to'lovlar navbati, foydalanuvchilar (qidiruv, obuna sovg'a qilish, bloklash), e'lonlar moderatsiyasi, karta sozlamalari, CSV eksport (fayl adminning Telegramiga yuboriladi).
- **To'lov:** foydalanuvchi tarifni tanlaydi -> admin kartasiga o'tkazadi -> chek rasmi va/yoki karta oxirgi 4 raqamini yuboradi -> admin xabar oladi, chekni ko'rib **tasdiqlaydi yoki rad etadi** -> tasdiqlansa obuna darhol yoqiladi (rad etilsa sabab bilan foydalanuvchiga xabar boradi).
- Karta raqami faqat bazada (Admin panel -> Karta) saqlanadi, kodda yoki GitHub'da emas.



### Guruh xabarlarini o'qish (to'liq tavsif)
- **Bir xabarda bir nechta yuk** (ro'yxat, `;` yoki vergul bilan, bo'sh qator bilan ajratilgan) — har biri alohida e'lon; xabar oxiridagi umumiy telefon hammasiga beriladi. Xabar tahrirlansa e'lonlar yangilanadi.
- **Yozuv usullari:** `A - B`, `A ➡️ B`, `A B` (strelkasiz), `Xdan Yga`, `из X в Y`, `Zagruzka/Razgruzka`, faqat bir tomon (`Moskvaga mashina kerak`), davlat nomi (`Toshkent - Eron`), shahar imlo xatolari avtomatik tuzatiladi.
- **AI** (Workers AI, `server/ai.js`) qoida tushunmagan yoki ro'yxat to'liq ajratilmagan xabarlarda ishlaydi; AI chiqargan telefon/@username/og'irlik/narx **matnda bo'lmasa tashlab yuboriladi** (soxta ma'lumot saqlanmaydi).
- **Takrorlar:** bir xil yo'nalish/yuk/aloqa 48 soat ichida (bir nechta guruhda) bir marta saqlanadi. **Eskirish:** guruh e'lonlari 4 kundan keyin avtomatik yopiladi.
- **Jurnal** (Admin panel → 📋 Jurnal): bot e'longa o'xshagan har bir xabar bilan nima qilgani (saqlandi / takror / AI topmadi ...); o'tkazib yuborilganini "E'lon sifatida saqlash" bilan qo'lda qo'shish mumkin. Faqat e'longa o'xshagan xabarlar yoziladi, oxirgi 300 tasi saqlanadi.

## Tezkor qidiruv oqimi va Prisep

- Bot menyusida **Tezkor qidiruv** tugmasi: Yuk topish / Transport topish / Prisep topish → faqat yozilgan yo'nalish bo'yicha (hamma e'lon tashlanmaydi) → kartochkalar (bayroq, vazn, mashina, yuk nomi, masofa va soat, narx, vaqt), sahifalash va batafsil ko'rinish.
- **Prisep** — alohida tur (`kind='transport'` + `is_trailer=1`): yuk mashinasi o'zi borib prisepni yuk joyiga olib boradi. Mini-ilovada Izlash, E'lonlarim, "+" va Asosiy sahifada alohida tugma; guruhdagi "prisep bor/kerak", #prisep xabarlari ham shu turga tushadi.
- Narx valyutasi: so'm, $ va ₽ (guruh xabarlaridan ham aniqlanadi).
- Menyudagi **Mening e'lonlarim**, **E'lon qo'shish** (matn yozib: yuk/transport/prisep, loyiha → tasdiq) va **Sozlamalar** (til, telefon, rol, obuna) mini ilovasiz, bot ichida ishlaydi. Batafsil ko'rinishda 📍 Lokatsiya, telefon va guruhdagi xabarga o'tish bor.
- "uz buxoro" — O'zbekistonning istalgan joyidan Buxoroga; "buxoro eron" — shu yo'nalishdagi hamma e'lonlar.
- Telefon raqamlari obunasiz yopiq.

## Botga yozib e'lon qidirish
Foydalanuvchi botga yo'nalishni yozadi ("Buxoro Eron", "Toshkent Moskva tent", "из Ташкента в Москву", "Taşkent'ten İran'a") — bot e'lonlarni topib, natijani tugmalar bilan qaytaradi.
Yo'nalish qoida bilan (`server/search.js`), tushunilmasa Cloudflare Workers AI bilan (`makeAiQuery`) aniqlanadi. Telefon/aloqa faqat faol obunachiga ko'rsatiladi.
Havolalar: `/?go=search&from=Buxoro&to=Eron&kind=cargo`, `/?go=listing&id=12`, `/?go=subs`.

Bot profili (bio/tavsif/rasm): `BOT_TOKEN=... node scripts/set-profile.mjs logo.jpg` (matnlar `server/profile.js` da).


## AI agent (bepul, Cloudflare Workers AI)
Botda `🤖 AI yordamchi` tugmasi / `/ai`: erkin savollar (masofa, qidiruv, e'lon qo'shish, bojxona bo'yicha umumiy maslahat) istalgan tilda javob oladi. Til xabardan aniqlanadi (`guessLang`).
- **Vositalar** (`server/agent.js`): `search_listings`, `distance` (haqiqiy yo'l masofasi), `draft_listing`, `my_listings`. Agent faqat o'qiydi; e'lonni **foydalanuvchi tugmani bosganida** joylaydi (AI o'zi yaratmaydi). E'lon matnlari (description) AI'ga berilmaydi (in'ektsiyadan himoya).
- **Oddiy yo'nalish** ("Buxoro Eron") AI'siz tez qidiriladi; savol/amal bo'lsa agent ishlaydi. `/reset` suhbat xotirasini tozalaydi.
- **Bepul limit nazorati** (`server/aibudget.js`): Cloudflare Workers AI bepul kuniga 10 000 neyron beradi (UTC 00:00 da yangilanadi). Byudjet 50% gacha eng kuchli model (llama-3.3-70b), 80% gacha o'rtacha (mistral-small-3.1), keyin eng arzon (gpt-oss-20b); guruh xabarlarini o'qish byudjetning 35% idan oshmaydi. Limit tugasa bot xabar beradi va oddiy qidiruv ishlayveradi.
- **Foydalanuvchi limiti:** kuniga 25 ta AI xabar (obunachiga 100, adminga cheklovsiz).
- Pullik tarifga (Workers Paid) o'tilsa `AI_DAILY_NEURONS` o'zgaruvchisi bilan kunlik byudjetni oshiring (`wrangler.toml` `[vars]`).
- **Eslatma:** Worker sirlari (secret) o'zgarganda ishlayotgan nusxa eski sirni saqlab turadi: sirdan keyin kodni qayta joylang (kodda o'zgarish bo'lsin).

## Obuna va to'lov
Tariflar `server/plans.js` da (narxni shu yerda o'zgartirasiz). Telefon raqamlar faqat faol obunachiga ko'rinadi.
**To'lov tizimi (Payme/Click) hali ulanmagan**: "Obuna bo'lish" buyurtmani "kutilmoqda" holatida yaratadi,
to'lov tasdiqlangach admin `POST /api/admin/subscriptions/:id/activate` bilan faollashtiradi
(`.env` dagi `ADMIN_TG_IDS` ro'yxatidagi Telegram foydalanuvchilar). Payme/Click merchant ma'lumotlari bo'lsa, webhook ulanadi.

## Hali yo'q
Google va Apple orqali kirish (OAuth kalitlari kerak), "Parolni unutdingizmi" (SMS/email xizmati kerak),
INN bo'yicha tashkilotni avtomatik topish (reestr API kerak), ilovaning boshqa tillarga tarjimasi (hozir faqat o'zbekcha).

## Kompyuterda sinash (Telegramsiz)
```bash
npm run dev:server        # DEV_AUTH=1 bilan
npm run dev:web           # http://localhost:5174/?dev=1   (?dev=2 — boshqa foydalanuvchi)
npm test
```

## Xavfsizlik
- `BOT_TOKEN` faqat serverdagi `.env` da turadi; frontendga, GitHub'ga va chatga tushmasin. Oshkor bo'lsa BotFather'da `/revoke` qiling.
- Server har so'rovda Telegram `initData` imzosini yoki sessiya tokenini tekshiradi. Parollar scrypt bilan xeshlanadi, kirishda urinishlar cheklanadi.
- Productionda `DEV_AUTH=0` bo'lsin. Ma'lumotlar `yuk.db` (SQLite) da, muntazam zaxiralang.

## Qo'llab-quvvatlash
Savol yoki muammo bo'lsa: @YukFarGo_Admin, +998953332380 (`wrangler.toml`: `SUPPORT_URL`, `SUPPORT_PHONE`). Bot yordami va mini ilova "Yordam" oynasida ko'rsatiladi.

## Ro'yxatdan o'tish va e'lon vaqti
- Til → telefon → **rol** tanlanmaguncha bot ham, mini ilova API'si ham ishlamaydi (admin bundan mustasno).
- Har bir e'londa guruhga yozilgan aniq vaqt (`posted_at`, Telegram xabar sanasi) va botga tushgan vaqt ko'rsatiladi: "14:25 · 35 daqiqa oldin" (O'zbekiston vaqti).

## Hisob almashtirish
Loyiha 2026-12-02 da Cloudflare'ning to'lov tarifi yoqilgan hisobiga ko'chirildi: https://yuk-logistika.impro-6c9a2d.workers.dev (`CLOUDFLARE_API_TOKEN` va `CLOUDFLARE_ACCOUNT_ID` ni buyruq oldidan beriladi, fayllarga yozilmaydi). Sirlar: `BOT_TOKEN`, `WEBHOOK_SECRET`, `ADMIN_PASSWORD`.

## Adminning xabarini hamma guruhga yuborish
Admin botda «📣 Guruhlarga yuborish» tugmasini (yoki /send) bosadi → xabarni yozadi (matn/rasm/video/fayl) → bot ko'rsatib «Yuborish (N)» deb tasdiq so'raydi → bot **administrator bo'lgan hamma guruhga** nusxa yuboriladi, natija hisoboti beriladi. Qidiruv bilan aralashmaydi: faqat shu tugma bilan yoqiladi, ikki marta yuborilmaydi, /cancel bilan bekor qilinadi.

## Yo'nalishni tushunish (guruh xabarlari)
- Lug'at 184 ta joyga kengaytirildi (`server/geo-extra.js`): chegara punktlari (Lutfobod, Saraxs, Turgundi, Hayraton, Ulug'chat...), viloyat tumanlari, Eron/Turkmaniston/Afg'oniston shaharlari; lotin va kirill imlolari.
- Joylar turli qatorda yozilgan, `➜` kabi o'qlar, bir xabarda bir nechta manzil (`Buxoro.Olot Toshkent Eron`, `Buhoro-Lotfabod/Sarakhs`) tushuniladi; "Eron Lutfobod"dagi davlat izoh deb olinadi.
- Soxta yo'nalishlar rad etiladi: so'z ichidagi tire (`ФЛЕШ-БАНКИ`), `Coca-Cola`, "через Туркменистан" (o'tish yo'li), tasodifiy so'zlar (`UZBEK TURKMAN`).
- Eski e'lonlar bir marta tuzatildi: soxtalari o'chirildi, imlolar yagona nomga keltirildi.
