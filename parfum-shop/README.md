# Million Parfums — Telegram Mini App + admin panel (Cloudflare)

Yashil va oltin "luxe" dizayndagi atir do'koni. Bitta Cloudflare Worker: do'kon (`/`), admin panel (`/admin.html`), API (`/api/*`), Telegram bot (webhook), haftalik hisobot.

- **Do'kon:** brendlar (Razze, Bazagen, Vabuci, Elite), qidiruv, "Aromat topuvchi" (kimga + narx), aromat piramidasi (yuqori/yurak/baza nota), galereya, savat, sovg'a qadoqi, buyurtmalarim, ma'lumot.
- **Admin panel (faqat Telegram ichidan + parol):** statistika, mahsulot qo'shish/tahrirlash/o'chirish/yashirish (10 rasm), brendlar, buyurtmalar (holat), do'kon sozlamalari.
- **Bot:** `/start` — katalog tugmasi; `/admin <parol>` — admin sifatida ro'yxatdan o'tish; yangi buyurtma adminga keladi (✅/❌ tugmalari); `/hisobot` — hisobot.
- **Haftalik hisobot:** har yakshanba 20:00 (Toshkent).

## Tuzilma
```
worker/index.js     API, bot, hisobot     worker/schema.sql  jadvallar     worker/seed.sql  namunaviy aromatlar
src/App.jsx         do'kon                src/admin/         admin panel   src/Logo.jsx     MP logotipi
public/logo.svg     logotip               public/bot-avatar.png            bot rasmi (yashil fon, oltin MP)
```

## Joylash
```bash
npm install
export CLOUDFLARE_API_TOKEN=...  CLOUDFLARE_ACCOUNT_ID=...      # faqat muhitda
npx wrangler d1 create million-parfums        # chiqqan database_id ni wrangler.jsonc ga yozing
npx wrangler kv namespace create IMG          # chiqqan id ni wrangler.jsonc ga yozing
npx wrangler d1 execute million-parfums --remote --file worker/schema.sql
npx wrangler d1 execute million-parfums --remote --file worker/seed.sql
npx wrangler secret put BOT_TOKEN             # @BotFather tokeni
npx wrangler secret put ADMIN_PASSWORD        # admin paroli
npm run build && npx wrangler deploy
```
So'ng admin panel → Sozlamalar → «Botni ulash» (yoki `POST /api/admin/setup-bot`) webhook va menyu tugmasini o'rnatadi.
Telefon, manzil va ish vaqtini admin panel → Sozlamalar da o'zgartiring. Namunaviy aromat rasmlari `public/img/*.svg` — admin paneldan haqiqiy rasm yuklang.

## Xavfsizlik
- Token va parol faqat Worker secret'larida, repoda yo'q (`.dev.vars` gitga yuklanmaydi).
- Admin kirishi: Telegram `initData` imzosi tekshiriladi + parol; xato urinishlar cheklanadi.
- Faqat ma'lum ID'larga ruxsat: `npx wrangler secret put ADMIN_IDS` (vergul bilan).
