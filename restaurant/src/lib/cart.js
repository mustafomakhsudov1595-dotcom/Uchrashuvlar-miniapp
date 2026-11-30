import { useEffect, useState } from 'react';
import { haptic } from './tg.js';

const KEY = 'lenzor-cart-v1';

export function useCart() {
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
  });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch {} }, [cart]);
  const change = (id, d) => {
    haptic();
    setCart((c) => {
      const q = (c[id] || 0) + d;
      const n = { ...c };
      if (q <= 0) delete n[id]; else n[id] = Math.min(q, 99);
      return n;
    });
  };
  return { cart, change, clear: () => setCart({}) };
}

export const fmt = (n, cur) => Math.round(n).toLocaleString('ru-RU') + (cur ? ' ' + cur : '');
