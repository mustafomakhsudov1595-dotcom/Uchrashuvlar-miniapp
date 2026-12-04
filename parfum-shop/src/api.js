export const tg = window.Telegram?.WebApp;
export const som = (n) => Math.round(n || 0).toLocaleString('en-US').replace(/,/g, ' ') + ' so‘m';
export const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
// Sahifa boshqa joyda (masalan GitHub Pages) bo'lsa, API manzili VITE_API_BASE orqali beriladi
export const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
export const imgUrl = (u) => (u ? (u.startsWith('/img/') ? '.' + u : u.startsWith('/api/') ? BASE + u : u) : '');

export async function api(path, { method = 'GET', body, token, raw, type } = {}) {
  const headers = { 'x-init-data': tg?.initData || '' };
  if (token) headers.authorization = 'Bearer ' + token;
  if (body !== undefined && !raw) headers['content-type'] = 'application/json';
  if (raw) headers['content-type'] = type;
  const r = await fetch(BASE + '/api' + path, { method, headers, body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.error || 'Xatolik'); e.status = r.status; throw e; }
  return data;
}
