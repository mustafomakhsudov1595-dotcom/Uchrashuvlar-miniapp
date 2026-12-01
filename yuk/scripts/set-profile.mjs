// Botning bio/tavsifini va (mumkin bo'lsa) profil rasmini o'rnatadi.  Ishlatish: BOT_TOKEN=... node scripts/set-profile.mjs [logo.jpg]
import fs from 'node:fs';
import { applyProfile, PROFILE } from '../server/profile.js';

const token = process.env.BOT_TOKEN;
if (!token) { console.error('BOT_TOKEN kerak'); process.exit(1); }
const api = (method, body) => fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());

for (const [name, ok] of await applyProfile(api)) console.log(ok ? '✓' : '✗', name);
console.log('Bio (uz):', PROFILE.uz.short);

const logo = process.argv[2];
if (logo && fs.existsSync(logo)) { // profil rasmi: Bot API'da bo'lsa o'rnatiladi, bo'lmasa BotFather orqali (/setuserpic)
  const fd = new FormData();
  fd.append('photo', JSON.stringify({ type: 'static', photo: 'attach://logo' }));
  fd.append('logo', new Blob([fs.readFileSync(logo)], { type: 'image/jpeg' }), 'logo.jpg');
  const r = await fetch(`https://api.telegram.org/bot${token}/setMyProfilePhoto`, { method: 'POST', body: fd }).then((x) => x.json());
  console.log(r.ok ? '✓ profil rasmi' : `✗ profil rasmi: ${r.description} (BotFather → /setuserpic orqali o'rnating)`);
}
