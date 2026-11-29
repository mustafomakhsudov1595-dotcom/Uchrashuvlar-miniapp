# Dolcina Gelato — Telegram Mini App (mijozlar + admin panel + bot)

- **Mijoz ilovasi** (`/`): kategoriyalar, mahsulotlar, aksiyalar, savat, buyurtma, buyurtmalar tarixi, info/xarita. Har bir dona 10 000 so'm, **kamida 5 dona** (admin sozlamalarda o'zgartiradi).
- **Admin panel** (`/admin.html`, parol: `dolcina2026`): statistika, buyurtmalar (holat o'zgartirish), mahsulotlar (rasm bilan), aksiyalar (har kategoriya uchun alohida), kategoriyalar, sozlamalar.
- **Bot**: `/start` — logotip, gelato haqida ma'lumot, «Buyurtma berish» va «Manzil» tugmalari. Yangi buyurtma adminga Telegram'da keladi, mijozga esa holat o'zgarganda xabar boradi.

## Ishga tushirish

```bash
cd dolcina
cp .env.example .env     # BOT_TOKEN va WEBAPP_URL ni to'ldiring
npm install
npm run build
npm start                # http://localhost:3000
```

Ishlab chiqish: `npm run server` (bir terminalda) va `npm run dev` (ikkinchisida, http://localhost:5175).

## Internetga joylash (server kerak)

Admin panel va buyurtmalar umumiy bo'lishi uchun backend kerak, shuning uchun GitHub Pages yetmaydi.
Render.com: New → Blueprint → shu repo (`render.yaml` tayyor). Environment'ga `BOT_TOKEN` va `WEBAPP_URL` (masalan `https://dolcina-gelato.onrender.com`) kiriting.
Ma'lumotlar `data/` papkada saqlanadi — hostingda doimiy disk ulang.

## Xavfsizlik

- **Bot tokenini kodga yoki GitHub'ga yozmang** — faqat `BOT_TOKEN` muhit o'zgaruvchisida. Token chatda ochiq yozilgan bo'lsa, @BotFather → `/revoke` bilan yangilang.
- Narxlar serverda qayta hisoblanadi, Telegram `initData` serverda tekshiriladi.
- Admin parolini hostingda `ADMIN_PASSWORD` orqali almashtirishingiz mumkin.
- Admin panelni Telegram ichida ochib kirsangiz, yangi buyurtma xabarlari sizga keladi (yoki `ADMIN_CHAT_IDS`).
- Manzilni admin panel → Sozlamalar'da to'ldiring (xarita havolasi tayyor).
