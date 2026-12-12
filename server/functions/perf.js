'use strict';
// Tezlik va ishonchlilik koʻrsatkichlari: AI chaqiriqlari va bot javob vaqti.
// Hodisalar xotirada yigʻiladi, KV'ga siyrak (≥25 ta yoki ≥2 daqiqada bir marta) kunlik jamlanma sifatida yoziladi.
const buf = (globalThis.__perf = globalThis.__perf || { ai: [], msg: [], last: 0 });
const KEEP_DAYS = 14;
const BUCKETS = [2000, 5000, 10000, 20000]; // <2s, <5s, <10s, <20s, ≥20s
const uzDay = (t = Date.now()) => new Date(t + 5 * 3600000).toISOString().slice(0, 10);
const bucket = (ms) => { const i = BUCKETS.findIndex((b) => ms < b); return i < 0 ? BUCKETS.length : i; };

function rec(kind, o) {
  const a = buf[kind];
  if (!a) return;
  a.push({ ...o, t: Date.now() });
  if (a.length > 400) a.splice(0, a.length - 400);
}
const blank = () => ({ ai: { n: 0, ok: 0, err: 0, allFail: 0, fb: 0, ms: 0, max: 0, slow: 0, h: [0, 0, 0, 0, 0], models: {} }, msg: { n: 0, ms: 0, max: 0, slow: 0, h: [0, 0, 0, 0, 0] } });
function merge(day, events) {
  const d = { ...blank(), ...(day || {}) };
  d.ai = { ...blank().ai, ...(d.ai || {}) }; d.msg = { ...blank().msg, ...(d.msg || {}) };
  for (const e of events.ai) {
    const m = (d.ai.models[e.model || '?'] = d.ai.models[e.model || '?'] || { n: 0, ok: 0, err: 0, ms: 0 });
    if (e.ok) { // chaqiriq muvaffaqiyatli
      d.ai.n += 1; d.ai.ok += 1; d.ai.ms += e.ms; d.ai.max = Math.max(d.ai.max, e.ms); if (e.ms > 12000) d.ai.slow += 1; d.ai.h[bucket(e.ms)] += 1;
      if (e.fb) d.ai.fb += 1;
      m.n += 1; m.ok += 1; m.ms += e.ms;
    } else if (e.all) { d.ai.n += 1; d.ai.err += 1; d.ai.allFail += 1; delete d.ai.models['?']; } // hamma model muvaffaqiyatsiz
    else { m.n += 1; m.err += 1; } // bitta modelning xatosi (zaxiraga oʻtildi)
  }
  for (const e of events.msg) { d.msg.n += 1; d.msg.ms += e.ms; d.msg.max = Math.max(d.msg.max, e.ms); if (e.ms > 8000) d.msg.slow += 1; d.msg.h[bucket(e.ms)] += 1; }
  return d;
}
// st: openStore; force — majburiy yozish (cron)
async function flush(st, force) {
  const n = buf.ai.length + buf.msg.length, now = Date.now();
  if (!n || (!force && n < 25 && now - buf.last < 120000)) return false;
  const events = { ai: buf.ai.splice(0), msg: buf.msg.splice(0) };
  buf.last = now;
  try {
    const key = `perf/${uzDay(now)}`;
    await st.setJSON(key, merge(await st.get(key, { type: 'json' }), events));
    await st.delete(`perf/${uzDay(now - KEEP_DAYS * 86400000)}`).catch(() => {});
    return true;
  } catch (e) { console.error('perf', e.message); buf.ai.unshift(...events.ai); buf.msg.unshift(...events.msg); return false; }
}
// Oxirgi `days` kunlik jamlanma (hali yozilmagan xotiradagilar ham qoʻshiladi)
async function summary(st, days = 1) {
  let tot = blank(), now = Date.now();
  for (let i = 0; i < days; i++) {
    const d = await st.get(`perf/${uzDay(now - i * 86400000)}`, { type: 'json' }).catch(() => null);
    if (d) tot = sum(tot, d);
  }
  return merge(tot, { ai: buf.ai, msg: buf.msg });
}
function sum(a, b) {
  const r = merge(a, { ai: [], msg: [] }), x = merge(b, { ai: [], msg: [] });
  for (const k of ['n', 'ok', 'err', 'allFail', 'fb', 'ms', 'slow']) r.ai[k] += x.ai[k];
  r.ai.max = Math.max(r.ai.max, x.ai.max); r.ai.h = r.ai.h.map((v, i) => v + (x.ai.h[i] || 0));
  for (const [k, v] of Object.entries(x.ai.models)) { const m = (r.ai.models[k] = r.ai.models[k] || { n: 0, ok: 0, err: 0, ms: 0 }); m.n += v.n; m.ok += v.ok; m.err += v.err; m.ms += v.ms; }
  for (const k of ['n', 'ms', 'slow']) r.msg[k] += x.msg[k];
  r.msg.max = Math.max(r.msg.max, x.msg.max); r.msg.h = r.msg.h.map((v, i) => v + (x.msg.h[i] || 0));
  return r;
}
// Gistogramma boʻyicha taxminiy p95 (soniya)
function p95(h) {
  const tot = h.reduce((n, v) => n + v, 0);
  if (!tot) return 0;
  let acc = 0;
  for (let i = 0; i < h.length; i++) { acc += h[i]; if (acc >= tot * 0.95) return i < BUCKETS.length ? BUCKETS[i] / 1000 : 30; }
  return 30;
}
const sec = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
function lines(d) {
  const L = [];
  if (d.ai.n) {
    const rate = d.ai.n ? Math.round((d.ai.ok / d.ai.n) * 100) : 0;
    L.push(`🤖 AI: ${d.ai.ok}/${d.ai.n} muvaffaqiyatli (${rate}%) · oʻrtacha ${d.ai.ok ? sec(d.ai.ms / d.ai.ok) : '—'} · 95% ≤ ${p95(d.ai.h)} s`);
    if (d.ai.fb) L.push(`🔁 Zaxira modelga oʻtgan: ${d.ai.fb} marta`);
    if (d.ai.allFail) L.push(`⚠️ Hamma model javob bermagan: ${d.ai.allFail} marta`);
  }
  if (d.msg.n) L.push(`⚡ Bot javobi: oʻrtacha ${sec(d.msg.ms / d.msg.n)} · eng sekin ${sec(d.msg.max)} · 8 s dan sekin: ${d.msg.slow}`);
  return L;
}
module.exports = { rec, flush, summary, lines, p95, uzDay, merge, buf };
