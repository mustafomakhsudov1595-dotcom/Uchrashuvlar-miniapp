# Telefon do'koni — Telegram Mini App + bot

Katalog (brend filtri, qidiruv), batafsil oyna, buyurtma formasi, qo'ng'iroq va xarita tugmalari. Narxlar — dollarda.

- Mahsulotlar va narxlar: `src/products.json` (narxni shu yerda o'zgartiring)
- Muddatli to‘lov: `products.json` → `installment` (`terms` — oylar, `monthlyRate` — oyiga foiz, hozir 2% NAMUNA; o‘zingizniki bilan almashtiring). Xususiyatlar: har bir telefonda `specs`.
- Telefon / manzil / sotuvchi: `src/config.js`
- Rasmlar: `public/img/` (Wikimedia Commons'dan namuna; o'z do'kon rasmlaringiz bilan almashtirishingiz mumkin)
- Bot: `bot/bot.js` (kutubxonasiz, Node 20+)

## Ilovani ishga tushirish

```bash
npm install
npm run dev      # http://localhost:5175
npm run build    # dist/
```

Pages orqali joylash: repo `main` ga qo'shilganda `deploy-shop.yml` ikkala ilovani ham quradi.
Telefon do'koni manzili: `https://<login>.github.io/<repo>/phone/`

## Botni ishga tushirish

1. `.env.example` ni `.env` deb nusxalang va to'ldiring: `BOT_TOKEN`, `WEBAPP_URL`, `ADMIN_CHAT_ID`.
2. `npm run bot` (server yoki doimiy ishlaydigan kompyuterda).
3. Botga `/id` yozing — u chat ID ni aytadi, uni `ADMIN_CHAT_ID` ga qo'ying (buyurtmalar shu chatga keladi).
4. Botga `/start` yozing → «🛍 Do'konni ochish» tugmasi chiqadi. **Buyurtma faqat shu tugma orqali ochilganda botga yetadi.**

## Xavfsizlik

- Bot tokeni **faqat** `.env` da (gitga yuklanmaydi). Frontend kodga hech qachon yozmang.
- Buyurtma narxi botda `products.json` dan qayta aniqlanadi — mijoz yuborgan narxga ishonilmaydi.
- Token chatda/ommaviy joyda ochilib qolgan bo'lsa: @BotFather → `/revoke` bilan yangilang.

## Cloudflare'ga joylash

```bash
export CLOUDFLARE_API_TOKEN=...   # token faqat muhitda, faylga yozmang
export CLOUDFLARE_ACCOUNT_ID=...
npm run build && npx wrangler deploy
```
