import { initData } from './tg.js';

export const webToken = () => { try { return localStorage.getItem('coco-admin-token') || ''; } catch { return ''; } };
export const setWebToken = (t) => { try { t ? localStorage.setItem('coco-admin-token', t) : localStorage.removeItem('coco-admin-token'); } catch {} };

export async function api(path, { method = 'GET', body, raw, headers } = {}) {
  const r = await fetch('/api' + path, {
    method,
    headers: {
      'x-init-data': initData,
      ...(webToken() ? { 'x-admin-token': webToken() } : {}),
      ...(body && !raw ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Xatolik'); e.status = r.status; throw e; }
  return j;
}

export const money = (n) => new Intl.NumberFormat('ru-RU').format(n || 0) + " so'm";
