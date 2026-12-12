'use strict';
// Tasdiqlash markazi + aqlli quti.
// Bot oʻzi kuzatib ishni TAYYORLAB qoʻyadi (mijozga javob, toʻlov eslatmasi, hodimga ogohlantirish) — siz ✅ / ✏️ / 🚫 bosasiz. Tasdiqlamaguncha hech narsa yuborilmaydi.
// Aqlli quti: lidlar va suhbatlar orasidan "hozir javob berish kerak" boʻlganlarini muhimlik boʻyicha saralaydi.
// /tasdiq — kutayotgan ishlar, /quti — aqlli quti. Faqat adminlar.
const S = require('./_shared');
const { tg, esc } = S;

const store = () => S.openStore({});
const send = (chat, text, markup) => tg('sendMessage', { chat_id: chat, text: String(text).slice(0, 3900), parse_mode: 'HTML', reply_markup: markup, disable_web_page_preview: true });
const edit = (ctx, text, markup) => (ctx.mid
  ? tg('editMessageText', { chat_id: ctx.chat, message_id: ctx.mid, text: String(text).slice(0, 3900), parse_mode: 'HTML', reply_markup: markup || { inline_keyboard: [] }, disable_web_page_preview: true })
  : send(ctx.chat, text, markup));
const TTL = 3 * 86400000, MAX_IDX = 60;
const ICON = { lead: '💬', chase: '💸', nudge: '👤' };

/* ---------- qoralamalar ombori ---------- */
const getItem = (st, id) => st.get(`ap/${id}`, { type: 'json' });
const putItem = (st, it) => st.setJSON(`ap/${it.id}`, it);
async function createItem(st, o) {
  const idx = (await st.get('ap/idx', { type: 'json' })) || [];
  let id; do { id = Math.random().toString(36).slice(2, 10); } while (idx.includes(id));
  const it = { id, status: 'new', at: Date.now(), edited: false, ...o };
  await putItem(st, it);
  idx.unshift(id);
  for (const old of idx.slice(MAX_IDX)) await st.delete(`ap/${old}`);
  await st.setJSON('ap/idx', idx.slice(0, MAX_IDX));
  return it;
}
async function pending(st) {
  const out = [];
  for (const id of (await st.get('ap/idx', { type: 'json' })) || []) { const it = await getItem(st, id); if (it && it.status === 'new' && Date.now() - it.at < TTL) out.push(it); }
  return out;
}
const TARGET = { biz: '✈️ Telegram (sizning akkauntingizdan)', ig: '📸 Instagram', tg: '👤 Hodimga (bot orqali)', copy: '📋 Ulanmagan — matnni nusxalab oʻzingiz yuboring' };
function itemText(it, note) {
  const st = it.status === 'sent' ? `\n\n✅ <b>Yuborildi${it.auto ? ' (🤖 avtopilot)' : ''}</b>` : it.status === 'done' ? '\n\n✅ <b>Belgilandi</b>' : it.status === 'skipped' ? '\n\n🚫 <i>Oʻtkazib yuborildi</i>' : '';
  return `${ICON[it.type] || '🗂'} <b>${esc(it.title)}</b>${it.who ? ` · ${esc(it.who)}` : ''}\n${TARGET[(it.to && it.to.kind) || 'copy']}\n\n<code>${esc(it.text)}</code>${it.edited && it.status === 'new' ? '\n<i>(tahrirlangan)</i>' : ''}${note ? `\n\n${note}` : ''}${st}`;
}
const itemKb = (it) => (it.status !== 'new' ? { inline_keyboard: [] } : { inline_keyboard: [[{ text: it.to && it.to.kind === 'copy' ? '✅ Yubordim' : '✅ Yubor', callback_data: `apy:${it.id}` }, { text: '✏️ Tahrirla', callback_data: `ape:${it.id}` }, { text: '🚫 Oʻtkaz', callback_data: `apn:${it.id}` }]] });
const sendItem = (chat, it) => send(chat, itemText(it, it.err ? '⚠️ <i>Avtopilot yubora olmadi — oʻzingiz tasdiqlang</i>' : ''), itemKb(it));

