// Har qanday telefon / format rasmini o'qib, 800px JPEG (data URL) ga aylantiradi.
// Bosqichlar (biri ishlamasa keyingisi):
//  1. createImageBitmap / <img> (blob) / <img> (FileReader)
//  2. to'g'ri MIME bilan qayta o'rab sinash (WebView ba'zan type ni bo'sh beradi)
//  3. juda katta rasmlar (108 MP) uchun: kichraytirib ochish 1600 -> 1000 -> 640 -> 400
//  4. HEIC/HEIF/AVIF: o'zimizning serverdagi WASM konvertor
//  5. RAW/DNG/TIFF va boshqa konteynerlar ichidagi JPEG ko'rinishini (preview) ajratib olish
// Hech qachon exception tashlamaydi: { ok:true, data } yoki { ok:false, why }.
const MAXSIDE = 800;
const MIME = { jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', heic: 'image/heic', avif: 'image/avif', tiff: 'image/tiff' };

const fileName = (f) => String(f?.name || '');
const mb = (f) => ((f?.size || 0) / 1e6).toFixed(1) + ' MB';

export async function sniff(file) { // faylning haqiqiy turi (kengaytma yoki MIME yolg'on bo'lishi mumkin)
  try {
    const b = new Uint8Array(await file.slice(0, 32).arrayBuffer());
    const s = (from, to) => String.fromCharCode(...b.slice(from, to));
    if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
    if (s(1, 4) === 'PNG') return 'png';
    if (s(0, 3) === 'GIF') return 'gif';
    if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return 'webp';
    if (s(0, 2) === 'BM') return 'bmp';
    if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 42) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 42)) return 'tiff'; // DNG/CR2/NEF/ARW ham shu
    if (s(4, 8) === 'ftyp') { const brand = s(8, 12); if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(brand)) return 'heic'; if (/^avi[fs]/.test(brand)) return 'avif'; return 'ftyp:' + brand; }
    const head = new TextDecoder().decode(b).trimStart().toLowerCase(); if (head.startsWith('<svg') || head.startsWith('<?xml')) return 'svg';
  } catch { /* o'qib bo'lmadi */ }
  const t = String(file?.type || '').toLowerCase(); const ext = (fileName(file).split('.').pop() || '').toLowerCase();
  if (/hei[cf]/.test(t) || /^hei[cf]$/.test(ext)) return 'heic';
  return t.replace('image/', '') || ext || "noma'lum";
}

const loadImg = (url) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
const readAsURL = (file) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(file); });
const wrapImg = (im, done) => (im && (im.naturalWidth || im.width) ? { src: im, w: im.naturalWidth || im.width, h: im.naturalHeight || im.height, done } : null);

async function viaBitmap(blob, resizeWidth) {
  if (!window.createImageBitmap) return null;
  try { const b = await createImageBitmap(blob, resizeWidth ? { resizeWidth, resizeQuality: 'medium' } : {}); return b.width ? { src: b, w: b.width, h: b.height, done: () => b.close?.() } : null; } catch { return null; }
}
async function viaImg(blob) { try { const url = URL.createObjectURL(blob); const r = wrapImg(await loadImg(url), () => URL.revokeObjectURL(url)); if (!r) URL.revokeObjectURL(url); return r; } catch { return null; } }
async function viaReader(blob) { try { const d = await readAsURL(blob); return d ? wrapImg(await loadImg(d), () => {}) : null; } catch { return null; } }
async function native(blob, big) {
  return (await viaBitmap(blob, big ? 1600 : 0)) || (await viaImg(blob)) || (await viaReader(blob));
}
async function typedBlob(file, kind) { // type bo'sh/yolg'on bo'lsa — haqiqiy MIME bilan qayta o'raymiz
  try { const mime = MIME[kind]; if (!mime) return null; return new Blob([await file.arrayBuffer()], { type: mime }); } catch { return null; }
}

