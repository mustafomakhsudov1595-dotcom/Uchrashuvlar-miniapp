# bananchi_bola — Telegram Mini App

Qo'qon shahri uchun meva/banan yetkazib berish do'koni. Sariq-qora uslub (logo ranglari), savat, buyurtma.

- Mahsulotlar va narxlar: `src/products.js`
- Telefon, buyurtma qabul qiluvchi (`MANAGER_USERNAME`): `src/config.js`
- Rasmlar: `public/img/`

```bash
npm install
npm run dev      # http://localhost:5175
npm run build    # dist/
```

Deploy: `main` ga push qilinsa GitHub Actions (`deploy-banan.yml`) Pages'ga joylaydi
(Settings → Pages → Source: GitHub Actions). Hosil bo'lgan https havolani @BotFather → Menu Button / `/newapp` ga qo'ying.

## Bot (ixtiyoriy) va token

**Bot tokenni hech qachon frontend kodga yozmang.** Token faqat serverda, muhit o'zgaruvchisi sifatida:

```bash
BOT_TOKEN=... WEBAPP_URL=https://... ADMIN_CHAT_ID=... npm run bot
```
Botga `/id` yozib ADMIN_CHAT_ID ni biling. `/start` -> "Do'konni ochish" tugmasi; buyurtmalar adminga keladi.
Yoki botsiz: `MANAGER_USERNAME` ga Telegram username yozing — buyurtma shu akkauntga xabar bo'lib ketadi.