async function deliver(st, it) {
  const t = it.to || {};
  if (t.kind === 'copy') return { ok: true, manual: true };
  if (t.kind === 'biz') { const r = await require('./biz').sendAs(t.conn, t.chat, it.text); return { ok: Boolean(r.ok), error: r.description }; }
  if (t.kind === 'ig') { const r = await require('./ig').igSend(t.id, it.text); return { ok: Boolean(r.ok), error: r.error }; }
  if (t.kind === 'tg') { const r = await tg('sendMessage', { chat_id: t.chat, text: it.text.slice(0, 3900) }); return { ok: Boolean(r.ok), error: r.description }; }
  return { ok: false, error: 'nomaʼlum manzil' };
}
// Muvaffaqiyatli yuborilgach: lid yozuvini yangilaymiz (AI egasi javob bergan suhbatga aralashmasin)
async function afterSend(st, it) {
  if (it.type !== 'lead' || !it.ctx || !it.ctx.lead) return;
  const ig = require('./ig'), l = await ig.getLead(st, it.ctx.lead);
  if (!l) return;
  const c = await ig.cfg(st);
  l.msgs.push({ r: 'o', t: it.text.slice(0, 600), ts: Date.now() }); l.handoff = false; l.muted = c.muteMin > 0 ? Date.now() + c.muteMin * 60000 : 0;
  await ig.saveLead(st, l);
  if (it.edited) await require('./style').add(st, it.text).catch(() => {}); // tahrirlangan javob — sizning uslubingiz namunasi (oʻzgartirilmagan AI qoralamasi emas)
}
async function approve(st, id, opt = {}) {
  const it = await getItem(st, id);
  if (!it) return { it: null, msg: 'Bu ish topilmadi.' };
  if (it.status !== 'new') return { it, msg: 'Bu ish allaqachon bajarilgan.' };
  if (Date.now() - it.at > TTL) return { it, msg: 'Muddati oʻtgan (3 kundan eski).' };
  const r = await deliver(st, it);
  if (!r.ok) return { it, msg: `❌ Yuborilmadi: ${esc(r.error || 'xato')}${it.to && it.to.kind === 'ig' ? '\n<i>Instagram mijoz yozgandan keyin 24 soat ichida javob berishga ruxsat beradi.</i>' : ''}`, failed: true };
  it.status = r.manual ? 'done' : 'sent'; it.sentAt = Date.now();
  if (opt.auto) it.auto = true;
  await putItem(st, it);
  await afterSend(st, it).catch((e) => console.error('afterSend', e.message));
  let offer = 0;
  if (!opt.auto && !r.manual) offer = await record(st, it, it.edited ? 'edit' : 'ok').catch(() => 0);
  return { it, msg: '', offer };
}