let heicLib;
function loadHeic() { // faqat kerak bo'lganda yuklanadi (~1.3 MB, o'z serverimizdan)
  if (window.heic2any) return Promise.resolve(window.heic2any);
  if (!heicLib) heicLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../vendor/heic2any.min.js', location.href).href; s.onload = () => (window.heic2any ? res(window.heic2any) : rej(new Error('lib'))); s.onerror = () => { heicLib = null; rej(new Error('net')); }; document.head.appendChild(s); });
  return heicLib;
}
async function viaHeic(blob) {
  const heic2any = await loadHeic(); const out = await heic2any({ blob, toType: 'image/jpeg', quality: 0.85 });
  return native(Array.isArray(out) ? out[0] : out);
}

// TIFF (UTIF.js, MIT) — faqat kerak bo'lganda yuklanadi
const loadScript = (name) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../vendor/' + name, location.href).href; s.onload = res; s.onerror = () => rej(new Error('net')); document.head.appendChild(s); });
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

// RAW/DNG/TIFF/noma'lum konteyner ichidagi eng katta JPEG ni topadi (kamera preview'i)
async function viaEmbedded(file) {
  try {
    if (file.size > 80e6) return null;
    const buf = new Uint8Array(await file.arrayBuffer()); const starts = [];
    for (let i = 0; i < buf.length - 3; i++) if (buf[i] === 0xff && buf[i + 1] === 0xd8 && buf[i + 2] === 0xff) { starts.push(i); i += 2; }
    if (!starts.length) return null;
    const parts = starts.map((s, k) => ({ s, e: k + 1 < starts.length ? starts[k + 1] : buf.length })).sort((a, b) => (b.e - b.s) - (a.e - a.s)).slice(0, 4);
    for (const p of parts) { if (p.e - p.s < 4000) continue; const d = await native(new Blob([buf.subarray(p.s, p.e)], { type: 'image/jpeg' })); if (d) return d; }
  } catch { /* xotira yetmadi */ }
  return null;
}

async function decode(file, kind, log) {
  const big = (file.size || 0) > 5e6;
  let d = await native(file, big); if (d) return d; log.push('oddiy');
  const tb = await typedBlob(file, kind);
  if (tb) { d = await native(tb, big); if (d) return d; log.push('MIME'); }
  for (const w of [1600, 1000, 640, 400]) { d = await viaBitmap(tb || file, w); if (d) return d; } log.push('kichraytirish');
  if (['heic', 'avif'].includes(kind) || kind.startsWith('ftyp') || kind === "noma'lum") {
    try { d = await viaHeic(file); if (d) return d; log.push('HEIC'); } catch (e) { log.push(e?.message === 'net' ? 'HEIC konvertor yuklanmadi — internetni tekshiring' : 'HEIC'); }
  }
  if (kind === 'tiff') { d = await viaTiff(file); if (d) return d; log.push('TIFF'); }
  d = await viaEmbedded(file); if (d) return d; log.push('preview');
  if (!['heic', 'avif'].includes(kind)) { try { d = await viaHeic(file); if (d) return d; } catch { /* oxirgi urinish */ } }
  return null;
}

export async function toJpeg(file) {
  let kind = "noma'lum"; const log = [];
  try {
    if (!file) return { ok: false, why: 'fayl yo‘q' };
    if (file.size === 0) return { ok: false, why: "fayl bo'sh (0 MB) — rasm telefonda to'liq yuklanmagan bo'lishi mumkin (Google Photos'dan yuklab oling)" };
    kind = await sniff(file); const dec = await decode(file, kind, log);
    if (!dec || !dec.w || !dec.h) return { ok: false, why: `${kind.toUpperCase()}, ${mb(file)}${kind === 'tiff' ? ' — RAW/TIFF' : ''}` };
    const s = Math.min(1, MAXSIDE / Math.max(dec.w, dec.h)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(dec.w * s)); c.height = Math.max(1, Math.round(dec.h * s));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(dec.src, 0, 0, c.width, c.height); dec.done?.();
    const data = c.toDataURL('image/jpeg', 0.82);
    return data.startsWith('data:image/jpeg') && data.length > 200 ? { ok: true, data } : { ok: false, why: `${kind.toUpperCase()} (kanvas bo'sh)` };
  } catch (e) { return { ok: false, why: `${kind.toUpperCase()}, ${mb(file)} — ${String(e?.message || e).slice(0, 60)}` }; }
}
