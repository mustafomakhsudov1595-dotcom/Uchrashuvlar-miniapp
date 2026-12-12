'use strict';
// Xotira daftari: fikr, gʻoya, aytilgan gap, raqam — "yozib qoʻy" deysiz, keyin "… haqida nima yozgandim?" deb soʻraysiz.
// /xotira (menyu), /daftar, /topish <soʻz>. Matn yoki ovoz bilan. Maʼlumot shaxsiy (u.notes), faqat egasida.
const S = require('./_shared');
const { tg, esc } = S;

const MAX_NOTES = 500, MAX_LEN = 2000, PAGE = 5;
const send = (chat, text, markup) => tg('sendMessage', { chat_id: chat, text: String(text).slice(0, 3900), parse_mode: 'HTML', reply_markup: markup, disable_web_page_preview: true });
const show = (ctx, text, markup) => (ctx.mid
  ? tg('editMessageText', { chat_id: ctx.chat, message_id: ctx.mid, text: String(text).slice(0, 3900), parse_mode: 'HTML', reply_markup: markup || { inline_keyboard: [] }, disable_web_page_preview: true })
  : send(ctx.chat, text, markup));
const MINE = ['ntext', 'nsearch'];

const list = (u) => (Array.isArray(u.notes) ? u.notes : (u.notes = []));
const dateOf = (u, n) => { const d = S.isoOfLocal(S.localNow(u.tz, n.at || Date.now())); return `${d.slice(8)}.${d.slice(5, 7)}`; };
const short = (s, n) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const newNoteId = (arr) => { for (;;) { const id = Math.random().toString(36).slice(2, 8); if (!arr.some((x) => x.id === id)) return id; } };

/* ---------- saqlash ---------- */
function addNote(u, raw) {
  const t = String(raw || '').replace(/\s+$/g, '').replace(/^\s+/g, '').slice(0, MAX_LEN);
  if (!t) return null;
  const arr = list(u), now = Date.now();
  const dup = arr.find((x) => x.t === t && now - x.at < 60000); // bir xil matn 1 daqiqada ikki marta yozilmasin
  if (dup) return dup;
  const n = { id: newNoteId(arr), t, at: now };
  arr.push(n);
  while (arr.length > MAX_NOTES) { // eng eskisini (muhim emasini) oʻchiramiz
    const i = arr.findIndex((x) => !x.pin);
    arr.splice(i < 0 ? 0 : i, 1);
  }
  return n;
}

