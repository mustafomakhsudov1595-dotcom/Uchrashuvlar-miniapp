// Cloudflare bog'lamalarining (D1, KV, R2, AI) oddiy serverdagi o'rnini bosuvchi qatlamlar.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, statSync } from 'node:fs';
import { join, dirname, extname, normalize, sep } from 'node:path';

/** D1 API: prepare().bind().first()/all()/run(), batch() — node:sqlite ustida */
export function createDB(file) {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = OFF; PRAGMA busy_timeout = 5000;');
  const exec = (sql, params) => {
    const st = db.prepare(sql);
    const p = params.map((x) => (x === undefined ? null : typeof x === 'boolean' ? Number(x) : x));
    if (/^\s*(select|pragma|with)\b/i.test(sql) || /\breturning\b/i.test(sql)) return { rows: st.all(...p), changes: 0, id: null };
    const r = st.run(...p);
    return { rows: [], changes: Number(r.changes), id: Number(r.lastInsertRowid) };
  };
  const mk = (sql, params = []) => ({
    sql, params,
    bind: (...p) => mk(sql, p),
    async all() { const r = exec(sql, params); return { results: r.rows, success: true, meta: { changes: r.changes, last_row_id: r.id } }; },
    async first(col) { const r = exec(sql, params).rows[0] ?? null; return col && r ? r[col] : r; },
    async run() { const r = exec(sql, params); return { results: [], success: true, meta: { changes: r.changes, last_row_id: r.id } }; },
  });
  return {
    prepare: (sql) => mk(sql),
    async batch(stmts) {
      db.exec('BEGIN');
      try {
        const out = stmts.map((s) => { const r = exec(s.sql, s.params); return { results: r.rows, success: true, meta: { changes: r.changes, last_row_id: r.id } }; });
        db.exec('COMMIT');
        return out;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

const safe = (root, key) => {
  const p = normalize(join(root, String(key)));
  if (p !== root && !p.startsWith(root + sep)) throw new Error('bad key');
  return p;
};

/** KV: get/getWithMetadata/put/delete/list — fayl tizimida */
export function createKV(root) {
  mkdirSync(root, { recursive: true });
  const walk = (dir, base = '') => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name), base + e.name + '/') : [base + e.name])) : []);
  return {
    async get(key, opts) { const f = safe(root, key); if (!existsSync(f)) return null; const b = readFileSync(f); return opts?.type === 'arrayBuffer' ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b.toString('utf8'); },
    async getWithMetadata(key, opts) { const value = await this.get(key, opts); return { value, metadata: null }; },
    async put(key, value) { const f = safe(root, key); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, typeof value === 'string' ? value : Buffer.from(value)); },
    async delete(key) { const f = safe(root, key); if (existsSync(f)) unlinkSync(f); },
    async list({ prefix = '' } = {}) { return { keys: walk(root).filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })) }; },
  };
}

/** R2: yuklangan rasmlar — fayl tizimida */
export function createBucket(root) {
  mkdirSync(root, { recursive: true });
  const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };
  return {
    async put(key, buf, opts) { const f = safe(root, key); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, Buffer.from(buf)); },
    async get(key) {
      const f = safe(root, key); if (!existsSync(f) || !statSync(f).isFile()) return null;
      const b = readFileSync(f);
      const type = TYPES[extname(f).slice(1).toLowerCase()] || 'application/octet-stream';
      return { body: b, httpEtag: `"${b.length}-${Math.floor(statSync(f).mtimeMs)}"`, httpMetadata: { contentType: type }, size: b.length, writeHttpMetadata(h) { h.set('content-type', type); } };
    },
  };
}

/** Workers AI o'rniga: OpenAI-mos API (ixtiyoriy). Tarjima ishlaydi; rasm yaratish yo'q. */
export function createAI({ url, key, model }) {
  if (!url || !key || !model) return undefined;
  return {
    async run(m, { messages, max_tokens, temperature }) {
      if (/flux|image/i.test(m)) throw new Error('Rasm yaratish bu serverda mavjud emas');
      const r = await fetch(url.replace(/\/$/, '') + '/chat/completions', {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages, max_tokens, temperature }),
      });
      if (!r.ok) throw new Error('AI xato: ' + r.status);
      const j = await r.json();
      return { response: j.choices?.[0]?.message?.content ?? '' };
    },
  };
}

/** Workers Assets o'rniga: public/ papkadan fayl berish */
export function createAssets(root) {
  const TYPES = { css: 'text/css; charset=utf-8', js: 'application/javascript; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', ico: 'image/x-icon', txt: 'text/plain; charset=utf-8', woff2: 'font/woff2' };
  return {
    async fetch(request) {
      const p = decodeURIComponent(new URL(request.url).pathname);
      let f; try { f = safe(root, '.' + p); } catch { return new Response('Not found', { status: 404 }); }
      if (!existsSync(f) || !statSync(f).isFile()) return new Response('Not found', { status: 404 });
      return new Response(readFileSync(f), { headers: { 'content-type': TYPES[extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'cache-control': 'public, max-age=86400' } });
    },
  };
}
