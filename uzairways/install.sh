#!/usr/bin/env bash
# Rossiyadagi (yoki istalgan) Ubuntu/Debian serverga saytni o'rnatadi. Domen shart emas: IP manzil orqali http bilan ochiladi.
# Ishga tushirish (server ichida, root bilan):
#   curl -fsSL https://raw.githubusercontent.com/mustafomakhsudov1595-dotcom/Uchrashuvlar-miniapp/claude/zip-file-size-issue-ng06yp/uzairways/install.sh | bash
# Domen bo'lsa:  DOMAIN=sizning-domen.ru bash install.sh   (HTTPS avtomatik)
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "root bilan ishga tushiring (sudo -i)"; exit 1; }
BRANCH="${BRANCH:-claude/zip-file-size-issue-ng06yp}"
DIR="${DIR:-/opt/uzairways}"
command -v docker >/dev/null 2>&1 || curl -fsSL https://get.docker.com | sh
command -v git >/dev/null 2>&1 || (apt-get update -y && apt-get install -y git)
if [ -d "$DIR/.git" ]; then git -C "$DIR" fetch origin "$BRANCH" && git -C "$DIR" checkout "$BRANCH" && git -C "$DIR" reset --hard "origin/$BRANCH"
else git clone --branch "$BRANCH" https://github.com/mustafomakhsudov1595-dotcom/Uchrashuvlar-miniapp.git "$DIR"; fi
cd "$DIR/uzairways"
if [ ! -f .env ]; then
  SECRET=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')
  CODE=$(head -c 6 /dev/urandom | od -An -tx1 | tr -d ' \n')
  printf 'DOMAIN=%s\nSESSION_SECRET=%s\nSETUP_TOKEN=%s\n' "${DOMAIN:-:80}" "$SECRET" "$CODE" > .env
fi
docker compose up -d --build
IP=$(curl -fsS https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')
D=$(grep '^DOMAIN=' .env | cut -d= -f2)
if [ "$D" = ":80" ]; then URL="http://$IP"; else URL="https://$D"; fi
echo; echo "=============================================="
echo " Sayt:   $URL"
echo " Admin:  $URL/admin"
echo " Setup:  $URL/setup   (kod: $(grep '^SETUP_TOKEN=' .env | cut -d= -f2))"
echo "=============================================="
