# Marry Me — bron qilish boti + mini ilova + admin panel

Kutubxonasiz (faqat Node 20+). Bitta server hammasini bajaradi:
- `/` — mijoz mini ilovasi (xizmat tanlash, narx avtomatik hisoblanadi, bron qilish, "Bronlarim")
- `/admin` — admin panel (tasdiqlash, bekor qilish, yakunlash, o‘chirish, filtrlar)
- `/api/*` — server (narx **serverda qayta hisoblanadi**, Telegram `initData` imzosi tekshiriladi)
- Bot (long polling): `/start`, `/id`, `/admin`; yangi bron adminlarga ✅/❌ tugmalari bilan keladi, mijozga holat o‘zgarganda xabar boradi

Narxlar: `catalog.js` (bitta joyda o‘zgartiring).

## Ishga tushirish
1. `cp .env.example .env` va to‘ldiring:
   - `BOT_TOKEN` — BotFather tokeni (**hech qachon GitHub'ga yuklamang**)
   - `PUBLIC_URL` — serverning **https** manzili (Telegram faqat https qabul qiladi)
   - `ADMIN_IDS` — adminlarning Telegram ID lari (vergul bilan). ID ni bilish: botga `/id` yozing.
2. `npm start`
3. Sinash uchun tunnel: `npx cloudflared tunnel --url http://localhost:3000` → chiqqan https manzilni `PUBLIC_URL` ga yozing.
4. Doimiy ishlashi uchun serverni VPS / Render / Railway / Fly.io ga joylang (`data/` papkasi saqlanadigan disk bo‘lsin).

Kompyuterda Telegramsiz sinash: `npm run dev` → http://localhost:3000 va /admin.

## Cloudflare Workers'ga joylash
`npm i && CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... npx wrangler deploy`, so‘ng:
`npx wrangler secret put BOT_TOKEN`, `npx wrangler secret put WEBHOOK_SECRET`, `wrangler.toml` dagi `ADMIN_IDS` ga admin ID larini yozing,
va Telegramda `setWebhook` (`<url>/tg`, `secret_token=WEBHOOK_SECRET`) ni chaqiring. Ma'lumotlar Durable Object'da saqlanadi.
