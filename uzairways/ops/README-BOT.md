# DIQQAT: Telegram bot kodi git'da yo'q

`@UzAirways_Tickets_bot` (AI sotuvchi, /tg/hook, /tgadmin, sayt chati) Cloudflare'dagi `uzairways`
workeriga boshqa sessiyada to'g'ridan-to'g'ri joylangan va manbasi bu repoda mavjud emas.
`npx wrangler deploy` shu botni **o'chirib yuboradi**. Saytni yangilashdan oldin workerning
joriy kodini zaxiraga oling (Cloudflare API: GET /workers/scripts/uzairways/content/v2).

`bot-patch-20261211.py` — 2026-12-11 da jonli kodga qo'llangan tuzatish (imlo xatolarini tushunish,
yangi shaharlar: Минеральные Воды va boshqalar, rad qilish qoidasini yumshatish).
