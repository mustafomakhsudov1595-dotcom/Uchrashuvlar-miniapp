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

/* ---------- Worker (asosiy yo'l) ---------- */
const WORKER_SRC = `
self.onmessage = async (e) => {
  try {
    if (e.data.hang) return; // sinov uchun
    const { file, max } = e.data; let bmp = null;
    const tries = file.size > 5e6 ? [1600, 1000, 600] : [0, 1000, 600];
    for (const w of tries) { try { bmp = await createImageBitmap(file, w ? { resizeWidth: w, resizeQuality: 'medium' } : {}); if (bmp && bmp.width) break; } catch (_) {} }
    if (!bmp) { self.postMessage({ ok: false }); return; }
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const w = Math.max(1, Math.round(bmp.width * s)), h = Math.max(1, Math.round(bmp.height * s));
    const oc = new OffscreenCanvas(w, h); const g = oc.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h);
    const blob = await oc.convertToBlob({ type: 'image/jpeg', quality: 0.82 }); self.postMessage({ ok: true, blob });
  } catch (_) { self.postMessage({ ok: false }); }
};`;
const blobToURL = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(blob); });
async function viaWorker(file) {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || dbg().noWorker) return null;
  let url, w;
  try {
    url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })); w = new Worker(url);
    const r = await T(new Promise((res) => { w.onmessage = (e) => res(e.data); w.onerror = () => res(null); w.postMessage({ file, max: MAXSIDE, hang: dbg().workerHang }); }), 14000);
    if (r === TIMEOUT) return 'timeout'; if (!r || !r.ok || !r.blob) return null;
    const d = await T(blobToURL(r.blob), 6000); return typeof d === 'string' && d.startsWith('data:image/jpeg') ? d : null;
  } catch { return null; } finally { try { w?.terminate(); } catch { /* */ } try { url && URL.revokeObjectURL(url); } catch { /* */ } }
}

/* ---------- HEIC/HEIF: libheif (WASM) fon oqimida — UI qotmaydi, to'xtatish mumkin ---------- */
const HEIC_WORKER = `
self.onmessage = async (e) => {
  try {
    const { file, libUrl, max, hang } = e.data; if (hang) return;
    self.postMessage({ stage: 'dekoder yuklanmoqda' }); importScripts(libUrl);
    const lib = await Promise.resolve(self.libheif());
    self.postMessage({ stage: 'HEIC ochilmoqda' });
    const buf = new Uint8Array(await file.arrayBuffer()); const imgs = new lib.HeifDecoder().decode(buf);
    if (!imgs || !imgs.length) throw new Error('bosh');
    const img = imgs[0]; const w = img.get_width(), h = img.get_height();
    self.postMessage({ stage: 'rasm dekodlanmoqda (' + w + '×' + h + ')' });
    const out = { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
    await new Promise((res, rej) => img.display(out, (r) => (r ? res() : rej(new Error('display')))));
    self.postMessage({ stage: 'kichraytirilmoqda' });
    const s = Math.min(1, max / Math.max(w, h)); const rw = Math.max(1, Math.round(w * s)), rh = Math.max(1, Math.round(h * s));
    const bmp = await createImageBitmap(new ImageData(out.data, w, h), { resizeWidth: rw, resizeHeight: rh, resizeQuality: 'high' });
    const oc = new OffscreenCanvas(rw, rh); const g = oc.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, rw, rh); g.drawImage(bmp, 0, 0);
    self.postMessage({ ok: true, blob: await oc.convertToBlob({ type: 'image/jpeg', quality: 0.82 }) });
  } catch (err) { self.postMessage({ ok: false, why: String((err && err.message) || err).slice(0, 60) }); }
};`;
async function viaHeicWorker(file, stage) { // natija: data URL | 'timeout' (dekodlash 5 daqiqadan oshdi) | 'stall' (dekoder ishga tushmadi) | null
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || dbg().noHeicWorker) return null;
  let url, w, iv;
  try {
    url = URL.createObjectURL(new Blob([HEIC_WORKER], { type: 'text/javascript' })); w = new Worker(url);
    const r = await new Promise((res) => {
      let cur = 'start', since = Date.now(); const limit = (s) => (s.startsWith('rasm dekodlanmoqda') || s === 'kichraytirilmoqda' ? 300000 : s === 'HEIC ochilmoqda' ? 25000 : 45000) * K();
      w.onmessage = (e) => { if (e.data?.stage) { cur = e.data.stage; since = Date.now(); stage?.(cur); } else res(e.data); }; w.onerror = () => res(null);
      iv = setInterval(() => { if (Date.now() - since > limit(cur)) res(cur.startsWith('rasm dekodlanmoqda') || cur === 'kichraytirilmoqda' ? 'timeout' : 'stall'); }, 500);
      w.postMessage({ file, libUrl: new URL('../vendor/libheif-bundle.js', location.href).href, max: MAXSIDE, hang: dbg().heicHang });
    });
    if (r === 'timeout' || r === 'stall') return r; if (!r || !r.ok || !r.blob) return null;
    const d = await T(blobToURL(r.blob), 8000); return typeof d === 'string' && d.startsWith('data:image/jpeg') ? d : null;
  } catch { return null; } finally { clearInterval(iv); try { w?.terminate(); } catch { /* */ } try { url && URL.revokeObjectURL(url); } catch { /* */ } }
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

