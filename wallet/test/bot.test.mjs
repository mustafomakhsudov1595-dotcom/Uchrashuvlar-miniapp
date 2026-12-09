import assert from 'node:assert/strict';
import * as M from '../worker/model.js';
import { handleUpdate, sendReminders } from '../worker/bot.js';

const calls = []; globalThis.fetch = async (url, init) => { const method = String(url).split('/').pop(); const body = JSON.parse(init.body); calls.push({ method, ...body }); return { json: async () => ({ ok: true, result: { message_id: 1 } }) }; };
const doc = M.blank('42'); let sess = null; let uid = 0, mid = 100;
const ctxOf = () => ({ env: { BOT_TOKEN: 'x' }, doc, uid: '42', now: Date.parse('2026-12-09T08:00:00Z'), appUrl: 'https://x', sess: { get: async () => sess, set: async (v) => { sess = v; } } });
const msg = async (text) => { calls.length = 0; const c = ctxOf(); const d = await handleUpdate(c, { update_id: ++uid, message: { message_id: ++mid, text, from: { id: 42, first_name: 'Ali' }, chat: { id: 42 } } }); return { dirty: d, calls: [...calls] }; };
const cb = async (data) => { calls.length = 0; const c = ctxOf(); const d = await handleUpdate(c, { update_id: ++uid, callback_query: { id: 'q' + uid, data, from: { id: 42, first_name: 'Ali' }, message: { message_id: 5, chat: { id: 42 } } } }); return { dirty: d, calls: [...calls] }; };
const lastText = (r) => [...r.calls].reverse().find((c) => c.text)?.text || '';
const lastKb = (r) => JSON.stringify([...r.calls].reverse().find((c) => c.reply_markup)?.reply_markup || {});
let n = 0; const ok = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };

await ok('/start without account -> onboarding with account buttons, main keyboard', async () => {
  const r = await msg('/start'); assert.ok(r.calls.some((c) => c.reply_markup?.keyboard)); assert.match(lastKb(r), /ao:Naqd pul:UZS/);
});
await ok('onboarding creates account', async () => { await cb('ao:Naqd pul:UZS'); const r = await msg('1 million'); assert.equal(doc.accounts.length, 1); assert.equal(doc.accounts[0].opening, 1000000); assert.match(calls.map((c) => c.text).join(' '), /Bosh sahifa/); });
await ok('expense flow: amount -> category -> (single account auto) -> extras -> confirm -> save', async () => {
  let r = await cb('ad:expense'); assert.match(lastText(r), /Xarajat/);
  r = await msg('120 ming'); assert.match(lastText(r), /Kategoriyani/);
  const cat = doc.categories.find((c) => /Hosting/.test(c.name)); r = await cb('fc:' + cat.id); assert.match(lastText(r), /Qo‘shimcha/);
  r = await cb('fx:go'); assert.match(lastText(r), /Tekshiring/); assert.match(lastText(r), /1 000 000 so‘m ➜ <b>880 000 so‘m/);
  assert.equal(doc.tx.length, 0, 'not saved before confirmation');
  r = await cb('fok'); assert.equal(doc.tx.length, 1); assert.match(lastText(r), /muvaffaqiyatli/);
  r = await cb('fok'); assert.equal(doc.tx.length, 1, 'double click does not duplicate'); assert.equal(sess, null);
});
await ok('natural language: confirmation card, then save', async () => {
  const r = await msg('Bugun 500 ming so‘m sayt uchun oldim'); assert.match(lastText(r), /Tekshiring/); assert.match(lastText(r), /500 000/); assert.equal(doc.tx.length, 1);
  await cb('fok'); assert.equal(doc.tx.length, 2); assert.equal(M.balances(doc)[doc.accounts[0].id], 1380000);
});
await ok('NL missing amount asks only for amount', async () => { const r = await msg('Hosting uchun to‘ladim'); assert.match(lastText(r), /Summani yozing/); const r2 = await msg('90 ming'); assert.match(lastText(r2), /Tekshiring/); await cb('fx'); });
await ok('bad amount gives friendly validation', async () => { await cb('ad:income'); const r = await msg('abc'); assert.match(lastText(r), /Summani to‘g‘ri kiriting/); await cb('fx'); });
await ok('question routes to assistant (no operation created)', async () => { const before = doc.tx.length; const r = await msg('Bu oy qancha foyda qildim?'); assert.match(lastText(r), /foyda/); assert.equal(doc.tx.length, before); });
await ok('menus: home, finance, projects, clients, more all render with navigation', async () => {
  for (const t of ['🏠 Bosh sahifa', '💰 Moliya', '📁 Loyihalar', '👥 Mijozlar', '⋯ Boshqa bo‘limlar']) { const r = await msg(t); assert.ok(lastText(r).length > 5, t); assert.match(lastKb(r), /callback_data|web_app/); }
});
await ok('client (name only) + project (name+price) creation', async () => {
  await cb('cn'); await msg('Anvar'); assert.equal(doc.clients.length, 1);
  await cb('pn'); await msg('Telegram bot'); const r = await msg('5 million'); assert.equal(doc.projects.length, 1); assert.match(lastText(r), /Loyiha yaratildi/);
});
await ok('project payment via bot + remaining shown', async () => { const p = doc.projects[0]; await cb('pay:' + p.id); await msg('1 million'); await cb('fx:go'); await cb('fok'); const r = await cb('pj:' + p.id); assert.match(lastText(r), /4 000 000 so‘m/); });
await ok('debt flow with account + due', async () => {
  await cb('ak'); await cb('kd:i_owe'); await msg('Vali'); await msg('300 ming'); await cb('ka:' + doc.accounts[0].id); await cb('kn'); const r = await cb('fok'); assert.equal(doc.debts.length, 1); assert.match(lastText(r), /Qarz/);
});
await ok('expired session handled', async () => { await cb('ad:expense'); sess.at = Date.now() - 31 * 60000; const r = await msg('100 ming'); assert.ok(!/Kategoriyani/.test(lastText(r))); });
await ok('stale callback after cancel -> friendly alert', async () => { await cb('ad:expense'); await cb('fx'); const r = await cb('fc:abc'); assert.ok(r.calls.some((c) => c.method === 'answerCallbackQuery' && /muddati tugagan/.test(c.text))); });
await ok('transaction list pagination + detail + reverse', async () => { const r = await cb('tx:0:all'); assert.match(lastText(r), /Operatsiyalar/); const t = doc.tx[0]; const d = await cb('tj:' + t.id); assert.match(lastText(d), /📅/); await cb('try:' + t.id); assert.equal(t.status, 'cancelled'); });
await ok('reminders: due debt tomorrow summarized once', async () => {
  M.addDebt(doc, { dir: 'owed_to_me', person: 'Karim', amount: 100000, due: '2026-12-10' }); calls.length = 0;
  const c = ctxOf(); const n1 = await sendReminders(c); assert.ok(n1 >= 1); assert.match(calls.map((x) => x.text).join(''), /Karim/);
  const n2 = await sendReminders(c); assert.equal(n2, 0, 'no duplicate reminder same day');
});
console.log(`bot: ${n} scenarios passed`);
