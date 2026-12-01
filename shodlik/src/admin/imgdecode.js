// Har qanday telefon / format rasmini o'qib, 800px JPEG (data URL) ga aylantiradi. HECH QACHON qotib qolmaydi:
//  - asosiy yo'l alohida Web Worker'da (qotsa terminate() bilan to'xtatiladi, UI band bo'lmaydi)
//  - har bir bosqichga vaqt chegarasi, umumiy cheklov (watchdog)
//  - bosqichlar: Worker -> createImageBitmap/<img>/FileReader -> MIME bilan qayta o'rash -> kichraytirib ochish
//                -> HEIC/AVIF (WASM) -> TIFF (UTIF) -> RAW/DNG ichidagi JPEG preview
// Natija: { ok:true, data } yoki { ok:false, why }. Hech qachon exception tashlamaydi.
const MAXSIDE = 800;
const MIME = { jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', heic: 'image/heic', avif: 'image/avif', tiff: 'image/tiff' };
const dbg = () => (typeof window !== 'undefined' && window.__imgDebug) || {}; // faqat sinov uchun
const K = () => dbg().timeScale || 1; // sinovda vaqtni qisqartirish
const TIMEOUT = Symbol('timeout');
const T = (p, ms) => { let id; return Promise.race([p, new Promise((r) => { id = setTimeout(() => r(TIMEOUT), ms * K()); })]).finally(() => clearTimeout(id)); };

const fileName = (f) => String(f?.name || '');
const mb = (f) => ((f?.size || 0) / 1e6).toFixed(1) + ' MB';

export async function sniff(file) { // faylning haqiqiy turi (kengaytma yoki MIME yolg'on bo'lishi mumkin)
  try {
    const ab = await T(file.slice(0, 32).arrayBuffer(), 4000); if (ab === TIMEOUT) throw new Error('t');
    const b = new Uint8Array(ab); const s = (from, to) => String.fromCharCode(...b.slice(from, to));
    if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
    if (s(1, 4) === 'PNG') return 'png';
    if (s(0, 3) === 'GIF') return 'gif';
    if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return 'webp';
    if (s(0, 2) === 'BM') return 'bmp';
    if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 42) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 42)) return 'tiff';
    if (s(4, 8) === 'ftyp') { const brand = s(8, 12); if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(brand)) return 'heic'; if (/^avi[fs]/.test(brand)) return 'avif'; return 'ftyp:' + brand; }
    const head = new TextDecoder().decode(b).trimStart().toLowerCase(); if (head.startsWith('<svg') || head.startsWith('<?xml')) return 'svg';
  } catch { /* o'qib bo'lmadi */ }
  const t = String(file?.type || '').toLowerCase(); const ext = (fileName(file).split('.').pop() || '').toLowerCase();
  if (/hei[cf]/.test(t) || /^hei[cf]$/.test(ext)) return 'heic';
  return t.replace('image/', '') || ext || "noma'lum";
}

/* ---------- Workerlar (haqiqiy fayllar: /vendor/*.js — Blob/CSP muammosi yo'q, OffscreenCanvas talab qilinmaydi) ---------- */
const blobToURL = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(blob); });
const workerUrl = (name) => new URL('../vendor/' + name, location.href).href;
const canvasJpeg = (draw, w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); draw(g, c); const d = c.toDataURL('image/jpeg', 0.82); return d.startsWith('data:image/jpeg') && d.length > 200 ? d : null; };

async function viaWorker(file, ctl) { // data URL | 'timeout' | null
  if (typeof Worker === 'undefined' || dbg().noWorker) return null;
  let w;
  try {
    w = new Worker(workerUrl('img-worker.js')); ctl.kill = () => { try { w.terminate(); } catch { /* */ } };
    const r = await T(new Promise((res) => { w.onmessage = (e) => res(e.data); w.onerror = () => res(null); w.postMessage({ file, max: MAXSIDE, hang: dbg().workerHang }); }), 14000);
    if (r === TIMEOUT) return 'timeout'; if (!r || !r.ok || !r.bmp) return null;
    const b = r.bmp; const d = canvasJpeg((g) => g.drawImage(b, 0, 0), b.width, b.height); b.close?.(); return d;
  } catch { return null; } finally { try { w?.terminate(); } catch { /* */ } ctl.kill = null; }
}

