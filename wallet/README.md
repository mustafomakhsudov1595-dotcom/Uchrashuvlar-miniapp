# Impro Wallet — @Improwalletbot

Telegram bot + Mini App + web dashboard (bir xil hisob-kitob yadrosi). Cloudflare Worker + Durable Object + KV.

## Tuzilma
- `worker/model.js` — barcha hisob-kitob (balans, foyda, qarz, loyiha). Bot, API va front-end **bir xil** funksiyalarni ishlatadi.
- `worker/nlp.js` — o'zbekcha matndan operatsiya ajratish (qoidalarga asoslangan; hech qachon o'zi saqlamaydi).
- `worker/bot.js` — Telegram bot (5 tugmali menyu, inline tugmalar, tasdiqlash kartalari).
- `worker/index.js` — router, initData tekshiruvi, `Vault` Durable Object (har foydalanuvchiga bitta, ketma-ket yozuv).
- `src/` — React Mini App / web (`i18n/uz.js` asosiy til; `ru.js`, `en.js` qisman).
- Ma'lumot: KV `w/<uid>` (birinchi bot bilan bir xil namespace; eski `user/<id>` faqat o'qiladi va import qilinadi).

## Ishga tushirish
```
npm install
npm test                 # model + nlp
npm run build
npx wrangler deploy
printf %s "$BOT_TOKEN" | npx wrangler secret put BOT_TOKEN
printf %s "$(openssl rand -hex 24)" | npx wrangler secret put WEBHOOK_SECRET   # setWebhook'dagi secret_token bilan bir xil
```
Webhook: `https://<worker>/api/tg`, `allowed_updates=["message","callback_query"]`. Tokenlar **hech qachon** repoga yozilmaydi (`.dev.vars` gitignore'da).

Lokal: `.dev.vars` ichiga `BOT_TOKEN`, `WEBHOOK_SECRET`, `ALLOW_DEV=1`; `npx wrangler dev --port 8799`; brauzerda `/?dev=<uid>`.

## Cheklovlar
Fayl/rasm biriktirish yo'q (loyihada faqat havola); yordamchi qoidalarga asoslangan (raqamlarni o'ylab topmaydi, lekin erkin suhbat qilmaydi); ru/en qisman; eski botdan import faqat mijoz, loyiha, qarz va vazifalarni o'tkazadi.