/* ---------- 🤖 avtopilot: ishonch bilan oʻrganadi ---------- */
const TYPES = ['lead', 'chase', 'nudge'], NAME = { lead: 'Mijozlarga javob', chase: 'Toʻlov eslatmalari', nudge: 'Hodimlarga eslatma' };
const NEED = { lead: 12, chase: 8, nudge: 8 }, CAP = 10;
const RISKY = /\d{3,}|mln|million|ming|so['ʻ’‘]?m\b|\$|dollar|usd|chegirma|kafolat|garant|narx|tekin|bepul/i;
const getStats = async (st) => (await st.get('ap/stats', { type: 'json' })) || {};
const tstat = (s, t) => (s[t] = Object.assign({ ok: 0, edited: 0, skipped: 0, streak: 0, auto: false, offerAt: 0, fails: 0, autoN: 0, day: { d: '', n: 0 } }, s[t] || {}));
async function record(st, it, kind) { // 'ok' | 'edit' | 'skip' — qaytaradi: taklif qilish kerak boʻlsa ketma-ket son
  if (!TYPES.includes(it.type) || (it.to && it.to.kind === 'copy')) return 0;
  const s = await getStats(st), x = tstat(s, it.type);
  if (kind === 'ok') { x.ok += 1; x.streak += 1; } else if (kind === 'edit') { x.edited += 1; x.streak = 0; } else { x.skipped += 1; x.streak = 0; }
  let offer = 0;
  if (!x.auto && x.streak >= NEED[it.type] && Date.now() - x.offerAt > 7 * 86400000) { x.offerAt = Date.now(); offer = x.streak; }
  await st.setJSON('ap/stats', s);
  return offer;
}
async function safeItem(st, it) { // avtomatik yuborish xavfsizmi?
  const t = it.to || {}, txt = String(it.text || '');
  if (it.type === 'chase') return t.kind === 'biz' || t.kind === 'ig' || t.kind === 'tg';
  if (it.type === 'nudge') return t.kind === 'tg';
  if (it.type !== 'lead' || t.kind === 'copy' || txt.length > 600 || RISKY.test(txt)) return false;
  const ig = require('./ig'), l = await ig.getLead(st, (it.ctx || {}).lead);
  if (!l || l.vip || l.spam || l.handoff) return false; // operator soʻragan / muhim odam — doim oʻzingiz
  const w = waiting(l);
  return Boolean(w && w.ts === (it.ctx || {}).ts);
}
async function autopilot(st, items) {
  const s = await getStats(st), day = new Date().toISOString().slice(0, 10), manual = [], done = [], off = [];
  let log = null, dirty = false;
  for (const it of items) {
    const x = s[it.type];
    if (!x || !x.auto || !(await safeItem(st, it).catch(() => false))) { manual.push(it); continue; }
    if (x.day.d !== day) x.day = { d: day, n: 0 };
    if (x.day.n >= CAP) { manual.push(it); continue; }
    const r = await approve(st, it.id, { auto: true }); dirty = true;
    if (r.msg) {
      x.fails += 1; it.err = r.msg; manual.push(it);
      if (x.fails >= 3) { x.auto = false; x.fails = 0; x.streak = 0; off.push(it.type); }
    } else {
      x.day.n += 1; x.autoN += 1; x.fails = 0; done.push(r.it);
      log = log || (await st.get('ap/log', { type: 'json' })) || [];
      log.unshift({ at: Date.now(), type: it.type, who: it.who || '', text: String(it.text || '').slice(0, 160) });
    }
  }
  if (dirty) { await st.setJSON('ap/stats', s); if (log) await st.setJSON('ap/log', log.slice(0, 30)); }
  return { manual, done, off };
}
const apSummary = (ap) => [
  ap.done.length ? `🤖 <b>Avtopilot: ${ap.done.length} ta ishni oʻzim bajardim</b>\n${ap.done.slice(0, 6).map((it) => `• ${ICON[it.type]} ${esc(it.who || it.title)} — <i>${esc(String(it.text).replace(/\s+/g, ' ').slice(0, 70))}</i>`).join('\n')}` : '',
  ap.off.length ? `⚠️ <b>${ap.off.map((t) => NAME[t]).join(', ')}</b>: ketma-ket 3 marta yuborib boʻlmadi — avtopilotni oʻchirdim, tasdiqlash qoʻlda.` : '',
].filter(Boolean).join('\n\n');
const apKb = { inline_keyboard: [[{ text: '⚙️ Avtopilot', callback_data: 'apo:0:p' }, { text: '📜 Jurnal', callback_data: 'apj:0' }]] };
async function offerAuto(chat, type, n) {
  await send(chat, `🤖 <b>Avtopilot taklifi</b>\n\nOxirgi <b>${n} ta</b> «${NAME[type]}» qoralamasini oʻzgartirmay yubordingiz — demak ular sizning ruhingizda.\n\nShu turdagi ishlarni <b>oʻzim yuboray</b>mi? Xavfli holatlar (narx/va'da, operator soʻragan mijoz, muhim odamlar) baribir sizdan tasdiq soʻraydi. Kuniga ko'pi bilan ${CAP} ta. Istalgan payt /avtopilot orqali oʻchirasiz.`, { inline_keyboard: [[{ text: '✅ Ha, avtomatik', callback_data: `apo:${type}:y` }, { text: 'Yoʻq, hozircha', callback_data: `apo:${type}:n` }]] });
}
const RULES = { lead: 'Narx/va\'da/summa yoʻq, ≤600 belgi, operator soʻramagan, muhim odam emas, hali javob berilmagan', chase: 'Faqat ulangan mijozga (ulanmagan boʻlsa tasdiq soʻraydi)', nudge: 'Faqat botga ulangan hodimga' };
async function panelText(st) {
  const s = await getStats(st), L = ['🤖 <b>Avtopilot</b>', '<i>Tasdiqlaganlaringizdan oʻrganadi: oʻzgartirmay yuborgan ish turlarini siz xohlasangiz oʻzi bajaradi.</i>', ''];
  const rows = [];
  for (const t of TYPES) {
    const x = tstat(s, t);
    L.push(`${x.auto ? '🟢' : '⚪'} <b>${NAME[t]}</b> — ${x.auto ? 'avtomatik' : 'qoʻlda'}`, `   ✅ ${x.ok} · ✏️ ${x.edited} · 🚫 ${x.skipped} · ketma-ket toza: ${x.streak}/${NEED[t]}${x.autoN ? ` · 🤖 ${x.autoN} ta bajarilgan` : ''}`, `   <i>${RULES[t]}</i>`);
    rows.push([{ text: `${x.auto ? '⏸ Oʻchirish' : '▶️ Yoqish'}: ${NAME[t]}`, callback_data: `apo:${t}:${x.auto ? 'o' : 't'}` }]);
  }
  rows.push([{ text: '📜 Jurnal', callback_data: 'apj:0' }, { text: '⏸ Hammasini toʻxtat', callback_data: 'apo:all:x' }]);
  return { text: L.join('\n'), kb: { inline_keyboard: rows } };
}
async function showPanel(ctx, chat) {
  const p = await panelText(store());
  if (ctx) await edit(ctx, p.text, p.kb); else await send(chat, p.text, p.kb);
}
async function setAuto(st, type, on) {
  const s = await getStats(st);
  if (type === 'all') for (const t of TYPES) { tstat(s, t).auto = false; } else { const x = tstat(s, type); x.auto = on; x.fails = 0; if (on) x.offerAt = Date.now(); }
  await st.setJSON('ap/stats', s);
}

/* ---------- generatorlar ---------- */
async function seenMap(st) { const m = (await st.get('ap/seen', { type: 'json' })) || {}, cut = Date.now() - 21 * 86400000; for (const k of Object.keys(m)) if (m[k] < cut) delete m[k]; return m; }
const leadWho = (l) => l.name || (l.username ? `@${l.username}` : `ID ${String(l.id).slice(-5)}`);
const toOf = (l) => (l.src === 'tg' ? (l.conn && l.chatId ? { kind: 'biz', conn: l.conn, chat: l.chatId } : { kind: 'copy' }) : { kind: 'ig', id: l.id });
const waiting = (l) => { // egasi javob bermagan oxirgi mijoz xabari
  const m = l.msgs || [];
  let iu = -1;
  for (let i = m.length - 1; i >= 0; i--) if (m[i].r === 'u') { iu = i; break; }
  if (iu < 0 || m.slice(iu + 1).some((x) => x.r === 'o')) return null;
  return { ts: m[iu].ts || l.last || 0, text: m[iu].t };
};

async function genLeads(st, now, seen, max) {
  const ig = require('./ig'), out = [];
  for (const l of await ig.recentLeads(st, 40)) {
    if (out.length >= max) break;
    if (l.spam || l.vip || now - (l.last || 0) > 48 * 3600000) continue;
    const w = waiting(l);
    if (!w) continue;
    const mins = (now - w.ts) / 60000;
    if (!((l.handoff && mins >= 15) || (l.hot && mins >= 30))) continue;
    const key = `lead:${l.id}:${w.ts}`;
    if (seen[key]) continue;
    const text = await ig.draftReply(st, l).catch(() => null);
    if (!text) continue;
    seen[key] = now;
    out.push(await createItem(st, { type: 'lead', title: l.handoff ? 'Operator kutayotgan mijozga javob' : 'Qiziqqan mijozga javob', who: leadWho(l), text, to: toOf(l), ctx: { lead: l.id, ts: w.ts } }));
  }
  return out;
}
async function genChase(st, u, today, seen, max) {
  const inc = require('./inc'), ig = require('./ig'), out = [], links = (await st.get('ig/clink', { type: 'json' })) || {};
  const leads = (await ig.recentLeads(st, 120)).filter((l) => l.src === 'tg' && l.conn && l.chatId);
  for (const p of S.activeProjects(u)) {
    if (out.length >= max) break;
    if (!p.pdue || S.owed(p) <= 0 || links[p.id]) continue; // bogʻlangan loyihaga eslatma avtomatik (inc.js) ketadi
    const d = S.daysBetween(today, p.pdue);
    if (d > 1 || d < -30) continue;
    const kind = d === 1 ? 'd1' : d === 0 ? 'd0' : 'o', over = Math.max(0, -d);
    const key = `chase:${p.id}:${p.pdue}:${kind === 'o' ? `o${Math.floor(over / 3)}` : kind}`;
    if (seen[key]) continue;
    const first = String(p.client || '').trim().split(/\s+/)[0].toLowerCase();
    const lead = first.length >= 3 ? leads.find((l) => `${l.name || ''} ${l.username || ''}`.toLowerCase().includes(first)) : null;
    seen[key] = Date.now();
    out.push(await createItem(st, {
      type: 'chase', title: kind === 'o' ? `Toʻlov kechikdi (${over} kun)` : kind === 'd0' ? 'Toʻlov muddati bugun' : 'Toʻlov muddati ertaga',
      who: `${p.client || p.name} · ${S.money(S.owed(p))}${lead ? ` · ${leadWho(lead)}` : ''}`, text: inc.clientText(p.client, p, kind, over), to: lead ? { kind: 'biz', conn: lead.conn, chat: lead.chatId } : { kind: 'copy' }, ctx: { pid: p.id },
    }));
  }
  return out;
}
async function genNudges(st, u, today, seen, max) {
  const out = [], by = new Map(), day = Math.floor(Date.parse(today) / 86400000);
  for (const t of u.tasks || []) if (t.status === 'open' && t.due && t.due < today && t.to && !S.isAdmin(t.to)) { const a = by.get(t.to) || { name: t.toName || t.to, list: [] }; a.list.push(t); by.set(t.to, a); }
  for (const [to, a] of by) {
    if (out.length >= max) break;
    const key = `nudge:${to}:${Math.floor(day / 2)}`;
    if (seen[key]) continue;
    const raw = await st.get(`user/${to}`, { type: 'json' }).catch(() => null);
    if (!raw || !raw.chat) continue;
    const nm = String(a.name || '').split(' ')[0];
    const text = `Salom${nm ? `, ${nm}` : ''}! Quyidagi vazifa${a.list.length > 1 ? 'lar' : ''} muddati oʻtib ketdi:\n${a.list.slice(0, 4).map((t) => `• ${t.text} (${t.due})`).join('\n')}\n\nHolati qanday? Bajarilgan boʻlsa, botda «Vazifalar» orasidan ✅ bosing, kechiksa — sababini yozing.`;
    seen[key] = Date.now();
    out.push(await createItem(st, { type: 'nudge', title: `Hodimga eslatma (${a.list.length} ta vazifa)`, who: a.name, text, to: { kind: 'tg', chat: raw.chat }, ctx: { uid: to } }));
  }
  return out;
}

/* ---------- aqlli quti ---------- */
function inboxTop(leads, now, n = 5) {
  const out = [];
  for (const l of leads) {
    if (l.spam || now - (l.last || 0) > 72 * 3600000) continue;
    const w = waiting(l);
    if (!w) continue;
    const hrs = (now - w.ts) / 3600000, why = [];
    let score = 0;
    if (l.vip) { score += 5; why.push('muhim odam'); }
    if (l.handoff) { score += 4; why.push('operator soʻradi'); }
    if (l.phone) { score += 2; why.push('telefon qoldirgan'); }
    if (l.hot) { score += 3; why.push('qiziqqan'); }
    if (/narx|qancha|necha|price|цена|сколько/i.test(w.text)) { score += 1; why.push('narx soʻradi'); }
    if (l.intent) score += 1;
    if (score === 0) continue; // oddiy suhbat — bot hal qilyapti
    score += Math.min(3, hrs / 2);
    out.push({ l, w, score, hrs, why: why.slice(0, 3).join(' · ') });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, n);
}
const waitText = (h) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} daq` : h < 48 ? `${Math.round(h)} soat` : `${Math.round(h / 24)} kun`);
async function summarize(u, items) {
  if (!items.length) return [];
  try {
    const rows = items.map((x, i) => `${i + 1}. ${(x.l.msgs || []).slice(-4).map((m) => `${m.r === 'u' ? 'Customer' : m.r === 'b' ? 'Bot' : 'Owner'}: ${m.t.slice(0, 160)}`).join(' / ')}`).join('\n');
    const r = await require('./ext').aiCall(u, 'For each numbered conversation write ONE line in Uzbek (Latin) of at most 12 words saying what the customer wants right now. Output exactly one line per conversation in the form "N|text". No other text.', rows, { auto: true });
    const map = {};
    for (const line of String(r.text || '').split('\n')) { const m = line.match(/^\s*(\d+)\s*[|:.\-]\s*(.+)$/); if (m) map[Number(m[1])] = m[2].trim().slice(0, 120); }
    return items.map((_, i) => map[i + 1] || '');
  } catch { return items.map(() => ''); }
}
async function showInbox(chat, u) {
  const st = store(), now = Date.now(), ig = require('./ig');
  tg('sendChatAction', { chat_id: chat, action: 'typing' });
  const leads = await ig.recentLeads(st, 60), top = inboxTop(leads, now, 5), sums = await summarize(u, top);
  const pend = (await pending(st)).length, t0 = S.startUTC({ date: S.todayISO(u.tz), time: '00:00' }, u.tz);
  const botDay = leads.filter((l) => (l.msgs || []).some((m) => m.r === 'b' && (m.ts || 0) >= t0)).length;
  const c = await ig.cfg(st), vipN = (c.vip || []).length;
  const L = ['📥 <b>Aqlli quti</b>', ''];
  if (!top.length) L.push('✅ Hozir javob kutayotgan muhim suhbat yoʻq.');
  else {
    L.push(`<b>Hozir javob kerak (${top.length}):</b>`);
    top.forEach((x, i) => L.push('', `${i + 1}. ${x.l.vip ? '⭐' : x.l.hot ? '🔥' : '💬'} <b>${esc(leadWho(x.l))}</b> ${x.l.src === 'tg' ? '✈️' : '📸'} · ${waitText(x.hrs)} kutmoqda`, `   «${esc((sums[i] || x.w.text).slice(0, 110))}»`, `   <i>${esc(x.why)}</i>`));
  }
  L.push('', `🤖 Bugun bot hal qilgan: ${botDay} ta suhbat`);
  if (vipN) L.push(`⭐ Muhim odamlar: ${vipN} ta`);
  if (pend) L.push(`⏳ Tasdiq kutayotgan: ${pend} ta — /tasdiq`);
  const rows = top.map((x, i) => [{ text: `💬 ${i + 1}. Ochish`, callback_data: `igj:${x.l.id}` }, { text: '🤖 Javob tayyorla', callback_data: `qd:${x.l.id}` }]);
  rows.push([{ text: '🔄 Yangilash', callback_data: 'qb:0' }, { text: '⏳ Tasdiq markazi', callback_data: 'apl:0' }]);
  await send(chat, L.join('\n'), { inline_keyboard: rows });
}

/* ---------- cron ---------- */
async function approvers(st, u) {
  let ids = [];
  if (u.ws) { try { ids = (await require('./tasks').members(st, u)).map((m) => m.id); } catch { ids = []; } } else ids = [String(u.id)];
  const out = [];
  for (const id of ids.filter((x) => S.isAdmin(x))) { const raw = await st.get(`user/${id}`, { type: 'json' }).catch(() => null); if (raw && raw.chat) out.push(String(raw.chat)); }
  return out;
}
async function run(st, u, now, { daily, leads }) {
  const today = S.isoOfLocal(S.localNow(u.tz, now)), chats = await approvers(st, u);
  if (!chats.length) return 0;
  const seen = await seenMap(st), items = [];
  if (leads || daily) items.push(...await genLeads(st, now, seen, 3));
  if (daily) { items.push(...await genChase(st, u, today, seen, 3)); items.push(...await genNudges(st, u, today, seen, 3)); }
  await st.setJSON('ap/seen', seen);
  const ap = await autopilot(st, items).catch((e) => { console.error('autopilot', e.message); return { manual: items, done: [], off: [] }; });
  items.length = 0; items.push(...ap.manual);
  const apMsg = apSummary(ap);
  let head = '';
  if (daily) {
    const top = inboxTop(await require('./ig').recentLeads(st, 60), now, 3), pend = (await pending(st)).length;
    if (top.length || items.length || pend) {
      head = `☀️ <b>Tasdiqlash markazi</b>\n\n${items.length ? `🗂 <b>${items.length} ta yangi ish tayyor</b> — pastda, ✅ bosing.` : pend ? `⏳ Tasdiq kutayotgan ishlar: ${pend} ta.` : ''}${top.length ? `\n\n📥 <b>Javob kutayotganlar:</b>\n${top.map((x) => `• ${x.l.vip ? '⭐' : x.l.hot ? '🔥' : '💬'} ${esc(leadWho(x.l))} — ${waitText(x.hrs)} (${esc(x.why)})`).join('\n')}` : ''}`;
    }
  }
  if (!head && !items.length && !apMsg) return 0;
  const fan = globalThis.__fan; globalThis.__fan = null; // hodimlarga yoyilmasin: faqat adminlarga
  let sent = 0;
  try {
    for (const chat of chats) {
      if (apMsg) { const r = await send(chat, apMsg, apKb); if (r.ok) sent += 1; }
      if (head) { const r = await send(chat, head, { inline_keyboard: [[{ text: '📥 Aqlli quti', callback_data: 'qb:0' }, ...(items.length > 1 ? [{ text: '✅ Hammasini yubor', callback_data: 'apa:0' }] : [])]] }); if (r.ok) sent += 1; }
      for (const it of items) { const r = await sendItem(chat, it); if (r.ok) sent += 1; }
    }
  } finally { globalThis.__fan = fan; }
  return sent;
}
async function remind(u, now) {
  const none = { dirty: false, sent: 0 };
  if (!u.remind) return none;
  const loc = S.localNow(u.tz, now), hhmm = S.hhmmOfLocal(loc), today = S.isoOfLocal(loc);
  if (S.inQuiet(u, hhmm) || hhmm < '09:00') return none;
  const g = (globalThis.__ap = globalThis.__ap || {}), key = u.ws || u.id, st = store();
  let daily = g[`${key}:d`] !== today;
  const leads = Number(hhmm.slice(3)) % 30 === 5 && g[`${key}:l`] !== `${today}${hhmm}`;
  if (!daily && !leads) return none;
  if (daily && (await st.get(`ap/day/${key}`)) === today) { g[`${key}:d`] = today; daily = false; }
  if (!daily && !leads) return none;
  if (daily) { g[`${key}:d`] = today; await st.set(`ap/day/${key}`, today); }
  if (leads) g[`${key}:l`] = `${today}${hhmm}`;
  return { dirty: false, sent: await run(st, u, now, { daily, leads }) };
}

/* ---------- buyruqlar va tugmalar ---------- */
async function showPending(chat, u) {
  const st = store(), list = await pending(st);
  if (!list.length) { await send(chat, '✅ Tasdiq kutayotgan ish yoʻq.', { inline_keyboard: [[{ text: '🔄 Hozir tayyorla', callback_data: 'apg:0' }, { text: '📥 Aqlli quti', callback_data: 'qb:0' }]] }); return; }
  await send(chat, `⏳ <b>Tasdiq kutayotgan: ${list.length} ta</b>`, { inline_keyboard: [[...(list.length > 1 ? [{ text: '✅ Hammasini yubor', callback_data: 'apa:0' }] : []), { text: '🔄 Hozir tayyorla', callback_data: 'apg:0' }]] });
  for (const it of list.slice(0, 8)) await sendItem(chat, it);
}
async function onMessage(chat, u, cmd, args, text) {
  if (cmd === '/tasdiq' || cmd === '/tasdiqlash') { if (!S.isAdmin(u.id)) return false; await showPending(chat, u); return true; }
  if (cmd === '/avtopilot' || cmd === '/autopilot') { if (!S.isAdmin(u.id)) return false; await showPanel(null, chat); return true; }
  if (cmd === '/quti' || cmd === '/inbox') { if (!S.isAdmin(u.id)) return false; await showInbox(chat, u); return true; }
  if (cmd || !text || !u.state || u.state.kind !== 'apedit') return false;
  const sd = u.state; u.state = null;
  if (sd.at && Date.now() - sd.at > 30 * 60000) return false;
  const st = store(), it = await getItem(st, sd.id);
  if (!it || it.status !== 'new') { await send(chat, 'Bu ish allaqachon bajarilgan yoki topilmadi.'); return true; }
  it.text = text.trim().slice(0, 1500); it.edited = true;
  await putItem(st, it);
  await send(chat, '✏️ Matn yangilandi:'); await sendItem(chat, it);
  return true;
}
async function onCallback(ctx, u, act, a, b) {
  if (!S.isAdmin(u.id)) return '🔒';
  const st = store();
  if (act === 'apo') {
    if (b === 'p') { await showPanel(ctx.mid ? ctx : null, ctx.chat); return ''; }
    if (b === 'x') { await setAuto(st, 'all', false); await showPanel(ctx.mid ? ctx : null, ctx.chat); return '⏸'; }
    if (!TYPES.includes(a)) return '';
    if (b === 'o') { await setAuto(st, a, false); await showPanel(ctx.mid ? ctx : null, ctx.chat); return '⏸'; }
    if (b === 't') { // yoqishdan oldin tasdiq
      await edit(ctx, `🤖 <b>${NAME[a]}</b> uchun avtopilotni yoqamanmi?\n\n<i>${RULES[a]}.</i>\nKuniga ko'pi bilan ${CAP} ta, har biri haqida sizga hisobot beraman.`, { inline_keyboard: [[{ text: '✅ Yoqish', callback_data: `apo:${a}:y` }, { text: '↩️ Orqaga', callback_data: 'apo:0:p' }]] });
      return '';
    }
    if (b === 'y') { await setAuto(st, a, true); await edit(ctx, `🟢 <b>${NAME[a]}</b> — avtopilot yoqildi.\nBundan keyin shu turdagi xavfsiz ishlarni oʻzim bajaraman va hisobot beraman. Oʻchirish: /avtopilot`, apKb); return '🟢'; }
    if (b === 'n') { await edit(ctx, 'Xop, hozircha qoʻlda qoladi. Fikringiz oʻzgarsa — /avtopilot.', { inline_keyboard: [] }); return ''; }
    return '';
  }
  if (act === 'apj') {
    const log = (await st.get('ap/log', { type: 'json' })) || [];
    const tz = u.tz, fmt = (ts) => { const l = S.localNow(tz, ts); return `${S.isoOfLocal(l).slice(5)} ${S.hhmmOfLocal(l)}`; };
    await send(ctx.chat, log.length ? `📜 <b>Avtopilot jurnali</b> (oxirgi ${Math.min(log.length, 15)}):\n\n${log.slice(0, 15).map((x) => `${ICON[x.type]} ${fmt(x.at)} · <b>${esc(x.who)}</b>\n<i>${esc(x.text.slice(0, 110))}</i>`).join('\n\n')}` : '📜 Avtopilot hali hech narsa yubormagan.', { inline_keyboard: [[{ text: '⚙️ Avtopilot', callback_data: 'apo:0:p' }]] });
    return '';
  }
  if (act === 'apy') {
    const r = await approve(st, a);
    if (!r.it) { await send(ctx.chat, r.msg); return ''; }
    if (r.msg) { await edit(ctx, itemText(r.it, r.msg), r.failed ? itemKb(r.it) : { inline_keyboard: [] }); return r.failed ? '❌' : ''; }
    await edit(ctx, itemText(r.it), { inline_keyboard: [] });
    if (r.offer) await offerAuto(ctx.chat, r.it.type, r.offer);
    return r.it.status === 'sent' ? '✅' : '👌';
  }
  if (act === 'ape') {
    const it = await getItem(st, a);
    if (!it || it.status !== 'new') { await send(ctx.chat, 'Bu ish allaqachon bajarilgan yoki topilmadi.'); return ''; }
    u.state = { kind: 'apedit', id: a, at: Date.now() };
    await send(ctx.chat, '✏️ Yangi matnni yozing (yoki ovoz yuboring) — oʻshani yuboraman. Bekor: /bekor');
    return '';
  }
  if (act === 'apn') {
    const it = await getItem(st, a);
    if (it && it.status === 'new') { it.status = 'skipped'; await putItem(st, it); await record(st, it, 'skip').catch(() => 0); }
    if (it) await edit(ctx, itemText(it), { inline_keyboard: [] });
    return '🚫';
  }
  if (act === 'apa') {
    const list = (await pending(st)).filter((x) => x.to && x.to.kind !== 'copy');
    if (!list.length) { await send(ctx.chat, 'Yuboriladigan tayyor ish yoʻq.'); return ''; }
    let ok = 0; const bad = [];
    for (const it of list) { const r = await approve(st, it.id); if (r.msg) bad.push(`${esc(it.who || it.title)}: ${r.msg.replace(/<[^>]+>/g, '')}`); else { ok += 1; if (r.offer) await offerAuto(ctx.chat, it.type, r.offer); } }
    await send(ctx.chat, `✅ Yuborildi: <b>${ok}</b>${bad.length ? `\n❌ Yuborilmadi: ${bad.length}\n${bad.slice(0, 5).join('\n')}` : ''}`);
    return '✅';
  }
  if (act === 'apl') { await showPending(ctx.chat, u); return ''; }
  if (act === 'apg') {
    tg('sendChatAction', { chat_id: ctx.chat, action: 'typing' });
    const seen = await seenMap(st), now = Date.now(), today = S.todayISO(u.tz);
    const gen = [...await genLeads(st, now, seen, 3), ...await genChase(st, u, today, seen, 3), ...await genNudges(st, u, today, seen, 3)];
    await st.setJSON('ap/seen', seen);
    const ap = await autopilot(st, gen).catch(() => ({ manual: gen, done: [], off: [] })), items = ap.manual;
    if (ap.done.length || ap.off.length) await send(ctx.chat, apSummary(ap), apKb);
    if (!items.length) { if (!ap.done.length) await send(ctx.chat, '✅ Yangi tayyorlanadigan ish topilmadi.'); return ''; }
    await send(ctx.chat, `🗂 <b>${items.length} ta yangi ish tayyorladim:</b>`);
    for (const it of items) await sendItem(ctx.chat, it);
    return '';
  }
  if (act === 'qb') { await showInbox(ctx.chat, u); return ''; }
  if (act === 'qd') {
    const ig = require('./ig'), l = await ig.getLead(st, a);
    if (!l) { await send(ctx.chat, 'Suhbat topilmadi.'); return ''; }
    tg('sendChatAction', { chat_id: ctx.chat, action: 'typing' });
    const text = await ig.draftReply(st, l).catch(() => null);
    if (!text) { await send(ctx.chat, '⚠️ Hozir javob tayyorlay olmadim. Birozdan keyin qayta urinib koʻring yoki oʻzingiz yozing.', { inline_keyboard: [[{ text: '✍️ Oʻzim yozaman', callback_data: `igo:${l.id}` }]] }); return ''; }
    const it = await createItem(st, { type: 'lead', title: 'Mijozga javob', who: leadWho(l), text, to: toOf(l), ctx: { lead: l.id, ts: (waiting(l) || {}).ts || 0 } });
    await sendItem(ctx.chat, it);
    return '';
  }
  return '';
}
module.exports = { remind, onMessage, onCallback, inboxTop, waiting, genLeads, genChase, genNudges, createItem, pending, run, ACTS: ['apo', 'apj', 'apy', 'ape', 'apn', 'apa', 'apl', 'apg', 'qb', 'qd'] };
