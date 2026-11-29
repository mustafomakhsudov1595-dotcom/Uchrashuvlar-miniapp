import { initData } from './tg.js';

export async function api(path, { method = 'GET', body, raw, headers } = {}) {
  const r = await fetch('/api' + path, {
    method,
    headers: {
      'x-init-data': initData,
      ...(body && !raw ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Xatolik');
  return j;
}

export const money = (n) => new Intl.NumberFormat('ru-RU').format(n || 0) + " so'm";
