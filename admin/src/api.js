export const API = 'https://yardim-bot.uchrashuvlar-mini-app.workers.dev';
export const MINI = 'https://yardim-uz.uchrashuvlar-mini-app.workers.dev';

let token = (() => { try { return localStorage.getItem('ya_token') || ''; } catch { return ''; } })();
export const hasToken = () => !!token;
export const setToken = (t) => { token = t; try { t ? localStorage.setItem('ya_token', t) : localStorage.removeItem('ya_token'); } catch {} };

export async function call(path, method = 'GET', body) {
  const r = await fetch(API + '/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== '/admin/login') { setToken(''); window.dispatchEvent(new Event('ya-logout')); }
  if (!r.ok) throw new Error(d.error || 'Xatolik');
  return d;
}

export const imgUrl = (img) => (!img ? '' : img.startsWith('u:') ? `${API}/api/img/${img.slice(2)}` : `${MINI}/img/${img}`);
export const money = (n) => Math.round(n || 0).toLocaleString('ru-RU').replace(/ /g, ' ');
export const fmtDate = (ms) => { const d = new Date(ms), p = (x) => String(x).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };

export const STATUS = {
  new: { t: 'Yangi', c: '#B81904' },
  confirmed: { t: 'Tasdiqlangan', c: '#7891CC' },
  shipping: { t: "Yo'lda", c: '#d98a00' },
  delivered: { t: 'Yetkazildi', c: '#1a8a4a' },
  cancelled: { t: 'Bekor', c: '#7a7f85' },
};

// Rasmni kichraytirib (800px, webp) yuklash
export async function uploadImage(file) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((res) => c.toBlob(res, 'image/webp', 0.85));
  const data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
  return (await call('/admin/upload', 'POST', { mime: 'image/webp', data })).img;
}
