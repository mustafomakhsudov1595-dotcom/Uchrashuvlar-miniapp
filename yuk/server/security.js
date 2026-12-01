import crypto from 'node:crypto';

const ITER = 100000; // Cloudflare Workers PBKDF2 uchun maksimum
const hex = (b) => Buffer.from(b).toString('hex');
async function pbkdf2(pw, salt, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}
export async function hashPassword(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${hex(salt)}$${hex(await pbkdf2(pw, salt, ITER))}`;
}
export async function verifyPassword(pw, stored) {
  if (!stored) return false;
  const [kind, iter, s, h] = stored.split('$');
  if (kind !== 'pbkdf2') return false;
  const a = Buffer.from(await pbkdf2(pw, Buffer.from(s, 'hex'), Number(iter))), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export const newToken = () => crypto.randomBytes(32).toString('hex');

// Parol tanlab ko'rishni sekinlashtirish: kalit bo'yicha 15 daqiqada 10 ta xato
export function createLimiter(max = 10, windowMs = 15 * 60 * 1000) {
  const hits = new Map();
  return {
    blocked(key) {
      const now = Date.now();
      const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
      hits.set(key, arr);
      return arr.length >= max;
    },
    fail(key) { hits.set(key, [...(hits.get(key) || []), Date.now()]); },
    reset(key) { hits.delete(key); },
  };
}
