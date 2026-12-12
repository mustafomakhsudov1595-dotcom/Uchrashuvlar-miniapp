'use strict';
// Raqamli maslahatchi: hisobingizdagi hamma raqamlarni (pul, loyiha, mijoz, hodim, qarz) bilgan holda biznes savollariga tahlil va aniq qadamlar beradi.
// /maslahat [savol] — yoki oddiy gap bilan: "Bu oy nega foyda kam?", "Qaysi mijoz foydali?", "Hodim olsam boʻladimi?".
const S = require('./_shared');
const { tg, esc } = S;

const send = (chat, text, markup) => tg('sendMessage', { chat_id: chat, text: String(text).slice(0, 3900), parse_mode: 'HTML', reply_markup: markup, disable_web_page_preview: true });
const eq = (x) => S.toUzs(x.a, x.w);
const M = (n) => S.money(Math.round(n));
const CAT = { ads: 'reklama', team: 'hamkor/hodim', host: 'hosting/domen', tools: 'dasturlar', other: 'boshqa' };
const KIND = { site: 'sayt', bot: 'bot', video: 'video', sub: 'oylik obuna', other: 'boshqa' };

const sumDir = (u, from, to) => {
  let inc = 0, out = 0;
  for (const e of S.ledger(u, from, to)) { if (e.dir === 'in') inc += eq(e); else if (e.dir === 'out') out += eq(e); }
  return { inc, out, net: inc - out };
};
const top = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
const add = (map, k, v) => map.set(k, (map.get(k) || 0) + v);

