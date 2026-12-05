// Umumiy yordamchi funksiyalar

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Matnni xavfsiz paragraflarga aylantiradi (HTML ruxsat etilmaydi). */
export function paragraphs(text) {
  const t = String(text ?? '').replace(/\r\n?/g, '\n').trim();
  if (!t) return '';
  return t
    .split(/\n{2,}/)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function excerpt(text, limit = 160) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  return t.length > limit ? t.slice(0, limit).replace(/\s+\S*$/, '') + '…' : t;
}

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });

export const html = (body, status = 200, headers = {}) =>
  new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', ...headers },
  });

export function parseCookies(request) {
  const out = {};
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

/** Toshkent vaqti bo'yicha bugungi sana (YYYY-MM-DD). */
export function todayTashkent() {
  return new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10);
}

export function clientIp(request) {
  const fwd = request.headers.get('x-forwarded-host');
  if (fwd && /^[a-z0-9-]+\.(netlify|vercel)\.app$/i.test(fwd)) {
    const x = String(request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    if (x) return x;
  }
  return request.headers.get('cf-connecting-ip') || '0.0.0.0';
}

export const trimOrNull = (v, max) => {
  if (v === null || v === undefined || typeof v === 'object') return null;
  const s = String(v).replace(/\r\n?/g, '\n').trim();
  if (!s) return null;
  return max ? [...s].slice(0, max).join('') : s;
};

/** Oddiy D1 asosidagi tezlik cheklovi: `limit` ta so'rov / `windowSec` soniya. */
export async function rateLimit(env, key, limit, windowSec = 60) {
  const windowId = Math.floor(Date.now() / 1000 / windowSec);
  await env.DB.prepare(
    'INSERT INTO rate_limits (key, window, count) VALUES (?1, ?2, 1) ON CONFLICT(key, window) DO UPDATE SET count = count + 1'
  ).bind(key, windowId).run();
  const row = await env.DB.prepare('SELECT count FROM rate_limits WHERE key = ?1 AND window = ?2').bind(key, windowId).first();
  if (Math.random() < 0.02) {
    await env.DB.prepare('DELETE FROM rate_limits WHERE window < ?1').bind(windowId - 5).run();
  }
  return (row?.count ?? 1) <= limit;
}

const TRANSLIT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h' };

export function slugify(s) {
  return String(s ?? '')
    .toLowerCase()
    .split('')
    .map((c) => TRANSLIT[c] ?? c)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}
