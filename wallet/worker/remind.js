// Eslatmalar: foydalanuvchi sozlamalariga qarab, bitta xabarda, takrorlanmasdan (notified kaliti bilan).
import * as M from './model.js';
import B from '../src/i18n/bot.uz.js';

const hm = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
// Keyingi yuborish vaqti (ms). Tinch soatlarga to'g'ri kelsa, tinch soat tugashiga suriladi.
export function nextAlarm(doc, now = Date.now()) {
  const n = doc.settings.notif, tz = (doc.settings.tz ?? 300) * 60000;
  const local = now + tz, dayStart = local - (((local % 86400000) + 86400000) % 86400000);
  let t = dayStart + hm(n.time) * 60000;
  if (n.quiet.on) { const a = hm(n.quiet.from), b = hm(n.quiet.to), m = hm(n.time); const inQ = a > b ? m >= a || m < b : m >= a && m < b; if (inQ) t = dayStart + b * 60000 + (a > b && m >= a ? 86400000 : 0); }
  while (t - tz <= now + 30000) t += 86400000;
  return t - tz;
}
export function buildReminders(doc, now = Date.now()) {
  const n = doc.settings.notif; if (!n.on) return [];
  const today = M.today(doc, now), out = [];
  const add = (cat, id, state, line) => { const key = n.every === 'once' ? `${cat}:${id}:${state}` : `${cat}:${id}:${state}:${today}`; if (!doc.notified[key]) out.push({ key, line, cat, id }); };
  for (const d of doc.debts) {
    const v = M.debtView(doc, d); if (v.status === 'cancelled' || v.left === 0 || !d.due) continue;
    const label = `${d.dir === 'i_owe' ? '📤' : '📥'} ${d.person} — ${M.fmtMoney(d.currency, v.left)} (${B.remDays(v.days)})`;
    if (!n.debts && v.days >= 0) continue; if (v.days < 0 && !n.overdue) continue;
    if (v.days <= 1) add('debt', d.id, v.days < 0 ? 'over' : String(v.days), label);
  }
  if (n.deadlines) for (const p of doc.projects) { if (p.status !== 'active' || !p.deadline) continue; const dl = M.daysBetween(today, p.deadline); if (dl <= 2) add('proj', p.id, dl < 0 ? 'over' : String(dl), `📁 ${p.name} — muddat ${B.remDays(dl)}`); }
  if (n.tasks) for (const t of doc.tasks) { if (t.done || !t.due) continue; const dl = M.daysBetween(today, t.due); if (dl <= 0) add('task', t.id, dl < 0 ? 'over' : '0', `✅ ${t.title} (${B.remDays(dl)})`); }
  if (n.recurring) for (const r of M.dueRecurring(doc, now)) if (r.days <= 2 && r.days >= -5) add('rec', r.id, M.monthOf(today), `🔁 ${r.title} — ${M.fmtMoney(r.currency, r.amount)} (${B.remDays(r.days)})`);
  return out;
}
export function pruneNotified(doc, now = Date.now()) { const cut = M.addDays(M.today(doc, now), -60); for (const k of Object.keys(doc.notified)) if (doc.notified[k] < cut) delete doc.notified[k]; }
