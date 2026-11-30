# Sazan cafe — restoran menyusi va buyurtma boti (Telegram Mini App)

Mijoz botni ochadi → menyuni ko‘radi (kategoriyalar bo‘yicha) → savatga qo‘shadi → 3 usuldan birini tanlaydi:

| Usul | So‘raladi |
|---|---|
| 🛵 Yetkazib berish | ism, telefon, manzil (+ lokatsiya), vaqt, to‘lov usuli |
| 🥡 Olib ketish | ism, telefon, qachon olib ketishi |
| 🍽️ Zalda yeyish | ism, telefon, necha kishi, qachon keladi |

Buyurtma restoran chatiga (admin/guruh) tushadi, mijozga ham tasdiq xabari boradi.

## Tuzilishi

```
restaurant/           mini-ilova (React + Vite) — GitHub Pages ga chiqadi
  src/config.js       restoran nomi, telefon, xarita, yetkazish narxi, API manzili
  src/menu.js         MENYU: taomlar, narxlar, kategoriyalar  <-- shu yerni tahrirlang
  public/img/         taom rasmlari
  worker/             bot + buyurtma qabul qiluvchi server (Cloudflare Worker)
```

## Menyuni o‘zgartirish

`src/menu.js` ichida har taom bitta qator. Narxni yozing va `hidden: true` ni olib tashlang — taom menyuda ko‘rinadi.
Rasm: `public/img/` ga qo‘ying va `img: 'fayl.jpg'` deb yozing.
Hozir narxi berilmagan taomlar va ichimliklar `hidden: true` holatida (ko‘rinmaydi).

## Ishga tushirish (kompyuterda)

```bash
cd restaurant
npm install
npm run dev      # http://localhost:5175
```

## Botni ishga tushirish (bir martalik)

Bot tokeni **hech qachon** kodga yoki GitHub ga yozilmaydi — faqat serverda maxfiy qiymat sifatida saqlanadi.

1. Mini-ilovani GitHub Pages ga chiqaring (`main` ga merge qilinsa avtomatik: `…github.io/Uchrashuvlar-miniapp/restaurant/`).
2. Worker ni joylang:
   ```bash
   cd restaurant/worker
   npx wrangler login
   npx wrangler secret put BOT_TOKEN        # BotFather bergan token
   npx wrangler secret put SETUP_KEY        # o‘zingiz o‘ylab topgan parol
   npx wrangler secret put WEBHOOK_SECRET   # yana bir parol
   # wrangler.toml da ADMIN_CHAT_ID va WEBAPP_URL ni to‘ldiring
   npx wrangler deploy
   ```
3. Botni sozlash: brauzerda `https://<worker-manzili>/setup?key=<SETUP_KEY>` oching
   (webhook, «Menyu» tugmasi va buyruqlar o‘rnatiladi).
4. `src/config.js` dagi `API_URL` ga worker manzilini yozing → mini-ilovani qayta chiqaring.
5. `ADMIN_CHAT_ID`: botga `/id` yozing, chiqqan raqamni (guruh bo‘lsa botni guruhga qo‘shib, shu yerda `/id`) yozing.

## Xavfsizlik

- Buyurtma faqat Telegram ichidan qabul qilinadi: server `initData` imzosini bot tokeni bilan tekshiradi.
- Narxlar mijoz tomondan keladi — shuning uchun operator buyurtmani telefon orqali tasdiqlaydi.

## Admin panel

Ochish: botga `/admin` yozing yoki `…/admin.html` manzilini oching. Parol bir marta so‘raladi va qurilmada saqlanadi.
Parol Cloudflare Worker'da `ADMIN_PASSWORD` maxfiy qiymati sifatida turadi (almashtirish: `npx wrangler secret put ADMIN_PASSWORD` — hamma qurilmalardan qayta kirish talab qilinadi).

- **Buyurtmalar:** tasdiqlash, bekor qilish, yo‘lga chiqdi/tayyor, bajarildi (mijozga Telegram'da xabar boradi).
- **Menyu:** taom qo‘shish/o‘chirish/tahrirlash, 10 tagacha rasm, yashirish, Hit/Yangi belgilari.
- **Kategoriyalar:** qo‘shish, nomini o‘zgartirish, tartibi, o‘chirish.
- **Sozlamalar:** buyurtma qabul qilishni to‘xtatish, yetkazish narxi, minimal buyurtma, bildirishnomalar.

Ma'lumotlar Cloudflare KV (`DB`) da, rasmlar ham shu yerda (`/api/img/<id>`), brauzerda 1280px gacha siqiladi.
