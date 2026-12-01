// Oddiy rasmlar (JPEG/PNG/WebP/GIF/BMP/AVIF) fon oqimida o'qiladi va kichraytiriladi. OffscreenCanvas talab qilinmaydi.
self.onmessage = async (e) => {
  try {
    const { file, max, hang } = e.data; if (hang) return;
    let bmp = null; const tries = file.size > 5e6 ? [1600, 1000, 600] : [0, 1000, 600];
    for (const w of tries) { try { bmp = await createImageBitmap(file, w ? { resizeWidth: w, resizeQuality: 'medium' } : {}); if (bmp && bmp.width) break; } catch (_) { bmp = null; } }
    if (!bmp) { self.postMessage({ ok: false }); return; }
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (s < 1) { const out = await createImageBitmap(bmp, { resizeWidth: Math.max(1, Math.round(bmp.width * s)), resizeHeight: Math.max(1, Math.round(bmp.height * s)), resizeQuality: 'high' }); bmp.close(); self.postMessage({ ok: true, bmp: out }, [out]); }
    else self.postMessage({ ok: true, bmp }, [bmp]);
  } catch (_) { self.postMessage({ ok: false }); }
};
