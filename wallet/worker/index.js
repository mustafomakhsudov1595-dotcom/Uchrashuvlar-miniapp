// Impro Wallet — Cloudflare Worker: Mini App fayllari + API + Telegram webhook + eslatmalar.
// Har bir foydalanuvchining ma'lumoti `w/<tg_id>` kalitida (birinchi botning KV bazasida). Yozishlar foydalanuvchining Vault
// Durable Object'i orqali ketma-ket bajariladi — ikki so'rov bir-birining ma'lumotini ustidan yozib yubormaydi.
import * as M from './model.js';
import { handle } from './api.js';
import { handleUpdate, sendReminders, errText, tg } from './bot.js';
import { nextAlarm, pruneNotified } from './remind.js';

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const J = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-init-data,x-dev-uid', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'access-control-max-age': '86400' };
const withCors = (r) => { const x = new Response(r.body, r); for (const [k, v] of Object.entries(CORS)) x.headers.set(k, v); return x; };
const safeEq = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
async function hmac(key, data) { const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return crypto.subtle.sign('HMAC', k, enc.encode(data)); }

// Telegram Mini App initData imzosini serverda tekshirish — foydalanuvchi shaxsi mijozdan hech qachon ishonib olinmaydi.
export async function verifyInitData(token, initData, maxAgeSec = 3 * 86400) {
  if (!initData || !token) return null;
  const p = new URLSearchParams(initData), hash = p.get('hash'); if (!hash) return null; p.delete('hash');
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const sig = hex(await hmac(await hmac('WebAppData', token), check));
  if (!safeEq(sig, hash)) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > maxAgeSec) return null;
  try { const u = JSON.parse(p.get('user')); return u && u.id ? u : null; } catch { return null; }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Vault {
  constructor(state, env) { this.state = state; this.env = env; this.doc = null; this.q = Promise.resolve(); }
  run(fn) { const p = this.q.then(fn, fn); this.q = p.catch(() => {}); return p; }
  async load(uid) {
    if (this.doc) return this.doc;
    const key = `w/${uid}`, stored = (await this.state.storage.get('rev')) || 0;
    let doc = null;
    for (let i = 0; i < 4; i++) { // KV ba'zan eski nusxani qaytaradi — o'zimiz yozgan versiyadan eski bo'lsa, kutamiz (hech qachon ustidan yozmaymiz)
      doc = await this.env.KV.get(key, { type: 'json' });
      if (!doc ? stored === 0 : (doc.rev || 0) >= stored) break;
      doc = null; await sleep(300 * (i + 1));
    }
    if (!doc && stored > 0) throw new Error('kv-stale');
    this.doc = doc ? M.normalize(doc) : M.blank(uid);
    await this.state.storage.put('uid', String(uid));
    return this.doc;
  }
  async save() {
    const d = this.doc; d.rev = (d.rev || 0) + 1;
    try { await this.env.KV.put(`w/${d.uid}`, JSON.stringify(d)); await this.state.storage.put('rev', d.rev); } catch (e) { this.doc = null; throw e; }
    await this.ensureAlarm();
  }
  async ensureAlarm() {
    const d = this.doc; if (!d || !d.accounts.length || !d.settings.notif.on) return;
    if (!(await this.state.storage.getAlarm())) await this.state.storage.setAlarm(nextAlarm(d));
  }
  fetch(req) { return this.run(async () => { const b = await req.json(); return b.kind === 'tg' ? this.onTelegram(b) : this.onApi(b); }); }

  async onApi(b) {
    try {
      const doc = await this.load(b.uid);
      const ctx = { doc, now: Date.now(), env: { ...this.env, LEGACY_KV: this.env.KV }, uid: b.uid, user: b.user };
      const r = await handle(ctx, b);
      if (r.write) await this.save();
      return J(r.data, r.status || 200);
    } catch (e) {
      this.doc = null; // yarim o'zgargan holatni tashlab, bazadan qayta o'qiymiz
      if (e instanceof M.UserError) { let msg = errText(e); return J({ error: msg, key: e.message }, 400); }
      console.error('api', e && e.stack || e);
      return J({ error: e && e.message === 'kv-stale' ? 'Server band. Bir necha soniyadan keyin qayta urinib ko‘ring.' : 'Ma’lumotni saqlashda xatolik yuz berdi. Ma’lumotlaringiz yo‘qolmagan.', key: 'err.server' }, e && e.message === 'kv-stale' ? 503 : 500);
    }
  }
  async onTelegram(b) {
    try {
      const last = (await this.state.storage.get('lastUpdate')) || 0; if (b.update.update_id && b.update.update_id <= last) return J({ ok: true, dup: true });
      await this.state.storage.put('lastUpdate', b.update.update_id || 0);
      const doc = await this.load(b.uid), st = this.state.storage;
      const ctx = { env: this.env, doc, uid: b.uid, now: Date.now(), appUrl: this.env.WEBAPP_URL || b.origin, sess: { get: () => st.get('sess'), set: (v) => (v ? st.put('sess', v) : st.delete('sess')) } };
      const dirty = await handleUpdate(ctx, b.update);
      if (dirty) await this.save(); else if (ctx.failed) this.doc = null;
      return J({ ok: true });
    } catch (e) { this.doc = null; console.error('tg', e && e.stack || e); return J({ ok: false }, 200); }
  }
  async alarm() {
    return this.run(async () => {
      try {
        const uid = await this.state.storage.get('uid'); if (!uid) return;
        const doc = await this.load(uid), ctx = { env: this.env, doc, uid, now: Date.now(), appUrl: this.env.WEBAPP_URL };
        if (doc.settings.notif.on) { const n = await sendReminders(ctx); pruneNotified(doc); if (n) await this.save(); }
        if (doc.settings.notif.on && doc.accounts.length) await this.state.storage.setAlarm(nextAlarm(doc));
      } catch (e) { this.doc = null; console.error('alarm', e && e.stack || e); await this.state.storage.setAlarm(Date.now() + 3600000); }
    });
  }
}

