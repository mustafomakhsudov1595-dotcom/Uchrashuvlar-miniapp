import { useEffect, useState } from 'react';
import { API_URL } from '../config.js';
import { DEFAULT_MENU } from '../menu.js';

export const base = () => API_URL.replace(/\/$/, '');
// rasm manbasi: "u:<id>" — serverga yuklangan, aks holda ilova ichidagi fayl
export const imgSrc = (ref) => (!ref ? '' : ref.startsWith('u:') ? `${base()}/api/img/${ref.slice(2)}` : /^(https?:|data:|\/)/.test(ref) ? ref : `./img/${ref}`);
export const imgsOf = (it) => (Array.isArray(it.images) ? it.images : []);

const KEY = 'sz-menu-v2';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

export function useMenuData() {
  const [d, setD] = useState(() => load() || { menu: DEFAULT_MENU, settings: { acceptOrders: true, deliveryFee: 0, minDelivery: 0, notice: '' } });
  useEffect(() => {
    let off = false;
    fetch(base() + '/api/menu').then((r) => r.json()).then((j) => {
      if (off) return;
      const n = { menu: j.menu || DEFAULT_MENU, settings: j.settings };
      setD(n);
      try { localStorage.setItem(KEY, JSON.stringify(n)); } catch {}
    }).catch(() => {});
    return () => { off = true; };
  }, []);
  const cats = d.menu.categories;
  const items = d.menu.items.filter((i) => !i.hidden && i.price > 0);
  return { cats, items, settings: d.settings };
}
