import fs from 'node:fs';
import { openDb } from './db-node.js';
import { createApp } from './app.js';
import { createBot } from './telegram.js';
import { renormalize } from './parser.js';

// .env faylini o'qish (qo'shimcha kutubxonasiz)
if (fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
const { BOT_TOKEN, WEBAPP_URL, PORT = 3000, DEV_AUTH, ADMIN_TG_IDS = '', BOT_USERNAME = '', SUPPORT_URL = '', SUPPORT_PHONE = '' } = process.env;
if (!BOT_TOKEN && DEV_AUTH !== '1') { console.error('BOT_TOKEN .env faylida yo‘q'); process.exit(1); }

const db = openDb();
renormalize(db);
const bot = BOT_TOKEN ? createBot(BOT_TOKEN, WEBAPP_URL, db, { adminClaim: process.env.ADMIN_PASSWORD || process.env.ADMIN_CLAIM_CODE, onOnboarded: (uid) => app?.rewardReferrer?.(uid), freeAccess: process.env.FREE_ACCESS === '1', supportUrl: SUPPORT_URL, supportPhone: SUPPORT_PHONE, adminIds: ADMIN_TG_IDS.split(',').map(Number).filter(Boolean) }) : null;
const app = createApp({
  db, botToken: BOT_TOKEN, devAuth: DEV_AUTH === '1',
  botUsername: BOT_USERNAME, supportUrl: SUPPORT_URL, supportPhone: SUPPORT_PHONE, freeAccess: process.env.FREE_ACCESS === '1', adminPassword: process.env.ADMIN_PASSWORD || process.env.ADMIN_CLAIM_CODE || '',
  adminTgIds: ADMIN_TG_IDS.split(',').map(Number).filter(Boolean),
  notify: bot ? bot.notify : undefined, sendDocument: bot ? bot.sendDocument : undefined, reingest: bot ? bot.reingest : undefined,
});
app.listen(PORT, () => console.log(`Server: http://localhost:${PORT}`));
bot?.start();
