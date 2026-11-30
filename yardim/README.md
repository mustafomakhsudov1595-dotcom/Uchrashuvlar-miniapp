# Yardim — ortopedik mahsulotlar Telegram Mini App

Brend: Yardim Brand Guidelines (qizil #B81904, qora, oq, Montserrat). Katalog (40 ta mahsulot), qidiruv, kategoriyalar, savat, buyurtma, "Manzil" sahifasi (Google Maps).

- Mahsulot rasmlari: Telegram `@yardimuz` stiker to'plamidan (`public/img/`).
- Narxlar DEMO: `src/products.js`.
- Sozlamalar: `src/config.js` — `MANAGER_USERNAME` (buyurtma shu akkauntga boradi), `PHONE`, `ADDRESS`, `MAP_URL`.
- Bot tokeni bu loyihada YO'Q va bo'lmasligi kerak (frontend kodi hammaga ochiq).

```bash
npm install
npm run dev      # http://localhost:5175
npm run build    # dist/
```

Telegramga ulash: `dist` ni https manzilga joylang (GitHub Pages — workflow tayyor), so'ng @BotFather → Bot Settings → Menu Button → shu havola.

Cloudflare: `npm run build && npx wrangler deploy` (CLOUDFLARE_API_TOKEN va CLOUDFLARE_ACCOUNT_ID muhit o‘zgaruvchilari bilan; token repoga yozilmaydi).
Hozirgi havola: https://yardim-uz.uchrashuvlar-mini-app.workers.dev