const initData = () => (typeof window !== 'undefined' && window.Telegram?.WebApp?.initData) || '';
async function viaServer(file, ctl) { // serverda o'girish (Cloudflare Images): data URL | 'err:<sabab>' | null
  if (dbg().noServer || (file.size || 0) > 40e6) return null;
  const ac = new AbortController(); const prev = ctl.kill; ctl.kill = () => { try { ac.abort(); } catch { /* */ } try { prev?.(); } catch { /* */ } };
  try {
    if (dbg().serverHang) { await new Promise((res) => ac.signal.addEventListener('abort', res)); return null; }
    const r = await T(fetch('/api/admin/convert', { method: 'POST', headers: { 'x-init-data': initData(), 'content-type': 'application/octet-stream' }, body: file, signal: ac.signal }), 120000);
    if (r === TIMEOUT) { ac.abort(); return 'err:server vaqti tugadi'; }
    if (!r.ok) return 'err:server ' + r.status;
    const blob = await r.blob(); if (!blob.size || !String(blob.type).startsWith('image/')) return null;
    const d = await blobToURL(blob); return typeof d === 'string' && d.startsWith('data:image/') ? d : null;
  } catch (e) { return ac.signal.aborted ? null : 'err:internet'; }
}
// Bir nechta usulni parallel ishga tushirib, birinchi muvaffaqiyatlisini oladi; qolganlarini to'xtatadi.
function raceFirst(tasks, ctls) { // tasks: [() => Promise], ctls: [{}]
  return new Promise((res) => {
    let left = tasks.length; const errs = [];
    const done = (v, win) => { if (win) { ctls.forEach((c, k) => { if (k !== win.k) { c.cancelled = true; try { c.kill?.(); } catch { /* */ } } }); res({ data: v, errs }); } };
    tasks.forEach((t, k) => { Promise.resolve().then(t).then((v) => { if (typeof v === 'string' && v.startsWith('data:')) done(v, { k }); else { if (typeof v === 'string') errs.push(v.replace(/^err:/, '')); if (--left === 0) res({ data: null, errs }); } }, () => { if (--left === 0) res({ data: null, errs }); }); });
  });
}

async function viaHeicWorker(file, stage, ctl) { // data URL | 'timeout' | 'stall' | 'err:<sabab>' | null (Worker yo'q)
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined' || dbg().noHeicWorker) return null;
  let w, iv;
  try {
    w = new Worker(workerUrl('heic-worker.js')); ctl.kill = () => { try { w.terminate(); } catch { /* */ } };
    const r = await new Promise((res) => {
      let cur = 'start', since = Date.now(); const heavy = (s) => s.startsWith('rasm dekodlanmoqda') || s === 'kichraytirilmoqda';
      const limit = (s) => (heavy(s) ? 300000 : s === 'HEIC ochilmoqda' ? 25000 : 45000) * K();
      w.onmessage = (e) => { if (e.data?.stage) { cur = e.data.stage; since = Date.now(); stage?.(cur); } else res(e.data); };
      w.onerror = (ev) => res({ ok: false, why: 'worker yuklanmadi' + (ev?.message ? ': ' + String(ev.message).slice(0, 40) : '') });
      iv = setInterval(() => { if (ctl.cancelled) res({ ok: false, why: 'bekor qilindi' }); else if (Date.now() - since > limit(cur)) res(heavy(cur) ? 'timeout' : 'stall'); }, 400);
      w.postMessage({ file, max: MAXSIDE, hang: dbg().heicHang });
    });
    if (r === 'timeout' || r === 'stall') return r;
    if (!r || !r.ok || !r.buf) return 'err:' + (r?.why || 'noma\'lum');
    return canvasJpeg((g) => g.putImageData(new ImageData(new Uint8ClampedArray(r.buf), r.w, r.h), 0, 0), r.w, r.h);
  } catch (e) { return 'err:' + String(e?.message || e).slice(0, 40); } finally { clearInterval(iv); try { w?.terminate(); } catch { /* */ } ctl.kill = null; }
}

/* ---------- Asosiy oyna bosqichlari (har biri vaqt chegarali) ---------- */
const loadImg = (url) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
const wrapImg = (im, done) => (im && (im.naturalWidth || im.width) ? { src: im, w: im.naturalWidth || im.width, h: im.naturalHeight || im.height, done } : null);
async function viaBitmap(blob, resizeWidth) {
  if (!window.createImageBitmap || dbg().noBitmap) return null;
  try { const b = await createImageBitmap(blob, resizeWidth ? { resizeWidth, resizeQuality: 'medium' } : {}); return b.width ? { src: b, w: b.width, h: b.height, done: () => b.close?.() } : null; } catch { return null; }
}
async function viaImg(blob) { try { const url = URL.createObjectURL(blob); const r = wrapImg(await loadImg(url), () => URL.revokeObjectURL(url)); if (!r) URL.revokeObjectURL(url); return r; } catch { return null; } }
async function viaReader(blob) { try { const d = await blobToURL(blob); return d ? wrapImg(await loadImg(d), () => {}) : null; } catch { return null; } }
async function typedBlob(file, kind) {
  try { const mime = MIME[kind]; if (!mime) return null; const ab = await T(file.arrayBuffer(), 15000); return ab === TIMEOUT ? null : new Blob([ab], { type: mime }); } catch { return null; }
}
async function step(label, fn, ms, log, stage) { // bitta bosqich: vaqt chegarasi + log
  stage?.(label); const r = await T(fn(), ms); if (r === TIMEOUT) { log.push(label + ': vaqt tugadi'); return null; } if (!r) log.push(label + ': ishlamadi'); return r;
}

