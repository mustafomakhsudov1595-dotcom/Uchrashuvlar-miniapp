// Parol xeshlash (PBKDF2) va imzolangan sessiya cookie'si (HMAC-SHA256)
const enc = new TextEncoder();

const b64u = {
  enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
};

const ITER = 100000; // Workers PBKDF2 uchun maksimal

async function pbkdf2(password, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt);
  return `pbkdf2$${ITER}$${b64u.enc(salt)}$${b64u.enc(hash)}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, iter, salt, hash] = String(stored).split('$');
  if (scheme !== 'pbkdf2' || Number(iter) !== ITER) return false;
  const calc = new Uint8Array(await pbkdf2(password, b64u.dec(salt)));
  const want = b64u.dec(hash);
  if (calc.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < calc.length; i++) diff |= calc[i] ^ want[i];
  return diff === 0;
}

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u.enc(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

export const SESSION_COOKIE = 'uza_session';
const TTL = 60 * 60 * 24 * 7; // 7 kun

export async function createSession(env, user, secure = true) {
  // `pv` — parol o'zgarsa eski sessiyalar bekor bo'lishi uchun parol xeshining oxiri
  const payload = b64u.enc(
    enc.encode(JSON.stringify({ uid: user.id, exp: Math.floor(Date.now() / 1000) + TTL, pv: String(user.password_hash).slice(-12) }))
  );
  const sig = await hmac(env.SESSION_SECRET, payload);
  return `${SESSION_COOKIE}=${payload}.${sig}; Path=/; Max-Age=${TTL}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}

export const clearSessionCookie = (secure = true) =>
  `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;

export async function readSession(env, cookieValue) {
  if (!cookieValue || !env.SESSION_SECRET) return null;
  const [payload, sig] = cookieValue.split('.');
  if (!payload || !sig) return null;
  const expect = await hmac(env.SESSION_SECRET, payload);
  if (expect.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expect.length; i++) diff |= expect.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(b64u.dec(payload)));
  } catch {
    return null;
  }
  if (!data.exp || data.exp < Date.now() / 1000) return null;
  const user = await env.DB.prepare('SELECT id, name, email, password_hash FROM users WHERE id = ?1').bind(data.uid).first();
  if (!user || String(user.password_hash).slice(-12) !== data.pv) return null;
  return { id: user.id, name: user.name, email: user.email };
}
