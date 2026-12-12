'use strict';
// Yozuv yordamchisi: matnni tuzatadi, chiroyli/rasmiy/doʻstona qiladi, qisqartiradi yoki tarjima qiladi.
// /matn — menyu. Tezkor: "rasmiy qil: <matn>", "tuzat: <matn>", "tarjima ruscha: <matn>". Matn yoki ovoz bilan.
const S = require('./_shared');
const { tg, esc } = S;

const MAX_IN = 2500;
const send = (chat, text, markup) => tg('sendMessage', { chat_id: chat, text: String(text).slice(0, 3900), parse_mode: 'HTML', reply_markup: markup, disable_web_page_preview: true });
const BASE = 'You are a careful writing assistant. Output ONLY the resulting text: no quotes around it, no explanations, no preface, no notes. Keep every name, number, date, amount, phone number, link and @username exactly as in the original. Never add facts or details that are not in the original. Keep the same person (I/we/you) and the same meaning. Write natural, fluent text like a native speaker. Uzbek must be in Latin script.';
const STYLES = {
  g: { name: '✅ Tuzatilgan', btn: '✅ Tuzat', rule: 'Fix spelling, grammar and punctuation ONLY. Keep the wording, tone, language and length as they are.' },
  b: { name: '✨ Chiroyli', btn: '✨ Chiroyli', rule: 'Rewrite the text so it reads clear, polished and natural in the same language, keeping the meaning and roughly the same length.' },
  f: { name: '👔 Rasmiy', btn: '👔 Rasmiy', rule: 'Rewrite in a polite, formal business tone suitable for a client or an official message, in the same language. Use respectful "Siz" form if the language is Uzbek.' },
  d: { name: '🤝 Doʻstona', btn: '🤝 Doʻstona', rule: 'Rewrite in a warm, friendly, relaxed but still respectful tone, in the same language.' },
  s: { name: '✂️ Qisqa', btn: '✂️ Qisqa', rule: 'Shorten to the essentials (about half the length), keep all key facts, in the same language.' },
  u: { name: '🇺🇿 Oʻzbekcha', btn: '🇺🇿 Oʻzbekcha', rule: 'Translate into Uzbek (Latin script, with proper oʻ and gʻ letters). Natural phrasing, not word by word.' },
  r: { name: '🇷🇺 Ruscha', btn: '🇷🇺 Ruscha', rule: 'Translate into Russian. Natural phrasing, not word by word.' },
  e: { name: '🇬🇧 Inglizcha', btn: '🇬🇧 Inglizcha', rule: 'Translate into English. Natural phrasing, not word by word.' },
};
const kb = (extra) => ({ inline_keyboard: [
  [{ text: STYLES.g.btn, callback_data: 'wr:g' }, { text: STYLES.b.btn, callback_data: 'wr:b' }],
  [{ text: STYLES.f.btn, callback_data: 'wr:f' }, { text: STYLES.d.btn, callback_data: 'wr:d' }, { text: STYLES.s.btn, callback_data: 'wr:s' }],
  [{ text: STYLES.u.btn, callback_data: 'wr:u' }, { text: STYLES.r.btn, callback_data: 'wr:r' }, { text: STYLES.e.btn, callback_data: 'wr:e' }],
  ...(extra ? [extra] : []),
] });