const loadScript = (name) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../vendor/' + name, location.href).href; s.onload = res; s.onerror = () => rej(new Error('net')); document.head.appendChild(s); });
let heicLib;
function loadHeic() {
  if (window.heic2any) return Promise.resolve(window.heic2any);
  if (!heicLib) heicLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../vendor/heic2any.min.js', location.href).href; s.onload = () => (window.heic2any ? res(window.heic2any) : rej(new Error('lib'))); s.onerror = () => { heicLib = null; rej(new Error('net')); }; document.head.appendChild(s); });
  return heicLib;
}
async function viaHeic(blob) {
  const heic2any = await loadHeic(); const out = await heic2any({ blob, toType: 'image/jpeg', quality: 0.85 });
  const jb = Array.isArray(out) ? out[0] : out; return (await viaBitmap(jb, 1600)) || (await viaImg(jb));
}
async function viaTiff(file) {
  try {
    if (file.size > 60e6) return null;
    if (!window.pako) await loadScript('pako_inflate.min.js').catch(() => {}); if (!window.UTIF) await loadScript('UTIF.js');
    const buf = await file.arrayBuffer(); const ifds = window.UTIF.decode(buf); if (!ifds.length) return null;
    const ifd = ifds.sort((a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0))[0]; window.UTIF.decodeImage(buf, ifd);
    const w = ifd.width, h = ifd.height; if (!w || !h) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(window.UTIF.toRGBA8(ifd)), w, h), 0, 0);
    return { src: c, w, h, done: () => {} };
  } catch { return null; }
}
async function viaEmbedded(file) { // RAW/DNG/TIFF ichidagi eng katta JPEG
  try {
    if (file.size > 80e6) return null;
    const buf = new Uint8Array(await file.arrayBuffer()); const starts = [];
    for (let i = 0; i < buf.length - 3; i++) if (buf[i] === 0xff && buf[i + 1] === 0xd8 && buf[i + 2] === 0xff) { starts.push(i); i += 2; }
    if (!starts.length) return null;
    const parts = starts.map((s, k) => ({ s, e: k + 1 < starts.length ? starts[k + 1] : buf.length })).sort((a, b) => (b.e - b.s) - (a.e - a.s)).slice(0, 4);
    for (const p of parts) { if (p.e - p.s < 4000) continue; const bl = new Blob([buf.subarray(p.s, p.e)], { type: 'image/jpeg' }); const d = (await viaBitmap(bl, 0)) || (await viaImg(bl)); if (d) return d; }
  } catch { /* xotira yetmadi */ }
  return null;
}

function drawToJpeg(dec, kind) {
  const s = Math.min(1, MAXSIDE / Math.max(dec.w, dec.h)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(dec.w * s)); c.height = Math.max(1, Math.round(dec.h * s));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(dec.src, 0, 0, c.width, c.height); dec.done?.();
  const data = c.toDataURL('image/jpeg', 0.82); return data.startsWith('data:image/jpeg') && data.length > 200 ? data : null;
}

