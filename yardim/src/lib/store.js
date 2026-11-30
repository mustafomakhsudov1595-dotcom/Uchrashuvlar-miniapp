import { useCallback, useEffect, useState } from 'react';

export const tg = window.Telegram?.WebApp;
export const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
export const notify = (t = 'success') => { try { tg?.HapticFeedback?.notificationOccurred(t); } catch {} };

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
function usePersist(key, init) {
  const [v, setV] = useState(() => read(key, init));
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }, [key, v]);
  return [v, setV];
}

export function useCart() {
  const [cart, setCart] = usePersist('y_cart', {});
  const change = useCallback((id, d) => {
    haptic();
    setCart((c) => {
      const q = (c[id] || 0) + d, n = { ...c };
      if (q <= 0) delete n[id]; else n[id] = Math.min(q, 99);
      return n;
    });
  }, [setCart]);
  return [cart, change, () => setCart({})];
}

export function useFavs() {
  const [favs, setFavs] = usePersist('y_favs', []);
  const toggle = (id) => { haptic(); setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id])); };
  return [favs, toggle];
}

export function useOrders() {
  const [orders, setOrders] = usePersist('y_orders', []);
  const add = (o) => { const n = { ...o, date: new Date().toISOString(), status: 'new' }; setOrders((l) => [n, ...l]); return n; };
  const sync = useCallback(async () => {
    const ids = read('y_orders', []).map((o) => o.id).slice(0, 50);
    if (!ids.length) return;
    try {
      const st = await apiCall('/orders/status', { ids });
      setOrders((l) => l.map((o) => (st[o.id] && st[o.id] !== o.status ? { ...o, status: st[o.id] } : o)));
    } catch {}
  }, [setOrders]);
  return [orders, add, sync];
}

export const fmt = (n, cur = "so'm") => n.toLocaleString('ru-RU').replace(/ /g, ' ') + ' ' + cur;
export const img = (f) => (f && f.startsWith('u:') ? `https://yardim-bot.uchrashuvlar-mini-app.workers.dev/api/img/${f.slice(2)}` : `./img/${f}`);
export const openLink = (url) => {
  try {
    if (url.startsWith('https://t.me/') && tg?.openTelegramLink) return tg.openTelegramLink(url);
    if (tg?.openLink && url.startsWith('http')) return tg.openLink(url);
  } catch {}
  window.open(url, '_blank');
};
export const fmtDate = (iso) => {
  const d = new Date(iso), p = (x) => String(x).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} · ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/* ---------- Server (API) ---------- */
export const API = 'https://yardim-bot.uchrashuvlar-mini-app.workers.dev';
export const imgSrc = (f) => (f && f.startsWith('u:') ? `${API}/api/img/${f.slice(2)}` : `./img/${f}`);

export async function apiCall(path, body) {
  const r = await fetch(API + '/api' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Xatolik');
  return d;
}