async function pipeline(file, stage) {
  const log = []; stage?.('fayl turi aniqlanmoqda'); const kind = await sniff(file);
  const fail = (extra = '') => ({ ok: false, why: `${kind.toUpperCase()}, ${mb(file)}${extra}${log.length ? ' — ' + log.slice(-3).join(', ') : ''}` });
  if (!file.size) return { ok: false, why: "fayl bo'sh (0 MB) — rasm telefonda to'liq yuklanmagan bo'lishi mumkin (Google Photos'dan telefonga yuklab oling)" };
  const heic = ['heic', 'avif'].includes(kind) || kind.startsWith('ftyp');
  let d;
  if (heic) { // HEIC/AVIF: libheif fon oqimida (eng ishonchli va UI qotmaydi)
    stage?.('HEIC o‘girilmoqda'); const hw = await viaHeicWorker(file, stage);
    if (typeof hw === 'string' && hw.startsWith('data:')) return { ok: true, data: hw }; log.push(hw === 'timeout' ? 'HEIC: vaqt tugadi (5 daqiqa)' : hw === 'stall' ? 'HEIC dekoder ishga tushmadi' : 'HEIC worker: ishlamadi');
    if (hw === 'timeout') return fail();
  }
  // 1) Worker: asosiy oyna band bo'lmaydi, qotsa to'xtatiladi
  if (!heic) {
    stage?.("rasm o'qilmoqda"); const w = await viaWorker(file);
    if (typeof w === 'string' && w.startsWith('data:')) return { ok: true, data: w }; log.push(w === 'timeout' ? 'worker: vaqt tugadi' : 'worker: ishlamadi');
  }
  // 2) asosiy oynada
  const big = file.size > 5e6;
  d = !heic && (await step('createImageBitmap', () => viaBitmap(file, big ? 1600 : 0), 9000, log, stage)); if (d) { const j = drawToJpeg(d, kind); if (j) return { ok: true, data: j }; }
  d = !heic && (await step('<img>', () => viaImg(file), 9000, log, stage)); if (d) { const j = drawToJpeg(d, kind); if (j) return { ok: true, data: j }; }
  d = !heic && (await step('FileReader', () => viaReader(file), 9000, log, stage)); if (d) { const j = drawToJpeg(d, kind); if (j) return { ok: true, data: j }; }
  // 3) MIME bilan qayta o'rash + kichraytirib ochish
  const tb = await typedBlob(file, kind);
  if (tb) { d = await step('MIME', async () => (await viaBitmap(tb, big ? 1600 : 0)) || (await viaImg(tb)), 9000, log, stage); if (d) { const j = drawToJpeg(d, kind); if (j) return { ok: true, data: j }; } }
  for (const w of [1000, 600, 400]) { d = await step('kichraytirish ' + w, () => viaBitmap(tb || file, w), 7000, log, stage); if (d) { const j = drawToJpeg(d, kind); if (j) return { ok: true, data: j }; } }
  // 4) HEIC/AVIF (WASM) va boshqalar
  if (heic || kind === "noma'lum" || !log.length) {
    stage?.('HEIC o‘girilmoqda (zaxira usul, sekinroq)'); try { d = await T(viaHeic(file), 120000); if (d && d !== TIMEOUT) { const j = drawToJpeg(d, kind); if (j) return { ok: true, data: j }; } else if (d === TIMEOUT) log.push('HEIC: vaqt tugadi'); } catch (e) { log.push(e?.message === 'net' ? 'HEIC konvertor yuklanmadi — internetni tekshiring' : 'HEIC o‘girilmadi'); }
  }
  if (kind === 'tiff') { d = await step('TIFF', () => viaTiff(file), 30000, log, stage); if (d) { const j = drawToJpeg(d, kind); if (j) return { ok: true, data: j }; } }
  d = await step('preview', () => viaEmbedded(file), 20000, log, stage); if (d) { const j = drawToJpeg(d, kind); if (j) return { ok: true, data: j }; }
  return fail(kind === 'tiff' ? ' (RAW/TIFF)' : '');
}

export async function toJpeg(file, stage) {
  let kind = "noma'lum";
  try {
    if (!file) return { ok: false, why: 'fayl yo‘q' };
    const wd = new Promise((r) => setTimeout(() => r({ ok: false, why: `vaqt tugadi (${mb(file)}) — rasm juda katta yoki telefon sekin. Rasmni bot orqali yuboring` }), 330000 * K()));
    return await Promise.race([pipeline(file, stage), wd]);
  } catch (e) { return { ok: false, why: `${kind.toUpperCase()}, ${mb(file)} — ${String(e?.message || e).slice(0, 60)}` }; }
}
