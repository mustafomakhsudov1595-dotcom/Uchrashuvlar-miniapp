// Ma'lumotlar bazasi qatlami.
//
// Kod `env.DB.prepare(sql).bind(...).first() / .all() / .run()` va `env.DB.batch([...])` (D1 API) bilan yozilgan.
//  - Agar `env.DB` (Cloudflare D1) bog'langan bo'lsa — to'g'ridan-to'g'ri shu ishlatiladi.
//  - Aks holda `env.DBDO` (SQLite asosidagi Durable Object) orqali xuddi shu API taqlid qilinadi.
//    Bu D1 yoki R2 ruxsati bo'lmagan akkauntlarda ham ishlaydi; jadvallar birinchi so'rovda o'zi yaratiladi
//    va boshlang'ich kontent (seed) yuklanadi.
import { DurableObject } from 'cloudflare:workers';
import { SCHEMA, SEED, PATCHES } from '../generated/sql.js';

export class Database extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => this.init());
  }

  init() {
    const sql = this.ctx.storage.sql;
    const fresh = sql.exec("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'settings'").toArray().length === 0;
    this.ctx.storage.transactionSync(() => {
      if (fresh) {
        for (const stmt of SCHEMA) sql.exec(stmt);
        for (const stmt of SEED) sql.exec(stmt);
      }
      // keyingi o'zgarishlar (yangi ustunlar, tarjimalar): bir marta qo'llanadi
      for (const patch of PATCHES) {
        if (sql.exec(patch.check).toArray().length === 0) for (const stmt of patch.stmts) sql.exec(stmt);
      }
    });
  }

  run(statement, params = []) {
    const sql = this.ctx.storage.sql;
    const cur = sql.exec(statement, ...params.map((p) => (p === undefined ? null : p)));
    const rows = cur.toArray();
    let lastRowId = null;
    if (/^\s*insert/i.test(statement)) lastRowId = sql.exec('SELECT last_insert_rowid() AS id').one().id;
    return { rows, changes: cur.rowsWritten, lastRowId };
  }

  batch(statements) {
    return this.ctx.storage.transactionSync(() => statements.map((s) => this.run(s.sql, s.params)));
  }
}

class Stmt {
  constructor(stub, sql, params = []) {
    this.stub = stub;
    this.sql = sql;
    this.params = params;
  }
  bind(...params) {
    return new Stmt(this.stub, this.sql, params);
  }
  async all() {
    const r = await this.stub.run(this.sql, this.params);
    return { results: r.rows, success: true, meta: { changes: r.changes, last_row_id: r.lastRowId } };
  }
  async first(col) {
    const r = await this.stub.run(this.sql, this.params);
    const row = r.rows[0] ?? null;
    return col && row ? row[col] : row;
  }
  async run() {
    const r = await this.stub.run(this.sql, this.params);
    return { results: [], success: true, meta: { changes: r.changes, last_row_id: r.lastRowId } };
  }
}

// --- Cloudflare D1: jadvallar va boshlang'ich kontent birinchi so'rovda o'zi yaratiladi ---
let d1Ready = null;

async function ensureD1(db) {
  const has = await db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'settings'").first();
  if (!has) {
    await db.batch(SCHEMA.map((s) => db.prepare(s)));
    // 1-bo'lakda `settings` (PK id=1) bor: parallel ishga tushgan ikkinchi nusxa bu yerda xatoga uchrab, to'xtaydi (ikki marta yuklanmaydi)
    for (let i = 0; i < SEED.length; i += 30) await db.batch(SEED.slice(i, i + 30).map((s) => db.prepare(s)));
  }
  // keyingi o'zgarishlar (yangi ustunlar, tarjimalar): har biri bir marta qo'llanadi
  for (const patch of PATCHES) {
    if (await db.prepare(patch.check).first()) continue;
    for (let i = 0; i < patch.stmts.length; i += 30) await db.batch(patch.stmts.slice(i, i + 30).map((s) => db.prepare(s)));
  }
}

function lazyD1(db) {
  const ready = () => (d1Ready ??= ensureD1(db).catch(async (e) => {
    d1Ready = null;
    // boshqa nusxa allaqachon yaratgan bo'lishi mumkin
    const has = await db.prepare("SELECT 1 AS x FROM settings WHERE id = 1").first().catch(() => null);
    if (!has) throw e;
  }));
  const wrap = (st) => ({
    bind: (...p) => wrap(st.bind(...p)),
    all: async () => (await ready(), st.all()),
    first: async (c) => (await ready(), st.first(c)),
    run: async () => (await ready(), st.run()),
    raw: st,
  });
  return {
    prepare: (sql) => wrap(db.prepare(sql)),
    batch: async (stmts) => (await ready(), db.batch(stmts.map((s) => s.raw ?? s))),
  };
}

/** `env` ni qaytaradi: unda `DB` har doim D1-mos API beradi. */
export function withDB(env) {
  if (env.DB) return { ...env, DB: lazyD1(env.DB) };
  if (!env.DBDO) throw new Error('Ma‘lumotlar bazasi ulanmagan: DB (D1) yoki DBDO (Durable Object) kerak.');
  const stub = env.DBDO.get(env.DBDO.idFromName('main'));
  const DB = {
    prepare: (sql) => new Stmt(stub, sql),
    async batch(stmts) {
      const res = await stub.batch(stmts.map((s) => ({ sql: s.sql, params: s.params })));
      return res.map((r) => ({ results: r.rows, success: true, meta: { changes: r.changes, last_row_id: r.lastRowId } }));
    },
  };
  return { ...env, DB };
}
