const tg = window.Telegram?.WebApp;
tg?.ready?.();
tg?.expand?.();
export const inTelegram = !!tg?.initData;

const devUser = new URLSearchParams(location.search).get('dev'); // faqat server DEV_AUTH=1 bo'lsa ishlaydi
const KEY = 'yuk_token';
export const getToken = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const setToken = (t) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* ignore */ } };

async function req(method, url, body) {
  const headers = { 'content-type': 'application/json' };
  const token = getToken();
  if (inTelegram) headers['x-init-data'] = tg.initData;
  else if (token) headers.authorization = `Bearer ${token}`;
  if (devUser) headers['x-dev-user'] = devUser;
  // Tarmoq uzilishi yoki 502/503 bo'lsa o'qish so'rovlari 2 marta qayta uriniladi (yozish so'rovlari takrorlanmaydi)
  let r;
  for (let i = 0; ; i++) {
    try { r = await fetch('/api' + url, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { if (method === 'GET' && i < 2) { await new Promise((ok) => setTimeout(ok, 600 * (i + 1))); continue; } throw Object.assign(new Error("Internet bilan aloqa yo'q. Qayta urinib ko'ring"), { status: 0 }); }
    if (method === 'GET' && [502, 503, 504].includes(r.status) && i < 2) { await new Promise((ok) => setTimeout(ok, 600 * (i + 1))); continue; }
    break;
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Xatolik'), { status: r.status });
  return data;
}
export const api = {
  get: (u) => req('GET', u),
  post: (u, b) => req('POST', u, b || {}),
  put: (u, b) => req('PUT', u, b || {}),
  del: (u) => req('DELETE', u),
};
export const notice = (m) => (tg?.showAlert ? tg.showAlert(m) : alert(m));
export const openLink = (url) => (tg?.openLink ? tg.openLink(url) : window.open(url, '_blank'));

// Chek rasmini brauzerda siqadi (eni 1280 gacha, JPEG) — server 700 KB dan kattasini qabul qilmaydi
export async function compressImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('Faqat rasm yuklang');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Rasmni o‘qib bo‘lmadi')); i.src = url; });
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.78, 0.6, 0.45, 0.3]) {
      const data = c.toDataURL('image/jpeg', q);
      if (data.length < 900000) return data;
    }
    throw new Error('Rasm juda katta');
  } finally { URL.revokeObjectURL(url); }
}
