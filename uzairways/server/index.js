// Oddiy Node.js server: Cloudflare Worker kodini (src/index.js) o'zgartirmasdan ishga tushiradi.
// Ishga tushirish:  node --import ./server/register.mjs server/index.js
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../src/index.js';
import { createDB, createKV, createBucket, createAI, createAssets } from './shims.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = process.env.DATA_DIR || join(root, 'data');
const PORT = Number(process.env.PORT || 8080);
const TRUST_PROXY = process.env.TRUST_PROXY !== '0'; // Caddy/nginx orqasida — X-Forwarded-* ga ishonamiz

const env = {
  DB: createDB(join(DATA, 'db.sqlite')),
  STATIC: createKV(join(DATA, 'kv')),
  UPLOADS: createBucket(join(DATA, 'uploads')),
  ASSETS: createAssets(join(root, 'public')),
  AI: createAI({ url: process.env.AI_API_URL, key: process.env.AI_API_KEY, model: process.env.AI_MODEL }),
  SESSION_SECRET: process.env.SESSION_SECRET,
  SETUP_TOKEN: process.env.SETUP_TOKEN,
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
};
if (!env.SESSION_SECRET) { console.error('SESSION_SECRET o‘rnatilmagan (.env faylida uzun tasodifiy qator bering).'); process.exit(1); }

const ctxFor = () => { const p = []; return { waitUntil: (x) => p.push(Promise.resolve(x).catch((e) => console.error('waitUntil', e?.message))), passThroughOnException() {}, _p: p }; };

const server = createServer(async (req, res) => {
  try {
    const ip = (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '';
    const proto = (TRUST_PROXY && req.headers['x-forwarded-proto']) || 'http';
    const host = (TRUST_PROXY && req.headers['x-forwarded-host']) || req.headers.host || 'localhost';
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (v !== undefined && !['cf-connecting-ip', 'x-forwarded-for'].includes(k)) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    if (!(process.env.ALLOW_CF_IP === '1' && req.headers['cf-connecting-ip'])) headers.set('cf-connecting-ip', ip);
    else headers.set('cf-connecting-ip', String(req.headers['cf-connecting-ip']));
    const hasBody = !['GET', 'HEAD'].includes(req.method);
    const request = new Request(`${proto}://${host}${req.url}`, { method: req.method, headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: 'half' });
    const response = await worker.fetch(request, env, ctxFor());
    const out = {};
    response.headers.forEach((v, k) => { if (k !== 'set-cookie') out[k] = v; });
    const cookies = response.headers.getSetCookie?.() ?? [];
    if (cookies.length) out['set-cookie'] = cookies;
    res.writeHead(response.status, out);
    if (!response.body || req.method === 'HEAD') return res.end();
    Readable.fromWeb(response.body).pipe(res);
  } catch (e) {
    console.error('server', e);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Internal error');
  }
});
server.listen(PORT, '0.0.0.0', () => console.log(`Server tayyor: http://0.0.0.0:${PORT}  (ma'lumotlar: ${DATA})`));

// Cron o'rniga: har 6 soatda narx kuzatuvlari, 00:00 UTC da zaxira (Worker `scheduled` bilan bir xil)
const tick = () => { const c = ctxFor(); worker.scheduled({}, env, c).then(() => Promise.all(c._p)).catch((e) => console.error('cron', e?.message)); };
setTimeout(() => { tick(); setInterval(tick, 6 * 3600 * 1000); }, 60 * 1000);
