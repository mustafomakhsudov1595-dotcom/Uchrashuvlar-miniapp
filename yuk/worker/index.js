import { DurableObject } from 'cloudflare:workers';
import { SCHEMA, migrate } from '../server/db.js';
import { createApp } from '../server/app.js';
import { createBot } from '../server/telegram.js';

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
    this.db = doDb(ctx.storage.sql);
    ctx.blockConcurrencyWhile(async () => { this.db.exec(SCHEMA); migrate(this.db); });
    this.bot = createBot(env.BOT_TOKEN, env.WEBAPP_URL, this.db);
    this.app = createApp({
      db: this.db, botToken: env.BOT_TOKEN, devAuth: false, botUsername: env.BOT_USERNAME || '', supportUrl: env.SUPPORT_URL || '',
      adminTgIds: String(env.ADMIN_TG_IDS || '').split(',').map(Number).filter(Boolean),
      notify: (chatId, text, markup) => { ctx.waitUntil(this.bot.notify(chatId, text, markup)); },
    });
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
    return this.app.handle(request);
  }
}

export default {
  fetch(request, env) {
    // /api va /telegram — Durable Object'ga; qolgan hammasi (sayt) Assets orqali beriladi
    return env.CORE.get(env.CORE.idFromName('main')).fetch(request);
  },
};
