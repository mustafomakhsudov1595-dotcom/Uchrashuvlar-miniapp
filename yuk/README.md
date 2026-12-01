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
- **Birinchi admin:** botga `/admin KOD` yuboriladi (kod `ADMIN_CLAIM_CODE` sirri; admin tayinlangach ishlamaydi, keyin sirrni o'chiring). Boshqa adminlar panelda "Admin qilish" bilan qo'shiladi.
- **Admin panel** (Menyu → Admin panel): statistika (foydalanuvchilar, e'lonlar, daromad, grafiklar), to'lovlar navbati, foydalanuvchilar (qidiruv, obuna sovg'a qilish, bloklash), e'lonlar moderatsiyasi, karta sozlamalari, CSV eksport (fayl adminning Telegramiga yuboriladi).
- **To'lov:** foydalanuvchi tarifni tanlaydi -> admin kartasiga o'tkazadi -> chek rasmi va/yoki karta oxirgi 4 raqamini yuboradi -> admin xabar oladi, chekni ko'rib **tasdiqlaydi yoki rad etadi** -> tasdiqlansa obuna darhol yoqiladi (rad etilsa sabab bilan foydalanuvchiga xabar boradi).
- Karta raqami faqat bazada (Admin panel -> Karta) saqlanadi, kodda yoki GitHub'da emas.


## Botga yozib e'lon qidirish
Foydalanuvchi botga yo'nalishni yozadi ("Buxoro Eron", "Toshkent Moskva tent", "из Ташкента в Москву", "Taşkent'ten İran'a") — bot e'lonlarni topib, natijani tugmalar bilan qaytaradi.
Yo'nalish qoida bilan (`server/search.js`), tushunilmasa Cloudflare Workers AI bilan (`makeAiQuery`) aniqlanadi. Telefon/aloqa faqat faol obunachiga ko'rsatiladi.
Havolalar: `/?go=search&from=Buxoro&to=Eron&kind=cargo`, `/?go=listing&id=12`, `/?go=subs`.

Bot profili (bio/tavsif/rasm): `BOT_TOKEN=... node scripts/set-profile.mjs logo.jpg` (matnlar `server/profile.js` da).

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