// Hamma raqamlarni jamlaydi: { text (AI uchun), facts (foydalanuvchiga "asos" sifatida), has }
function pack(u, today, now = Date.now()) {
  const ym = today.slice(0, 7), L = [], months = [];
  for (let i = 5; i >= 0; i--) { const m = S.addMonthsISO(`${ym}-01`, -i).slice(0, 7); months.push({ m, ...sumDir(u, `${m}-01`, `${m}-31`) }); }
  const cur = months[months.length - 1], prev = months[months.length - 2];
  const dayN = Number(today.slice(8, 10));
  L.push(`Today: ${today} (day ${dayN} of month). Amounts in UZS (so'm).`);
  L.push(`Monthly income/expense/profit (oldest→current, current month is partial): ${months.map((x) => `${x.m}: in ${Math.round(x.inc)}, out ${Math.round(x.out)}, profit ${Math.round(x.net)}`).join(' | ')}`);
  // xarajat turlari (joriy va oʻtgan oy)
  const exp = (from, to) => { const mp = new Map(); for (const x of u.expenses || []) if (!x.k && x.d >= from && x.d <= to) add(mp, CAT[x.cat] || x.cat || 'boshqa', S.toUzs(x.a, x.w || 'cash')); return top(mp, 6); };
  const e1 = exp(`${ym}-01`, `${ym}-31`), e0 = exp(`${prev.m}-01`, `${prev.m}-31`);
  if (e1.length) L.push(`Expenses this month by type: ${e1.map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}`);
  if (e0.length) L.push(`Expenses last month by type: ${e0.map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}`);
  // daromad manbalari va mijozlar (oxirgi 180 kun)
  const from180 = S.addDaysISO(today, -179), kinds = new Map(), clients = new Map();
  for (const e of S.ledger(u, from180, today)) if (e.dir === 'in') { add(kinds, KIND[e.kind] || e.kind || 'boshqa', eq(e)); add(clients, e.label || '—', eq(e)); }
  if (kinds.size) L.push(`Income by service, last 180 days: ${top(kinds, 6).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}`);
  if (clients.size) L.push(`Top clients by income, last 180 days: ${top(clients, 6).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}`);
  // loyihalar va foydaliligi
  const ps = u.projects || [], byStatus = {};
  for (const p of ps) byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  if (ps.length) {
    L.push(`Projects by status: ${Object.entries(byStatus).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    const rows = [...ps].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 10).map((p) => { const cost = S.projectExpense(u, p.id); return `${p.name}${p.client ? ` (${p.client})` : ''} [${p.type}] price ${p.price || 0}, paid ${p.paid || 0}, direct cost ${Math.round(cost)}${p.price ? `, margin ${Math.round(((p.price - cost) / p.price) * 100)}%` : ''}`; });
    L.push(`Recent projects: ${rows.join(' | ')}`);
    const priced = ps.filter((p) => p.price > 0);
    if (priced.length) L.push(`Average project price: ${Math.round(priced.reduce((n, p) => n + p.price, 0) / priced.length)} (n=${priced.length})`);
  }
  // qarzdorlik
  const owedP = S.activeProjects(u).filter((p) => S.owed(p) > 0).sort((a, b) => S.owed(b) - S.owed(a));
  if (owedP.length) L.push(`Clients owe us: ${owedP.slice(0, 6).map((p) => `${p.client || p.name} ${S.owed(p)}${p.pdue ? ` due ${p.pdue}${p.pdue < today ? ' OVERDUE' : ''}` : ''}`).join('; ')}. Total ${S.activeDebt(u)}`);
  const subs = (u.subs || []).filter((x) => x.active);
  if (subs.length) L.push(`Active monthly subscriptions: ${subs.length}, monthly recurring revenue ${subs.reduce((n, x) => n + x.amount, 0)}`);
  const ps2 = S.paySummary(u, today);
  L.push(`Our payables: total ${Math.round(ps2.total)}, overdue ${Math.round(ps2.overdue)}, due in 30 days ${Math.round(ps2.out30)}`);
  const bi = S.balanceInfo(u, today);
  if (bi) L.push(`Current balance (all wallets): ${Math.round(bi.total)}`);
  const g = S.goalInfo(u, today);
  if (g) L.push(`Monthly goal ${g.goal}: reached ${g.got} (${g.pct}%)`);
  // jamoa
  const tasks = u.tasks || [], open = tasks.filter((t) => t.status === 'open');
  if (tasks.length) {
    const by = new Map();
    for (const t of open) { const k = t.toName || t.to; const r = by.get(k) || { open: 0, late: 0 }; r.open += 1; if (t.due && t.due < today) r.late += 1; by.set(k, r); }
    const done30 = tasks.filter((t) => t.status === 'done' && now - t.doneAt < 30 * 86400000).length;
    L.push(`Team tasks: open ${open.length}, completed in last 30 days ${done30}. Per person: ${[...by.entries()].map(([k, v]) => `${k} open ${v.open}${v.late ? ` (${v.late} late)` : ''}`).join(', ') || 'none'}`);
  }
  const has = months.some((x) => x.inc || x.out) || ps.length > 0;
  const facts = [`kirim ${M(cur.inc)}${prev.inc ? ` (oʻtgan oy ${M(prev.inc)})` : ''}`, `chiqim ${M(cur.out)}${prev.out ? ` (${M(prev.out)})` : ''}`, `foyda ${M(cur.net)}`];
  if (owedP.length) facts.push(`mijozlar qarzi ${M(S.activeDebt(u))}`);
  if (bi) facts.push(`balans ${M(bi.total)}`);
  return { text: L.join('\n').slice(0, 6000), facts: facts.join(' · '), has };
}

const SYSTEM = 'You are a sharp, honest business analyst and advisor for the owner of a small freelance studio in Uzbekistan (websites, Telegram bots, Instagram promo videos). Use ONLY the DATA below; never invent numbers, clients, causes or facts. Answer in Uzbek (Latin script) unless the question is in Russian or English. Format: first line — the direct answer with the key number(s); then 2-4 concrete, prioritized actions (what exactly to do, with whom, expected effect). Point out the real reason in the data, not generic advice. If the data is not enough, say exactly what is missing and what to record in the bot to get a real answer. Maximum 1100 characters. Plain text, no markdown symbols, at most two emoji.';

const QUICK = {
  why: 'Bu oy foyda nega shunday? Oʻtgan oy bilan solishtirib, sabablarini va nima qilish kerakligini ayt.',
  client: 'Qaysi mijoz va qaysi xizmat eng foydali, qaysi biri kam foyda yoki zarar keltiryapti?',
  cost: 'Xarajatlarni qayerdan qisqartirish mumkin? Eng katta va keraksiz moddalarni koʻrsat.',
  hire: 'Hodim yoki hamkor olishim kerakmi? Hozirgi yuklama va pul oqimiga qarab ayt.',
  price: 'Narxlarni oshirishim kerakmi? Oʻrtacha narx, foyda marjasi va mijozlarga qarab ayt.',
  cash: 'Pul oqimi qanday? Qarzlar, kutilayotgan kirim va chiqimlarga qarab yaqin kunlarda nima qilishim kerak?',
};
const QKB = { inline_keyboard: [
  [{ text: '📉 Foyda nega shunday?', callback_data: 'adv:why' }, { text: '🏆 Qaysi mijoz foydali?', callback_data: 'adv:client' }],
  [{ text: '✂️ Xarajatni qisqartirish', callback_data: 'adv:cost' }, { text: '👥 Hodim kerakmi?', callback_data: 'adv:hire' }],
  [{ text: '💎 Narxni oshirsammi?', callback_data: 'adv:price' }, { text: '💰 Pul oqimi', callback_data: 'adv:cash' }],
] };

async function answer(chat, u, question, again) {
  const P = S.Tof(u).p, ext = require('./ext'), today = S.todayISO(u.tz);
  tg('sendChatAction', { chat_id: chat, action: 'typing' });
  const pk = pack(u, today);
  if (!pk.has) { await send(chat, '🧠 Tahlil qilish uchun hisobda hali maʼlumot yoʻq. Kirim (/kirim), xarajat (/xarajat) va loyihalarni yozib boring, keyin aniq tavsiya beraman.', QKB); return true; }
  const now = Date.now();
  let hist = Array.isArray(u.advH) ? u.advH.filter((h) => now - h.at < 20 * 60000) : [];
  const q = String(question).slice(0, 600);
  const r = await ext.aiCall(u, `${SYSTEM}\n\nDATA:\n${pk.text}`, q, { auto: true, limit: 80, history: hist.flatMap((h) => [{ role: 'user', content: h.q }, { role: 'assistant', content: h.a }]).slice(-6) });
  if (!r.text) { await send(chat, r.error === 'limit' ? P.aiLimit : P.aiFail, QKB); return true; }
  u.advH = [...hist, { q, a: r.text.slice(0, 900), at: now }].slice(-3);
  await send(chat, `🧠 ${esc(r.text.slice(0, 1500))}\n\n<i>📊 Asos: ${esc(pk.facts)}</i>`, { inline_keyboard: [[{ text: '🔎 Batafsil', callback_data: 'adv:more' }, { text: '🧭 Boshqa savol', callback_data: 'adv:menu' }]] });
  return true;
}

// Oddiy gapdan: biznes mavzusi + tahlil soʻzi
const BIZ = /foyda|zarar|kirim|chiqim|daromad|xarajat|mijoz|loyiha|hodim|xodim|narx|biznes|pul oqimi|qarz|obuna|marja|ishlab\s+top|прибыл|доход|расход|клиент|бизнес|profit|revenue|income/i;
const CUE = /nega|nima\s+uchun|nimaga|qaysi|maslahat|tahlil|tavsiya|foydali|foydasiz|oshir|kamaytir|qisqart|tushir|kerakmi|olsam|qanday\s+(?:qilib|yaxshilay|oshir)|нужно\s+ли|почему|какой|совет|анализ|why|which|should\s+i|advice/i;
const looksLike = (t) => BIZ.test(t) && CUE.test(t) && t.length <= 400;

async function onMessage(chat, u, cmd, args, text) {
  if (cmd === '/maslahat' || cmd === '/advisor' || cmd === '/tahlil') {
    if (String(args || '').trim()) return answer(chat, u, args);
    await send(chat, '🧠 <b>Raqamli maslahatchi</b>\n\nHisobingizdagi hamma raqamlarni bilaman: kirim, chiqim, loyiha, mijoz, qarz, hodim. Savol bering yoki tugmani bosing.\n\nMasalan: <i>Bu oy nega foyda kam?</i>', QKB);
    return true;
  }
  if (cmd || !text || u.state) return false;
  if (!looksLike(text)) return false;
  if (S.parseQuick(text, u.tz).found.time) return false;
  return answer(chat, u, text);
}
async function onCallback(ctx, u, act, a) {
  if (a === 'menu') { await send(ctx.chat, '🧠 Qaysi savol?', QKB); return ''; }
  if (a === 'more') { await answer(ctx.chat, u, 'Buni batafsilroq tushuntir: qaysi raqamlarga tayanding va birinchi qadamni aniq qanday boshlayman?'); return ''; }
  if (QUICK[a]) { await answer(ctx.chat, u, QUICK[a]); return ''; }
  return '';
}
module.exports = { pack, looksLike, onMessage, onCallback, ACTS: ['adv'] };
