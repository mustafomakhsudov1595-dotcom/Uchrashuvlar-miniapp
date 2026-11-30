# Yardim bot + API (Cloudflare Worker)

- `src/worker.js` — Telegram webhook (/start, /maslahat, /manzil, /admin) va `/api/*` (do'kon, buyurtmalar, admin).
- `src/db.js` — SQLite Durable Object: mahsulotlar, kategoriyalar, buyurtmalar, rasmlar, sozlamalar.
- Sirlar (kodda yo'q): `BOT_TOKEN`, `WEBHOOK_SECRET`, `ADMIN_PASSWORD`, `SESSION_SECRET` — `npx wrangler secret put <NOM>`.
- Buyurtma narxlari serverda bazadan hisoblanadi (mijoz narxni o'zgartira olmaydi).
- Deploy: `npx wrangler deploy` (CLOUDFLARE_API_TOKEN va CLOUDFLARE_ACCOUNT_ID muhitda).
