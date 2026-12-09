// REST API (Mini App va Web dashboard uchun). Hamma yo'l model.js ga tayanadi: botdagi bilan bir xil hisob-kitob.
import * as M from './model.js';
import * as N from './nlp.js';
import { readLegacy, summarize, importLegacy } from './legacy.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, Number(v) || a));
const same = (x, y) => String(x || '').toLowerCase().includes(String(y || '').toLowerCase());

function accountDetail(doc, id) {
  const a = doc.accounts.find((x) => x.id === id); if (!a) throw new M.UserError('err.notFound');
  const bal = M.balances(doc)[id];
  const full = doc.tx.filter((t) => t.status !== 'cancelled' && (t.account_id === id || t.to_account_id === id));
  const tot = (f, g) => full.filter(f).reduce((s, t) => s + M.minor(a.currency, g(t)), 0) / (a.currency === 'UZS' ? 1 : 100);
  return {
    account: { ...a, balance: bal },
    incoming: M.rnd(a.currency, tot((t) => t.account_id === id && t.type === 'income', (t) => t.amount)), outgoing: M.rnd(a.currency, tot((t) => t.account_id === id && t.type === 'expense', (t) => t.amount)),
    transfersIn: M.rnd(a.currency, tot((t) => t.to_account_id === id, (t) => t.to_amount)), transfersOut: M.rnd(a.currency, tot((t) => t.account_id === id && t.type === 'transfer', (t) => t.amount + (t.fee || 0))),
    history: doc.history.filter((h) => h.e === 'account' && h.eid === id).slice(-20).reverse(), count: full.length,
  };
}

