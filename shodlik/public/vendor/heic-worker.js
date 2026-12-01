// HEIC/HEIF: libheif (WASM) fon oqimida. Faqat Worker + WebAssembly kerak (OffscreenCanvas/ImageData shart emas).
// Natija: <=max px ga kichraytirilgan RGBA bufer (transfer), JPEG'ga asosiy oynada aylantiriladi.
function post(m, t) { self.postMessage(m, t || []); }
function box(src, w, h, rw, rh) { // quti filtri bilan kichraytirish
  const out = new Uint8ClampedArray(rw * rh * 4); const xr = w / rw, yr = h / rh;
  for (let y = 0; y < rh; y++) {
    const y0 = Math.floor(y * yr), y1 = Math.max(y0 + 1, Math.min(h, Math.floor((y + 1) * yr)));
    for (let x = 0; x < rw; x++) {
      const x0 = Math.floor(x * xr), x1 = Math.max(x0 + 1, Math.min(w, Math.floor((x + 1) * xr)));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) { let i = (yy * w + x0) * 4; for (let xx = x0; xx < x1; xx++, i += 4) { r += src[i]; g += src[i + 1]; b += src[i + 2]; a += src[i + 3]; n++; } }
      const o = (y * rw + x) * 4; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = a / n;
    }
  }
  return out;
}
self.onmessage = async (e) => {
  try {
    const { file, max, hang } = e.data; if (hang) return;
    post({ stage: 'dekoder yuklanmoqda' }); importScripts('libheif-bundle.js');
    const lib = await Promise.resolve(self.libheif());
    post({ stage: 'HEIC ochilmoqda' });
    const buf = new Uint8Array(await file.arrayBuffer()); const imgs = new lib.HeifDecoder().decode(buf);
    if (!imgs || !imgs.length) throw new Error('HEIC bo‘sh');
    const img = imgs[0]; const w = img.get_width(), h = img.get_height();
    post({ stage: 'rasm dekodlanmoqda (' + w + '×' + h + ')' });
    let out; try { out = { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }; } catch (_) { throw new Error('xotira yetmadi'); }
    await new Promise((res, rej) => img.display(out, (r) => (r ? res() : rej(new Error('dekodlash xatosi')))));
    post({ stage: 'kichraytirilmoqda' });
    const s = Math.min(1, max / Math.max(w, h)); const rw = Math.max(1, Math.round(w * s)), rh = Math.max(1, Math.round(h * s));
    const small = s < 1 ? box(out.data, w, h, rw, rh) : out.data;
    post({ ok: true, w: rw, h: rh, buf: small.buffer }, [small.buffer]);
  } catch (err) { post({ ok: false, why: String((err && err.message) || err).slice(0, 60) }); }
};
