// ===== Rasm tayyorlash: har qanday telefondan (HEIC, katta, aylantirilgan) =====
export const IMG_ERR = "Bu rasmni o'qib bo'lmadi. Boshqa rasm tanlang yoki skrinshot qilib yuklang.";
const HEIC_ERR = "iPhone rasmini (HEIC) aylantirib bo'lmadi. Telefonda rasmni skrinshot qiling yoki Sozlamalar → Kamera → Formatlar → «Eng mos» ni tanlang.";

// Haqiqiy format birinchi baytlaridan aniqlanadi
async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return 'image/webp';
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) { // "ftyp"
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(brand)) return 'image/heic';
    if (/^(avif|avis)$/.test(brand)) return 'image/avif';
  }
  return '';
}

async function heicToJpeg(file) {
  // 1) zamonaviy libheif (iPhone 15/16, HDR va katta rasmlar), 2) eski, lekin boshqacha ishlaydigan zaxira
  try {
    const { heicTo } = await import('heic-to'); // faqat kerak bo'lganda yuklanadi
    return await heicTo({ blob: file, type: 'image/jpeg', quality: 0.9 });
  } catch (e1) {
    try {
      const { default: heic2any } = await import('heic2any');
      const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
      return Array.isArray(out) ? out[0] : out;
    } catch (e2) {
      console.warn('HEIC convert failed', e1, e2);
      throw e2;
    }
  }
}

async function decode(file) {
  const tries = [
    () => createImageBitmap(file, { imageOrientation: 'from-image' }),
    () => createImageBitmap(file),
  ];
  for (const t of tries) { try { return await t(); } catch {} }
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    return im;
  } catch { return null; } finally { setTimeout(() => URL.revokeObjectURL(url), 8000); }
}

const toBlob = (c, q) => new Promise((r) => c.toBlob(r, 'image/jpeg', q));

// HEIC konvertatsiyasi og'ir — bir vaqtda bittadan (telefon xotirasi uchun)
let heicChain = Promise.resolve();
const heicQueued = (file) => { const run = heicChain.then(() => heicToJpeg(file)); heicChain = run.catch(() => {}); return run; };

function draw(bmp, w, h, scale) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); // shaffof PNG qora bo'lib qolmasin
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

// Bitta o'qishdan: katta rasm (main) + kichik nusxa (thumb). Tez: odatda har biri bir marta kodlanadi.
export async function prepareImage(file, { max = 1400, thumbMax = 640, target = 900_000, withThumb = true } = {}) {
  let src = file;
  const kind = await sniff(file);
  const looksHeic = kind === 'image/heic' || /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name || '');
  if (looksHeic) { try { src = await heicQueued(file); } catch { throw new Error(HEIC_ERR); } }
  const bmp = await decode(src);
  if (!bmp) {
    const t = await sniff(src);
    if (['image/jpeg', 'image/png', 'image/webp'].includes(t) && src.size <= 1_400_000 && src.size > 1000) return { main: src.type === t ? src : new Blob([src], { type: t }), thumb: null };
    throw new Error(kind === 'image/avif' ? HEIC_ERR : IMG_ERR);
  }
  const w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
  let scale = Math.min(1, max / Math.max(w, h));
  let main = null;
  for (let attempt = 0; attempt < 4 && !(main && main.size <= target); attempt++) {
    const c = draw(bmp, w, h, scale);
    main = await toBlob(c, attempt === 0 ? 0.82 : 0.68);
    c.width = c.height = 0;
    if (!(main && main.size <= target)) scale *= 0.8;
  }
  let thumb = null;
  if (withThumb) {
    const ts = Math.min(1, thumbMax / Math.max(w, h));
    const tc = draw(bmp, w, h, ts);
    thumb = await toBlob(tc, 0.74);
    tc.width = tc.height = 0;
  }
  bmp.close?.();
  if (!main) throw new Error(IMG_ERR);
  return { main, thumb };
}

// Eski nom: faqat bitta rasm (to'lov cheki uchun)
export async function shrink(file, max = 1600, target = 1_000_000) {
  return (await prepareImage(file, { max, target, withThumb: false })).main;
}

// Kichik nusxa manzili: /uploads/abc.jpg -> /uploads/abc_t.jpg (serverda bo'lmasa, asl rasm beriladi)
export const thumbOf = (u) => (typeof u === 'string' && u.startsWith('/uploads/') && !/_t\.\w+$/.test(u) ? u.replace(/(\.\w+)$/, '_t$1') : u);

// Bir nechta vazifani cheklangan parallellikda bajaradi
export async function pool(items, limit, worker) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await worker(items[i], i); }
  }));
  return out;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const t = document.createElement('textarea');
    t.value = text; t.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(t); t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    t.remove();
    return ok;
  }
}
