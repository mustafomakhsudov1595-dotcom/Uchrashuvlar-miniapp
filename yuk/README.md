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
