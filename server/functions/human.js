'use strict';
// "Egasidek gaplashish": har odamga alohida murojaat (sen/siz) va ohang, odam haqida xotira, inson ritmi,
// firibgarlikni payqash va sanalar (tugʻilgan kun) boʻyicha avtomatik tabrik.
// Bot oʻzini oʻzi bot deb koʻrsatmaydi, lekin chin dildan soʻralsa inkor ham qilmaydi (ig.js prompti).
const S = require('./_shared');
const { tg, esc } = S;

const store = () => S.openStore({});
const send = (chat, text, markup) => tg('sendMessage', { chat_id: chat, text: String(text).slice(0, 3900), parse_mode: 'HTML', reply_markup: markup, disable_web_page_preview: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- 1. odam profili: murojaat shakli + egasining haqiqiy xabarlari ---------- */
const PP = (id) => `ig/pp/${id}`;
const SEN = /\b(sen|senga|sening|seni|senda|sendan|qalaysan|nima qilyapsan|qayerdasan|borsan|bo.?ldingmi|qilding|yozding|keldingmi|ketding|ber|qil|kel|yoz|ayt|qara)\b|(yapsan|asan|dingmi)\b/i;
const SIZ = /\b(siz|sizga|sizning|sizni|sizda|sizdan|qalaysiz|qilyapsiz|qayerdasiz|borasiz|boring|yozing|keling|ayting|qarang|bering|qiling)\b|(yapsiz|asiz|dingizmi|ingiz)\b/i;
const usable = (t) => { const x = String(t || '').trim(); return x.length >= 2 && x.length <= 400 && !x.startsWith('/') && /[a-zA-Zа-яёА-ЯЁʻ]/.test(x); };
function addrOf(p) { const a = p.sen || 0, b = p.siz || 0; if (a + b < 2) return ''; return a > b ? 'sen' : b > a ? 'siz' : ''; }
async function getPP(st, id) { const p = (await st.get(PP(id), { type: 'json' })) || {}; return { own: [], facts: [], sen: 0, siz: 0, ...p }; }
function feed(p, text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!usable(t)) return false;
  if (SIZ.test(t) && !SEN.test(t)) p.siz += 1; else if (SEN.test(t) && !SIZ.test(t)) p.sen += 1;
  if (!p.own.includes(t)) p.own.push(t.slice(0, 220));
  while (p.own.length > 14) p.own.shift();
  return true;
}
// Egasi shu odamga yozgan xabarni oʻrganamiz
async function learn(st, id, text) {
  const p = await getPP(st, id);
  if (feed(p, text)) await st.setJSON(PP(id), p);
}
// AI promptiga qoʻshiladigan "shu odam" bloki
async function block(st, lead) {
  if (!lead || !lead.id) return '';
  const p = await getPP(st, lead.id);
  let dirty = false;
  if (!p.own.length) for (const m of (lead.msgs || []).filter((x) => x.r === 'o').slice(-14)) dirty = feed(p, m.t) || dirty; // eski suhbatdan orqaga qarab oʻrganish
  if (dirty) await st.setJSON(PP(lead.id), p);
  const ad = addrOf(p);
  const L = [`THIS PERSON (${lead.name || lead.username || 'contact'}) — how the owner talks to THEM specifically:`];
  L.push(ad === 'sen' ? '- ADDRESS: the owner says «sen» to this person. Use «sen» forms (qalaysan, qilyapsan, senga). Never switch to «siz».'
    : ad === 'siz' ? '- ADDRESS: the owner says «siz» to this person. Use respectful «siz» forms (qalaysiz, qilyapsiz, sizga). Never switch to «sen».'
      : '- ADDRESS: unknown how the owner addresses this person. Do NOT guess: avoid any form that reveals «sen» or «siz» (no pronouns, use neutral phrasing like "Salom! Qalay?", "Nima gap?", "Xo\'p, tushundim"). Do not use «sizlar/sen/siz» at all.');
  if (p.own.length >= 2) L.push(`- Real messages the owner wrote to THIS person (copy this exact tone, length, slang, emoji habits and punctuation):\n${p.own.slice(-8).map((x) => `  • ${x}`).join('\n')}`);
  if (p.rel) L.push(`- Relationship: ${p.rel}`);
  if (p.facts.length) L.push(`- Things you know about this person (use naturally only when relevant, never recite a list): ${p.facts.slice(-14).map((f) => f.t).join('; ')}`);
  return L.join('\n');
}

/* ---------- 3. odam haqida xotira (faktlar) ---------- */
async function extract(st, c, lead) {
  if (!lead || !lead.msgs || lead.msgs.length < 3) return;
  const ext = require('./ext'), owner = { tz: 300, lang: 'uz', ai: c.ai }, p = await getPP(st, lead.id);
  const conv = lead.msgs.slice(-10).map((m) => `${m.r === 'u' ? 'Person' : 'Owner'}: ${m.t.slice(0, 220)}`).join('\n');
  const r = await ext.aiCall(owner, 'From the chat extract lasting PERSONAL FACTS about "Person" worth remembering for future chats (family, health, events with dates, job, plans, preferences, promises made by either side). Ignore small talk and anything about prices of services. Output JSON only: {"facts":["short Uzbek (Latin) fact", ...],"rel":"friend|relative|colleague|client|other|"} with at most 4 facts. If nothing, {"facts":[],"rel":""}.', conv, { auto: true, limit: 300 });
  c.ai = owner.ai;
  let j = null; try { j = JSON.parse(String(r.text || '').match(/\{[\s\S]*\}/)[0]); } catch { return; }
  let ch = false;
  for (const f of Array.isArray(j.facts) ? j.facts : []) {
    const t = String(f || '').replace(/\s+/g, ' ').trim().slice(0, 140);
    if (t.length < 6 || p.facts.some((x) => x.t.toLowerCase() === t.toLowerCase())) continue;
    p.facts.push({ t, at: Date.now() }); ch = true;
  }
  while (p.facts.length > 25) p.facts.shift();
  if (j.rel && !p.rel && /^(friend|relative|colleague|client|other)$/.test(j.rel)) { p.rel = j.rel; ch = true; }
  if (ch) await st.setJSON(PP(lead.id), p);
}

/* ---------- 4. "bilmayman" va yozma uslubga qarshi filtr ---------- */
const STALL = ['Hozir sal bandroqman, birozdan keyin yozaman 🙏', 'Hozir ish bilan bandman, ozdan keyin yozaman', 'Hozir qoʻlim band, birozdan keyin javob yozaman'];
const BAD = /\b(bilmayman|bilmadim|bilmiman|bilmaymiz|maʼlumotim yoʻq|malumotim yoq|ma.lumotga ega emasman|javob bera olmayman)\b/i;
function clean(text) {
  const t = String(text || '');
  if (!BAD.test(t)) return { text: t, stalled: false };
  return { text: STALL[Math.floor(Math.random() * STALL.length)], stalled: true };
}

/* ---------- 2. inson ritmi: "yozmoqda…" va tabiiy kechikish ---------- */
const delayFor = (text) => Math.min(9000, 1400 + String(text).length * 55) * (0.8 + Math.random() * 0.4);
async function sendHuman(connId, chat, text) {
  const biz = require('./biz');
  if (!globalThis.__noDelay) {
    try {
      let left = delayFor(text);
      await sleep(Math.min(1800, left * 0.25)); left -= Math.min(1800, left * 0.25);
      while (left > 0) { await tg('sendChatAction', { business_connection_id: connId, chat_id: chat, action: 'typing' }).catch(() => {}); const w = Math.min(4000, left); await sleep(w); left -= w; }
    } catch { /* ritm ixtiyoriy */ }
  }
  return biz.sendAs(connId, chat, text);
}

/* ---------- 9. firibgarlik / shubhali xabarlar ---------- */
const SCAM = [
  /\b(karta|card)\b.{0,20}(raqam|nomer|номер|number)|\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/i,
  /(sms|smc|tasdiqlash|tasdiq|kirish|verification|одноразов|смс).{0,15}(kod|code|код)|(kod|код)\w*.{0,12}(yuboring|ayting|jo.?nating|пришл|скажи)/i,
  /(parol|пароль|password|cvv|cvc|pin.?kod)/i,
  /(pul|so.?m|dollar|\$).{0,25}(tashlab|tashlang|o.?tkazib|yuboring|jo.?nating|перевед|скинь)|(tashlab|o.?tkazib).{0,15}(bering|yubor)/i,
  /(yutdingiz|yutuq|sovrin|выиграл|приз\b|bonus oling|grant yutib)/i,
  /(hisobingiz|kartangiz|akkauntingiz).{0,25}(bloklan|yopil|vaqtincha|hack|buzil)|ваш.{0,15}(аккаунт|карта).{0,15}(заблок|взлом)/i,
  /(investitsiya|invest|kripto|crypto|treyd|trade|forex).{0,40}(daromad|foyda|kafolat|%|passiv)/i,
  /(shoshilinch|срочно|tezda).{0,40}(pul|qarz|karta|o.?tkaz|перев)/i,
  /(tel(egram)?|link|havola|ссылка).{0,15}(bosing|kiring|oching|перейд)|bit\.ly|t\.me\/\+|tinyurl|clck\.ru/i,
];
const isScam = (t) => SCAM.some((r) => r.test(String(t || '')));
async function onScam(st, m, conn, text) {
  const ig = require('./ig'), leadId = `tg${m.chat.id}`, now = Date.now();
  let l = await ig.getLead(st, leadId);
  if (!l) l = { id: leadId, name: [m.chat.first_name, m.chat.last_name].filter(Boolean).join(' '), username: m.chat.username || '', src: 'tg', first: now, last: now, intent: '', phone: '', hot: false, handoff: false, muted: 0, msgs: [], n: 0 };
  l.last = now; l.n += 1; l.conn = conn.id; l.chatId = String(m.chat.id); l.scam = now;
  l.msgs.push({ r: 'u', t: String(text).slice(0, 600), ts: now });
  const ping = !l.sn || now - l.sn > 30 * 60000;
  if (ping) l.sn = now;
  await ig.saveLead(st, l);
  if (ping) {
    await send(conn.chat, `⚠️ <b>Shubhali xabar: ${esc(l.name || l.username || l.id)}</b>${l.username ? ` · @${esc(l.username)}` : ''}\n\n«${esc(String(text).slice(0, 500))}»\n\n<i>Karta/kod/parol/pul soʻrash yoki shubhali havola — firibgarlik boʻlishi mumkin. Bot javob bermadi. Oʻzingiz hal qiling.</i>`, { inline_keyboard: [[{ text: '✍️ Javob yozish', callback_data: `igo:${l.id}` }]] });
  }
}

/* ---------- 5. sanalar: tugʻilgan kun va avto-tabrik ---------- */
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const mIdx = (w) => { const x = String(w).toLowerCase().replace(/[ʻʼ'’`]/g, ''); return MONTHS.findIndex((n) => x.startsWith(n.slice(0, 3)) && (n === x || x.startsWith(n))); };
const DATES = 'ig/dates';
const getDates = async (st) => (await st.get(DATES, { type: 'json' })) || [];
const MON_RE = '(yanvar|fevral|mart|aprel|may|iyun|iyul|avgust|sentabr|oktabr|noyabr|dekabr)\\w*';
const BD = '(?:tu[gʻʼ\'’`]*i?l[gʻʼ\'’`]*gan\\s*kun\\w*|tavallud\\w*|tugulgan\\s*kun\\w*)';
function parseBday(text) {
  const t = String(text || '').trim();
  let m = t.match(new RegExp(`(\\d{1,2})\\s*[-–]?\\s*(?:chi\\s+)?${MON_RE}\\s+(.+?)\\s*(?:ning|ni|ga|)\\s+${BD}`, 'i'));
  let d, mo, name;
  if (m) { d = +m[1]; mo = mIdx(m[2]); name = m[3]; }
  else {
    m = t.match(new RegExp(`(.+?)\\s*(?:ning|ni|ga)\\s+${BD}\\s*(?:bu\\s+)?(\\d{1,2})\\s*[-–]?\\s*(?:chi\\s+)?${MON_RE}`, 'i'));
    if (m) { name = m[1]; d = +m[2]; mo = mIdx(m[3]); }
  }
  if (!name || mo < 0 || !d || d > 31) return null;
  name = name.replace(/^(botga|bot|eslab qol|yozib qoʻy|yozib qo.y|menga|man)\b[\s,:-]*/i, '').replace(/\s+(ning|ni|ga)$/i, '').replace(/[,.:;!?]+$/, '').trim();
  if (!name || name.length > 40) return null;
  return { d, m: mo, name: name.slice(0, 40) };
}
async function findLeads(st, name) {
  const ig = require('./ig'), first = String(name).trim().split(/\s+/)[0].toLowerCase();
  if (first.length < 2) return [];
  return (await ig.recentLeads(st, 200)).filter((l) => l.src === 'tg' && l.conn && l.chatId && `${l.name || ''} ${l.username || ''}`.toLowerCase().includes(first));
}
const dateLine = (e) => `${e.d}-${MONTHS[e.m]}`;
async function addBday(chat, st, p) {
  const list = await getDates(st), id = Math.random().toString(36).slice(2, 8);
  const e = { id, name: p.name, d: p.d, m: p.m, kind: 'bday', lead: '', last: 0 };
  list.push(e); await st.setJSON(DATES, list.slice(-100));
  const ls = await findLeads(st, p.name);
  if (ls.length === 1) { e.lead = ls[0].id; await st.setJSON(DATES, list); await send(chat, `🎂 Yozib qoʻydim: <b>${esc(p.name)}</b> — tugʻilgan kun <b>${dateLine(e)}</b>.\nShu kuni ertalab 09:00 da sizning nomingizdan <b>${esc(ls[0].name || ls[0].username)}</b> (Telegram) ga oʻzim tabrik yuboraman, sizga hisobot beraman.`, { inline_keyboard: [[{ text: '🗑 Oʻchirish', callback_data: `dt:${id}:x` }]] }); return; }
  if (ls.length > 1) { await send(chat, `🎂 <b>${esc(p.name)}</b> — ${dateLine(e)}. Qaysi suhbatga tabrik yuboray?`, { inline_keyboard: [...ls.slice(0, 6).map((l) => [{ text: `${l.name || l.username || l.id}${l.username ? ` @${l.username}` : ''}`, callback_data: `dt:${id}:${l.id}` }]), [{ text: 'Faqat menga yuborib tur', callback_data: `dt:${id}:c` }]] }); return; }
  await send(chat, `🎂 Yozib qoʻydim: <b>${esc(p.name)}</b> — <b>${dateLine(e)}</b>.\n⚠️ «${esc(p.name)}» bilan Telegram Business suhbati topilmadi (u sizga yoki siz unga bot ulangach yozgan boʻlishi kerak). Shu kuni tabrik matnini <b>sizga</b> tayyorlab yuboraman — oʻzingiz joʻnatasiz. Suhbat paydo boʻlsa, avtomatik oʻzi yuboradi.`, { inline_keyboard: [[{ text: '🗑 Oʻchirish', callback_data: `dt:${id}:x` }]] });
}
async function greeting(st, e, lead) {
  const ext = require('./ext'), ig = require('./ig'), c = await ig.cfg(st); c.ai = (await st.get('ig/ai', { type: 'json' })) || null;
  const style = await (async () => { try { const sm = require('./style'); return sm.block(await sm.get(st)); } catch { return ''; } })();
  const pb = lead ? await block(st, lead).catch(() => '') : '';
  const owner = { tz: 300, lang: 'uz', ai: c.ai };
  const sys = `You write ONE birthday greeting message that the owner sends from their own Telegram account to ${e.name}. Write exactly as the owner would type it: first person, warm, natural spoken Uzbek (Latin), 2-3 short sentences, one or two fitting emoji, sincere wishes (health, happiness, success). No bookish clichés, no hashtags, no markdown, never mention AI/bot/assistant.\n${pb || 'ADDRESS: unknown — avoid «sen» and «siz» forms (use neutral phrasing like "Tugʻilgan kuningiz muborak" is NOT allowed if it implies siz; prefer "Tugʻilgan kun muborak!").'}${style ? `\n\n${style}` : ''}`;
  const r = await ext.aiCall(owner, sys, `Greeting for ${e.name}'s birthday today.`, { auto: true, limit: 300 }).catch(() => ({}));
  await st.setJSON('ig/ai', owner.ai || null);
  const t = String(r.text || '').replace(/\[\[OPERATOR\]\]/gi, '').trim();
  return t && t.length >= 8 ? t.slice(0, 600) : `Tugʻilgan kun muborak, ${e.name}! Sogʻlik, baxt va omad tilayman 🎉`;
}
async function remind(u, now) {
  const none = { dirty: false, sent: 0 };
  if (!S.isAdmin(u.id) || !u.chat) return none;
  const loc = S.localNow(u.tz, now), hhmm = S.hhmmOfLocal(loc);
  if (hhmm < '09:00' || S.inQuiet(u, hhmm)) return none;
  const st = store(), list = await getDates(st);
  if (!list.length) return none;
  const iso = S.isoOfLocal(loc), year = Number(iso.slice(0, 4)), mo = Number(iso.slice(5, 7)) - 1, day = Number(iso.slice(8, 10));
  let sent = 0, ch = false;
  const ig = require('./ig'), biz = require('./biz');
  for (const e of list) {
    if (e.m !== mo || e.d !== day || e.last === year) continue;
    e.last = year; ch = true; await st.setJSON(DATES, list); // oldin belgilaymiz: ikki marta ketmasin
    let lead = e.lead ? await ig.getLead(st, e.lead) : null;
    if (!lead && e.lead !== 'c') { const ls = await findLeads(st, e.name); if (ls.length === 1) lead = ls[0]; }
    const text = await greeting(st, e, lead);
    let ok = false, err = '';
    if (lead && lead.conn && lead.chatId && e.lead !== 'c') {
      const conns = await biz.connections(st), conn = conns.find((x) => x.id === lead.conn);
      if (conn && conn.can) { const r = await biz.sendAs(conn.id, lead.chatId, text); ok = Boolean(r.ok); err = r.description || ''; }
      else err = 'Business ulanishi yoʻq';
      if (ok) { lead.msgs.push({ r: 'o', t: text, ts: Date.now() }); await ig.saveLead(st, lead).catch(() => {}); }
    }
    const fan = globalThis.__fan; globalThis.__fan = null;
    try {
      await send(u.chat, ok ? `🎂 <b>${esc(e.name)}</b>ga tabrik yuborildi (sizning nomingizdan):\n\n<code>${esc(text)}</code>`
        : `🎂 Bugun <b>${esc(e.name)}</b>ning tugʻilgan kuni!${err ? `\n⚠️ Avtomatik yuborib boʻlmadi: ${esc(err)}` : ''}\nTayyor tabrik matni (nusxalab yuboring):\n\n<code>${esc(text)}</code>`);
    } finally { globalThis.__fan = fan; }
    sent += 1;
  }
  return { dirty: false, sent: ch ? sent : 0 };
}

/* ---------- buyruqlar ---------- */
async function onMessage(chat, u, cmd, args, text) {
  if (!S.isAdmin(u.id)) return false;
  const st = store();
  if (cmd === '/sana' || cmd === '/sanalar') {
    const list = await getDates(st);
    await send(chat, list.length ? `🎂 <b>Muhim sanalar</b>\n\n${list.map((e) => `• ${esc(e.name)} — ${dateLine(e)}${e.lead ? ' ✈️' : ''}`).join('\n')}\n\n<i>Qoʻshish: «23-yanvar Alining tugʻilgan kuni» deb yozing — shu kuni sizning nomingizdan oʻzim tabriklayman.</i>` : 'Hali sana yoʻq.\n\nQoʻshish uchun yozing: <i>«23-yanvar Alining tugʻilgan kuni»</i> — shu kuni sizning nomingizdan oʻzim tabriklayman.', list.length ? { inline_keyboard: list.slice(0, 10).map((e) => [{ text: `🗑 ${e.name}`, callback_data: `dt:${e.id}:x` }]) } : undefined);
    return true;
  }
  if (cmd || !text || u.state) return false;
  const p = parseBday(text);
  if (!p) return false;
  await addBday(chat, st, p);
  return true;
}
async function onCallback(ctx, u, act, a, b) {
  if (!S.isAdmin(u.id)) return '🔒';
  const st = store(), list = await getDates(st), e = list.find((x) => x.id === a);
  if (!e) return 'Topilmadi';
  if (b === 'x') { await st.setJSON(DATES, list.filter((x) => x.id !== a)); await send(ctx.chat, `🗑 «${esc(e.name)}» sanasi oʻchirildi.`); return '🗑'; }
  e.lead = b === 'c' ? 'c' : b; await st.setJSON(DATES, list);
  await send(ctx.chat, b === 'c' ? `✅ ${esc(e.name)} — tabrik matnini sizga yuboraman.` : `✅ ${esc(e.name)} — shu kuni 09:00 da oʻzim tabriklayman.`);
  return '✅';
}

module.exports = { learn, block, extract, clean, sendHuman, isScam, onScam, parseBday, remind, onMessage, onCallback, getPP, addrOf, ACTS: ['dt'] };
