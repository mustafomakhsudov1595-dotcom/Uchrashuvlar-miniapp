# Yuk Logistika — Telegram bot + Mini App

Rollar: **Dispatcher**, **Haydovchi**, **Broker**. Interfeys o'zbek tilida (lotin).

- Yuk e'lonlari (qayerdan, qayerga, og'irlik, mashina turi, narx; broker uchun komissiya)
- Haydovchi taklif beradi, e'lon egasi qabul qiladi
- Reys holati: Tayinlangan → Yo'lda → Yetkazildi (ikkinchi tomonga bot orqali xabar boradi)
- Haydovchi mashinalari va hujjatlari (texnik pasport, sug'urta muddati)

## Ishga tushirish

Node.js 22.13+ kerak.

```bash
cd yuk
npm install
cp .env.example .env     # BOT_TOKEN ni o'zingiz yozing
npm run build
npm start
```

Mini ilova Telegramda faqat **https** manzildan ochiladi. Serverni hostingga (Render, Railway, VPS) qo'ying,
sayt manzilini `.env` dagi `WEBAPP_URL` ga yozing. Bot menyu tugmasini o'zi o'rnatadi.

## Kompyuterda sinash (Telegramsiz)

```bash
npm run dev:server        # DEV_AUTH=1 bilan
npm run dev:web           # http://localhost:5174/?dev=1   (?dev=2 — boshqa foydalanuvchi)
npm test
```

## Xavfsizlik

- `BOT_TOKEN` faqat serverdagi `.env` da turadi, frontendga va GitHub'ga tushmaydi (`.gitignore`da).
- Server har so'rovda Telegram `initData` imzosini tekshiradi; rolga qarab ruxsat beradi.
- Productionda `DEV_AUTH=0` bo'lsin.
- Ma'lumotlar `yuk.db` (SQLite) faylida. Uni muntazam zaxiralab turing.
