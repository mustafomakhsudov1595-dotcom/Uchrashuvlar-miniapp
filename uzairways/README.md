# Uzbekistan Airways — aviachipta sayti (Cloudflare)

Eski Laravel saytining (232425.uz) to'liq qayta yozilgan, premium ko'rinishdagi versiyasi.
Hammasi **bitta Cloudflare Worker**da ishlaydi — PHP hosting va MySQL kerak emas.

| Qism | Texnologiya |
|---|---|
| Ommaviy sayt (RU / UZ / EN) | Worker, server tomonda HTML, SEO (sitemap, hreflang, JSON-LD) |
| Admin panel (`/admin`) | Worker + brauzer SPA, telefonda ham qulay |
| JSON API (`/api/v2/...`) | Eski Laravel API v2 bilan mos |
| Ma'lumotlar bazasi | Cloudflare **D1** (yoki SQLite Durable Object) |
| Yuklangan rasmlar | **R2** (agar yoqilgan bo'lsa) yoki bazada (`/media/...`) |
| Ariza bildirishnomasi | Telegram bot (admin panelda sozlanadi) |

## Nimalar bor

- **Sayt:** bosh sahifa (slayder, qidiruv-ariza, hamkorlar, afzalliklar, raqamlar, yo'nalishlar, takliflar, yangiliklar, FAQ), yo'nalishlar, maxsus takliflar (muddati o'tganlari avtomatik yashiriladi), reyslar jadvali (tab + qidiruv), yangiliklar, biz haqimizda, qoidalar, kontaktlar, 404.
- **Admin:** arizalar (holat, izoh, qidiruv, CSV), slayder, afzalliklar, raqamlar, hamkorlar, FAQ, yo'nalishlar/kategoriyalar, takliflar, reyslar, yangiliklar, bir sahifali matnlar, sahifa bannerlari, sozlamalar (7 tab), administratorlar, profil. Tartibni sudrab yoki ↑↓ bilan o'zgartirish, "saytda ko'rsatish" kaliti, 3 tilli maydonlar.
- **Xavfsizlik:** PBKDF2 parol, imzolangan HttpOnly sessiya, CSRF sarlavhasi, tezlik cheklovi (kirish va ariza), honeypot, barcha matn escape qilinadi, rasm "magic bytes" bilan tekshiriladi, bot token brauzerga qaytarilmaydi.

## Mahalliy ishga tushirish

```bash
cd uzairways
npm install
npm run dev        # http://localhost:8787  (baza — Durable Object, jadvallar o'zi yaratiladi)
                   # → /setup da birinchi administrator
```

`.dev.vars` faylida `SESSION_SECRET` bo'ladi (git'ga kirmaydi; namunasi: `SESSION_SECRET=istalgan-uzun-qator`).
Testlar (dev server ishlab turganda): `npm test`  (`BASE=http://127.0.0.1:8787` bilan manzilni o'zgartirish mumkin).

## Cloudflare'ga joylash

Baza sifatida **D1** tavsiya etiladi (bepul tarifda alohida, katta limit). Jadvallar va boshlang'ich kontent
**birinchi so'rovda o'zi yaratiladi** — migratsiya buyruqlari shart emas.

```bash
cd uzairways
npx wrangler login                                  # yoki CLOUDFLARE_API_TOKEN (Workers + D1 + KV ruxsatlari bilan)
npx wrangler d1 create uzairways                    # chiqqan database_id ni wrangler.toml dagi [[d1_databases]] ga yozing
npx wrangler kv namespace create uzairways-static   # chiqqan id ni wrangler.toml dagi STATIC ga yozing
npm run assets:upload                               # boshlang'ich rasmlarni KV ga yuklaydi
npx wrangler secret put SESSION_SECRET              # uzun tasodifiy qator (32+ belgi)
npx wrangler secret put SETUP_TOKEN                 # ixtiyoriy: /setup uchun kod
npm run deploy
```

`wrangler.toml` da `[[d1_databases]]` yo'q bo'lsa, baza o'rniga **Durable Object (SQLite)** ishlatiladi.
Bu qo'shimcha ruxsat talab qilmaydi, lekin Cloudflare **bepul** tarifida Durable Object'lar uchun akkaunt bo'yicha
umumiy kunlik o'qish limiti bor — boshqa loyihalar bilan baham ko'rilsa, sayt 500 bera boshlashi mumkin.
Shuning uchun ishlab chiqarishda D1 (yoki pullik tarif) tavsiya etiladi.

**Rasmlar:** CSS/JS Worker ichida; `public/seed/*` KV da (yoki akkauntda Workers Assets ishlasa `[assets]` bilan).
Admin paneldan yuklangan rasmlar R2 ulangan bo'lsa R2 da, bo'lmasa bazada (1.4 MB gacha) saqlanadi.

Keyin `https://uzairways.<akkaunt>.workers.dev/setup` manzilida **birinchi administratorni darhol yarating**
(bu sahifa faqat foydalanuvchi bo'lmaganda ochiq; `SETUP_TOKEN` bersangiz, kod ham so'raladi).

### Domenni ulash

Domen Cloudflare'da (DNS) bo'lishi kerak: **Workers & Pages → uzairways → Settings → Domains & Routes →
Add → Custom domain** → domenni yozing. SSL avtomatik. (`www` ni ham alohida qo'shing.)
Domen boshqa joyda bo'lsa — nameserver'larni Cloudflare'ga o'tkazing.

### Telegram bildirishnoma

Admin → Sozlamalar → *Telegram bildirishnoma*: BotFather'dan token, chat ID → Saqlash → **Test**.

## Ma'lumotlar haqida (muhim)

- `seed/` dagi kontent eski saytning **fayllaridan** olingan namuna. Haqiqiy yo'nalish, yangilik va arizalar
  eski MySQL bazasida edi — ularni admin panel orqali kiriting yoki `mysqldump` ni menga bering, ko'chirib beraman.
- Namuna **takliflar sanalari** kelajakka (+40 / +70 kun), **reyslar davri** esa 2026/27 qishki mavsumga qo'yilgan
  (eski sanalar o'tib ketgan edi). Narx va reyslarni admin panelda yangilang.
- Eski saytdagi bo'sh `uz`/`en` tarjimalar ruscha ko'rinadi (yangiliklar, qoidalar, "biz haqimizda").

## Tuzilma

```
src/index.js        marshrutlash, sitemap, /media, /seed
src/api.js          /api/v2/*
src/lib/            data, db (D1 / Durable Object), i18n, auth, leads, util
src/generated/      avtomatik: sql.js (sxema+seed), assets.js (CSS/JS)
src/site/           layout, pages, icons  (ommaviy sayt)
src/admin/          resources (maydonlar ta'rifi), index (API)
public/assets/      site.css/js, admin.css/js
public/seed/        eski saytdan olingan rasmlar
migrations/         D1 sxemasi (qo'lda `wrangler d1 migrations` uchun)
seed/               seed.sql va manba JSON
scripts/            build-seed.mjs
test/e2e.mjs        59 ta tekshiruv
```
