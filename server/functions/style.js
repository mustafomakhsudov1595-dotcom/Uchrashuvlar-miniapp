'use strict';
// Yozish uslubini oʻrganish: egasi mijozlarga qanday yozishini (haqiqiy xabarlari bilan) kuzatib, AI javoblarini shunga moslaydi.
// Namunalar: Telegram Business'da egasi yozgan xabarlar, "✍️ Javob yozish" orqali yuborilganlar, Instagram'dan yozilganlar va qoʻlda oʻrgatilganlar.
// /uslub — holat, oʻrgatish, koʻrish, oʻchirish. Faqat adminlar. AI oʻzini bot deb tan olish qoidasi oʻzgarmaydi — faqat ohang va soʻz tanlash.
const S = require('./_shared');
const { tg, esc } = S;

const KEY = 'ig/style', MAX = 80, MIN_USE = 3;
const send = (chat, text, markup) => tg('sendMessage', { chat_id: chat, text: String(text).slice(0, 3900), parse_mode: 'HTML', reply_markup: markup, disable_web_page_preview: true });
const show = (ctx, text, markup) => (ctx.mid
  ? tg('editMessageText', { chat_id: ctx.chat, message_id: ctx.mid, text: String(text).slice(0, 3900), parse_mode: 'HTML', reply_markup: markup || { inline_keyboard: [] }, disable_web_page_preview: true })
  : send(ctx.chat, text, markup));
const store = () => S.openStore({});

async function get(st) {
  const s = (await st.get(KEY, { type: 'json' })) || {};
  return { on: s.on !== false, samples: Array.isArray(s.samples) ? s.samples : [], n: Number(s.n) || 0 };
}
const save = (st, s) => st.setJSON(KEY, s);

// Namuna sifatida yaroqlimi: oddiy yozma gap (buyruq, havola, juda qisqa/uzun emas)
function usable(t) {
  const x = String(t || '').trim();
  if (x.length < 3 || x.length > 400 || x.startsWith('/')) return false;
  if (/^(https?:\/\/|www\.)\S+$/i.test(x) || /^[\d\s+()\-.,]+$/.test(x)) return false;
  return /[a-zA-Zа-яёА-ЯЁʻ]/.test(x);
}
async function add(st, texts) {
  const s = await get(st), list = Array.isArray(texts) ? texts : [texts];
  let added = 0;
  for (const raw of list) {
    const t = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!usable(t) || s.samples.some((x) => x.t === t)) continue;
    s.samples.push({ t, at: Date.now() }); s.n += 1; added += 1;
  }
  while (s.samples.length > MAX) s.samples.shift();
  if (added) await save(st, s);
  return { added, total: s.samples.length };
}

/* ---------- tahlil ---------- */
const words = (t) => t.split(/\s+/).filter(Boolean);
const EMOJI = /\p{Extended_Pictographic}/u;
function analyze(samples) {
  const T = samples.map((x) => x.t), n = T.length || 1;
  const wc = T.map((t) => words(t).length), avg = wc.reduce((a, b) => a + b, 0) / n;
  const frac = (f) => T.filter(f).length / n;
  const sen = frac((t) => /\b(sen|senga|sening|seni|senda|sendan)\b/i.test(t)), siz = frac((t) => /\b(siz|sizga|sizning|sizni|sizda|sizdan)\b/i.test(t));
  return {
    avg: Math.round(avg * 10) / 10, short: frac((t) => words(t).length <= 6), emoji: frac((t) => EMOJI.test(t)), excl: frac((t) => /!/.test(t)),
    period: frac((t) => /[.]\s*$/.test(t)), upper: frac((t) => /^[A-ZА-ЯЁ]/.test(t)), sen, siz,
    greet: T.filter((t) => /^(assalomu|salom|привет|здравствуйте|hello|hi)\b/i.test(t)).length,
  };
}
const lvl = (f, a, b, c) => (f >= 0.6 ? a : f >= 0.25 ? b : c);
function describe(st) {
  const a = analyze(st.samples), L = [];
  L.push(`oʻrtacha ${a.avg} soʻzli ${a.avg <= 8 ? '(juda qisqa)' : a.avg <= 18 ? '(qisqa)' : '(batafsilroq)'} xabarlar`);
  L.push(a.sen > 0.15 && a.sen > a.siz ? 'odamga «sen» deb murojaat qiladi' : a.siz > 0.15 ? 'odamga «siz» deb murojaat qiladi' : 'murojaat shakli aralash/aniq emas');
  L.push(lvl(a.emoji, 'emoji koʻp ishlatadi', 'emojini baʼzan ishlatadi', 'deyarli emoji ishlatmaydi'));
  L.push(lvl(a.excl, 'undov belgisini koʻp qoʻyadi', 'undov belgisini baʼzan qoʻyadi', 'undov belgisi kam'));
  L.push(a.upper >= 0.6 ? 'gapni bosh harf bilan boshlaydi' : a.upper <= 0.3 ? 'koʻpincha kichik harf bilan yozadi' : 'bosh/kichik harf aralash');
  L.push(a.period >= 0.5 ? 'gap oxiriga nuqta qoʻyadi' : 'gap oxiriga odatda nuqta qoʻymaydi');
  return { lines: L, a };
}

