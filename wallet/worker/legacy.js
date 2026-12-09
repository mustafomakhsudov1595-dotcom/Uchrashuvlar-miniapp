// Birinchi bot (Impro It Notes) bazasidan o'qish: bir xil KV namespace, `user/<id>` (va umumiy ish joyi `ws/<id>`).
// FAQAT O'QILADI — eski bazaga hech narsa yozilmaydi. Import takrorlansa ham ikkilanmaydi (src bo'yicha).
// Hisob qoldiqlari va eski xarajatlar import qilinmaydi (eski hisob-kitob boshqacha), shuning uchun pul qoldig'i buzilmaydi.
import * as M from './model.js';

export async function readLegacy(KV, uid) {
  if (!KV) return null;
  const u = await KV.get(`user/${uid}`, 'json').catch(() => null);
  if (!u) return null;
  if (u.ws) { const W = await KV.get(`ws/${u.ws}`, 'json').catch(() => null); if (W) return { ...u, ...W }; }
  return u;
}
export const summarize = (u) => (u ? { projects: (u.projects || []).length, clients: new Set((u.projects || []).map((p) => (p.client || '').trim().toLowerCase()).filter(Boolean)).size, debts: (u.payables || []).length, tasks: (u.projects || []).reduce((n, p) => n + (p.tasks || []).length, 0) } : null);

const STATUS = { new: 'pending', work: 'active', review: 'active', done: 'done', paused: 'pending' };
export function importLegacy(doc, u) {
  doc.legacy ||= { ids: {}, importedAt: 0 };
  const ids = doc.legacy.ids, n = { clients: 0, projects: 0, debts: 0, tasks: 0, skipped: 0 };
  const clientId = (name, phone) => {
    const nm = String(name || '').trim(); if (!nm) return undefined;
    let c = doc.clients.find((x) => x.name.toLowerCase() === nm.toLowerCase());
    if (!c) { c = M.addClient(doc, { name: nm, phone }); n.clients++; } else if (phone && !c.phone) c.phone = String(phone).slice(0, 30);
    return c.id;
  };
  for (const p of u.projects || []) {
    const key = 'p:' + p.id; if (ids[key]) { n.skipped++; continue; }
    const price = Number(p.price) || 0, paid = Math.max(0, Number(p.paid) || (p.pays || []).reduce((s, x) => s + (Number(x.a) || 0), 0));
    const pr = M.addProject(doc, { name: p.name, price, currency: 'UZS', client_id: clientId(p.client, p.contact), status: STATUS[p.status] || 'active', deadline: p.date, description: p.notes, category: p.type }).project;
    pr.prior = M.rnd('UZS', paid); pr.src = key; ids[key] = pr.id; n.projects++;
    for (const t of p.tasks || []) { const k = 't:' + t.id; if (ids[k]) continue; const nt = M.addTask(doc, { title: t.text, due: t.due, project_id: pr.id }); if (t.done) nt.done = true; ids[k] = nt.id; n.tasks++; }
  }
  for (const x of u.payables || []) {
    const key = 'd:' + x.id; if (ids[key]) { n.skipped++; continue; }
    const cur = x.cu === 'USD' ? 'USD' : 'UZS';
    const d = M.addDebt(doc, { dir: 'i_owe', person: x.who, amount: x.amount, currency: cur, due: x.due, note: x.note });
    d.prior = M.rnd(cur, Number(x.paid) || 0); d.src = key; ids[key] = d.id; n.debts++;
  }
  doc.legacy.importedAt = Date.now();
  return n;
}
