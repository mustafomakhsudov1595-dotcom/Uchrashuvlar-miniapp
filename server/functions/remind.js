'use strict';
// Har daqiqada ishlaydi: eslatma, takroriy eslatma (snooze) va kunlik xulosalarni yuboradi.
const S = require('./_shared');
const { reminderRows } = require('./bot');
const proj = require('./proj');
const fin = require('./fin');
const ext = require('./ext');
const svc = require('./svc');
const pay = require('./pay');
const inc = require('./inc');
const tasksm = require('./tasks');
const ig = require('./ig');

async function processUser(u, now) {
  const T = S.Tof(u);
  let dirty = false, sent = 0;
  const loc = S.localNow(u.tz, now), hhmm = S.hhmmOfLocal(loc), today = S.isoOfLocal(loc);
  const quiet = S.inQuiet(u, hhmm);

  if (u.remind) {
    for (const m of u.meetings) {
      if (m.status === 'cancelled' || m.status === 'done') continue;
      const start = S.startUTC(m, u.tz), diff = (start - now) / 60000;
      let kind = null;
      if (m.sn) {
        if (diff <= 0) { m.sn = undefined; dirty = true; } else if (now >= m.sn && !quiet) kind = 'snooze';
      } else if (diff > 0 && diff <= u.lead && m.r !== u.lead && !quiet) kind = 'first';
      if (!kind) continue;
      const when = diff < 2 ? T.startsNow : S.countdown(start, now, T, u.tz);
      const head = kind === 'snooze' ? T.snoozeMsg(when) : T.remMsg(when);
      const r = await S.tg('sendMessage', { chat_id: u.chat, text: `${head}\n\n${S.meetingText(m, u, now)}`, parse_mode: 'HTML', reply_markup: { inline_keyboard: reminderRows(m, u) }, disable_web_page_preview: true });
      // Foydalanuvchi botni bloklagan bo'lsa (403/400) qayta-qayta urinmaymiz.
      if (r.ok || r.error_code === 403 || r.error_code === 400) { if (kind === 'snooze') m.sn = undefined; else m.r = u.lead; dirty = true; }
      if (r.ok) sent += 1;
    }
  }

  // Kunlik xulosa: tanlangan vaqtdan keyingi 2 soat ichida bir marta
  for (const [kind, day] of [['m', today], ['e', S.addDaysISO(today, 1)]]) {
    const at = u.digest[kind];
    if (!at || u.dsent[kind] === today || (kind === 'm' && u.digest.b)) continue;
    const since = S.toMin(hhmm) - S.toMin(at);
    if (since < 0 || since > 120) continue;
    u.dsent[kind] = today; dirty = true;
    const items = u.meetings.filter((m) => m.date === day && m.status !== 'cancelled').sort(S.byStart(u.tz));
    if (!items.length) continue;
    const title = kind === 'm' ? T.digMorningMsg(items.length) : T.digEveningMsg(items.length);
    const rows = items.slice(0, 10).map((m) => [{ text: `${m.cat ? S.CAT_DOT[m.cat] + ' ' : ''}${m.time} · ${m.name}`.slice(0, 60), callback_data: `d:${m.id}` }]);
    const r = await S.tg('sendMessage', { chat_id: u.chat, text: S.listText(title, items, u, now, false), parse_mode: 'HTML', reply_markup: { inline_keyboard: [...rows, [S.appBtn(T.openAppShort)]] }, disable_web_page_preview: true });
    if (r.ok) sent += 1;
  }
  const pr = await proj.remind(u, now);
  const fr = await fin.remind(u, now);
  const er = await ext.remind(u, now);
  const sr = await svc.remind(u, now);
  const pr2 = await pay.remind(u, now);
  const inr = await inc.remind(u, now);
  const tkr = await tasksm.remind(u, now);
  const dr = await require('./dir').remind(u, now).catch((e) => { console.error('dir', e.message); return { dirty: false, sent: 0 }; });
  const cr = await require('./center').remind(u, now).catch((e) => { console.error('center', e.message); return { dirty: false, sent: 0 }; });
  const hr = await require('./human').remind(u, now).catch((e) => { console.error('human', e.message); return { dirty: false, sent: 0 }; });
  const ir = await ig.remind(u, now).catch((e) => { console.error('ig', e.message); return { dirty: false, sent: 0 }; });
  return { dirty: dirty || pr.dirty || fr.dirty || er.dirty || sr.dirty || pr2.dirty || inr.dirty || tkr.dirty, sent: sent + pr.sent + fr.sent + er.sent + sr.sent + pr2.sent + inr.sent + ir.sent + tkr.sent + dr.sent + cr.sent + hr.sent, slow: Boolean(er.slow) };
}

exports.handler = async (event) => {
  const st = S.openStore(event);
  const now = Date.now();
  await require('./health').tick(now);
  await S.getRate();
  let sent = 0;
  const doneWs = new Set();
  await S.loadAdmins(st);
  const { blobs } = await st.list({ prefix: 'user/' });
  for (const { key } of blobs) {
    try {
      const u = await st.get(key, { type: 'json' });
      if (!u || !u.chat || !u.lang) continue;
      if (!S.isAdmin(u.id) && (await st.get(`blocked/${u.id}`))) continue;
      const full = await S.getUser(st, u.id);
      if (S.needLogin(full)) continue; // kirmagan foydalanuvchi
      if (full.ws) { // umumiy hisob: bir marta qayta ishlanadi, bildirishnomalar hamma a'zoga boradi
        if (doneWs.has(full.ws)) continue;
        doneWs.add(full.ws);
        const w = await st.get(S.wsKey(full.ws), { type: 'json' });
        const chats = ((w && w.members) || []).map((m) => String(m.id)).filter((c) => c !== String(full.chat));
        globalThis.__fan = chats.length ? { from: String(full.chat), to: chats } : null;
      }
      let r;
      try { r = await processUser(full, now); } finally { globalThis.__fan = null; }
      sent += r.sent;
      if (r.dirty) {
        // Sayt tekshiruvi sekin boʻlishi mumkin: shu vaqtda foydalanuvchi ilovada oʻzgartirgan maʼlumotni yoʻqotmaslik uchun qayta oʻqib birlashtiramiz.
        if (r.slow) {
          const fr = await S.getUser(st, u.id);
          S.mergeProjects(full, fr.projects, Object.keys(fr.pdeleted));
          S.mergeSubs(full, fr.subs, Object.keys(fr.sdeleted));
          S.mergeExpenses(full, fr.expenses, Object.keys(fr.edeleted));
          S.mergeServices(full, fr.services, Object.keys(fr.svdeleted));
          S.mergePayables(full, fr.payables, Object.keys(fr.pvdeleted));
          S.mergeMeetings(full, fr.meetings, Object.keys(fr.deleted));
          if ((fr.goalAt || 0) > (full.goalAt || 0)) { full.goal = fr.goal; full.goalAt = fr.goalAt; }
          if ((fr.balAt || 0) > (full.balAt || 0)) { full.bal = fr.bal; full.balAt = fr.balAt; }
          full.places = fr.places; full.placesAt = fr.placesAt;
        }
        await S.saveUser(st, full);
      }
    } catch (e) { console.error('remind', key, e.message); await require('./alert').notify('cron', e); }
  }
  console.log('remind sent', sent);
  return { statusCode: 200, body: String(sent) };
};