// "rasmiy qil: ..." kabi tezkor soʻzlar: uslub kodi
const HEAD = [
  [/^tuzat(?:ib\s+ber)?|^xatolarni\s+tuzat|^исправь/i, 'g'], [/^chiroyli(?:\s+(?:qil|yoz|qilib\s+yoz))?|^красиво/i, 'b'], [/^rasmiy(?:\s+(?:qil|yoz|qilib\s+yoz))?|^официально/i, 'f'],
  [/^do['ʻ’`]?stona(?:\s+(?:qil|yoz|qilib\s+yoz))?|^дружелюбно/i, 'd'], [/^qisqartir(?:ib\s+ber)?|^qisqa\s+qil|^сократи/i, 's'],
  [/^tarjima(?:\s+qil)?\s+(?:o['ʻ’`]?zbekcha|uz)\b|^на\s+узбекский/i, 'u'], [/^tarjima(?:\s+qil)?\s+(?:ruscha|rus\s+tiliga|ru)\b|^переведи\s+на\s+русский|^на\s+русский/i, 'r'],
  [/^tarjima(?:\s+qil)?\s+(?:inglizcha|ingliz\s+tiliga|en)\b|^переведи\s+на\s+английский|^на\s+английский|^translate/i, 'e'],
];
function quick(text) {
  const m = String(text).match(/^\s*([^:\-–—\n]{3,40}?)\s*[:\-–—]\s*([\s\S]{2,})$/);
  if (!m) return null;
  const head = m[1].trim().replace(/\s+/g, ' ');
  for (const [re, code] of HEAD) if (new RegExp(`^(?:${re.source})$`, 'i').test(head)) return { code, text: m[2].trim() };
  if (/^(?:tarjima(?:\s+qil)?|перевод|перевести)$/i.test(head)) return { code: '', text: m[2].trim() }; // til tanlanmagan — tugmalar
  return null;
}

async function rewrite(chat, u, code, again) {
  const P = S.Tof(u).p, st = STYLES[code], w = u.wr;
  if (!st) return;
  if (!w || !w.t || Date.now() - w.at > 24 * 3600000) { await send(chat, '✍️ Matn topilmadi. Avval matnni yuboring: /matn'); return; }
  tg('sendChatAction', { chat_id: chat, action: 'typing' });
  const ext = require('./ext');
  const sys = `${BASE} ${st.rule}${again ? ' Use different wording than a typical first attempt.' : ''}`;
  const r = await ext.aiCall(u, sys, w.t.slice(0, MAX_IN), { auto: true });
  if (!r.text) { await send(chat, r.error === 'limit' ? P.aiLimit : P.aiFail, kb()); return; }
  const out = r.text.slice(0, 3400);
  await send(chat, `${st.name}\n\n<code>${esc(out)}</code>\n\n<i>Nusxa olish uchun matnga bosing.</i>`, kb([{ text: '🔁 Yana boshqacha', callback_data: `wr:${code}:r` }]));
}
async function offer(chat, u, text) {
  const t = String(text).trim();
  if (!t) { await send(chat, '✍️ Matn boʻsh. Matnni yuboring: /matn'); return true; }
  u.wr = { t: t.slice(0, MAX_IN), at: Date.now() };
  await send(chat, `✍️ <b>Qanday qilay?</b>\n\n<i>${esc(t.length > 300 ? `${t.slice(0, 300)}…` : t)}</i>${t.length > MAX_IN ? `\n\n⚠️ Matn uzun: faqat dastlabki ${MAX_IN} belgi olindi.` : ''}`, kb());
  return true;
}

async function onMessage(chat, u, cmd, args, text) {
  if (cmd === '/matn' || cmd === '/yozuv') {
    if (String(args || '').trim()) return offer(chat, u, args);
    u.state = { kind: 'wtext', at: Date.now() };
    await send(chat, '✍️ <b>Yozuv yordamchisi</b>\n\nMatnni yuboring (yozing yoki ovoz yuboring), men uni tuzataman, chiroyli, rasmiy yoki doʻstona qilaman, qisqartiraman yoki tarjima qilaman.\n\nTezkor usul: <code>rasmiy qil: matn</code>, <code>tuzat: matn</code>, <code>tarjima ruscha: matn</code>.\n\nBekor: /bekor');
    return true;
  }
  if (cmd || !text) return false;
  const st = u.state;
  if (st && st.kind === 'wtext') {
    u.state = null;
    if (st.at && Date.now() - st.at > 30 * 60000) return false;
    return offer(chat, u, text);
  }
  if (st) return false; // boshqa suhbat davom etmoqda
  const q = quick(text);
  if (!q) return false;
  if (S.parseQuick(q.text, u.tz).found.time && !q.code) return false;
  u.wr = { t: q.text.slice(0, MAX_IN), at: Date.now() };
  if (!q.code) return offer(chat, u, q.text);
  await rewrite(chat, u, q.code, false);
  return true;
}
async function onCallback(ctx, u, act, a, b) {
  if (act === 'wr') await rewrite(ctx.chat, u, a, b === 'r');
  return '';
}
module.exports = { onMessage, onCallback, quick, ACTS: ['wr'] };
