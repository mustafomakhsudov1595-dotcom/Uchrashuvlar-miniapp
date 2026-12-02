# Telefon do'koni — Telegram Mini App + admin panel (Cloudflare)

Bitta Cloudflare Worker: do'kon (`/`), admin panel (`/admin`), API (`/api/*`), Telegram bot (webhook), haftalik hisobot.

- **Do'kon:** kategoriyalar, qidiruv, galereya (10 tagacha rasm), savat, muddatli to'lov hisoblagichi, buyurtmalarim, ma'lumot.
- **Admin panel (faqat Telegram ichidan + parol):** statistika, mahsulot qo'shish/tahrirlash/o'chirish/yashirish/nusxalash (10 rasm), kategoriyalar, buyurtmalar (holat o'zgartirish), do'kon sozlamalari, muddatli to'lov foizi.
- **Bot:** `/start` — do'kon tugmasi; `/admin <parol>` — admin sifatida ro'yxatdan o'tish; buyurtma kelganda adminga xabar (✅/❌ tugmalari bilan); `/hisobot` — hisobot.
- **Haftalik hisobot:** har yakshanba 20:00 (Toshkent) adminlarga Telegramda (Durable Object signali).

## Tuzilma
```
worker/index.js     API, bot, hisobot
worker/schema.sql   D1 jadvallari      worker/seed.sql   boshlang'ich mahsulotlar
src/App.jsx         do'kon             src/admin/        admin panel
```

## Joylash
```bash
npm install
export CLOUDFLARE_API_TOKEN=...  CLOUDFLARE_ACCOUNT_ID=...      # faqat muhitda
npx wrangler d1 execute xmobile-shop --remote --file worker/schema.sql   # bir marta
npx wrangler d1 execute xmobile-shop --remote --file worker/seed.sql     # bir marta
npx wrangler secret put BOT_TOKEN        # @BotFather tokeni
npx wrangler secret put ADMIN_PASSWORD   # admin paroli
npm run build && npx wrangler deploy
```
Webhookni admin panel → Sozlamalar → «🤖 Botni ulash» tugmasi o'rnatadi.

## Xavfsizlik
- Token va parol faqat Worker secret'larida, repoda yo'q.
- Admin kirishi: Telegram `initData` imzosi tekshiriladi + parol; xato urinishlar cheklanadi (6 ta / 15 daqiqa).
- Faqat ma'lum Telegram ID'larga ruxsat berish uchun: `npx wrangler secret put ADMIN_IDS` (vergul bilan ID'lar).
- Mahalliy ishlab chiqish: `.dev.vars` (gitga yuklanmaydi) ga `BOT_TOKEN`, `ADMIN_PASSWORD`, `ALLOW_BROWSER_ADMIN=1`.
