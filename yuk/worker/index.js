// build: 1796449027 (sirlar o'zgarganda nusxani yangilash uchun)
import { DurableObject } from 'cloudflare:workers';
import { SCHEMA, migrate, dedupeGroupListings, runOnce } from '../server/db.js';
import { createApp } from '../server/app.js';
import { createBot } from '../server/telegram.js';
import { makeAiParser, makeAiQuery } from '../server/ai.js';
import { createRunner } from '../server/aibudget.js';
import { runAgent } from '../server/agent.js';
import { renormalize, reparseSuspect, canonicalizeCities } from '../server/parser.js';

// node:sqlite o'rniga Durable Object ichidagi SQLite (bir xil sinxron interfeys)
function doDb(sql) {
  return {
    exec: (q) => { sql.exec(q); },
    prepare: (q) => ({
      get: (...a) => sql.exec(q, ...a).toArray()[0],
      all: (...a) => sql.exec(q, ...a).toArray(),
      run: (...a) => { const cur = sql.exec(q, ...a); cur.toArray(); return { changes: cur.rowsWritten, lastInsertRowid: sql.exec('SELECT last_insert_rowid() AS id').one().id }; },
    }),
  };
}

export class Core extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.seen = []; // so'nggi guruh xabarlari va qarori (faqat xotirada; DIAG_KEY bilan ko'riladi)
    this.db = doDb(ctx.storage.sql);
    ctx.blockConcurrencyWhile(async () => {
      this.db.exec(SCHEMA);
      // Ishga tushishda biror eski tuzatish xato bersa ham bot ishlayveradi (xato jurnalga yoziladi)
      const safe = (name, fn) => { try { fn(); } catch (e) { console.error('startup', name, String(e).slice(0, 200)); } };
      safe('migrate', () => migrate(this.db));
      // Faqat bir marta (versiya o'zgarganda qayta): ular butun e'lonlar jadvalini o'qiydi
      safe('renormalize', () => runOnce(this.db, 'fix_renormalize_v6', () => renormalize(this.db)));
      safe('reparse', () => runOnce(this.db, 'fix_reparse_v7', () => console.log('reparse', JSON.stringify(reparseSuspect(this.db)))));
      safe('canon', () => runOnce(this.db, 'fix_canon_v7', () => console.log('canon', canonicalizeCities(this.db))));
      safe('dedupe', () => runOnce(this.db, 'fix_dedupe_v6', () => dedupeGroupListings(this.db)));
    });
    const defer = (p) => ctx.waitUntil(p);
    // Workers AI (bepul kunlik limit ichida): agent, guruh xabarlarini o'qish va qidiruv tushunish — hammasi bitta byudjet nazoratidan o'tadi
    this.runner = env.AI ? createRunner({ ai: env.AI, db: this.db, daily: Number(env.AI_DAILY_NEURONS) || 10000 }) : null;
    const ai = this.runner ? makeAiParser(this.runner.run) : undefined;
    const agent = this.runner ? (a) => runAgent({ db: this.db, run: this.runner.run, ...a }) : undefined;
    this.bot = createBot(env.BOT_TOKEN, env.WEBAPP_URL, this.db, { ai, aiQuery: this.runner ? makeAiQuery(this.runner.run) : undefined, agent, botUsername: env.BOT_USERNAME, defer, adminClaim: env.ADMIN_PASSWORD || env.ADMIN_CLAIM_CODE, requiredChat: env.REQUIRED_CHAT || '', onOnboarded: (uid) => this.app?.rewardReferrer?.(uid), freeAccess: env.FREE_ACCESS === '1', supportUrl: env.SUPPORT_URL || '', supportPhone: env.SUPPORT_PHONE || '', adminIds: String(env.ADMIN_TG_IDS || '').split(',').map(Number).filter(Boolean), onSkip: (chat, text, why) => { this.seen.push({ at: new Date().toISOString(), chat, why, text: String(text).slice(0, 220) }); if (this.seen.length > 40) this.seen.shift(); } });
    this.app = createApp({
      db: this.db, botToken: env.BOT_TOKEN, devAuth: false, defer, botUsername: env.BOT_USERNAME || '', supportUrl: env.SUPPORT_URL || '', supportPhone: env.SUPPORT_PHONE || '', isMember: env.REQUIRED_CHAT ? (id) => this.bot.isMember(id) : null, joinLink: env.REQUIRED_CHAT ? `https://t.me/${env.REQUIRED_CHAT.split(',')[0].trim().replace(/^@/, '')}` : '', joinLinks: String(env.REQUIRED_CHAT || '').split(',').map((x) => x.trim()).filter(Boolean).map((c) => `https://t.me/${c.replace(/^@/, '')}`), freeAccess: env.FREE_ACCESS === '1', adminPassword: env.ADMIN_PASSWORD || env.ADMIN_CLAIM_CODE || '',
      adminTgIds: String(env.ADMIN_TG_IDS || '').split(',').map(Number).filter(Boolean),
      notify: (chatId, text, markup) => { ctx.waitUntil(this.bot.notify(chatId, text, markup)); },
      sendDocument: (chatId, name, text) => { ctx.waitUntil(this.bot.sendDocument(chatId, name, text)); },
      reingest: (id) => this.bot.reingest(id),
    });
  }

  // Davriy xizmat (har 30 daqiqada): eski ma'lumotni tozalash, webhook'ni tekshirish/tiklash, muammo bo'lsa adminlarga xabar
  async maintenance() {
    const out = {};
    const db = this.db;
    try {
      // eskirgan guruh e'lonlari yopiladi; 30 kundan eski yopiqlari va eski jurnal/hisoblagichlar o'chadi (baza hajmi o'smasin)
      db.prepare("UPDATE listings SET status = 'closed' WHERE source = 'group' AND status = 'active' AND created_at < datetime('now', '-4 days')").run();
      db.prepare("DELETE FROM listings WHERE status = 'closed' AND source = 'group' AND created_at < datetime('now', '-30 days')").run();
      db.prepare("DELETE FROM listing_events WHERE at < datetime('now', '-60 days')").run();
      db.prepare("DELETE FROM ai_budget WHERE day < date('now', '-7 days')").run();
      db.prepare("DELETE FROM ai_usage WHERE day < date('now', '-7 days')").run();
      db.prepare("DELETE FROM bot_state WHERE at < datetime('now', '-2 days')").run();
      out.cleanup = 'ok';
    } catch (e) { out.cleanup = String(e).slice(0, 120); }
    // Webhook yo'qolgan yoki xato bersa qayta o'rnatamiz
    try {
      const base = `https://api.telegram.org/bot${this.env.BOT_TOKEN}`;
      const info = await (await fetch(`${base}/getWebhookInfo`, { signal: AbortSignal.timeout(10000) })).json();
      const want = `${this.env.WEBAPP_URL}/telegram/webhook`;
      out.webhook = info.result?.url === want ? 'ok' : 'tiklandi';
      if (info.ok && info.result?.url !== want) {
        await fetch(`${base}/setWebhook`, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(10000),
          body: JSON.stringify({ url: want, secret_token: this.env.WEBHOOK_SECRET, allowed_updates: ['message', 'edited_message', 'my_chat_member', 'callback_query'] }) });
      }
      out.pending = info.result?.pending_update_count ?? null;
      out.lastError = info.result?.last_error_message || null;
      // Telegram xabar yetkaza olmayotgan bo'lsa (kamida 5 ta kutayotgan + xato) adminlarga bir soatda bir marta xabar
      if (out.lastError && (info.result?.pending_update_count || 0) >= 5) {
        const last = Number(db.prepare("SELECT value FROM settings WHERE key = 'alert_at'").get()?.value || 0);
        if (Date.now() - last > 3600000) {
          db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('alert_at', ?)").run(String(Date.now()));
          for (const a of db.prepare('SELECT tg_id FROM users WHERE is_admin = 1 AND tg_id IS NOT NULL').all()) await this.bot.notify(a.tg_id, `⚠️ Botda muammo: Telegram xabar yetkaza olmayapti.\n${String(out.lastError).slice(0, 200)}`);
        }
      }
    } catch (e) { out.webhook = `xato: ${String(e).slice(0, 100)}`; }
    return out;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/telegram/webhook') {
      if (request.method !== 'POST' || request.headers.get('x-telegram-bot-api-secret-token') !== this.env.WEBHOOK_SECRET)
        return new Response('forbidden', { status: 403 });
      const update = await request.json().catch(() => null);
      if (update) this.ctx.waitUntil(this.bot.handleUpdate(update).catch(console.error));
      return new Response('ok');
    }
    if (url.pathname.startsWith('/diag/') && this.env.DIAG_KEY && request.headers.get('x-diag-key') === this.env.DIAG_KEY) return this.diag(url, request);
    return this.app.handle(request);
  }

  // Vaqtinchalik tekshiruv yo'li: guruhlar holati va tahlil natijasi. DIAG_KEY sirri o'chirilsa ishlamaydi.
  async diag(url, request) {
    const rows = (sql, ...a) => this.db.prepare(sql).all(...a);
    // Bir martalik ma'lumot ko'chirish (eski hisobdan yangisiga): faqat ro'yxatdagi jadvallar; o'qish /diag/dump, yozish /diag/load. DIAG_KEY bilan; ish tugagach sir o'chiriladi
    const MOVE = ['users', 'vehicles', 'listings', 'favorites', 'messages', 'subscriptions', 'receipts', 'groups', 'saved_filters', 'listing_events', 'settings', 'places'];
    if (url.pathname === '/diag/dump') {
      const t = url.searchParams.get('table');
      if (!MOVE.includes(t)) return Response.json({ error: 'jadval ruxsat etilmagan' }, { status: 400 });
      const after = Number(url.searchParams.get('after')) || 0, limit = Math.min(Number(url.searchParams.get('limit')) || 200, 500);
      return Response.json({ rows: rows(`SELECT rowid AS _r, * FROM ${t} WHERE rowid > ? ORDER BY rowid LIMIT ${limit}`, after), cols: rows(`PRAGMA table_info(${t})`).map((c) => c.name), fks: rows(`PRAGMA foreign_key_list(${t})`).map((f) => ({ from: f.from, table: f.table })) });
    }
    if (url.pathname === '/diag/load' && request.method === 'POST') {
      const { table: t, rows: data } = await request.json();
      if (!MOVE.includes(t) || !Array.isArray(data)) return Response.json({ error: 'jadval ruxsat etilmagan' }, { status: 400 });
      const cols = new Set(rows(`PRAGMA table_info(${t})`).map((c) => c.name));
      let n = 0;
      for (const r of data) {
        const ks = Object.keys(r).filter((k) => cols.has(k));
        if (!ks.length) continue;
        const cur = this.db.prepare(`INSERT OR IGNORE INTO ${t} (${ks.join(',')}) VALUES (${ks.map(() => '?').join(',')})`).run(...ks.map((k) => r[k]));
        n += cur.changes || 0;
      }
      return Response.json({ ok: true, inserted: n });
    }
    if (url.pathname === '/diag/fill-user' && request.method === 'POST') { // mavjud foydalanuvchining bo'sh maydonlarini to'ldiradi
      const { id, fields } = await request.json();
      const OK = ['phone', 'email', 'password_hash', 'name', 'surname', 'role', 'inn', 'org', 'onboarded', 'is_admin', 'referral_code'];
      for (const k of Object.keys(fields || {}).filter((x) => OK.includes(x))) this.db.prepare(k === 'onboarded' || k === 'is_admin' ? `UPDATE users SET ${k} = MAX(${k}, ?) WHERE id = ?` : `UPDATE users SET ${k} = COALESCE(${k}, ?) WHERE id = ?`).run(fields[k], id);
      return Response.json({ ok: true });
    }
    if (url.pathname === '/diag/state') {
      return Response.json({
        groups: rows('SELECT chat_id, title, owner_id, ingest, autopost, created_at FROM groups'),
        users: rows('SELECT COUNT(*) AS n FROM users')[0].n,
        listings: rows("SELECT source, kind, COUNT(*) AS n, SUM(distance_km IS NOT NULL) AS with_distance FROM listings GROUP BY source, kind"),
        recent: rows("SELECT id, kind, from_city, from_country, to_city, to_country, weight, truck_type, distance_km, distance_src, distance_try, source_title, author, created_at FROM listings ORDER BY id DESC LIMIT 10"),
        has_ai: !!this.env.AI,
        log_stats: rows('SELECT reason, COUNT(*) AS n FROM ingest_log GROUP BY reason ORDER BY n DESC'),
        log_skipped: rows("SELECT at, title, reason, substr(text, 1, 90) AS text FROM ingest_log WHERE saved = 0 ORDER BY id DESC LIMIT 12"),
        by_group: rows("SELECT source_title, COUNT(*) AS n, SUM(status = 'active') AS active FROM listings WHERE source = 'group' GROUP BY source_title"),
        seen: this.seen,
      });
    }
    if (url.pathname === '/diag/parse' && request.method === 'POST') { // yozilmaydi: faqat tahlil natijasini ko'rsatadi
      const { text, ai: wantAi = true } = await request.json();
      const { parseMessage, looksLikeListing } = await import('../server/parser.js');
      const rule = parseMessage(text);
      const ai = wantAi && this.runner ? await makeAiParser(this.runner.run)(text) : [];
      return Response.json({ rule, ai, looks: looksLikeListing(text) });
    }
    if (url.pathname === '/diag/stt' && request.method === 'POST') { // nutqni matnga aylantirish (video ovozi uchun)
      const { audio, language } = await request.json();
      try { const out = await this.env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio, task: 'transcribe', ...(language && { language }) }); return Response.json({ ok: true, out }); }
      catch (e) { return Response.json({ ok: false, error: String(e).slice(0, 300) }); }
    }
    if (url.pathname === '/diag/budget') return Response.json(this.runner?.status() ?? null);
    if (url.pathname === '/diag/agent' && request.method === 'POST') { // AI agentni Telegramsiz sinash
      const { text, tg_id = 1 } = await request.json();
      const user = this.db.prepare('SELECT * FROM users WHERE tg_id = ?').get(tg_id) || null;
      try {
        const r = await runAgent({ db: this.db, run: this.runner.run, tgId: tg_id, user, lang: 'uz', text });
        return Response.json({ reply: r.reply, search: r.search ? { count: r.search.items.length, mode: r.search.mode } : null, draft: r.draft || null, budget: this.runner.status() });
      } catch (e) { return Response.json({ error: String(e), code: e.code }); }
    }
    if (url.pathname === '/diag/query' && request.method === 'POST') {
      const { text } = await request.json();
      const { parseQuery, searchListings } = await import('../server/search.js');
      const rule = parseQuery(text);
      const ai = this.env.AI ? await makeAiQuery((m, i) => this.env.AI.run(m, i))(text) : null;
      const res = searchListings(this.db, rule);
      return Response.json({ rule: { from: rule.from?.name, to: rule.to?.name, any: rule.any?.name, found: rule.found, rest: rule.rest }, ai, results: res.items.length, mode: res.mode });
    }
    if (url.pathname === '/diag/distance' && request.method === 'POST') {
      const { from, to } = await request.json();
      const { geocode, roadKm } = await import('../server/geo.js');
      const [a, b] = [await geocode(this.db, from, ''), await geocode(this.db, to, '')];
      return Response.json({ a, b, route: a && b ? await roadKm(a, b) : null });
    }
    if (url.pathname === '/diag/fetch' && request.method === 'POST') {
      const { url: target } = await request.json();
      if (!/^https:\/\/(router\.project-osrm\.org|routing\.openstreetmap\.de|geocoding-api\.open-meteo\.com)\//.test(target)) return new Response('bad url', { status: 400 });
      const r = await fetch(target, { headers: { 'user-agent': 'YukLine-logistics/1.0 (freight listings; distance calc)' } }).catch((e) => ({ status: 0, text: async () => String(e) }));
      return Response.json({ status: r.status, body: (await r.text()).slice(0, 400) });
    }
    return new Response('not found', { status: 404 });
  }
}

export default {
  // Cron: har 30 daqiqada davriy xizmat (wrangler.toml [triggers])
  async scheduled(event, env, ctx) {
    ctx.waitUntil(env.CORE.get(env.CORE.idFromName('main')).maintenance().then((r) => console.log('maintenance', JSON.stringify(r))).catch((e) => console.error('maintenance xato', String(e).slice(0, 200))));
  },
  async fetch(request, env) {
    // /api va /telegram — Durable Object'ga; qolgan hammasi (sayt) Assets orqali beriladi
    try {
      return await env.CORE.get(env.CORE.idFromName('main')).fetch(request);
    } catch (e) {
      // Baza vaqtincha ishlamasa (masalan, bepul kunlik limit tugagan): Telegram so'rovni qayta-qayta yubormasin, ilova esa tushunarli xabar ko'rsin
      console.error('Core xatosi:', String(e).slice(0, 200));
      if (new URL(request.url).pathname.startsWith('/telegram/')) return new Response('ok');
      return Response.json({ error: "Server vaqtincha band (kunlik limit). Birozdan keyin qayta urinib ko'ring" }, { status: 503 });
    }
  },
};
