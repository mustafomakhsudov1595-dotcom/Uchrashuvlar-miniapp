// Har qanday rasm formatini o'qib, 800px JPEG (data URL) ga aylantiradi.
// Tartib: createImageBitmap -> <img> (blob) -> <img> (FileReader) -> HEIC/HEIF uchun WASM konvertor (o'zimizning serverdan) -> aniq xato sababi.
const MAXSIDE = 800;

export async function sniff(file) { // faylning haqiqiy turi (kengaytma yolg'on bo'lishi mumkin)
  try {
    const b = new Uint8Array(await file.slice(0, 32).arrayBuffer());
    const s = (from, to) => String.fromCharCode(...b.slice(from, to));
    if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
    if (s(1, 4) === 'PNG') return 'png';
    if (s(0, 3) === 'GIF') return 'gif';
    if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return 'webp';
    if (s(0, 2) === 'BM') return 'bmp';
    if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 42) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 42)) return 'tiff';
    if (s(4, 8) === 'ftyp') { const brand = s(8, 12); if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(brand)) return 'heic'; if (/^avi[fs]/.test(brand)) return 'avif'; return 'ftyp:' + brand; }
    const head = new TextDecoder().decode(b).trimStart().toLowerCase(); if (head.startsWith('<svg') || head.startsWith('<?xml')) return 'svg';
  } catch { /* o'qib bo'lmadi */ }
  const t = (file.type || '').toLowerCase(); const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (/hei[cf]/.test(t) || /^hei[cf]$/.test(ext)) return 'heic';
  return t.replace('image/', '') || ext || 'noma\'lum';
}

const loadImg = (url) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
const readAsURL = (file) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(file); });

async function viaBitmap(file) {
  if (!window.createImageBitmap) return null;
  try { // katta fayllarni kichraytirib ochish (xotira tejash)
    const opts = file.size > 5e6 ? { resizeWidth: 1600, resizeQuality: 'medium' } : {};
    const b = await createImageBitmap(file, opts); return { src: b, w: b.width, h: b.height, done: () => b.close?.() };
  } catch { return null; }
}
async function viaImg(file) {
  const url = URL.createObjectURL(file); const im = await loadImg(url);
  if (im && (im.naturalWidth || im.width)) return { src: im, w: im.naturalWidth || im.width, h: im.naturalHeight || im.height, done: () => URL.revokeObjectURL(url) };
  URL.revokeObjectURL(url); return null;
}
async function viaReader(file) {
  const d = await readAsURL(file); if (!d) return null; const im = await loadImg(d);
  return im && (im.naturalWidth || im.width) ? { src: im, w: im.naturalWidth || im.width, h: im.naturalHeight || im.height, done: () => {} } : null;
}
async function native(file) { return (await viaBitmap(file)) || (await viaImg(file)) || (await viaReader(file)); }

let heicLib;
function loadHeic() { // faqat kerak bo'lganda yuklanadi (~1.5 MB)
  if (window.heic2any) return Promise.resolve(window.heic2any);
  if (!heicLib) heicLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../vendor/heic2any.min.js', location.href).href; s.onload = () => (window.heic2any ? res(window.heic2any) : rej(new Error('lib'))); s.onerror = () => rej(new Error('net')); document.head.appendChild(s); });
  return heicLib;
}
async function viaHeic(file) {
  const heic2any = await loadHeic(); const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.85 });
  const blob = Array.isArray(out) ? out[0] : out; return native(blob);
}

// natija: { ok:true, data } yoki { ok:false, why }
export async function toJpeg(file) {
  const kind = await sniff(file); let dec = await native(file); let note = '';
  if (!dec && (kind === 'heic' || kind === 'avif' || kind.startsWith('ftyp'))) {
    try { dec = await viaHeic(file); } catch (e) { note = e.message === 'net' ? ' (konvertor yuklanmadi — internetni tekshiring)' : ' (HEIC ni o\'girib bo\'lmadi)'; }
  }
  if (!dec || !dec.w || !dec.h) return { ok: false, why: `${kind.toUpperCase()}, ${(file.size / 1e6).toFixed(1)} MB${note}` };
  try {
    const s = Math.min(1, MAXSIDE / Math.max(dec.w, dec.h)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(dec.w * s)); c.height = Math.max(1, Math.round(dec.h * s));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); // shaffof PNG/GIF/SVG oq fonda
    g.drawImage(dec.src, 0, 0, c.width, c.height); dec.done();
    const d = c.toDataURL('image/jpeg', 0.82); return d.startsWith('data:image/jpeg') ? { ok: true, data: d } : { ok: false, why: kind.toUpperCase() + ' (kanvas)' };
  } catch { return { ok: false, why: `${kind.toUpperCase()}, ${(file.size / 1e6).toFixed(1)} MB (xotira yetmadi)` }; }
}
