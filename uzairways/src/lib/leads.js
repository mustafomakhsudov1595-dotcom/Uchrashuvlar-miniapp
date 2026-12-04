// Arizalar: tekshirish, saqlash va Telegramga xabar yuborish
import { clientIp, rateLimit, trimOrNull } from './util.js';

export const SOURCES = ['contact', 'alert', 'offer', 'ticket', 'direction', 'schedule', 'callback', 'news', 'service', 'other'];
export const STATUSES = ['new', 'in_progress', 'sold', 'done', 'lost', 'spam'];
const PHONE_RE = /^[0-9+()\-\s]{7,40}$/;
export const HONEYPOT = 'website';

export function validateLead(input) {
  const errors = {};
  const name = trimOrNull(input.name, 100);
  const phone = trimOrNull(input.phone, 40);
  const message = trimOrNull(input.message, 2000);
  const subject = trimOrNull(input.subject, 255);
  const page = trimOrNull(input.page, 500);
  let source = trimOrNull(input.source, 30);
  if (!name) errors.name = ['name_required'];
  if (!phone || !PHONE_RE.test(phone)) errors.phone = ['phone_invalid'];
  if (source && !SOURCES.includes(source)) errors.source = ['source_invalid'];
  if (Object.keys(errors).length) return { errors };
  const tid = parseInt(input.ticket_id, 10);
  return { data: { name, phone, message, subject, page, source: source || null, ticket_id: Number.isInteger(tid) && tid > 0 ? tid : null } };
}

/** Taqdim etilgan so'rovni (JSON yoki form) oddiy obyektga aylantiradi */
export async function readBody(request) {
  const type = request.headers.get('content-type') || '';
  try {
    if (type.includes('application/json')) return (await request.json()) ?? {};
    const form = await request.formData();
    return Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : '']));
  } catch {
    return {};
  }
}

export async function createLead(env, ctx, request, input) {
  // honeypot: bot to'ldirgan bo'lsa, jim "muvaffaqiyatli" javob beriladi, lekin saqlanmaydi
  const honey = input[HONEYPOT];
  if (honey !== undefined && String(honey).trim() !== '') return { ok: true, saved: false };

  const ip = clientIp(request);
  if (!(await rateLimit(env, `lead:${ip}`, 10, 60))) return { ok: false, status: 429, errors: { _: ['rate_limited'] } };

  const { data, errors } = validateLead(input);
  if (errors) return { ok: false, status: 422, errors };

  const res = await env.DB.prepare(
    `INSERT INTO leads (name, phone, comment, source, subject, page, status, ip, ticket_id) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'new', ?7, ?8)`
  ).bind(data.name, data.phone, data.message, data.source, data.subject, data.page, ip, data.ticket_id).run();

  const id = res.meta?.last_row_id;
  ctx.waitUntil(notifyTelegram(env, { id, ...data }).catch(() => {}));
  return { ok: true, saved: true, id };
}

const esc = (s) => String(s ?? '');

export function leadMessage(l) {
  const lines = ['🛫 Yangi ariza' + (l.id ? ` #${l.id}` : ''), `👤 ${esc(l.name)}`, `📞 ${esc(l.phone)}`];
  if (l.subject) lines.push(`✈️ ${esc(l.subject)}`);
  if (l.message) lines.push(`💬 ${esc(l.message)}`);
  if (l.source) lines.push(`📍 Manba: ${esc(l.source)}`);
  if (l.page) lines.push(`🔗 ${esc(l.page)}`);
  return lines.join('\n');
}

export async function sendTelegram(token, chatId, text) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000), disable_web_page_preview: true }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    let description = '';
    try {
      description = (await res.json()).description ?? '';
    } catch {}
    // tokenni xato matniga chiqarmaymiz
    throw new Error(`Telegram ${res.status}: ${String(description).replaceAll(token, '***')}`);
  }
  return true;
}

export async function notifyTelegram(env, lead) {
  const s = await env.DB.prepare('SELECT telegram_bot_token AS t, telegram_chat_id AS c FROM settings WHERE id = 1').first();
  const token = trimOrNull(s?.t) || trimOrNull(env.TELEGRAM_BOT_TOKEN);
  const chat = trimOrNull(s?.c) || trimOrNull(env.TELEGRAM_CHAT_ID);
  if (!token || !chat) return false;
  return sendTelegram(token, chat, leadMessage(lead));
}
