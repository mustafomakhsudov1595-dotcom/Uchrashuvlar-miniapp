// Lokal `wrangler dev` ga qarshi: haqiqiy HTTP, Durable Object va KV orqali.
import assert from 'node:assert/strict';
const BASE = process.env.BASE || 'http://localhost:8799', UID = process.env.UID_ || '777';
let steps = 0;
const call = async (method, path, body, uid = UID) => { const r = await fetch(BASE + '/api' + path, { method, headers: { 'x-dev-uid': uid, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json(); return { s: r.status, ...j }; };
const t = async (name, fn) => { try { await fn(); steps++; console.log('✓', name); } catch (e) { console.error('✗', name, '\n  ', e.message); process.exitCode = 1; } };

await t('auth required', async () => { const r = await fetch(BASE + '/api/bootstrap'); assert.equal(r.status, 401); });
await t('1. new user bootstrap + first account', async () => {
  let r = await call('GET', '/bootstrap'); assert.equal(r.newUser, true);
  r = await call('POST', '/accounts', { name: 'Naqd pul', currency: 'UZS', opening: 2500000 }); assert.ok(r.account.id);
  await call('POST', '/accounts', { name: 'Bank kartasi', currency: 'UZS', opening: 4200000 }); await call('POST', '/accounts', { name: 'Dollar hisobi', currency: 'USD', opening: 500 });
  r = await call('GET', '/bootstrap'); assert.equal(r.accounts.length, 3); assert.equal(r.newUser, false);
});
let accs; await t('load accounts', async () => { accs = (await call('GET', '/bootstrap')).accounts; });
await t('2/3. income & expense + duplicate protection', async () => {
  const body = { type: 'income', amount: 500000, account_id: accs[0].id, req: 'r-1' };
  let r = await call('POST', '/tx', body); assert.equal(r.balance, 3000000);
  r = await call('POST', '/tx', body); assert.equal(r.duplicate, true);
  r = await call('POST', '/tx', { type: 'expense', amount: 120000, account_id: accs[1].id, req: 'r-2' }); assert.equal(r.balance, 4080000);
  const d = await call('GET', '/dashboard?period=month'); assert.equal(d.pl.UZS.income, 500000); assert.equal(d.pl.UZS.expense, 120000);
});
await t('4. transfer shows exact balances, not income/expense', async () => {
  await call('POST', '/tx', { type: 'transfer', amount: 100000, fee: 1000, account_id: accs[0].id, to_account_id: accs[1].id });
  const b = (await call('GET', '/bootstrap')).accounts; assert.equal(b[0].balance, 2899000); assert.equal(b[1].balance, 4180000);
  const d = await call('GET', '/dashboard?period=month'); assert.equal(d.pl.UZS.income, 500000);
});
let proj, client;
await t('5/6/7/8. client, project with advance, remaining', async () => {
  client = (await call('POST', '/clients', { name: 'Anvar', phone: '+998901112233' })).client;
  const r = await call('POST', '/projects', { name: 'Sayt', price: 3000000, client_id: client.id, advance: 1000000, account_id: accs[0].id }); proj = r.project;
  const p = await call('GET', '/projects/' + proj.id); assert.equal(p.project.fin.remaining, 2000000); assert.equal(p.payments.length, 1); assert.ok(p.history.length >= 2);
  const c = await call('GET', '/clients/' + client.id); assert.equal(c.client.stats.owed.UZS, 2000000);
});
await t('9. debt + repayment', async () => {
  const r = await call('POST', '/debts', { dir: 'i_owe', person: 'Ali', amount: 2000000, account_id: accs[0].id, due: '2099-01-01' });
  const p = await call('POST', `/debts/${r.debt.id}/pay`, { amount: 500000, account_id: accs[0].id }); assert.equal(p.debt.left, 1500000);
  const bad = await call('POST', `/debts/${r.debt.id}/pay`, { amount: 9e9, account_id: accs[0].id }); assert.equal(bad.s, 400); assert.match(bad.error, /qoldiqdan/);
});
await t('10. find old transaction by search', async () => {
  await call('POST', '/tx', { type: 'expense', amount: 77777, account_id: accs[0].id, date: '2026-01-15', note: 'domen yangilash' });
  const s = await call('GET', '/search?q=domen'); assert.ok(s.results.some((x) => x.type === 'tx'));
  const l = await call('GET', '/tx?q=77777&period=all'); assert.equal(l.total, 1);
});
await t('11. monthly report', async () => { const r = await call('GET', '/report?period=month'); assert.ok(r.pl.UZS); assert.equal(r.months.length, 6); });
await t('12. AI assistant + NL parse', async () => {
  const a = await call('POST', '/ask', { text: 'Kimlardan pul olishim kerak?' }); assert.match(a.text, /Sayt/);
  const p = await call('POST', '/parse', { text: 'Hosting uchun kartadan 120 ming to‘ladim' }); assert.equal(p.tx.amount, 120000); assert.equal(p.tx.account_id, accs[1].id);
});
await t('user isolation', async () => { const r = await call('GET', '/bootstrap', null, '888'); assert.equal(r.newUser, true); assert.equal(r.accounts.length, 0); });
await t('error messages are friendly', async () => { const r = await call('POST', '/tx', { type: 'income', amount: 'abc', account_id: accs[0].id }); assert.equal(r.s, 400); assert.equal(r.error, 'Summani to‘g‘ri kiriting.'); });
await t('cancel tx restores balance', async () => { const l = await call('GET', '/tx?limit=1&period=all'); const id = l.items[0].id; const before = (await call('GET', '/bootstrap')).accounts[0].balance; const r = await call('POST', `/tx/${id}/cancel`, {}); assert.equal(r.tx.status, 'cancelled'); const after = (await call('GET', '/bootstrap')).accounts[0].balance; assert.notEqual(before, after); });
await t('concurrent writes are serialized (no lost updates)', async () => {
  const before = (await call('GET', '/bootstrap')).accounts[0].balance;
  await Promise.all(Array.from({ length: 12 }, (_, i) => call('POST', '/tx', { type: 'income', amount: 1000, account_id: accs[0].id, req: 'c' + i })));
  const after = (await call('GET', '/bootstrap')).accounts[0].balance; assert.equal(after - before, 12000);
});
await t('telegram webhook rejects bad secret', async () => { const r = await fetch(BASE + '/api/tg', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); assert.equal(r.status, 403); });
console.log(`e2e: ${steps} checks passed`);
