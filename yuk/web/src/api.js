const tg = window.Telegram?.WebApp;
tg?.ready?.();
tg?.expand?.();

const devUser = new URLSearchParams(location.search).get('dev'); // faqat server DEV_AUTH=1 bo'lsa ishlaydi

async function req(method, url, body) {
  const headers = { 'content-type': 'application/json', 'x-init-data': tg?.initData || '' };
  if (devUser) headers['x-dev-user'] = devUser;
  const r = await fetch('/api' + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Xatolik');
  return data;
}
export const api = {
  get: (u) => req('GET', u),
  post: (u, b) => req('POST', u, b || {}),
  del: (u) => req('DELETE', u),
};
export const toast = (m) => (tg?.showAlert ? tg.showAlert(m) : alert(m));
