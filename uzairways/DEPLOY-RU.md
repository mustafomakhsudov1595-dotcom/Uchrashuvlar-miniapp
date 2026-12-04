# Saytni Rossiyadagi serverga joylash (Rossiya + butun dunyoda ochiladi)

Bu sayt endi Cloudflare'siz ham ishlaydi: oddiy serverda (VPS) Node.js + SQLite bilan. Server Rossiyada
bo'lsa, Rossiya mijozlari ham, boshqa davlatlar ham saytni ochadi.

## Tez yo'l (domensiz, vaqtinchalik ko'rsatish uchun)
Serverga root bilan kirib, bitta buyruq:
```bash
curl -fsSL https://raw.githubusercontent.com/mustafomakhsudov1595-dotcom/Uchrashuvlar-miniapp/claude/zip-file-size-issue-ng06yp/uzairways/install.sh | bash
```
Oxirida sayt manzili (`http://SERVER-IP`), admin manzili va `/setup` kodi chiqadi. Domen bo'lsa: `DOMAIN=sizning-domen.ru` ni buyruq oldiga qo'shing, HTTPS avtomatik bo'ladi.

## 1. Server tanlang
Rossiyadagi har qanday VPS yetadi (Selectel, Timeweb Cloud, Yandex Cloud, Beget, Reg.ru...):
- Ubuntu 22.04/24.04, **1 CPU, 1–2 GB RAM, 10+ GB disk** (oyiga ~300–600 ₽)
- Ochiq portlar: **80 va 443**
- Server IP manzilini yozib oling.

## 2. Domen
Domen A-yozuvini (DNS) **server IP manzili**ga qarating (`@` va `www`).
Domen Cloudflare'da bo'lsa, proksi **o'chirilgan** bo'lsin (kulrang bulut, "DNS only"), aks holda Rossiyada yana to'siq bo'lishi mumkin.

## 3. Serverga o'rnatish (bir marta)
```bash
# Docker o'rnatish
curl -fsSL https://get.docker.com | sh

# Kodni olish
git clone https://github.com/mustafomakhsudov1595-dotcom/uchrashuvlar-miniapp.git
cd uchrashuvlar-miniapp
git checkout claude/zip-file-size-issue-ng06yp
cd uzairways

# Sozlash
cp .env.example .env
nano .env        # DOMAIN, SESSION_SECRET (openssl rand -hex 32), SETUP_TOKEN ni to'ldiring

# Ishga tushirish (HTTPS sertifikat avtomatik olinadi)
docker compose up -d --build
```
Birinchi marta 1–2 daqiqa kutiladi. Keyin `https://sizning-domen.ru` ochiladi.

## 4. Administrator yaratish
`https://sizning-domen.ru/setup` ni oching, `.env` dagi `SETUP_TOKEN` kodini va o'zingizning email/parolingizni kiriting.
Admin panel: `https://sizning-domen.ru/admin`.

## Yangilash
```bash
cd uchrashuvlar-miniapp && git pull && cd uzairways && docker compose up -d --build
```

## Ma'lumotlar va zaxira
Barcha ma'lumotlar (baza, yuklangan rasmlar, zaxira nusxalar) Docker `appdata` volume'ida saqlanadi.
Admin panelda "Zaxira nusxa" bo'limidan JSON yuklab olish mumkin; server har kuni o'zi ham zaxira oladi.
Docker volume'ni serverning snapshot/backup xizmati bilan ham saqlab qo'ying.

## Nima farq qiladi (Cloudflare versiyasiga nisbatan)
- Rasm yaratish (AI, FLUX) bu serverda **yo'q**. Rasmlarni admin panelda qo'lda yuklaysiz.
- Avto-tarjima: `.env` da `AI_API_URL`, `AI_API_KEY`, `AI_MODEL` (OpenAI-mos API) berilsa ishlaydi, bo'sh bo'lsa tarjima tugmalari yashirin va bo'sh tillar uchun ruscha ko'rsatiladi.
- Cloudflare'dagi `workers.dev` sayti eski ma'lumot bilan qoladi; yangi kontent faqat shu serverda yuritiladi.

## Tekshirish
```bash
docker compose ps            # ikkala konteyner "running"
docker compose logs -f app   # xatolar bo'lsa shu yerda
```
