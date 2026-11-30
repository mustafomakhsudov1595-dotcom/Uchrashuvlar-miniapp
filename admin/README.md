# Yardim — Admin panel

Alohida ilova: statistika, buyurtmalar (holatni o'zgartirish), mahsulotlar (qo'shish / tahrirlash / yashirish / o'chirish, rasm yuklash), kategoriyalar, sozlamalar.

- Manzil: https://yardim-admin.uchrashuvlar-mini-app.workers.dev
- Parol serverda (`ADMIN_PASSWORD` secret) saqlanadi, kodda yo'q: `cd bot && npx wrangler secret put ADMIN_PASSWORD`
- API va baza: `bot/` (Cloudflare Worker + Durable Object SQLite)
- Telegramda yangi buyurtma xabari: botga `/admin <parol>` yozing.

```bash
npm install && npm run dev      # http://localhost:5176
npm run build && npx wrangler deploy
```
