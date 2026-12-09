import assert from 'node:assert/strict';
import * as M from '../worker/model.js';
import { parse, parseAmounts, ask, norm } from '../worker/nlp.js';
let n = 0; const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };
const NOW = Date.parse('2026-12-09T08:00:00Z');
const d = M.blank('1');
const naqd = M.addAccount(d, { name: 'Naqd pul', currency: 'UZS', opening: 5000000 }), karta = M.addAccount(d, { name: 'Bank kartasi', currency: 'UZS', opening: 0 }), usd = M.addAccount(d, { name: 'Dollar hisobi', currency: 'USD', opening: 500 });
const ali = M.addClient(d, { name: 'Ali' });
const { project } = M.addProject(d, { name: 'Telegram bot', price: 5000000, client_id: undefined });
const val = (s) => parseAmounts(norm(s))[0]?.value;

ok('amounts', () => { assert.equal(val('500 ming'), 500000); assert.equal(val('2 million so\'m'), 2000000); assert.equal(val('1.5 mln'), 1500000); assert.equal(val('120 000 so\'m'), 120000); assert.equal(val('yarim million'), 500000); assert.equal(val('ikki yuz ming'), 200000); assert.equal(val('2 million 500 ming'), 2500000); assert.equal(val('$50'), 50); assert.equal(val('50 dollar'), 50); assert.equal(val('300000'), 300000); assert.equal(val('1 million'), 1000000); });
ok('"3 kun oldin" is a date, not an amount', () => { const r = parse(d, '3 kun oldin hosting uchun 100 ming to\'ladim', NOW); assert.equal(r.tx.amount, 100000); assert.equal(r.tx.date, '2026-12-06'); });
ok('Bugun 500 ming so\'m sayt uchun oldim -> income 500000, today', () => { const r = parse(d, 'Bugun 500 ming so‘m sayt uchun oldim.', NOW); assert.equal(r.intent, 'tx'); assert.equal(r.tx.type, 'income'); assert.equal(r.tx.amount, 500000); assert.equal(r.tx.date, '2026-12-09'); assert.ok(r.missing.includes('account')); assert.equal(r.tx.account_id, undefined); });
ok('Ali menga 2 million qarz berdi -> i_owe, person Ali', () => { const r = parse(d, 'Ali menga 2 million so‘m qarz berdi.', NOW); assert.equal(r.intent, 'debt'); assert.equal(r.debt.dir, 'i_owe'); assert.equal(r.debt.amount, 2000000); assert.equal(r.debt.person, 'Ali'); assert.equal(r.debt.client_id, ali.id); });
ok('Hosting uchun kartadan 120 ming -> expense, card, hosting category', () => { const r = parse(d, 'Hosting uchun kartadan 120 ming to‘ladim.', NOW); assert.equal(r.tx.type, 'expense'); assert.equal(r.tx.amount, 120000); assert.equal(r.tx.account_id, karta.id); assert.equal(r.missing.length, 0); const c = d.categories.find((x) => x.id === r.tx.category_id); assert.match(c.name, /Hosting/); assert.equal(r.guessed.category ?? true, true); });
ok('Telegram bot loyihasiga 300 ming xarajat -> project matched', () => { const r = parse(d, 'Telegram bot loyihasiga 300 ming xarajat qildim.', NOW); assert.equal(r.tx.type, 'expense'); assert.equal(r.tx.amount, 300000); assert.equal(r.tx.project_id, project.id); });
ok('Kecha mijozdan 1 million avans oldim -> advance income yesterday', () => { const r = parse(d, 'Kecha mijozdan 1 million avans oldim.', NOW); assert.equal(r.tx.type, 'income'); assert.equal(r.tx.kind, 'advance'); assert.equal(r.tx.amount, 1000000); assert.equal(r.tx.date, '2026-12-08'); });
ok('missing amount asked, never invented', () => { const r = parse(d, 'Hosting uchun kartadan to‘ladim', NOW); assert.ok(r.missing.includes('amount')); assert.equal(r.tx.amount, null); });
ok('dollar picks USD account', () => { const r = parse(d, 'Mijozdan 50 dollar oldim', NOW); assert.equal(r.tx.account_id, usd.id); });
ok('transfer naqddan kartaga', () => { const r = parse(d, 'Naqddan kartaga 500 ming o‘tkazdim', NOW); assert.equal(r.intent, 'transfer'); assert.equal(r.tx.account_id, naqd.id); assert.equal(r.tx.to_account_id, karta.id); assert.equal(r.tx.amount, 500000); });
ok('sotib oldim is expense not income', () => { const r = parse(d, 'Noutbuk sotib oldim 8 million naqd', NOW); assert.equal(r.tx.type, 'expense'); assert.equal(r.tx.amount, 8000000); assert.equal(r.tx.account_id, naqd.id); });
ok('qarz berdim -> owed_to_me', () => { const r = parse(d, 'Vali ga 300 ming qarz berdim', NOW); assert.equal(r.debt.dir, 'owed_to_me'); });
ok('unknown phrase', () => { const r = parse(d, 'salom qalaysiz', NOW); assert.equal(r.intent, 'unknown'); });
ok('assistant: profit/receivables/unknown', () => {
  M.addTx(d, { type: 'income', amount: 12000000, account_id: naqd.id, date: '2026-12-02' }); M.addTx(d, { type: 'expense', amount: 4000000, account_id: naqd.id, date: '2026-12-03' });
  assert.match(ask(d, 'Bu oy qancha foyda qildim?', NOW).text, /8 000 000 so‘m/);
  assert.match(ask(d, 'Kimlardan pul olishim kerak?', NOW).text, /Telegram bot/);
  assert.match(ask(d, 'Oxirgi uch oy xarajatlarimni solishtir', NOW).text, /2026-12/);
  assert.equal(ask(d, 'bugun ob-havo qanday', NOW).ok, false);
  assert.match(ask(d, 'Qaysi loyiham eng ko‘p daromad keltirdi?', NOW).text, /ma’lumot topilmadi|Telegram bot/);
});
console.log(`nlp: ${n} tests passed`);
{
  const { parse } = await import('../worker/nlp.js'); const M = await import('../worker/model.js');
  const d = M.blank(); M.addAccount(d, { name: 'Naqd pul', currency: 'UZS', opening: 100000 });
  for (const s of ['taksiga 25 ming ketdi', 'ovqatga 80 ming ketti', 'benzinga 100 ming sarflandi']) { const r = parse(d, s, new Date('2026-12-09T10:00:00Z')); if (r.intent !== 'tx' || r.tx.type !== 'expense' || !r.tx.amount) throw new Error('NLP fail: ' + s + ' ' + JSON.stringify(r)); }
  console.log('nlp: ketdi/ketti/sarflandi ok');
}