async function pipeline(file, stage, ctl) {
  const log = []; const dead = () => !!ctl.cancelled; const CANCEL = { ok: false, why: 'bekor qilindi' };
  stage?.('fayl turi aniqlanmoqda'); const kind = await sniff(file); if (dead()) return CANCEL;
  const fail = (extra = '') => ({ ok: false, why: `${kind.toUpperCase()}, ${mb(file)}${extra}${log.length ? ' — ' + log.slice(-3).join(', ') : ''}` });
  if (!file.size) return { ok: false, why: "fayl bo'sh (0 MB) — rasm telefonda to'liq yuklanmagan bo'lishi mumkin (Google Photos'dan telefonga yuklab oling)" };
  const heic = kind === 'heic' || kind.startsWith('ftyp'); // AVIF avval brauzerning o'zida o'qiladi
  const ok = (data) => ({ ok: true, data }); let d;
  if (heic) { // HEIC/HEIF: telefonda (libheif) va serverda (Cloudflare Images) PARALLEL — birinchi tugagani olinadi
    stage?.('HEIC o‘girilmoqda: telefonda va serverda');
    const c1 = {}, c2 = {}; ctl.kill = () => { c1.cancelled = c2.cancelled = true; try { c1.kill?.(); } catch { /* */ } try { c2.kill?.(); } catch { /* */ } };
    const { data, errs } = await raceFirst([() => viaHeicWorker(file, (s) => stage?.('telefonda: ' + s), c1), () => viaServer(file, c2)], [c1, c2]);
    ctl.kill = null; if (data) return ok(data); if (dead()) return CANCEL;
    errs.forEach((e) => log.push(e));
    if (errs.some((e) => /xotira|memory/i.test(e)) && errs.length > 1) return fail(" — rasm juda katta; «📸 Kamera» tugmasi bilan suratga oling");
  } else { // 1) oddiy rasm: Worker
    stage?.("rasm o'qilmoqda"); const w = await viaWorker(file, ctl);
    if (typeof w === 'string' && w.startsWith('data:')) return ok(w); if (dead()) return CANCEL; log.push(w === 'timeout' ? 'worker: vaqt tugadi' : 'worker: ishlamadi');
    stage?.('serverda o‘girilmoqda'); const sv = await viaServer(file, ctl); if (typeof sv === 'string' && sv.startsWith('data:')) return ok(sv); if (dead()) return CANCEL; if (sv) log.push(sv.replace(/^err:/, ''));
    // 2) asosiy oynada
    const big = file.size > 5e6;
    for (const [label, fn] of [['createImageBitmap', () => viaBitmap(file, big ? 1600 : 0)], ['<img>', () => viaImg(file)], ['FileReader', () => viaReader(file)]]) {
      d = await step(label, fn, 9000, log, stage); if (dead()) return CANCEL; if (d) { const j = drawToJpeg(d, kind); if (j) return ok(j); }
    }
    // 3) MIME bilan qayta o'rash + kichraytirib ochish
    const tb = await typedBlob(file, kind);
    if (tb) { d = await step('MIME', async () => (await viaBitmap(tb, big ? 1600 : 0)) || (await viaImg(tb)), 9000, log, stage); if (d) { const j = drawToJpeg(d, kind); if (j) return ok(j); } }
    for (const w2 of [1000, 600, 400]) { d = await step('kichraytirish ' + w2, () => viaBitmap(tb || file, w2), 7000, log, stage); if (dead()) return CANCEL; if (d) { const j = drawToJpeg(d, kind); if (j) return ok(j); } }
  }
  // 4) zaxira: heic2any (asosiy oynada, sekinroq) — faqat HEIC/AVIF yoki noma'lum fayl uchun
  if (heic || kind === 'avif' || kind === "noma'lum") {
    stage?.('HEIC o‘girilmoqda (zaxira usul, sekinroq)'); try { d = await T(viaHeic(file), 120000); if (dead()) return CANCEL; if (d && d !== TIMEOUT) { const j = drawToJpeg(d, kind); if (j) return ok(j); } else if (d === TIMEOUT) log.push('HEIC zaxira: vaqt tugadi'); } catch (e) { log.push(e?.message === 'net' ? 'HEIC konvertor yuklanmadi — internetni tekshiring' : 'HEIC zaxira o‘girmadi'); }
  }
  if (kind === 'tiff') { d = await step('TIFF', () => viaTiff(file), 30000, log, stage); if (d) { const j = drawToJpeg(d, kind); if (j) return ok(j); } }
  d = await step('preview', () => viaEmbedded(file), 20000, log, stage); if (d) { const j = drawToJpeg(d, kind); if (j) return ok(j); }
  return fail(kind === 'tiff' ? ' (RAW/TIFF)' : '');
}

// ctl: { cancelled, kill } — tashqaridan bekor qilish uchun (ishlayotgan Worker darhol to'xtatiladi)
export async function toJpeg(file, stage, ctl = {}) {
  let wdId;
  try {
    if (!file) return { ok: false, why: 'fayl yo‘q' };
    const wd = new Promise((r) => { wdId = setTimeout(() => r({ ok: false, why: `vaqt tugadi (${mb(file)}) — rasm juda katta yoki telefon sekin. «📸 Kamera» yoki bot orqali yuboring` }), 330000 * K()); });
    return await Promise.race([pipeline(file, stage, ctl), wd]);
  } catch (e) { return { ok: false, why: `${mb(file)} — ${String(e?.message || e).slice(0, 60)}` }; } finally { clearTimeout(wdId); }
}
