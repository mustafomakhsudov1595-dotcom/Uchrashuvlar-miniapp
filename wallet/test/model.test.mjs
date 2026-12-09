import assert from 'node:assert/strict';
import * as M from '../worker/model.js';

let n = 0; const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };
const NOW = Date.parse('2026-12-09T08:00:00Z');
const mk = () => { const d = M.blank('1'); M.addAccount(d, { name: 'Naqd pul', currency: 'UZS', opening: 1000000 }); M.addAccount(d, { name: 'Bank kartasi', currency: 'UZS', opening: 0 }); M.addAccount(d, { name: 'Dollar hisobi', currency: 'USD', opening: 100 }); return d; };
const [A, B, U] = [0, 1, 2];

ok('opening balance', () => { const d = mk(); const b = M.balances(d); assert.equal(b[d.accounts[A].id], 1000000); assert.equal(b[d.accounts[U].id], 100); });
ok('income/expense change balance, cancel reverses', () => {
  const d = mk(), a = d.accounts[A].id;
  const r = M.addTx(d, { type: 'income', amount: 500000, account_id: a, date: '2026-12-09' });
  assert.equal(M.balances(d)[a], 1500000);
  const e = M.addTx(d, { type: 'expense', amount: 120000, account_id: a });
  assert.equal(M.balances(d)[a], 1380000);
  M.cancelTx(d, e.tx.id); assert.equal(M.balances(d)[a], 1500000);
  assert.throws(() => M.cancelTx(d, e.tx.id), /already/);
  void r;
});
ok('idempotent req id', () => { const d = mk(); const a = d.accounts[A].id; M.addTx(d, { type: 'income', amount: 10, account_id: a, req: 'x1' }); const r = M.addTx(d, { type: 'income', amount: 10, account_id: a, req: 'x1' }); assert.equal(r.duplicate, true); assert.equal(d.tx.length, 1); });
ok('transfer same currency with fee; not in profit', () => {
  const d = mk(), [a, b] = [d.accounts[A].id, d.accounts[B].id];
  M.addTx(d, { type: 'transfer', amount: 200000, fee: 2000, account_id: a, to_account_id: b });
  const bal = M.balances(d); assert.equal(bal[a], 798000); assert.equal(bal[b], 200000);
  assert.deepEqual(M.plTotals(d.tx), {});
});
ok('transfer cross-currency needs to_amount', () => {
  const d = mk(), [a, u] = [d.accounts[A].id, d.accounts[U].id];
  assert.throws(() => M.addTx(d, { type: 'transfer', amount: 1280000, account_id: a, to_account_id: u }), /toAmount/);
  M.addTx(d, { type: 'transfer', amount: 1280000, to_amount: 100, account_id: a, to_account_id: u });
  assert.equal(M.balances(d)[a], -280000); assert.equal(M.balances(d)[u], 200);
  assert.throws(() => M.addTx(d, { type: 'transfer', amount: 1, account_id: a, to_account_id: a }), /sameAccount/);
});
ok('profit per currency, no mixing', () => {
  const d = mk(), [a, u] = [d.accounts[A].id, d.accounts[U].id];
  M.addTx(d, { type: 'income', amount: 12000000, account_id: a, date: '2026-12-05' });
  M.addTx(d, { type: 'expense', amount: 4000000, account_id: a, date: '2026-12-06' });
  M.addTx(d, { type: 'income', amount: 50.5, account_id: u, date: '2026-12-07' });
  const pl = M.dashboard(d, { period: 'month' }, NOW).pl;
  assert.deepEqual(pl.UZS, { income: 12000000, expense: 4000000, profit: 8000000 }); assert.equal(pl.USD.profit, 50.5);
});
ok('float drift safe (0.1+0.2 USD)', () => { const d = mk(), u = d.accounts[U].id; M.addTx(d, { type: 'income', amount: 0.1, account_id: u }); M.addTx(d, { type: 'income', amount: 0.2, account_id: u }); assert.equal(M.balances(d)[u], 100.3); });
ok('project finance: expected vs realized profit separate', () => {
  const d = mk(), a = d.accounts[A].id;
  const { project: p } = M.addProject(d, { name: 'Sayt', price: 3000000, currency: 'UZS', advance: 1000000, account_id: a });
  M.addTx(d, { type: 'expense', amount: 200000, account_id: a, project_id: p.id });
  const f = M.projectFinance(d, p);
  assert.equal(f.received, 1000000); assert.equal(f.remaining, 2000000); assert.equal(f.expenses, 200000);
  assert.equal(f.realizedProfit, 800000); assert.equal(f.expectedProfit, 2800000);
});
ok('project currency mismatch rejected', () => { const d = mk(), u = d.accounts[U].id; const { project: p } = M.addProject(d, { name: 'X', price: 100, currency: 'UZS' }); assert.throws(() => M.addTx(d, { type: 'income', amount: 1, account_id: u, project_id: p.id }), /projCur/); });
ok('debt i_owe: money in, repay out, left computed, excluded from profit', () => {
  const d = mk(), a = d.accounts[A].id;
  const debt = M.addDebt(d, { dir: 'i_owe', person: 'Ali', amount: 2000000, account_id: a, due: '2026-12-20' });
  assert.equal(M.balances(d)[a], 3000000);
  M.payDebt(d, debt.id, { amount: 500000, account_id: a });
  assert.equal(M.balances(d)[a], 2500000); assert.equal(M.debtView(d, debt).left, 1500000);
  assert.throws(() => M.payDebt(d, debt.id, { amount: 9e7, account_id: a }), /debtOver/);
  assert.deepEqual(M.plTotals(d.tx), {});
  assert.equal(M.debtsSummary(d).iOwe.UZS, 1500000);
  M.payDebt(d, debt.id, { amount: 1500000, account_id: a }); assert.equal(M.debtView(d, debt).status, 'closed');
});
ok('debt owed_to_me counts as receivable on dashboard along with project remainder', () => {
  const d = mk(), a = d.accounts[A].id;
  M.addDebt(d, { dir: 'owed_to_me', person: 'Vali', amount: 300000, account_id: a });
  M.addProject(d, { name: 'Bot', price: 1000000 });
  assert.equal(M.dashboard(d, {}, NOW).owedToMe.UZS, 1300000);
});
ok('refund nets out of income', () => {
  const d = mk(), a = d.accounts[A].id;
  M.addTx(d, { type: 'income', amount: 1000, account_id: a, date: '2026-12-02' }); M.addTx(d, { type: 'expense', kind: 'refund', amount: 300, account_id: a, date: '2026-12-03' });
  assert.equal(M.plTotals(d.tx).UZS.income, 700);
});
ok('periods', () => { const d = mk(); assert.deepEqual(M.period(d, 'month', null, null, NOW), { key: 'month', from: '2026-12-01', to: '2026-12-31' }); assert.equal(M.period(d, 'week', null, null, NOW).from, '2026-12-07'); assert.throws(() => M.period(d, 'custom', '2026-12-10', '2026-12-01'), /period/); });
ok('list filters & pagination & search', () => {
  const d = mk(), a = d.accounts[A].id; for (let i = 0; i < 45; i++) M.addTx(d, { type: 'expense', amount: 1000 + i, account_id: a, date: '2026-12-01', note: i === 7 ? 'hosting' : 'x' });
  const r = M.listTx(d, { limit: 30 }); assert.equal(r.total, 45); assert.equal(r.items.length, 30); assert.equal(r.more, true);
  assert.equal(M.listTx(d, { q: 'hosting' }).total, 1); assert.equal(M.search(d, 'hosting').filter((x) => x.type === 'tx').length, 1);
});
ok('client stats', () => {
  const d = mk(), a = d.accounts[A].id, c = M.addClient(d, { name: 'Anvar' });
  const { project: p } = M.addProject(d, { name: 'Sayt', price: 1000, client_id: c.id }); M.addTx(d, { type: 'income', amount: 400, account_id: a, project_id: p.id });
  const s = M.clientStats(d, c); assert.equal(s.paid.UZS, 400); assert.equal(s.owed.UZS, 600); assert.equal(s.active, 1);
  assert.throws(() => M.addClient(d, { name: 'anvar' }), /dupClient/); assert.throws(() => M.deleteClient(d, c.id), /clientUsed/);
});
ok('edit tx logs history and updates balance', () => { const d = mk(), a = d.accounts[A].id; const { tx } = M.addTx(d, { type: 'expense', amount: 100, account_id: a }); M.editTx(d, tx.id, { amount: 250 }); assert.equal(M.balances(d)[a], 999750); assert.ok(d.history.some((h) => h.a === 'edit')); });
ok('recurring never auto-saves; pay once per month', () => { const d = mk(), a = d.accounts[A].id; const r = M.addRecurring(d, { title: 'Hosting', amount: 100, account_id: a, day: 10 }); assert.equal(d.tx.length, 0); assert.equal(M.dueRecurring(d, NOW).length, 1); M.payRecurring(d, r.id); assert.equal(M.dueRecurring(d, NOW).length, 0); assert.throws(() => M.payRecurring(d, r.id), /already/); });
ok('validation', () => { const d = mk(), a = d.accounts[A].id; assert.throws(() => M.addTx(d, { type: 'income', amount: -5, account_id: a }), /amount/); assert.throws(() => M.addTx(d, { type: 'income', amount: 'abc', account_id: a }), /amount/); assert.throws(() => M.addTx(d, { type: 'income', amount: 5, account_id: 'zz' }), /account/); assert.throws(() => M.addTx(d, { type: 'income', amount: 5, account_id: a, date: '2026-02-31' }), /date/); });
ok('normalize old docs', () => { const d = M.normalize({ uid: '5', accounts: [] }); assert.ok(d.settings.notif.quiet); assert.ok(Array.isArray(d.tx)); });
console.log(`model: ${n} tests passed`);
