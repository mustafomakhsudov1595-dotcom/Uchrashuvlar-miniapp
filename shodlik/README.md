# Shodlik market — Telegram Mini App

Katalog, qidiruv, kategoriyalar, savat va buyurtma. Bot: @Shodlikmarket_bot

- Mahsulot va narxlar: `src/products.js`
- Sozlamalar (lokatsiya, buyurtma qabul qiluvchi @username, telefon): `src/config.js`
- Rasmlar: `public/img/` · Bot rasmi (BotFather uchun): `public/bot-logo.jpg`

```bash
npm install && npm run dev     # http://localhost:5175
npm run build                  # dist/
```

Deploy: `main` ga merge qilinsa GitHub Pages'ga chiqadi → `https://<user>.github.io/<repo>/shodlik/`.
Keyin @BotFather → `/mybots` → bot → Bot Settings → Menu Button → shu havola.

Bot tokenini hech qachon repoga yozmang.