// AI uchun prompt boʻlagi. Namuna yetarli boʻlmasa yoki oʻchirilgan boʻlsa — boʻsh.
function block(st) {
  if (!st || !st.on || st.samples.length < MIN_USE) return '';
  const { lines } = describe(st), recent = st.samples.slice(-14);
  return `OWNER'S WRITING STYLE (this overrides the default tone, length and emoji rules above): the replies must sound exactly like the owner's real messages. Copy their vocabulary, sentence length, punctuation, capitalization, emoji habits, greeting and form of address (sen/siz). Do not be more formal, longer, wordier or more enthusiastic than they are; if they write short lowercase messages, so do you. Still answer correctly and honestly, and keep the other rules.\nObserved habits: ${lines.join('; ')}.\nReal messages written by the owner (imitate this voice, do not quote them):\n${recent.map((x) => `- ${x.t.slice(0, 220)}`).join('\n')}`;
}

/* ---------- boshqaruv ---------- */
async function menu(ctx) {
  const st = store(), s = await get(st), { lines } = describe(s), ready = s.samples.length >= MIN_USE;
  const text = `🖋 <b>Yozish uslubi</b>\n\nAI javoblari ${ready && s.on ? '<b>sizning uslubingizda</b> yoziladi' : s.on ? 'hozircha standart uslubda (kamida 3 ta namuna kerak)' : '<b>oʻchirilgan</b> (standart uslub)'}.\n\nNamunalar: <b>${s.samples.length}</b>${ready ? `\n\n<b>Uslubingiz:</b>\n${lines.map((x) => `• ${esc(x)}`).join('\n')}` : ''}\n\n<i>Bot Telegram Business chatlarida siz yozgan xabarlardan oʻzi oʻrganib boradi. Tezroq oʻrgatish uchun oʻz xabarlaringizni shu yerga yuboring.</i>`;
  return show(ctx, text, { inline_keyboard: [
    [{ text: '➕ Namuna yuborish', callback_data: 'sty:t' }, { text: '👁 Koʻrish', callback_data: 'sty:v' }],
    [{ text: s.on ? '⏸ Oʻchirish' : '🟢 Yoqish', callback_data: 'sty:o' }, { text: '🧪 Sinab koʻrish', callback_data: 'igx:0' }],
    [{ text: '🗑 Tozalash', callback_data: 'sty:c' }],
  ] });
}
async function onMessage(chat, u, cmd, args, text) {
  if (cmd === '/uslub' || cmd === '/style') { if (!S.isAdmin(u.id)) return false; await menu({ chat }); return true; }
  if (cmd || !text || !u.state || u.state.kind !== 'stylet') return false;
  const st = u.state;
  if (st.at && Date.now() - st.at > 30 * 60000) { u.state = null; return false; }
  u.state.at = Date.now();
  const parts = text.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const r = await add(store(), parts.length > 1 ? parts : [text]);
  await send(chat, r.added ? `✅ +${r.added} namuna (jami ${r.total}). Yana yuboring yoki «Tayyor» ni bosing.` : 'Bu xabar namuna boʻla olmadi (juda qisqa/uzun, havola yoki takror). Oddiy yozma gap yuboring.', { inline_keyboard: [[{ text: '✅ Tayyor', callback_data: 'sty:d' }]] });
  return true;
}
async function onCallback(ctx, u, act, a) {
  if (!S.isAdmin(u.id)) return '🔒';
  const st = store();
  if (a === 't') { u.state = { kind: 'stylet', at: Date.now() }; await send(ctx.chat, '🖋 Mijozlarga odatda qanday yozsangiz, shunday <b>oʻz xabarlaringizni</b> yuboring (bittadan yoki bir necha qator qilib). Masalan: salomlashish, narx aytish, rahmat, uzr. Kamida 5-10 ta yaxshi.\n\nTugagach «Tayyor» ni bosing yoki /bekor.', { inline_keyboard: [[{ text: '✅ Tayyor', callback_data: 'sty:d' }]] }); return ''; }
  if (a === 'd') { u.state = null; await menu(ctx); return '✅'; }
  if (a === 'o') { const s = await get(st); s.on = !s.on; await save(st, s); await menu(ctx); return s.on ? '🟢' : '⏸'; }
  if (a === 'v') {
    const s = await get(st);
    await show(ctx, `👁 <b>Soʻnggi namunalar</b> (${s.samples.length})\n\n${s.samples.slice(-12).reverse().map((x) => `• ${esc(x.t.slice(0, 160))}`).join('\n') || '<i>Hozircha yoʻq.</i>'}`, { inline_keyboard: [[{ text: '⬅️', callback_data: 'sty:m' }]] });
    return '';
  }
  if (a === 'c') { await show(ctx, '🗑 Hamma namunalar oʻchirilsinmi? AI standart uslubga qaytadi.', { inline_keyboard: [[{ text: '✅ Ha, tozala', callback_data: 'sty:cy' }, { text: '❌ Yoʻq', callback_data: 'sty:m' }]] }); return ''; }
  if (a === 'cy') { await save(st, { on: (await get(st)).on, samples: [], n: 0 }); await menu(ctx); return '🗑'; }
  if (a === 'm') { await menu(ctx); return ''; }
  return '';
}
module.exports = { get, add, block, usable, describe, onMessage, onCallback, ACTS: ['sty'] };
