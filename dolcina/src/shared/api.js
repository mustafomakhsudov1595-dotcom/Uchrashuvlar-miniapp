const tg = window.Telegram?.WebApp;
export const initData = () => tg?.initData || '';

async function call(method, url, body, token) {
  const r = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Xatolik'), { status: r.status });
  return data;
}
export const api = {
  menu: () => call('GET', '/api/menu'),
  order: (o) => call('POST', '/api/orders', { ...o, initData: initData() }),
  myOrders: () => call('POST', '/api/my-orders', { initData: initData() }),
};
export const adminApi = (token) => ({
  login: (password) => call('POST', '/api/admin/login', { password, initData: initData() }),
  data: () => call('GET', '/api/admin/data', null, token),
  saveProduct: (p) => call('POST', '/api/admin/product', p, token),
  delProduct: (id) => call('DELETE', '/api/admin/product/' + id, null, token),
  saveCategory: (c) => call('POST', '/api/admin/category', c, token),
  delCategory: (id) => call('DELETE', '/api/admin/category/' + id, null, token),
  saveSettings: (s) => call('POST', '/api/admin/settings', s, token),
  status: (id, status) => call('POST', `/api/admin/order/${id}/status`, { status }, token),
  saveBranch: (b) => call('POST', '/api/admin/branch', b, token),
  delBranch: (id) => call('DELETE', '/api/admin/branch/' + id, null, token),
  setupBot: () => call('POST', '/api/admin/setup-bot', {}, token),
  upload: (dataUrl) => call('POST', '/api/admin/upload', { dataUrl }, token),
});
