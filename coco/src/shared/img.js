// Rasmni o'qiydi: avval createImageBitmap, bo'lmasa <img>, bo'lmasa asl faylni yuboradi
async function decode(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {}
  try { return await createImageBitmap(file); } catch {}
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    return im;
  } catch { return null; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}

// Fayl haqiqatan rasm ekanini birinchi baytlaridan aniqlaydi
async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return 'image/webp';
  return '';
}
export const IMG_ERR = "Bu rasm formati qo'llab-quvvatlanmaydi (HEIC bo'lishi mumkin). Boshqa rasm tanlang yoki telefonda JPG/PNG qiling.";

// Rasmni brauzerda kichraytirib JPEG qiladi. Natija: Blob (type bilan)
export async function shrink(file, max = 1280, q = 0.85) {
  const src = await decode(file);
  if (!src) {
    // O'qib bo'lmadi: haqiqiy JPG/PNG/WEBP (sarlavhasi bo'yicha) va kichik bo'lsa, asl faylni yuboramiz
    const type = await sniff(file);
    if (type && file.size <= 1_400_000 && file.size > 1000) return file.type === type ? file : new Blob([file], { type });
    throw new Error(IMG_ERR);
  }
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); // shaffof PNG qora bo'lib qolmasligi uchun
  ctx.drawImage(src, 0, 0, c.width, c.height);
  src.close?.();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
  if (!blob) throw new Error(IMG_ERR);
  return blob;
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
