// Narx kuzatuvi, zaxira nusxa va vaqti-vaqti bilan ishlaydigan vazifalar (cron)
import { clientIp, rateLimit, trimOrNull, todayTashkent } from './util.js';
import { sendTelegram } from './leads.js';

const PHONE_RE = /^[0-9+()\-\s]{7,40}$/;
const IATA = /^[A-Z]{3}$/;

export async function createAlert(env, ctx, request, input) {
  const ip = clientIp(request);
  if (!(await rateLimit(env, `alert:${ip}`, 6, 60))) return { ok: false, status: 429 };
  if (String(input.website ?? '').trim()) return { ok: true }; // honeypot
  const phone = trimOrNull(input.phone, 40), name = trimOrNull(input.name, 100);
  const from = String(input.from ?? '').toUpperCase(), to = String(input.to ?? '').toUpperCase();
  const max = parseInt(input.max_price, 10);
  const lang = ['ru', 'uz', 'en', 'ar'].includes(input.lang) ? input.lang : null;
  if (!name || !phone || !PHONE_RE.test(phone) || !IATA.test(from) || !IATA.test(to)) return { ok: false, status: 422 };
  const res = await env.DB.prepare('INSERT INTO price_alerts (name, phone, from_code, to_code, max_price, lang) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
    .bind(name, phone, from, to, Number.isInteger(max) && max > 0 ? max : null, lang).run();
  // adminga ham darrov xabar: yangi kuzatuv — bu ham potensial mijoz
  ctx.waitUntil(tg(env, `🔔 Yangi narx kuzatuvi #${res.meta?.last_row_id}\n👤 ${name}\n📞 ${phone}\n✈️ ${from} → ${to}${max ? `\n💰 ${max} gacha` : ''}`).catch(() => {}));
  return { ok: true };
}

async function tg(env, text) {
  const s = await env.DB.prepare('SELECT telegram_bot_token AS t, telegram_chat_id AS c FROM settings WHERE id = 1').first();
  const token = trimOrNull(s?.t) || trimOrNull(env.TELEGRAM_BOT_TOKEN);
  const chat = trimOrNull(s?.c) || trimOrNull(env.TELEGRAM_CHAT_ID);
  if (!token || !chat) return false;
  return sendTelegram(token, chat, text);
}

/** Har bir faol kuzatuv uchun mos chipta bormi — bo'lsa adminga "mijozga qo'ng'iroq qiling" xabari */
export async function checkAlerts(env) {
  const today = todayTashkent();
  const alerts = (await env.DB.prepare(`SELECT * FROM price_alerts WHERE is_active = 1 AND (last_notified IS NULL OR last_notified < datetime('now', '-1 day'))`).all()).results ?? [];
  let sent = 0;
  for (const a of alerts) {
    const tk = await env.DB.prepare(
      `SELECT * FROM tickets WHERE is_active = 1 AND depart_date >= ?1 AND from_code = ?2 AND to_code = ?3 AND (?4 IS NULL OR price <= ?4) ORDER BY price ASC LIMIT 1`
    ).bind(today, a.from_code, a.to_code, a.max_price).first();
    if (!tk) continue;
    try {
      await tg(env, `✅ Narx kuzatuvi #${a.id} mos keldi!\n👤 ${a.name} · 📞 ${a.phone}\n✈️ ${a.from_code} → ${a.to_code}\n🗓 ${tk.depart_date} · 💰 ${tk.price} ${tk.currency}${a.max_price ? ` (kutgan: ${a.max_price} gacha)` : ''}\nMijozga qo‘ng‘iroq qiling yoki xabar yuboring.`);
      await env.DB.prepare("UPDATE price_alerts SET last_notified = datetime('now') WHERE id = ?1").bind(a.id).run();
      sent++;
    } catch { /* keyingi safar urinadi */ }
  }
  return sent;
}

const BACKUP_TABLES = ['settings', 'page_images', 'sliders', 'features', 'stats', 'faqs', 'partners', 'direction_categories', 'directions', 'offers', 'flights', 'tickets', 'news', 'abouts', 'rules', 'reviews', 'price_alerts', 'leads', 'users'];

export async function buildBackup(env) {
  const out = { version: 1, created_at: new Date().toISOString(), tables: {} };
  for (const t of BACKUP_TABLES) {
    try {
      let rows = (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results ?? [];
      if (t === 'users') rows = rows.map(({ password_hash, ...r }) => r); // parol xeshlari zaxiraga kirmaydi
      if (t === 'settings') rows = rows.map((r) => ({ ...r, telegram_bot_token: r.telegram_bot_token ? '***' : null }));
      out.tables[t] = rows;
    } catch { /* jadval hali yo'q */ }
  }
  return out;
}

/** Kunlik zaxira: KV ga yoziladi, oxirgi 14 tasi saqlanadi */
export async function saveBackup(env) {
  if (!env.STATIC) return null;
  const data = await buildBackup(env);
  const key = `backup/${data.created_at.slice(0, 10)}.json`;
  await env.STATIC.put(key, JSON.stringify(data));
  const list = (await env.STATIC.list({ prefix: 'backup/' })).keys.map((k) => k.name).sort();
  for (const old of list.slice(0, Math.max(0, list.length - 14))) await env.STATIC.delete(old);
  return key;
}
