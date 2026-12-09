import { initData } from './telegram.js';
import { t } from './i18n/index.js';
export const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
const dev = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('dev') : null; // faqat lokal sinov (server ALLOW_DEV=1 bo'lsa ishlaydi)
export class ApiError extends Error { constructor(msg, status, key) { super(msg); this.status = status; this.key = key; } }
export async function api(path, { method = 'GET', body, query } = {}) {
  const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)])) : '';
  const headers = { 'x-init-data': initData };
  if (dev) headers['x-dev-uid'] = dev;
  if (body !== undefined) headers['content-type'] = 'application/json';
  let r;
  try { r = await fetch(`${BASE}/api${path}${qs}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }); } catch { throw new ApiError(t('err.offline'), 0, 'offline'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(j.error || t('err.server'), r.status, j.key);
  return j;
}