export async function handle(ctx, req) {
  const { doc, now, env } = ctx, { method, path, query: q = {}, body: b = {} } = req;
  const ok = (data, write = false) => ({ data, write });
  let m;
  const seg = path.split('/').filter(Boolean), [r0, r1, r2] = seg;

  if (method === 'GET' && r0 === 'bootstrap') return ok(M.bootstrap(doc, now));
  if (method === 'GET' && r0 === 'dashboard') return ok(M.dashboard(doc, q, now));
  if (r0 === 'settings') { if (method === 'GET') return ok(doc.settings); if (method === 'PUT') return ok(M.updateSettings(doc, b), true); }
  if (method === 'GET' && r0 === 'report') return ok(M.report(doc, q, now));
  if (method === 'GET' && r0 === 'search') return ok({ results: M.search(doc, q.q) });
  if (method === 'POST' && r0 === 'parse') return ok(N.parse(doc, b.text, now));
  if (method === 'POST' && r0 === 'ask') return ok(N.ask(doc, b.text, now));

  // operatsiyalar
  if (r0 === 'tx') {
    if (method === 'GET' && !r1) return ok(M.listTx(doc, q));
    if (method === 'POST' && !r1) { const r = M.addTx(doc, b); return ok({ tx: M.txView(doc, r.tx), duplicate: !!r.duplicate, balance: r.balance, warnLow: !!r.warnLow }, !r.duplicate); }
    if (r1 && !r2 && method === 'GET') { const t = doc.tx.find((x) => x.id === r1); if (!t) throw new M.UserError('err.notFound'); return ok({ tx: M.txView(doc, t), history: doc.history.filter((h) => h.e === 'tx' && h.eid === r1).reverse() }); }
    if (r1 && !r2 && method === 'PUT') return ok({ tx: M.txView(doc, M.editTx(doc, r1, b)) }, true);
    if (r1 && r2 === 'cancel' && method === 'POST') return ok({ tx: M.txView(doc, M.cancelTx(doc, r1, b.reason)) }, true);
  }
  // hisoblar
  if (r0 === 'accounts') {
    const bal = M.balances(doc);
    if (method === 'GET' && !r1) return ok({ accounts: doc.accounts.map((a) => ({ ...a, balance: bal[a.id] })) });
    if (method === 'POST' && !r1) return ok({ account: M.addAccount(doc, b) }, true);
    if (r1 && method === 'GET') return ok(accountDetail(doc, r1));
    if (r1 && method === 'PUT') return ok({ account: M.editAccount(doc, r1, b) }, true);
  }
  // mijozlar
  if (r0 === 'clients') {
    if (method === 'GET' && !r1) {
      let list = doc.clients.map((c) => M.clientView(doc, c));
      const st = q.status || 'all';
      list = list.filter((c) => (st === 'archived' ? c.status === 'archived' : c.status !== 'archived') && (st !== 'active' || c.stats.active > 0) && (st !== 'debtors' || Object.keys(c.stats.owed).length > 0));
      if (q.q) list = list.filter((c) => same(c.name, q.q) || same((c.phone || '').replace(/\D/g, ''), String(q.q).replace(/\D/g, '') || '\u0000') || same(c.phone, q.q));
      const sort = q.sort || 'recent'; list.sort(sort === 'name' ? (x, y) => x.name.localeCompare(y.name) : sort === 'owed' ? (x, y) => Object.values(y.stats.owed).reduce((s, v) => s + v, 0) - Object.values(x.stats.owed).reduce((s, v) => s + v, 0) : (x, y) => y.stats.last - x.stats.last);
      return ok({ clients: list });
    }
    if (method === 'POST' && !r1) return ok({ client: M.clientView(doc, M.addClient(doc, b)) }, true);
    if (r1 && method === 'GET') return ok(M.clientProfile(doc, r1));
    if (r1 && method === 'PUT') return ok({ client: M.clientView(doc, M.editClient(doc, r1, b)) }, true);
    if (r1 && method === 'DELETE') { M.deleteClient(doc, r1); return ok({ ok: true }, true); }
  }
  // loyihalar
  if (r0 === 'projects') {
    if (method === 'GET' && !r1) {
      let list = doc.projects.map((p) => M.projectView(doc, p)); if (q.status && q.status !== 'all') list = list.filter((p) => p.status === q.status);
      if (q.q) list = list.filter((p) => same(p.name, q.q) || same(p.client, q.q)); if (q.client_id) list = list.filter((p) => p.client_id === q.client_id);
      return ok({ projects: list.sort((x, y) => y.updatedAt - x.updatedAt) });
    }
    if (method === 'POST' && !r1) { const r = M.addProject(doc, b); return ok({ project: M.projectView(doc, r.project) }, true); }
    if (r1 && method === 'GET') return ok(M.projectProfile(doc, r1));
    if (r1 && method === 'PUT') return ok({ project: M.projectView(doc, M.editProject(doc, r1, b)) }, true);
    if (r1 && method === 'DELETE') { M.deleteProject(doc, r1); return ok({ ok: true }, true); }
  }
  // qarzlar
  if (r0 === 'debts') {
    if (method === 'GET' && !r1) return ok({ debts: doc.debts.map((d) => M.debtView(doc, d)).sort((x, y) => (x.due || '9').localeCompare(y.due || '9')), summary: M.debtsSummary(doc) });
    if (method === 'POST' && !r1) return ok({ debt: M.debtView(doc, M.addDebt(doc, b)) }, true);
    if (r1 && !r2 && method === 'GET') { const d = doc.debts.find((x) => x.id === r1); if (!d) throw new M.UserError('err.notFound'); return ok({ debt: M.debtView(doc, d), payments: M.listTx(doc, { debt_id: r1, period: 'all', limit: 100, status: 'all' }).items, history: doc.history.filter((h) => h.e === 'debt' && h.eid === r1).reverse() }); }
    if (r1 && r2 === 'pay' && method === 'POST') { const r = M.payDebt(doc, r1, b); return ok({ debt: M.debtView(doc, doc.debts.find((x) => x.id === r1)), duplicate: !!r.duplicate }, !r.duplicate); }
    if (r1 && r2 === 'cancel' && method === 'POST') return ok({ debt: M.debtView(doc, M.cancelDebt(doc, r1)) }, true);
  }
  // vazifalar
  if (r0 === 'tasks') {
    if (method === 'GET') return ok({ tasks: doc.tasks.map((t) => ({ ...t, project: (doc.projects.find((p) => p.id === t.project_id) || {}).name })).sort((x, y) => Number(x.done) - Number(y.done) || (x.due || '9').localeCompare(y.due || '9')) });
    if (method === 'POST' && !r1) return ok({ task: M.addTask(doc, b) }, true);
    if (r1 && method === 'PUT') return ok({ task: M.editTask(doc, r1, b) }, true);
    if (r1 && method === 'DELETE') { M.deleteTask(doc, r1); return ok({ ok: true }, true); }
  }
  // kategoriyalar, takroriy xarajatlar
  if (r0 === 'categories') { if (method === 'POST') return ok({ category: M.addCategory(doc, b) }, true); if (r1 && method === 'PUT') return ok({ category: M.editCategory(doc, r1, b) }, true); }
  if (r0 === 'recurring') {
    if (method === 'GET') return ok({ recurring: doc.recurring, due: M.dueRecurring(doc, now) });
    if (method === 'POST' && !r1) return ok({ recurring: M.addRecurring(doc, b) }, true);
    if (r1 && r2 === 'pay' && method === 'POST') { const r = M.payRecurring(doc, r1, b); return ok({ tx: M.txView(doc, r.tx) }, !r.duplicate); }
    if (r1 && method === 'PUT') return ok({ recurring: M.editRecurring(doc, r1, b) }, true);
    if (r1 && method === 'DELETE') { M.deleteRecurring(doc, r1); return ok({ ok: true }, true); }
  }
  // Impro Notes (birinchi bot) bazasidan o'qish/import
  if (r0 === 'legacy') {
    const u = await readLegacy(env.LEGACY_KV, ctx.uid);
    if (method === 'GET') return ok({ found: !!u, summary: summarize(u), importedAt: doc.legacy ? doc.legacy.importedAt : null });
    if (method === 'POST' && r1 === 'import') { if (!u) throw new M.UserError('err.legacyNone'); return ok({ result: importLegacy(doc, u) }, true); }
  }
  void m; void clamp;
  return { data: { error: 'Topilmadi', key: 'err.notFound' }, status: 404 };
}
