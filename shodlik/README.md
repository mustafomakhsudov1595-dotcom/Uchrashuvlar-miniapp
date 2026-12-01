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

## Admin (bot orqali)
Botga `/admin <PIN>` yuboring, so'ng: `/mahsulotlar`, `/narx ID NARX`, `/aksiya ID ESKI_NARX`, `/aksiyaoff ID`, `/yashir ID`, `/korsat ID`, `/yangi`, `/stat`, `/admin_yordam`.
`src/products.js` dagi `confirmed: true` bo'lmagan mahsulotlar narxi TAXMINIY — tekshiring.

## Rasm yuklash
Admin har qanday rasm formatini yuklay oladi (JPEG, PNG, WebP, GIF, BMP, AVIF, SVG, HEIC/HEIF, TIFF, RAW/DNG preview, 100+ MP rasmlar). Kutubxonalar `public/vendor/` da (o‘z serverimizdan, faqat kerak bo‘lganda yuklanadi): libheif-js (LGPL-3, HEIC uchun asosiy dekoder, fon oqimida), heic2any (MIT; zaxira), UTIF.js va pako (MIT).