/* ---------- qidirish ---------- */
const norm = (s) => String(s || '').toLowerCase().replace(/[ʻʼ’‘`´']/g, '').replace(/[^a-z0-9а-яёўқғҳ\s]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(('nima deb yozgandim yozganman yozgan yozganmidim yozib qoygandim qoyganman qoygan qoydim qoyib haqida boyicha bor edi men mening qayerga qayerda qachon kim bu shu menga topib ber bering aytib esla eslab eslatib ' +
  'что я записывал записал записала про об мне найди скажи what did write note about me my find').split(' '));
const terms = (q) => [...new Set(norm(q).split(' ').filter((w) => w.length >= 2 && !STOP.has(w)))];
const stem = (w) => (w.length >= 7 ? w.slice(0, w.length - 3) : w.length >= 5 ? w.slice(0, w.length - 1) : w); // oʻzbekcha qoʻshimchalar: Anvarga → anva
function search(u, q) {
  const ts = terms(q).map(stem);
  if (!ts.length) return [];
  return list(u).map((n) => {
    const t = norm(n.t); let hit = 0, score = 0;
    for (const w of ts) { const c = t.split(w).length - 1; if (c) { hit += 1; score += 1 + Math.min(c, 3) * 0.25; } }
    return { n, hit, score: score + (n.pin ? 0.2 : 0) };
  }).filter((x) => x.hit > 0).sort((a, b) => b.hit - a.hit || b.score - a.score || b.n.at - a.n.at).map((x) => x.n);
}

/* ---------- AI: faqat yozuvlar asosida javob ---------- */
async function askAi(u, q, cands) {
  if (!cands.length) return '';
  const ext = require('./ext');
  const rows = cands.map((n, i) => `${i + 1}. [${dateOf(u, n)}] ${short(n.t, 600)}`).join('\n');
  try {
    const r = await ext.aiCall(u, 'You answer a question using ONLY the personal notes provided. Reply in the language of the question (Uzbek in Latin script by default), in 1-3 short sentences, quoting the exact names, numbers and dates from the notes. If the notes do not contain the answer, reply with exactly: NOT_FOUND', `NOTES:\n${rows}\n\nQUESTION: ${q}`, { auto: true });
    const t = (r.text || '').trim();
    return !t || /NOT_FOUND/i.test(t) ? '' : t.slice(0, 700);
  } catch { return ''; }
}

const noteLine = (u, n, len = 260) => `${n.pin ? '📌 ' : ''}<b>${dateOf(u, n)}</b> · ${esc(short(n.t, len))}`;
const viewKb = (n) => ({ inline_keyboard: [[{ text: n.pin ? '📌 Muhimdan chiqarish' : '📌 Muhim', callback_data: `np:${n.id}` }, { text: '🗑 Oʻchirish', callback_data: `nd:${n.id}` }], [{ text: '⬅️ Daftar', callback_data: 'nl:0' }]] });

async function answerSearch(chat, u, q, nl) {
  tg('sendChatAction', { chat_id: chat, action: 'typing' });
  const all = list(u);
  if (!all.length) { await send(chat, '📝 Daftaringiz hali boʻsh. Masalan: <code>yozib qoʻy: Anvarning telefoni 90 123 45 67</code>', menuKb()); return; }
  const found = search(u, q);
  let say = '';
  if (nl || !found.length) say = await askAi(u, q, found.length ? found.slice(0, 8) : [...all].sort((a, b) => b.at - a.at).slice(0, 40));
  if (!found.length && !say) { await send(chat, `🔎 «${esc(short(q, 60))}» boʻyicha yozuv topilmadi.`, menuKb()); return; }
  const show5 = found.slice(0, 5);
  const body = show5.length ? `\n\n📝 <b>Yozuvlar:</b>\n${show5.map((n) => noteLine(u, n)).join('\n')}${found.length > 5 ? `\n… yana ${found.length - 5} ta` : ''}` : '';
  await send(chat, `${say ? `💡 ${esc(say)}` : `🔎 <b>Topildi: ${found.length}</b>`}${body}`, { inline_keyboard: [...show5.map((n) => [{ text: `${dateOf(u, n)} · ${short(n.t, 40)}`, callback_data: `nv:${n.id}` }]), [{ text: '📋 Daftar', callback_data: 'nl:0' }, { text: '🔎 Yana izlash', callback_data: 'nq:0' }]] });
}

/* ---------- koʻrinishlar ---------- */
const menuKb = () => ({ inline_keyboard: [[{ text: '➕ Yozish', callback_data: 'na:0' }, { text: '🔎 Qidirish', callback_data: 'nq:0' }], [{ text: '📋 Daftar', callback_data: 'nl:0' }, { text: '📌 Muhimlar', callback_data: 'nl:0:p' }]] });
async function showMenu(ctx, u) {
  return show(ctx, `📝 <b>Xotira daftari</b> (${list(u).length})\n\nFikr, gʻoya, raqam yoki gapni yozib qoʻying, keyin topib beraman.\n\n• <code>yozib qoʻy: Anvar 3 mln berishini aytdi</code>\n• <code>Anvar haqida nima yozgandim?</code>\n• ovozli xabar bilan ham boʻladi`, menuKb());
}
async function showList(ctx, u, page, pinned) {
  const all = [...list(u)].filter((n) => !pinned || n.pin).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at);
  if (!all.length) return show(ctx, pinned ? '📌 Muhim yozuv yoʻq.' : '📝 Daftar boʻsh.', menuKb());
  const pages = Math.ceil(all.length / PAGE), p = Math.min(Math.max(Number(page) || 0, 0), pages - 1), items = all.slice(p * PAGE, p * PAGE + PAGE);
  const nav = [];
  if (p > 0) nav.push({ text: '‹', callback_data: `nl:${p - 1}${pinned ? ':p' : ''}` });
  nav.push({ text: `${p + 1}/${pages}`, callback_data: `nl:${p}${pinned ? ':p' : ''}` });
  if (p < pages - 1) nav.push({ text: '›', callback_data: `nl:${p + 1}${pinned ? ':p' : ''}` });
  return show(ctx, `📝 <b>${pinned ? 'Muhim yozuvlar' : 'Daftar'}</b> (${all.length})\n\n${items.map((n) => noteLine(u, n, 120)).join('\n')}`, { inline_keyboard: [...items.map((n) => [{ text: `${n.pin ? '📌 ' : ''}${dateOf(u, n)} · ${short(n.t, 40)}`, callback_data: `nv:${n.id}` }]), nav, [{ text: '➕ Yozish', callback_data: 'na:0' }, { text: '🔎 Qidirish', callback_data: 'nq:0' }]] });
}
async function saved(chat, u, text) {
  const n = addNote(u, text);
  if (!n) { await send(chat, 'Yozish uchun matn kerak.', menuKb()); return true; }
  await send(chat, `✅ <b>Yozib qoʻydim.</b>\n\n${esc(short(n.t, 400))}`, { inline_keyboard: [[{ text: '📋 Daftar', callback_data: 'nl:0' }, { text: '↩️ Bekor qilish', callback_data: `ndy:${n.id}` }]] });
  return true;
}

/* ---------- gapdan tushunish ---------- */
const SAVE_HEAD = /^\s*(?:yozib\s+qo['ʻ’`]?y(?:ing|gin|ib\s+qo['ʻ’`]?y)?|yozib\s+qo['ʻ’`]?ying|eslab\s+qol(?:ing|gin)?|esimda\s+tut|esda\s+tut|xotiraga\s+(?:yoz|saqla)|daftarga\s+(?:yoz|saqla)|yozuvga\s+qo['ʻ’`]?sh|запиши|запомни|заметка|remember|note)\s*[:\-–—,.]?\s+([\s\S]+)$/i;
const SAVE_TAIL = /^([\s\S]{3,}?)[\s,]+(?:deb\s+)?(?:yozib\s+qo['ʻ’`]?y(?:ing|gin)?|eslab\s+qol(?:ing|gin)?|esda\s+tut|xotiraga\s+yoz)\s*[.!]*\s*$/i;
const ASK_RE = /nima\s+(?:deb\s+)?yozgan(?:dim|man|idim)|nima\s+yozib\s+qo['ʻ’`]?ygan(?:dim|man)|yozganmidim|yozib\s+qo['ʻ’`]?ganmidim|yozib\s+qo['ʻ’`]?ygan(?:dim|man)|nima\s+degan(?:dim)?\s*edim|nimaligini\s+yozgan|что\s+я\s+(?:записывал|записала|записал)|what\s+did\s+i\s+(?:write|note)/i;

async function onMessage(chat, u, cmd, args, text) {
  if (cmd === '/xotira' || cmd === '/daftar' || cmd === '/notes') {
    const a = String(args || '').trim();
    if (a) return saved(chat, u, a);
    await showMenu({ chat }, u); return true;
  }
  if (cmd === '/topish' || cmd === '/find') {
    if (!String(args || '').trim()) { u.state = { kind: 'nsearch', at: Date.now() }; await send(chat, '🔎 Nimani izlaymiz? Soʻz yoki savol yozing (yoki ovoz yuboring). Bekor: /bekor'); return true; }
    await answerSearch(chat, u, args, false); return true;
  }
  if (cmd || !text) return false;
  const st = u.state;
  if (st && MINE.includes(st.kind)) {
    u.state = null;
    if (st.at && Date.now() - st.at > 30 * 60000) return false; // eskirgan holat: oddiy xabar sifatida
    if (st.kind === 'ntext') return saved(chat, u, text);
    await answerSearch(chat, u, text, ASK_RE.test(text) || /\?\s*$/.test(text)); return true;
  }
  if (st) return false; // boshqa suhbat (uchrashuv, vazifa, ...) davom etmoqda
  if (S.parseQuick(text, u.tz).found.time) return false; // aniq vaqtli gap — uchrashuv/eslatma boʻlishi mumkin
  if (ASK_RE.test(text)) { await answerSearch(chat, u, text, true); return true; }
  const m = text.match(SAVE_HEAD) || text.match(SAVE_TAIL);
  if (m && m[1] && m[1].trim().length >= 2) return saved(chat, u, m[1]);
  return false;
}

async function onCallback(ctx, u, act, a, b) {
  const arr = list(u), n = arr.find((x) => x.id === a);
  if (act === 'nl') { await showList(ctx, u, a, b === 'p'); return ''; }
  if (act === 'na') { u.state = { kind: 'ntext', at: Date.now() }; await send(ctx.chat, '📝 Nimani yozib qoʻyay? Matn yozing yoki ovoz yuboring. Bekor: /bekor'); return ''; }
  if (act === 'nq') { u.state = { kind: 'nsearch', at: Date.now() }; await send(ctx.chat, '🔎 Nimani izlaymiz? Soʻz yoki savol yozing (yoki ovoz). Bekor: /bekor'); return ''; }
  if (!n) { await send(ctx.chat, 'Bu yozuv topilmadi (oʻchirilgan boʻlishi mumkin).', menuKb()); return ''; }
  if (act === 'nv') { await show(ctx, `📝 <b>${dateOf(u, n)}</b>${n.pin ? ' · 📌' : ''}\n\n${esc(n.t)}`, viewKb(n)); return ''; }
  if (act === 'np') { n.pin = !n.pin; await show(ctx, `📝 <b>${dateOf(u, n)}</b>${n.pin ? ' · 📌' : ''}\n\n${esc(n.t)}`, viewKb(n)); return n.pin ? '📌' : '☆'; }
  if (act === 'nd') { await show(ctx, `🗑 Oʻchirilsinmi?\n\n${esc(short(n.t, 300))}`, { inline_keyboard: [[{ text: '✅ Ha, oʻchir', callback_data: `ndy:${n.id}` }, { text: '❌ Yoʻq', callback_data: `nv:${n.id}` }]] }); return ''; }
  if (act === 'ndy') { arr.splice(arr.indexOf(n), 1); await show(ctx, '🗑 Oʻchirildi.', { inline_keyboard: [[{ text: '📋 Daftar', callback_data: 'nl:0' }]] }); return '🗑'; }
  return '';
}

module.exports = { onMessage, onCallback, addNote, search, ACTS: ['nl', 'na', 'nq', 'nv', 'np', 'nd', 'ndy'] };
