# COCO — Telegram Mini App (tort buyurtmasi)

Bot: **@cocosweets_bot**. Ikkita mini ilova bitta serverda ishlaydi:

- **Mijoz ilovasi** (`/`) — kategoriyalar, mahsulotlar, savat, buyurtma berish, buyurtmalarim, ma'lumot (telefon, lokatsiya, Telegram, Instagram).
- **Admin ilovasi** (`/admin.html`) — statistika, buyurtmalar (holat o'zgartirish), mahsulotlar (rasm yuklash bilan), kategoriyalar.
- **Bot** — `/start` bosilganda logo + salomlashuv, tagida tugmalar: Buyurtma berish · Lokatsiya · Telegram · Instagram. Yangi buyurtma adminlarga xabar bo'lib keladi, holat o'zgarsa mijozga xabar boradi.

## Ishga tushirish

Node.js 20+ kerak. Telegram mini ilovani faqat **https** manzildan ochadi, shuning uchun ilovani serverga (VPS, Render, Railway, Fly va h.k.) qo'yish kerak.

```bash
cd coco
npm install
npm run build
cp .env.example .env     # va to'ldiring
npm start
```

`.env`:

| O'zgaruvchi | Ma'nosi |
|---|---|
| `BOT_TOKEN` | @BotFather bergan token (faqat serverda, GitHub'ga qo'ymang) |
| `WEBAPP_URL` | Ilovaning https manzili, masalan `https://coco.example.com` |
| `ADMIN_IDS` | Adminlarning Telegram ID'lari, vergul bilan |
| `PORT` | Server porti (standart 3000) |

**Admin ID ni bilish:** botga `/id` yuboring → raqamni `ADMIN_IDS` ga yozing → serverni qayta ishga tushiring. Keyin botda `/admin` yoki `/start` dagi «⚙️ Admin panel» tugmasi chiqadi.

Server ishga tushganda bot o'zi menyu tugmasi, buyruqlar, tavsif va logoni sozlaydi.

Tez sinash uchun (token bilan, hosting'siz): `npx cloudflared tunnel --url http://localhost:3000` bergan https havolani `WEBAPP_URL` ga yozing.

## Ma'lumotlar

Buyurtmalar, mahsulotlar va yuklangan rasmlar `data/` papkasida (`db.json`, `uploads/`). Hosting'da bu papka **doimiy diskda** bo'lishi kerak, aks holda qayta ishga tushganda yo'qoladi. Zaxira nusxa uchun shu papkani nusxalang.

## Xavfsizlik

- Token faqat server muhitida. Mijoz va admin so'rovlari Telegram `initData` imzosi bilan **serverda** tekshiriladi; admin API faqat `ADMIN_IDS` dagilarga ochiq.
- Narxlar serverdan olinadi — mijoz yuborgan narxga ishonilmaydi.
- Do'kon ma'lumotlari (telefon, havolalar) `server/config.js` da.

## Ishlab chiqish

```bash
DEV_AUTH=1 node server/index.js   # API, Telegramsiz sinash (hamma admin hisoblanadi!)
npm run dev                       # Vite, /api ni 3000 portga yo'naltiradi
```
`DEV_AUTH=1` ni hech qachon ishlab turgan serverda yoqmang.

## Cloudflare'ga joylash (hozirgi holat)

Ilova Cloudflare Worker sifatida ishlaydi: https://coco-shop.uchrashuvlar-mini-app.workers.dev
Kod: `worker/index.js`, sozlama: `wrangler.toml`. Ma'lumotlar Durable Object (SQLite) ichida saqlanadi, bot webhook orqali ishlaydi.

```bash
npm run build && npx wrangler deploy         # yangilash
npx wrangler secret put ADMIN_PASSWORD      # admin paneli paroli (bir marta kiritiladi, Telegram ID eslab qolinadi)
```
Sirlar (`BOT_TOKEN`, `WEBHOOK_SECRET`, `ADMIN_IDS`) faqat Cloudflare'da saqlanadi. Webhook: `setWebhook` → `https://<domen>/webhook/<WEBHOOK_SECRET>`.
