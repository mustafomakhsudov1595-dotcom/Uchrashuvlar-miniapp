import { createContext, useContext, useEffect, useState } from 'react';
import { PRODUCTS as P0, CATEGORIES as C0 } from '../products.js';
import { ADDRESS, BOT_URL, DELIVERY_FEE, FREE_DELIVERY_FROM, MANAGER_USERNAME, MAP_URL, PHONE, SHOP_NAME, STICKERS_URL, TAGLINE, WORK_HOURS } from '../config.js';
import { apiCall } from './store.js';

// Server ishlamasa — ilova ichidagi (zaxira) ma'lumotlar ishlatiladi.
const FALLBACK = {
  products: P0, categories: C0.filter((c) => c.id !== 'all'),
  settings: { shop_name: SHOP_NAME, tagline: TAGLINE, phone: PHONE, address: ADDRESS, work_hours: WORK_HOURS, map_url: MAP_URL, manager: MANAGER_USERNAME, delivery_fee: String(DELIVERY_FEE), free_from: String(FREE_DELIVERY_FROM) },
};
const links = { STICKERS_URL, BOT_URL };
const Ctx = createContext(null);
const cached = () => { try { return JSON.parse(localStorage.getItem('y_shop') || 'null'); } catch { return null; } };

export function ShopProvider({ children }) {
  const [data, setData] = useState(() => cached() || FALLBACK);
  const [ready, setReady] = useState(!!cached());
  useEffect(() => {
    apiCall('/shop').then((d) => { setData(d); try { localStorage.setItem('y_shop', JSON.stringify(d)); } catch {} }).catch(() => {}).finally(() => setReady(true));
  }, []);
  return <Ctx.Provider value={{ ...data, ready, links }}>{children}</Ctx.Provider>;
}
export const useShop = () => useContext(Ctx);
export const deliveryCost = (sub, S) => (sub === 0 || sub >= Number(S.free_from) ? 0 : Number(S.delivery_fee) || 0);
