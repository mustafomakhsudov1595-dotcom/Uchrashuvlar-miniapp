import fs from 'node:fs';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { createBot } from './telegram.js';

// .env faylini o'qish (qo'shimcha kutubxonasiz)
if (fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
const { BOT_TOKEN, WEBAPP_URL, PORT = 3000, DEV_AUTH } = process.env;
if (!BOT_TOKEN && DEV_AUTH !== '1') { console.error('BOT_TOKEN .env faylida yo‘q'); process.exit(1); }

const bot = BOT_TOKEN ? createBot(BOT_TOKEN, WEBAPP_URL) : null;
const app = createApp({
  db: openDb(), botToken: BOT_TOKEN, devAuth: DEV_AUTH === '1',
  notify: bot ? bot.notify : undefined,
});
app.listen(PORT, () => console.log(`Server: http://localhost:${PORT}`));
bot?.start();