const vault = (env, uid) => env.VAULT.get(env.VAULT.idFromName(String(uid)));
const allowed = (env, id) => !env.ALLOWED_IDS || env.ALLOWED_IDS.split(',').map((x) => x.trim()).includes(String(id));

async function route(req, env, ctx, url) {
  const origin = url.origin;
  // Telegram webhook (maxfiy sarlavha bilan)
  if (url.pathname === '/api/tg') {
    if (req.method !== 'POST') return J({ error: 'x' }, 405);
    if (!env.WEBHOOK_SECRET || !safeEq(req.headers.get('x-telegram-bot-api-secret-token') || '', env.WEBHOOK_SECRET)) return J({ error: 'x' }, 403);
    const update = await req.json().catch(() => null); if (!update) return J({ ok: true });
    const from = (update.message || update.callback_query || {}).from;
    if (!from || from.is_bot) return J({ ok: true });
    if (!allowed(env, from.id)) { ctx.waitUntil(tg(env, 'sendMessage', { chat_id: from.id, text: 'Kechirasiz, bu bot hozircha yopiq.' })); return J({ ok: true }); }
    ctx.waitUntil(vault(env, from.id).fetch('https://vault/tg', { method: 'POST', body: JSON.stringify({ kind: 'tg', uid: String(from.id), update, origin }) }).catch((e) => console.error('vault', e)));
    return J({ ok: true });
  }
  // Mini App API
  let user = await verifyInitData(env.BOT_TOKEN, req.headers.get('x-init-data'));
  if (!user && env.ALLOW_DEV === '1' && req.headers.get('x-dev-uid')) user = { id: Number(req.headers.get('x-dev-uid')), first_name: 'Dev' };
  if (!user) return J({ error: 'Telegram orqali qayta oching.', key: 'err.auth' }, 401);
  if (!allowed(env, user.id)) return J({ error: 'Sizga ruxsat berilmagan.', key: 'err.closed' }, 403);
  const path = url.pathname.replace(/^\/api/, '');
  let body = {};
  if (req.method !== 'GET' && req.method !== 'DELETE') { const txt = await req.text(); if (txt.length > 100000) return J({ error: 'So‘rov juda katta.' }, 413); try { body = txt ? JSON.parse(txt) : {}; } catch { return J({ error: 'So‘rov noto‘g‘ri.' }, 400); } }
  return vault(env, user.id).fetch('https://vault/api', { method: 'POST', body: JSON.stringify({ kind: 'api', uid: String(user.id), user: { id: user.id, name: user.first_name }, method: req.method, path, query: Object.fromEntries(url.searchParams), body, origin }) });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    try { return withCors(await route(req, env, ctx, url)); } catch (e) { console.error(e); return withCors(J({ error: 'Ma’lumotni saqlashda xatolik yuz berdi. Ma’lumotlaringiz yo‘qolmagan.', key: 'err.server' }, 500)); }
  },
};
