# Dolcina Gelato — Telegram Mini App (Cloudflare Workers)

- **Mijoz ilovasi** `/` — menyu, aksiya, savat, buyurtma (har dona 10 000 so'm, kamida 5 dona).
- **Admin panel** `/admin.html` — parol `dolcina2026` (o'zgartirish: `ADMIN_PASSWORD`). Statistika, buyurtmalar, mahsulotlar, aksiyalar, kategoriyalar, sozlamalar.
- **Bot** — `/start` ma'lumot + tugmalar. Cloudflare'da webhook orqali ishlaydi.
- Backend: Worker + Durable Object (ma'lumotlar), statik fayllar Workers Assets'da. Hammasi bitta Worker.

## Cloudflare'ga joylash (GitHub Actions orqali)

1. https://dash.cloudflare.com → **My Profile → API Tokens → Create Token** → shablon **Edit Cloudflare Workers**. Tokenni nusxalang.
   **Account ID** — dash.cloudflare.com → Workers & Pages sahifasining o'ng tomonida.
2. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**:
   `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `BOT_TOKEN` (BotFather tokeni), `ADMIN_PASSWORD` (`dolcina2026`).
3. **Actions → Deploy Dolcina (Cloudflare) → Run workflow** (yoki shu branchga push qiling).
   Tugagach manzil chiqadi: `https://dolcina-gelato.<akkaunt>.workers.dev`.
4. Admin panelni oching (`<manzil>/admin.html`) → parol → **Sozlamalar → «Botni ulash»**. Tamom: botga `/start` yozing.
5. Admin panelda telefon va manzil matnini to'ldiring.

## Lokal sinov

```bash
npm install
npm run dev:worker     # http://localhost:8787
```

## Xavfsizlik

- Bot tokeni faqat GitHub Secrets / Cloudflare secret'da. Kodga yozmang. Chatda ochiq yozilgan bo'lsa, @BotFather → `/revoke` qiling.
- Narxlar serverda qayta hisoblanadi, Telegram `initData` serverda tekshiriladi.
