// Telegram bot: bosh menyu (5 ta bo'lim), qadam-baqadam oqimlar, oddiy o'zbekcha matn, sahifalash.
// Har bir ekran bitta xabarni tahrirlaydi (ortiqcha xabar yuborilmaydi). Hamma hisob-kitob model.js dan.
import * as M from './model.js';
import * as N from './nlp.js';
import B from '../src/i18n/bot.uz.js';
import E from '../src/i18n/err.uz.js';
import { buildReminders } from './remind.js';

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const $ = M.fmtMoney;
const PAGE = 8, SESSION_MS = 30 * 60000;
export const errText = (e) => { if (!(e instanceof M.UserError)) return E['err.server']; let s = E[e.message] || E['err.bad']; for (const [k, v] of Object.entries(e.params || {})) s = s.replace(`{${k}}`, v); return s; };

export async function tg(env, method, body) {
  try { const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return await r.json(); } catch (e) { return { ok: false, description: String(e) }; }
}
const b = (text, data) => ({ text, callback_data: data });
const KB = (rows) => ({ inline_keyboard: rows.filter((r) => r.length) });
const MAIN = { keyboard: [[{ text: B.nav.home }, { text: B.nav.fin }], [{ text: B.nav.proj }, { text: B.nav.cli }], [{ text: B.nav.more }]], resize_keyboard: true, is_persistent: true, input_field_placeholder: 'Masalan: Hosting uchun 120 ming to‘ladim' };
const NAV_LABELS = { [B.nav.home]: 'h', [B.nav.fin]: 'f', [B.nav.proj]: 'p:all:0', [B.nav.cli]: 'c:0', [B.nav.more]: 'o' };
const appBtn = (ctx) => [{ text: B.btn.open, web_app: { url: ctx.appUrl } }];
const backRow = (to = 'h') => [b(B.btn.back, to), b(B.btn.menu, 'h')];
const chunk = (arr, n) => { const o = []; for (let i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o; };
const joinCur = (obj, f = $) => { const e = Object.entries(obj || {}).filter(([, v]) => v); return e.length ? e.map(([c, v]) => f(c, v)).join(' · ') : '—'; };
const when = (days) => B.remDays(days);

/* ---------- ekranlar ---------- */
function homeScreen(ctx, per = 'month') {
  const { doc } = ctx, d = M.dashboard(doc, { period: per }, ctx.now);
  let t = `${B.homeTitle}\n\n${B.total}: ${joinCur(d.total)}\n`;
  for (const a of d.accounts.slice(0, 6)) t += `   ${a.icon} ${esc(a.name)} — ${$(a.currency, a.balance)}\n`;
  const pname = { today: 'Bugun', week: 'Bu hafta', month: 'Bu oy', year: 'Bu yil' }[per] || 'Bu oy';
  t += `\n${B.thisPeriod(pname)}\n${B.inc}: ${joinCur(Object.fromEntries(Object.entries(d.pl).map(([c, v]) => [c, v.income])))}\n${B.exp}: ${joinCur(Object.fromEntries(Object.entries(d.pl).map(([c, v]) => [c, v.expense])))}\n${B.prof}: <b>${joinCur(Object.fromEntries(Object.entries(d.pl).map(([c, v]) => [c, v.profit])))}</b>\n`;
  if (Object.keys(d.owedToMe).length) t += `\n${B.owedToMe}: ${joinCur(d.owedToMe)}`;
  if (Object.keys(d.iOwe).length) t += `\n${B.iOwe}: ${joinCur(d.iOwe)}`;
  if (d.upcoming.length) t += `\n\n${B.upcoming}:\n` + d.upcoming.slice(0, 3).map((u) => `• ${esc(u.title)}${u.amount ? ' — ' + $(u.currency, u.amount) : ''} (${when(u.days)})`).join('\n');
  t += `\n\n${B.activeProj}: ${d.activeProjects} · ${B.pendTasks}: ${d.pendingTasks}`;
  const pr = ['today', 'week', 'month', 'year'].map((k) => b((per === k ? '• ' : '') + B.period[k], `h:${k}`));
  return { text: t, kb: KB([[b(B.btn.income, 'ad:income'), b(B.btn.expense, 'ad:expense')], [b(B.btn.transfer, 'at'), b(B.btn.debt, 'ak')], [b(B.btn.client, 'cn'), b(B.btn.project, 'pn')], [b(B.btn.task, 'av'), b(B.btn.report, 'rp:month')], pr, appBtn(ctx)]) };
}
const finScreen = () => ({ text: B.finTitle, kb: KB([[b(B.btn.income, 'ad:income'), b(B.btn.expense, 'ad:expense')], [b(B.btn.transfer, 'at'), b(B.btn.debt, 'ak')], [b(B.btn.tx, 'tx:0:all'), b(B.btn.accounts, 'ac')], [b(B.btn.debts, 'dl'), b(B.btn.report, 'rp:month')], [b(B.btn.menu, 'h')]]) });
const moreScreen = (ctx) => ({ text: B.moreTitle, kb: KB([[b(B.btn.tasks, 'tk:0'), b(B.btn.report, 'rp:month')], [b(B.btn.ask, 'ai'), b(B.btn.search, 'sr')], [b(B.btn.settings, 'st'), b(B.btn.help, 'hp')], appBtn(ctx), [b(B.btn.menu, 'h')]]) });

function accountsScreen(ctx) {
  const bal = M.balances(ctx.doc), accs = ctx.doc.accounts.filter((a) => !a.archived);
  const t = `${B.accTitle}\n\n` + (accs.length ? accs.map((a) => `${a.icon} <b>${esc(a.name)}</b> — ${$(a.currency, bal[a.id])}`).join('\n') : B.noAccounts) + `\n\n${B.total}: ${joinCur(M.dashboard(ctx.doc, {}, ctx.now).total)}`;
  return { text: t, kb: KB([...accs.map((a) => [b(`${a.icon} ${a.name}`, `aj:${a.id}`)]), backRow('f')]) };
}
function accountScreen(ctx, id) {
  const a = ctx.doc.accounts.find((x) => x.id === id); if (!a) return accountsScreen(ctx);
  const bal = M.balances(ctx.doc)[id], l = M.listTx(ctx.doc, { account_id: id, limit: 6 });
  let t = `${a.icon} <b>${esc(a.name)}</b>\nQoldiq: <b>${$(a.currency, bal)}</b> · valyuta: ${a.currency}\n\n<b>So‘nggi harakatlar</b>\n` + (l.items.length ? l.items.map((x) => txLine(x, id)).join('\n') : B.txNone);
  return { text: t, kb: KB([[b(B.btn.tx, `tx:0:all:${id}`)], backRow('ac')]) };
}
function txLine(x, accId) {
  const sign = x.type === 'income' ? '+' : x.type === 'expense' ? '−' : accId && x.to_account_id === accId ? '+' : x.type === 'transfer' ? '↔' : '';
  const amt = x.type === 'transfer' && accId && x.to_account_id === accId ? $(x.to_currency || x.currency, x.to_amount) : $(x.currency, x.amount);
  return `${B.kind[x.kind === 'sale' || x.kind === 'exp' ? x.type : x.kind]?.split(' ')[0] || '•'} ${x.date.slice(5).split('-').reverse().join('.')} · ${esc(x.title)} · ${sign}${amt}${x.status === 'cancelled' ? ' (bekor)' : ''}`;
}
function txListScreen(ctx, page, type, accId) {
  const q = { period: 'all', limit: PAGE, offset: page * PAGE, ...(type !== 'all' ? { type } : {}), ...(accId ? { account_id: accId } : {}) };
  const l = M.listTx(ctx.doc, q), suf = accId ? `:${accId}` : '';
  const f = ['all', 'income', 'expense', 'transfer'].map((k) => b((k === type ? '• ' : '') + B.flt[k], `tx:0:${k}${suf}`));
  const rows = l.items.map((x) => [b(`${x.type === 'income' ? '⬆️' : x.type === 'expense' ? '⬇️' : '🔁'} ${x.date.slice(5).split('-').reverse().join('.')} ${x.title.slice(0, 18)} ${x.type === 'income' ? '+' : x.type === 'expense' ? '−' : ''}${$(x.currency, x.amount)}`.slice(0, 60), `tj:${x.id}`)]);
  const nav = []; if (page > 0) nav.push(b('◀️', `tx:${page - 1}:${type}${suf}`)); if (l.more) nav.push(b(B.btn.more, `tx:${page + 1}:${type}${suf}`));
  return { text: `${B.txTitle(l.total, `${page + 1}-sahifa`)}\n\n` + (l.items.length ? '' : B.txNone), kb: KB([f, ...rows, nav, backRow('f')]) };
}
function txDetailScreen(ctx, id, extra = '') {
  const x = ctx.doc.tx.find((t) => t.id === id); if (!x) return txListScreen(ctx, 0, 'all');
  const v = M.txView(ctx.doc, x);
  let t = `${esc(v.title)}\n<b>${x.type === 'income' ? '+' : x.type === 'expense' ? '−' : ''}${$(x.currency, x.amount)}</b>${x.status === 'cancelled' ? '  ❌ bekor qilingan' : ''}\n\n📅 ${x.date}\n🏦 ${esc(v.account)}${v.to_account ? ' ➜ ' + esc(v.to_account) : ''}`;
  if (v.category) t += `\n🏷 ${v.category_icon} ${esc(v.category)}`; if (v.project) t += `\n📁 ${esc(v.project)}`; if (v.client) t += `\n👤 ${esc(v.client)}`; if (x.note) t += `\n💬 ${esc(x.note)}`;
  if (x.fee) t += `\n💸 Komissiya: ${$(x.currency, x.fee)}`;
  const rows = []; if (x.status !== 'cancelled') { if (!x.debt_id) rows.push([b(B.btn.edit, `te:${id}`)]); rows.push([b(B.btn.history, `th:${id}`), b(B.btn.reverse, `tr:${id}`)]); } else rows.push([b(B.btn.history, `th:${id}`)]);
  return { text: t + extra, kb: KB([...rows, backRow('tx:0:all')]) };
}
function projectsScreen(ctx, filter, page) {
  const all = ctx.doc.projects.map((p) => M.projectView(ctx.doc, p)).filter((p) => filter === 'all' || p.status === filter).sort((a, b2) => b2.updatedAt - a.updatedAt);
  const list = all.slice(page * PAGE, page * PAGE + PAGE);
  const f = ['all', 'active', 'pending', 'done', 'cancelled'].map((k) => b((k === filter ? '• ' : '') + B.flt[k], `p:${k}:0`));
  const nav = []; if (page > 0) nav.push(b('◀️', `p:${filter}:${page - 1}`)); if ((page + 1) * PAGE < all.length) nav.push(b(B.btn.more, `p:${filter}:${page + 1}`));
  const text = `${B.projTitle(all.length)}\n\n` + (list.length ? list.map((p) => `📁 <b>${esc(p.name)}</b>${p.client ? ' · ' + esc(p.client) : ''}\n   ${$(p.currency, p.fin.price)} · olingan ${$(p.currency, p.fin.received)} · qoldiq <b>${$(p.currency, p.fin.remaining)}</b>`).join('\n\n') : B.nothing);
  return { text, kb: KB([f.slice(0, 3), f.slice(3), ...list.map((p) => [b(`📁 ${p.name}`.slice(0, 40), `pj:${p.id}`)]), nav, [b(B.btn.project, 'pn'), b(B.btn.menu, 'h')]]) };
}
function projectScreen(ctx, id) {
  let pr; try { pr = M.projectProfile(ctx.doc, id); } catch { return projectsScreen(ctx, 'all', 0); }
  const p = pr.project, f = p.fin, c = p.currency;
  let t = `📁 <b>${esc(p.name)}</b> — ${B.proj.status[p.status]}\n${p.client ? '👤 ' + esc(p.client) + '\n' : ''}${p.deadline ? '⏳ Muddat: ' + p.deadline + ` (${when(p.daysLeft)})\n` : ''}\n` +
    `${B.proj.amount}: <b>${$(c, f.price)}</b>\n${B.proj.received}: ${$(c, f.received)} (${f.paidPct}%)\n${B.proj.left}: <b>${$(c, f.remaining)}</b>\n${B.proj.spent}: ${$(c, f.expenses)}\n\n${B.proj.realized}: <b>${$(c, f.realizedProfit)}</b>\n${B.proj.expected}: ${$(c, f.expectedProfit)}\n<i>(kutilgan foyda — to‘liq to‘langanda; haqiqiy foyda — hozirgacha olingan pulga ko‘ra)</i>`;
  const st = ['active', 'pending', 'done', 'cancelled'].filter((s) => s !== p.status).map((s) => b(B.proj.status[s], `pst:${id}:${s}`));
  return { text: t, kb: KB([[b('⬆️ To‘lov qo‘shish', `pay:${id}`), b('⬇️ Xarajat qo‘shish', `pex:${id}`)], [b(B.btn.tx, `txp:${id}`)], st.slice(0, 2), st.slice(2), backRow('p:all:0')]) };
}
function clientsScreen(ctx, page) {
  const all = ctx.doc.clients.filter((c) => c.status !== 'archived').map((c) => M.clientView(ctx.doc, c)).sort((a, b2) => b2.stats.last - a.stats.last), list = all.slice(page * PAGE, page * PAGE + PAGE);
  const nav = []; if (page > 0) nav.push(b('◀️', `c:${page - 1}`)); if ((page + 1) * PAGE < all.length) nav.push(b(B.btn.more, `c:${page + 1}`));
  return { text: `${B.cliTitle(all.length)}\n\n` + (list.length ? list.map((c) => `👤 <b>${esc(c.name)}</b>${c.phone ? ' · ' + esc(c.phone) : ''}\n   ${B.cli.orders}: ${c.stats.orders} · ${B.cli.owed}: ${joinCur(c.stats.owed)}`).join('\n\n') : B.nothing), kb: KB([...list.map((c) => [b(`👤 ${c.name}`.slice(0, 40), `cj:${c.id}`)]), nav, [b(B.btn.client, 'cn'), b(B.btn.menu, 'h')]]) };
}
function clientScreen(ctx, id) {
  let pr; try { pr = M.clientProfile(ctx.doc, id); } catch { return clientsScreen(ctx, 0); }
  const c = pr.client, s = c.stats;
  const t = `👤 <b>${esc(c.name)}</b>${c.phone ? '\n📞 ' + esc(c.phone) : ''}\n\n${B.cli.orders}: ${s.orders} (${B.cli.active}: ${s.active}, ${B.cli.completed}: ${s.completed})\n${B.cli.paid}: ${joinCur(s.paid)}\n${B.cli.owed}: <b>${joinCur(s.owed)}</b>`;
  return { text: t, kb: KB([...pr.projects.slice(0, 6).map((p) => [b(`📁 ${p.name}`.slice(0, 40), `pj:${p.id}`)]), backRow('c:0')]) };
}
function debtsScreen(ctx) {
  const vs = ctx.doc.debts.map((d) => M.debtView(ctx.doc, d)).filter((v) => v.status !== 'cancelled' && v.status !== 'closed');
  const sec = (dir, title) => { const l = vs.filter((v) => v.dir === dir); return l.length ? `\n<b>${title}</b>\n` + l.map((v) => `• ${esc(v.person)} — ${$(v.currency, v.left)}${v.due ? ` (${v.status === 'overdue' ? '⚠️ ' : ''}${v.due})` : ''}`).join('\n') : ''; };
  const t = `${B.debtTitle}\n` + (vs.length ? sec('owed_to_me', B.owedToMe) + '\n' + sec('i_owe', B.iOwe) : `\n${B.nothing}`);
  return { text: t, kb: KB([...vs.slice(0, 10).map((v) => [b(`${v.dir === 'i_owe' ? '📤' : '📥'} ${v.person} · ${$(v.currency, v.left)}`.slice(0, 50), `dj:${v.id}`)]), [b(B.btn.debt, 'ak')], backRow('f')]) };
}
function debtScreen(ctx, id) {
  const d = ctx.doc.debts.find((x) => x.id === id); if (!d) return debtsScreen(ctx);
  const v = M.debtView(ctx.doc, d), pays = M.listTx(ctx.doc, { debt_id: id, period: 'all', limit: 8 }).items.filter((x) => x.kind === 'debt_pay');
  const t = `${d.dir === 'i_owe' ? '📤 Men to‘lashim kerak' : '📥 Mendan olinadigan'}\n<b>${esc(d.person)}</b>\n\nJami: ${$(d.currency, d.amount)}\nTo‘langan: ${$(d.currency, v.paid)}\nQoldiq: <b>${$(d.currency, v.left)}</b>${d.due ? `\nMuddat: ${d.due} (${when(v.days)})` : ''}${d.note ? `\n💬 ${esc(d.note)}` : ''}` + (pays.length ? '\n\n<b>To‘lovlar</b>\n' + pays.map((x) => `• ${x.date} — ${$(x.currency, x.amount)}`).join('\n') : '');
  return { text: t, kb: KB([v.left > 0 && v.status !== 'cancelled' ? [b(B.btn.pay, `dp:${id}`)] : [], backRow('dl')]) };
}
function tasksScreen(ctx, page) {
  const all = ctx.doc.tasks.slice().sort((a, b2) => Number(a.done) - Number(b2.done) || (a.due || '9') .localeCompare(b2.due || '9')), list = all.slice(page * PAGE, page * PAGE + PAGE), open = all.filter((x) => !x.done).length, t0 = M.today(ctx.doc, ctx.now);
  const nav = []; if (page > 0) nav.push(b('◀️', `tk:${page - 1}`)); if ((page + 1) * PAGE < all.length) nav.push(b(B.btn.more, `tk:${page + 1}`));
  return { text: `${B.taskTitle(open)}\n\n` + (list.length ? '' : B.taskNone), kb: KB([...list.map((x) => [b(`${x.done ? '✅' : '⬜️'} ${x.title.slice(0, 34)}${x.due ? (x.due < t0 && !x.done ? ' ⚠️' : '') + ' · ' + x.due.slice(5).split('-').reverse().join('.') : ''}`, `tt:${x.id}`)]), nav, [b(B.btn.task, 'av')], backRow('o')]) };
}
function reportScreen(ctx, per) {
  const r = M.report(ctx.doc, { period: per }, ctx.now);
  let t = B.reportTitle(`${r.period.from} — ${r.period.to}`) + '\n\n';
  if (!r.count) t += B.reportEmpty;
  else {
    for (const [c, v] of Object.entries(r.pl)) t += `Bu davrda <b>${$(c, v.income)}</b> daromad oldingiz, <b>${$(c, v.expense)}</b> sarfladingiz.\nSof foyda: <b>${$(c, v.profit)}</b> (${c})\n\n`;
    if (r.categories.length) t += `Eng katta xarajat: ${r.categories[0].icon} ${esc(r.categories[0].name)} — ${$(r.categories[0].currency, r.categories[0].amount)}\n`;
    if (r.categories.length > 1) t += '\n<b>Xarajat kategoriyalari</b>\n' + r.categories.slice(0, 5).map((c) => `• ${c.icon} ${esc(c.name)} — ${$(c.currency, c.amount)}`).join('\n') + '\n';
    if (r.projects.length) t += '\n<b>Loyihalar bo‘yicha</b>\n' + r.projects.slice(0, 5).map((p) => `• ${esc(p.name)} — daromad ${$(p.currency, p.income)}, foyda ${$(p.currency, p.profit)}`).join('\n');
    t += '\n\n<i>Foyda = daromad − xarajat. O‘tkazmalar va qarzlar kirmaydi.</i>';
  }
  return { text: t, kb: KB([['today', 'week', 'month', 'year'].map((k) => b((k === per ? '• ' : '') + B.period[k], `rp:${k}`)), backRow('o')]) };
}
function settingsScreen(ctx) {
  const n = ctx.doc.settings.notif, on = (k) => (n[k] ? '🟢' : '⚪️');
  return { text: `${B.settingsTitle}\n\n⏰ Vaqt: ${n.time}${n.quiet.on ? ` · 🌙 ${n.quiet.from}–${n.quiet.to}` : ''}`, kb: KB([...chunk(['on', 'debts', 'overdue', 'deadlines', 'tasks', 'recurring'].map((k) => b(`${on(k)} ${B.notif[k]}`, `stg:${k}`)), 2), backRow('o')]) };
}

/* ---------- yuborish ---------- */
async function show(ctx, scr, { fresh = false } = {}) {
  const base = { text: scr.text.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: scr.kb || undefined };
  if (ctx.mid && !fresh) {
    const r = await tg(ctx.env, 'editMessageText', { chat_id: ctx.chat, message_id: ctx.mid, ...base });
    if (r.ok || /not modified/.test(r.description || '')) return;
  }
  await tg(ctx.env, 'sendMessage', { chat_id: ctx.chat, ...base });
}
const say = (ctx, text, kb) => show(ctx, { text, kb }, { fresh: true });
const toast = (ctx, text, alert = false) => { if (!ctx.cbid) return say(ctx, text); ctx.answered = true; return tg(ctx.env, 'answerCallbackQuery', { callback_query_id: ctx.cbid, text: text.slice(0, 190), show_alert: alert }); };
const home = (ctx, per) => show(ctx, homeScreen(ctx, per));

/* ---------- sessiya va oqimlar ---------- */
const nonce = () => Math.random().toString(36).slice(2, 10);
async function setFlow(ctx, flow, step, data = {}) { ctx.S = { flow, step, data: { ...data, nonce: data.nonce || nonce() }, at: Date.now() }; await ctx.sess.set(ctx.S); }
async function clearFlow(ctx) { ctx.S = null; await ctx.sess.set(null); }
const mut = (ctx, fn) => { ctx.dirty = true; return fn(); };
const sugg = (ctx) => M.suggest(ctx.doc);
const activeAccs = (ctx) => ctx.doc.accounts.filter((a) => !a.archived);

function txCard(ctx, d, title = B.confirm) {
  const acc = ctx.doc.accounts.find((a) => a.id === d.account_id), cat = d.category_id && ctx.doc.categories.find((c) => c.id === d.category_id), pr = d.project_id && ctx.doc.projects.find((p) => p.id === d.project_id), cur = acc ? acc.currency : ctx.doc.settings.currency;
  let t = `${title}\n\n${d.type === 'income' ? B.kind.income : B.kind.expense}${d.kind === 'advance' ? ' (avans)' : ''}: <b>${$(cur, d.amount)}</b>\n📅 ${d.date}\n🏦 ${acc ? esc(acc.name) : '—'}\n🏷 ${cat ? cat.icon + ' ' + esc(cat.name) : '—'}`;
  if (pr) t += `\n📁 ${esc(pr.name)}`; if (d.client_id) { const c = ctx.doc.clients.find((x) => x.id === d.client_id); if (c) t += `\n👤 ${esc(c.name)}`; } if (d.note) t += `\n💬 ${esc(d.note)}`;
  if (acc) { const bal = M.balances(ctx.doc)[acc.id], after = d.type === 'income' ? bal + d.amount : bal - d.amount; t += `\n\n${acc.name}: ${$(cur, bal)} ➜ <b>${$(cur, M.rnd(cur, after))}</b>`; if (d.type === 'expense' && after < 0) t += `\n${B.lowWarn}`; }
  return t;
}
const confirmKb = (extra = []) => KB([[b(B.btn.save, 'fok')], ...extra, [b(B.btn.restart, 'frs'), b(B.btn.cancel, 'fx')]]);

async function stepTx(ctx) { // keyingi kerakli qadamni ko'rsatadi
  const S = ctx.S, d = S.data, accs = activeAccs(ctx);
  if (!d.amount) { S.step = 'amount'; await ctx.sess.set(S); return show(ctx, { text: B.askAmount(d.type), kb: KB([[b(B.btn.cancel, 'fx')]]) }); }
  if (d.category_id === undefined && !d.catSkipped && S.step !== 'confirm') {
    S.step = 'cat'; await ctx.sess.set(S);
    const sg = sugg(ctx), top = (d.type === 'income' ? sg.categoryIncome : sg.categoryExpense) || [], cats = ctx.doc.categories.filter((c) => c.kind === d.type && !c.hidden);
    const ordered = [...top.map((id) => cats.find((c) => c.id === id)).filter(Boolean), ...cats.filter((c) => !top.includes(c.id))];
    return show(ctx, { text: `${B.askCategory}\n<b>${$((ctx.doc.accounts.find((a) => a.id === d.account_id) || accs[0] || { currency: 'UZS' }).currency, d.amount)}</b>`, kb: KB([...chunk(ordered.map((c) => b(`${c.icon} ${c.name}`, `fc:${c.id}`)), 2), [b(B.btn.skip, 'fc:-'), b(B.btn.cancel, 'fx')]]) });
  }
  if (!d.account_id) {
    if (accs.length === 1) d.account_id = accs[0].id;
    else { S.step = 'acc'; await ctx.sess.set(S); const sg = sugg(ctx), last = d.type === 'income' ? sg.accountIncome : sg.accountExpense; return show(ctx, { text: B.askAccount, kb: KB([...[...accs].sort((a, c) => (c.id === last) - (a.id === last)).map((a) => [b(`${a.icon} ${a.name} (${a.currency})${a.id === last ? ' ⭐' : ''}`, `fa:${a.id}`)]), [b(B.btn.cancel, 'fx')]]) }); }
  }
  if (S.step !== 'confirm' && !d.extrasDone) { S.step = 'extras'; await ctx.sess.set(S); return show(ctx, { text: `${txCard(ctx, d, B.askExtras)}`, kb: KB([[b(B.btn.proj, 'fx:proj'), b(B.btn.note, 'fx:note')], [b(B.btn.next, 'fx:go')], [b(B.btn.cancel, 'fx')]]) }); }
  S.step = 'confirm'; await ctx.sess.set(S);
  return show(ctx, { text: txCard(ctx, d), kb: confirmKb() });
}
async function saveTx(ctx) {
  const d = ctx.S.data;
  try {
    const r = mut(ctx, () => M.addTx(ctx.doc, { type: d.type, kind: d.kind, amount: d.amount, account_id: d.account_id, category_id: d.category_id || undefined, project_id: d.project_id, client_id: d.client_id, note: d.note, date: d.date, req: 'b' + d.nonce }));
    await clearFlow(ctx);
    const acc = ctx.doc.accounts.find((a) => a.id === d.account_id), bal = M.balances(ctx.doc)[acc.id];
    return show(ctx, { text: `${B.saved[d.type]}\n\n${d.type === 'income' ? B.kind.income : B.kind.expense}: <b>${$(acc.currency, d.amount)}</b>\n${B.balanceNow($(acc.currency, bal))}` + (r.warnLow ? `\n${B.lowWarn}` : ''), kb: KB([[b('➕ Yana qo‘shish', `ad:${d.type}`), b(B.btn.tx, 'tx:0:all')], [b(B.btn.menu, 'h')]]) });
  } catch (e) { return say(ctx, '⚠️ ' + errText(e), KB([[b(B.btn.restart, 'frs'), b(B.btn.cancel, 'fx')]])); }
}

async function startTx(ctx, type, pre = {}) {
  if (!activeAccs(ctx).length) return startOnboarding(ctx);
  await setFlow(ctx, 'tx', 'amount', { type, kind: type === 'income' ? 'sale' : 'exp', date: M.today(ctx.doc, ctx.now), ...pre });
  return stepTx(ctx);
}
async function startOnboarding(ctx) {
  await setFlow(ctx, 'acc', 'pick', {});
  return say(ctx, `${B.firstAcc}`, KB([[b('💵 Naqd pul', 'ao:Naqd pul:UZS'), b('💳 Bank kartasi', 'ao:Bank kartasi:UZS')], [b('💲 Dollar hisobi', 'ao:Dollar hisobi:USD'), b('✏️ Boshqa nom', 'ao:?')]]));
}
async function startTransfer(ctx) {
  const accs = activeAccs(ctx); if (accs.length < 2) return say(ctx, B.needTwoAccounts, KB([appBtn(ctx), backRow('f')]));
  await setFlow(ctx, 'tr', 'from', {});
  return show(ctx, { text: B.fromAcc, kb: KB([...accs.map((a) => [b(`${a.icon} ${a.name} — ${$(a.currency, M.balances(ctx.doc)[a.id])}`, `tf:${a.id}`)]), [b(B.btn.cancel, 'fx')]]) });
}
function trCard(ctx, d) {
  const f = ctx.doc.accounts.find((a) => a.id === d.from), t = ctx.doc.accounts.find((a) => a.id === d.to), bal = M.balances(ctx.doc), ta = d.to_amount ?? d.amount;
  return `${B.confirm}\n\n🔁 <b>${esc(f.name)} ➜ ${esc(t.name)}</b>\nYuboriladi: <b>${$(f.currency, d.amount)}</b>${f.currency !== t.currency ? `\nQabul qilinadi: <b>${$(t.currency, ta)}</b>` : ''}\n\n${esc(f.name)}: ${$(f.currency, bal[f.id])} ➜ <b>${$(f.currency, M.rnd(f.currency, bal[f.id] - d.amount))}</b>\n${esc(t.name)}: ${$(t.currency, bal[t.id])} ➜ <b>${$(t.currency, M.rnd(t.currency, bal[t.id] + ta))}</b>\n<i>Bu daromad yoki xarajat hisoblanmaydi.</i>`;
}
async function startDebt(ctx) { await setFlow(ctx, 'debt', 'dir', {}); return show(ctx, { text: B.askDir, kb: KB([[b(B.btn.dirOwed, 'kd:owed_to_me')], [b(B.btn.dirOwe, 'kd:i_owe')], [b(B.btn.cancel, 'fx')]]) }); }
const debtCard = (ctx, d) => { const a = d.account_id && ctx.doc.accounts.find((x) => x.id === d.account_id), cur = a ? a.currency : ctx.doc.settings.currency; return `${B.confirm}\n\n${d.dir === 'i_owe' ? '📤 Men qarzdorman' : '📥 Menga qarz'}: <b>${esc(d.person)}</b>\nSumma: <b>${$(cur, d.amount)}</b>\n🏦 ${a ? esc(a.name) + ' (pul harakati yoziladi)' : 'Hisobga ta’sir qilmaydi'}${d.due ? `\n⏳ Muddat: ${d.due}` : ''}`; };

/* ---------- matn qabul qilish ---------- */
const parseDue = (t) => { const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(t.trim()); if (!m) return null; const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return M.isDate(iso) ? iso : null; };
const amountOf = (t) => { const a = N.parseAmounts(N.norm(t)); return a.length ? a[0].value : null; };

async function flowText(ctx, text) {
  if (!ctx.S) return nlText(ctx, text);
  const S = ctx.S, d = S.data, t = text.trim();
  switch (S.flow + ':' + S.step) {
    case 'tx:amount': { const a = amountOf(t); if (!a) return say(ctx, B.badAmount, KB([[b(B.btn.cancel, 'fx')]])); d.amount = a; return stepTx(ctx); }
    case 'tx:note': d.note = t.slice(0, 200); S.step = 'extras'; return stepTx(ctx);
    case 'tx:edit': { const a = amountOf(t); if (!a) return say(ctx, B.badAmount); try { mut(ctx, () => M.editTx(ctx.doc, d.id, { amount: a })); } catch (e) { return say(ctx, '⚠️ ' + errText(e)); } await clearFlow(ctx); return show(ctx, txDetailScreen(ctx, d.id, '\n\n✅ Saqlandi.'), { fresh: true }); }
    case 'tr:amount': { const a = amountOf(t); if (!a) return say(ctx, B.badAmount); d.amount = a; const f = ctx.doc.accounts.find((x) => x.id === d.from), to = ctx.doc.accounts.find((x) => x.id === d.to); if (f.currency !== to.currency) { S.step = 'toamount'; await ctx.sess.set(S); return say(ctx, B.askToAmount(to.currency)); } S.step = 'confirm'; await ctx.sess.set(S); return say(ctx, trCard(ctx, d), confirmKb()); }
    case 'tr:toamount': { const a = amountOf(t); if (!a) return say(ctx, B.badAmount); d.to_amount = a; S.step = 'confirm'; await ctx.sess.set(S); return say(ctx, trCard(ctx, d), confirmKb()); }
    case 'debt:person': d.person = t.slice(0, 80); d.client_id = (ctx.doc.clients.find((c) => c.name.toLowerCase() === t.toLowerCase()) || {}).id; S.step = 'amount'; await ctx.sess.set(S); return say(ctx, B.askDebtAmount, KB([[b(B.btn.cancel, 'fx')]]));
    case 'debt:amount': { const a = amountOf(t); if (!a) return say(ctx, B.badAmount); d.amount = a; return stepDebt(ctx); }
    case 'debt:due': { const due = parseDue(t); if (!due) return say(ctx, B.badDate); d.due = due; d.dueDone = true; return stepDebt(ctx); }
    case 'dpay:amount': { const a = amountOf(t); if (!a) return say(ctx, B.badAmount); d.amount = a; S.step = 'confirm'; await ctx.sess.set(S); const dv = ctx.doc.debts.find((x) => x.id === d.debt_id), acc = ctx.doc.accounts.find((x) => x.id === d.account_id); return say(ctx, `${B.confirm}\n\n${d.dir === 'i_owe' ? '📤 To‘layman' : '📥 Qabul qilaman'}: <b>${$(acc.currency, a)}</b>\n👤 ${esc(dv.person)} · 🏦 ${esc(acc.name)}`, confirmKb()); }
    case 'client:name': { try { const c = mut(ctx, () => M.addClient(ctx.doc, { name: t })); await clearFlow(ctx); return show(ctx, { ...clientScreen(ctx, c.id), text: `${B.saved.client}\n\n` + clientScreen(ctx, c.id).text }, { fresh: true }); } catch (e) { return say(ctx, '⚠️ ' + errText(e)); } }
    case 'proj:name': d.name = t.slice(0, 120); S.step = 'price'; await ctx.sess.set(S); return say(ctx, B.askProjPrice(esc(d.name)), KB([[b(B.btn.cancel, 'fx')]]));
    case 'proj:price': { const a = t === '0' ? 0 : amountOf(t); if (a === null) return say(ctx, B.badAmount); try { const r = mut(ctx, () => M.addProject(ctx.doc, { name: d.name, price: a })); await clearFlow(ctx); return show(ctx, { ...projectScreen(ctx, r.project.id), text: `${B.saved.project}\n\n` + projectScreen(ctx, r.project.id).text }, { fresh: true }); } catch (e) { return say(ctx, '⚠️ ' + errText(e)); } }
    case 'task:title': d.title = t.slice(0, 140); S.step = 'due'; await ctx.sess.set(S); return say(ctx, B.askTaskDue, KB([[b(B.btn.today, 'kt:0'), b(B.btn.tomorrow, 'kt:1')], [b(B.btn.skip, 'kt:-')]]));
    case 'task:due': { const due = parseDue(t); if (!due) return say(ctx, B.badDate); return finishTask(ctx, due); }
    case 'acc:name': d.name = t.slice(0, 40); d.cur = d.cur || ctx.doc.settings.currency; S.step = 'opening'; await ctx.sess.set(S); return say(ctx, B.accOpening(esc(d.name)));
    case 'acc:opening': { const a = t === '0' ? 0 : amountOf(t); if (a === null) return say(ctx, B.badAmount); try { mut(ctx, () => M.addAccount(ctx.doc, { name: d.name, currency: d.cur, opening: a })); } catch (e) { return say(ctx, '⚠️ ' + errText(e)); } await clearFlow(ctx); await say(ctx, B.accCreated(esc(d.name)), undefined); return home(ctx); }
    case 'search:q': return doSearch(ctx, t);
    case 'ask:q': return doAsk(ctx, t);
  }
  return nlText(ctx, text);
}
async function stepDebt(ctx) {
  const S = ctx.S, d = S.data, accs = activeAccs(ctx);
  if (!d.amount) { S.step = 'amount'; await ctx.sess.set(S); return say(ctx, B.askDebtAmount); }
  if (d.account_id === undefined && accs.length) { S.step = 'acc'; await ctx.sess.set(S); return say(ctx, B.askDebtAcc, KB([...accs.map((a) => [b(`${a.icon} ${a.name} (${a.currency})`, `ka:${a.id}`)]), [b(B.btn.noAccount, 'ka:-')]])); }
  if (!d.dueDone) { S.step = 'due'; await ctx.sess.set(S); return say(ctx, B.askDue, KB([[b(B.btn.skip, 'kn')]])); }
  S.step = 'confirm'; await ctx.sess.set(S); return say(ctx, debtCard(ctx, d), confirmKb());
}
async function finishTask(ctx, due) {
  try { const t = mut(ctx, () => M.addTask(ctx.doc, { title: ctx.S.data.title, due })); await clearFlow(ctx); return show(ctx, { text: `${B.saved.task}\n\n✅ ${esc(t.title)}${t.due ? ' · ' + t.due : ''}`, kb: KB([[b(B.btn.tasks, 'tk:0'), b(B.btn.menu, 'h')]]) }); } catch (e) { return say(ctx, '⚠️ ' + errText(e)); }
}
async function doSearch(ctx, q) {
  const r = M.search(ctx.doc, q).slice(0, 10); await clearFlow(ctx);
  const icon = { tx: '📒', project: '📁', client: '👤', debt: '🧾', task: '✅', account: '🏦' }, cb = { tx: 'tj', project: 'pj', client: 'cj', debt: 'dj', task: 'tt', account: 'aj' };
  if (!r.length) return say(ctx, B.searchNone, KB([backRow('o')]));
  return say(ctx, `${B.searchTitle(esc(q), r.length)}\n\n` + r.map((x) => `${icon[x.type]} ${esc(x.title)}${x.sub ? ' — ' + esc(x.sub) : ''}`).join('\n'), KB([...r.map((x) => [b(`${icon[x.type]} ${x.title}`.slice(0, 40), `${cb[x.type]}:${x.id}`)]), backRow('o')]));
}
async function doAsk(ctx, q) { const r = N.ask(ctx.doc, q, ctx.now); return say(ctx, r.text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + (r.basis ? `\n\n<i>${esc(r.basis)}</i>` : ''), KB([[b('🤖 Yana savol', 'ai')], backRow('o')])); }

// Oddiy matn: operatsiyani tushunish -> faqat yetishmayotganini so'rash -> tasdiq kartasi
async function nlText(ctx, text) {
  if (!activeAccs(ctx).length) return startOnboarding(ctx);
  const r = N.parse(ctx.doc, text, ctx.now);
  if (r.intent === 'unknown') { const a = N.ask(ctx.doc, text, ctx.now); if (a.ok) return doAsk(ctx, text); return say(ctx, B.nlUnknown, KB([[b(B.btn.income, 'ad:income'), b(B.btn.expense, 'ad:expense')], [b(B.btn.ask, 'ai')]])); }
  if (r.intent === 'tx') {
    await setFlow(ctx, 'tx', 'amount', { ...r.tx, extrasDone: true, catSkipped: !r.tx.category_id, nl: true });
    if (r.guessed.currencyMismatch) await say(ctx, '⚠️ Loyiha valyutasi va hisob valyutasi mos kelmasligi mumkin — saqlashda tekshiriladi.');
    return stepTx(ctx);
  }
  if (r.intent === 'transfer') {
    const d = { from: r.tx.account_id, to: r.tx.to_account_id, amount: r.tx.amount }; await setFlow(ctx, 'tr', 'from', d);
    if (!d.from) return show(ctx, { text: B.fromAcc, kb: KB([...activeAccs(ctx).map((a) => [b(`${a.icon} ${a.name}`, `tf:${a.id}`)]), [b(B.btn.cancel, 'fx')]]) }, { fresh: true });
    if (!d.to) return show(ctx, { text: B.toAcc, kb: KB([...activeAccs(ctx).filter((a) => a.id !== d.from).map((a) => [b(`${a.icon} ${a.name}`, `tt2:${a.id}`)]), [b(B.btn.cancel, 'fx')]]) }, { fresh: true });
    ctx.S.step = d.amount ? 'confirm' : 'amount'; await ctx.sess.set(ctx.S); const f = ctx.doc.accounts.find((a) => a.id === d.from), to = ctx.doc.accounts.find((a) => a.id === d.to);
    if (!d.amount) return say(ctx, B.askTransfer(esc(f.name), esc(to.name), f.currency)); if (f.currency !== to.currency) { ctx.S.step = 'toamount'; await ctx.sess.set(ctx.S); return say(ctx, B.askToAmount(to.currency)); } return say(ctx, trCard(ctx, d), confirmKb());
  }
  if (r.intent === 'debt') {
    const d = { ...r.debt, dueDone: false }; await setFlow(ctx, 'debt', 'dir', d);
    if (!d.dir) return show(ctx, { text: B.askDir, kb: KB([[b(B.btn.dirOwed, 'kd:owed_to_me')], [b(B.btn.dirOwe, 'kd:i_owe')], [b(B.btn.cancel, 'fx')]]) }, { fresh: true });
    if (!d.person) { ctx.S.step = 'person'; await ctx.sess.set(ctx.S); return say(ctx, B.askPerson, KB([...ctx.doc.clients.slice(0, 6).map((c) => [b(`👤 ${c.name}`, `kc:${c.id}`)]), [b(B.btn.cancel, 'fx')]])); }
    return stepDebt(ctx);
  }
}

/* ---------- callback ---------- */
async function onCb(ctx, data) {
  const [k, ...a] = data.split(':'); const S = ctx.S, flowDead = () => toast(ctx, B.sessionGone, true);
  switch (k) {
    case 'h': await clearFlow(ctx); return home(ctx, a[0]);
    case 'f': await clearFlow(ctx); return show(ctx, finScreen());
    case 'o': await clearFlow(ctx); return show(ctx, moreScreen(ctx));
    case 'p': await clearFlow(ctx); return show(ctx, projectsScreen(ctx, a[0] || 'all', Number(a[1]) || 0));
    case 'pj': return show(ctx, projectScreen(ctx, a[0]));
    case 'c': await clearFlow(ctx); return show(ctx, clientsScreen(ctx, Number(a[0]) || 0));
    case 'cj': return show(ctx, clientScreen(ctx, a[0]));
    case 'ac': return show(ctx, accountsScreen(ctx));
    case 'aj': return show(ctx, accountScreen(ctx, a[0]));
    case 'tx': return show(ctx, txListScreen(ctx, Number(a[0]) || 0, a[1] || 'all', a[2]));
    case 'txp': { const l = M.listTx(ctx.doc, { project_id: a[0], period: 'all', limit: 10 }); return show(ctx, { text: `📁 Loyiha operatsiyalari\n\n` + (l.items.length ? l.items.map((x) => txLine(x)).join('\n') : B.txNone), kb: KB([...l.items.map((x) => [b(`${x.title} ${$(x.currency, x.amount)}`.slice(0, 40), `tj:${x.id}`)]), backRow(`pj:${a[0]}`)]) }); }
    case 'tj': return show(ctx, txDetailScreen(ctx, a[0]));
    case 'th': { const h = ctx.doc.history.filter((x) => x.e === 'tx' && x.eid === a[0]).slice(-8).reverse(); return show(ctx, { text: `🕘 <b>${B.hist}</b>\n\n` + (h.length ? h.map((x) => `• ${new Date(x.ts + ctx.doc.settings.tz * 60000).toISOString().slice(0, 16).replace('T', ' ')} — ${esc(x.t)}`).join('\n') : B.nothing), kb: KB([backRow(`tj:${a[0]}`)]) }); }
    case 'tr': return show(ctx, { text: `⚠️ ${B.reverseWarn}`, kb: KB([[b('✅ Ha, bekor qilish', `try:${a[0]}`), b(B.btn.back, `tj:${a[0]}`)]]) });
    case 'try': try { mut(ctx, () => M.cancelTx(ctx.doc, a[0])); return show(ctx, txDetailScreen(ctx, a[0], `\n\n${B.reversed}`)); } catch (e) { return toast(ctx, errText(e), true); }
    case 'te': await setFlow(ctx, 'tx', 'edit', { id: a[0] }); return show(ctx, { text: 'Yangi summani yozing:', kb: KB([[b(B.btn.cancel, `tj:${a[0]}`)]]) });
    case 'dl': return show(ctx, debtsScreen(ctx));
    case 'dj': return show(ctx, debtScreen(ctx, a[0]));
    case 'dp': { const d = ctx.doc.debts.find((x) => x.id === a[0]); if (!d) return toast(ctx, E['err.notFound']); const accs = activeAccs(ctx).filter((x) => x.currency === d.currency); if (!accs.length) return toast(ctx, `${d.currency} hisobi kerak. Ilovadan hisob qo‘shing.`, true); await setFlow(ctx, 'dpay', 'acc', { debt_id: d.id, dir: d.dir }); return show(ctx, { text: B.askAccount, kb: KB([...accs.map((x) => [b(`${x.icon} ${x.name}`, `da:${x.id}`)]), [b(B.btn.cancel, 'fx')]]) }); }
    case 'da': if (!S || S.flow !== 'dpay') return flowDead(); S.data.account_id = a[0]; S.step = 'amount'; await ctx.sess.set(S); return show(ctx, { text: 'To‘lov summasini yozing:', kb: KB([[b(B.btn.cancel, 'fx')]]) });
    case 'tk': return show(ctx, tasksScreen(ctx, Number(a[0]) || 0));
    case 'tt': { const t = ctx.doc.tasks.find((x) => x.id === a[0]); if (t) mut(ctx, () => M.editTask(ctx.doc, t.id, { done: !t.done })); return show(ctx, tasksScreen(ctx, 0)); }
    case 'rp': return show(ctx, reportScreen(ctx, a[0] || 'month'));
    case 'st': return show(ctx, settingsScreen(ctx));
    case 'stg': { const n = ctx.doc.settings.notif; mut(ctx, () => { n[a[0]] = !n[a[0]]; }); return show(ctx, settingsScreen(ctx)); }
    case 'hp': return show(ctx, { text: B.helpText, kb: KB([backRow('o')]) });
    case 'ai': await setFlow(ctx, 'ask', 'q', {}); return show(ctx, { text: B.askAi, kb: KB([backRow('o')]) });
    case 'sr': await setFlow(ctx, 'search', 'q', {}); return show(ctx, { text: B.askSearch, kb: KB([backRow('o')]) });
    case 'noop': return null;
    // yangi yozuvlar
    case 'ad': return startTx(ctx, a[0] === 'income' ? 'income' : 'expense');
    case 'pay': return startTx(ctx, 'income', { project_id: a[0], kind: 'sale' });
    case 'pex': return startTx(ctx, 'expense', { project_id: a[0] });
    case 'at': return startTransfer(ctx);
    case 'ak': return startDebt(ctx);
    case 'cn': await setFlow(ctx, 'client', 'name', {}); return show(ctx, { text: B.askClientName, kb: KB([[b(B.btn.cancel, 'fx')]]) });
    case 'pn': await setFlow(ctx, 'proj', 'name', {}); return show(ctx, { text: B.askProjName, kb: KB([[b(B.btn.cancel, 'fx')]]) });
    case 'av': await setFlow(ctx, 'task', 'title', {}); return show(ctx, { text: B.askTaskTitle, kb: KB([[b(B.btn.cancel, 'fx')]]) });
    case 'pst': try { mut(ctx, () => M.editProject(ctx.doc, a[0], { status: a[1] })); return show(ctx, projectScreen(ctx, a[0])); } catch (e) { return toast(ctx, errText(e), true); }
    case 'ao': { if (a[0] === '?') { await setFlow(ctx, 'acc', 'name', {}); return show(ctx, { text: B.accNamePrompt }); } await setFlow(ctx, 'acc', 'opening', { name: a[0], cur: a[1] }); return show(ctx, { text: B.accOpening(esc(a[0])) }); }
    // oqim ichidagi tanlovlar
    case 'fx': if (a[0]) { // fx:proj | fx:note | fx:go
      if (!S || S.flow !== 'tx') return flowDead();
      if (a[0] === 'note') { S.step = 'note'; await ctx.sess.set(S); return show(ctx, { text: B.askNote }); }
      if (a[0] === 'go') { S.data.extrasDone = true; S.step = 'confirm'; return stepTx(ctx); }
      if (a[0] === 'proj') { const acc = ctx.doc.accounts.find((x) => x.id === S.data.account_id), ps = ctx.doc.projects.filter((p) => p.status !== 'cancelled' && (!acc || p.currency === acc.currency)).slice(-8); return show(ctx, { text: B.askProject, kb: KB([...ps.map((p) => [b(`📁 ${p.name}`, `fp:${p.id}`)]), [b(B.btn.back, 'fx:back')]]) }); }
      if (a[0] === 'back') return stepTx(ctx);
    } else { await clearFlow(ctx); return show(ctx, { text: B.cancelled, kb: KB([[b(B.btn.menu, 'h')]]) }); }
    break;
    case 'frs': if (!S) return flowDead(); { const fl = S.flow, ty = S.data.type; await clearFlow(ctx); return fl === 'tx' ? startTx(ctx, ty) : fl === 'tr' ? startTransfer(ctx) : startDebt(ctx); }
    case 'fc': if (!S || S.flow !== 'tx') return flowDead(); if (a[0] === '-') S.data.catSkipped = true, S.data.category_id = undefined; else S.data.category_id = a[0]; return stepTx(ctx);
    case 'fa': if (!S || S.flow !== 'tx') return flowDead(); S.data.account_id = a[0]; { const acc = ctx.doc.accounts.find((x) => x.id === a[0]); if (S.data.project_id) { const p = ctx.doc.projects.find((x) => x.id === S.data.project_id); if (p && acc && p.currency !== acc.currency) { delete S.data.project_id; await toast(ctx, `Loyiha ${p.currency}da — hisob valyutasiga mos kelmadi, loyiha olib tashlandi.`, true); } } } return stepTx(ctx);
    case 'fp': if (!S || S.flow !== 'tx') return flowDead(); S.data.project_id = a[0]; { const p = ctx.doc.projects.find((x) => x.id === a[0]); if (p && p.client_id) S.data.client_id = p.client_id; } S.step = 'extras'; return stepTx(ctx);
    case 'fok': {
      if (!S) return toast(ctx, B.alreadyDone, true);
      if (S.flow === 'tx') return saveTx(ctx);
      if (S.flow === 'tr') { const d = S.data; try { mut(ctx, () => M.addTx(ctx.doc, { type: 'transfer', amount: d.amount, to_amount: d.to_amount, account_id: d.from, to_account_id: d.to, req: 'b' + d.nonce })); await clearFlow(ctx); return show(ctx, { text: `${B.saved.transfer}`, kb: KB([[b(B.btn.accounts, 'ac'), b(B.btn.menu, 'h')]]) }); } catch (e) { return say(ctx, '⚠️ ' + errText(e), KB([[b(B.btn.restart, 'frs'), b(B.btn.cancel, 'fx')]])); } }
      if (S.flow === 'debt') { const d = S.data; try { mut(ctx, () => M.addDebt(ctx.doc, { dir: d.dir, person: d.person, client_id: d.client_id, amount: d.amount, account_id: d.account_id, due: d.due, note: d.note && d.note.length < 120 ? d.note : '', req: 'b' + d.nonce })); await clearFlow(ctx); return show(ctx, { text: B.saved.debt, kb: KB([[b(B.btn.debts, 'dl'), b(B.btn.menu, 'h')]]) }); } catch (e) { return say(ctx, '⚠️ ' + errText(e), KB([[b(B.btn.restart, 'frs'), b(B.btn.cancel, 'fx')]])); } }
      if (S.flow === 'dpay') { const d = S.data; try { mut(ctx, () => M.payDebt(ctx.doc, d.debt_id, { amount: d.amount, account_id: d.account_id, req: 'b' + d.nonce })); await clearFlow(ctx); return show(ctx, debtScreen(ctx, d.debt_id)); } catch (e) { return say(ctx, '⚠️ ' + errText(e)); } }
      return flowDead();
    }
    case 'tf': if (!S || S.flow !== 'tr') return flowDead(); S.data.from = a[0]; S.step = 'to'; await ctx.sess.set(S); return show(ctx, { text: B.toAcc, kb: KB([...activeAccs(ctx).filter((x) => x.id !== a[0]).map((x) => [b(`${x.icon} ${x.name}`, `tt2:${x.id}`)]), [b(B.btn.cancel, 'fx')]]) });
    case 'tt2': { if (!S || S.flow !== 'tr') return flowDead(); S.data.to = a[0]; const f = ctx.doc.accounts.find((x) => x.id === S.data.from), to = ctx.doc.accounts.find((x) => x.id === a[0]); if (S.data.amount) { if (f.currency !== to.currency) { S.step = 'toamount'; await ctx.sess.set(S); return say(ctx, B.askToAmount(to.currency)); } S.step = 'confirm'; await ctx.sess.set(S); return show(ctx, { text: trCard(ctx, S.data), kb: confirmKb() }); } S.step = 'amount'; await ctx.sess.set(S); return show(ctx, { text: B.askTransfer(esc(f.name), esc(to.name), f.currency) }); }
    case 'kd': if (!S || S.flow !== 'debt') return flowDead(); S.data.dir = a[0]; if (S.data.person) return stepDebt(ctx); S.step = 'person'; await ctx.sess.set(S); return show(ctx, { text: B.askPerson, kb: KB([...ctx.doc.clients.slice(-6).map((c) => [b(`👤 ${c.name}`, `kc:${c.id}`)]), [b(B.btn.cancel, 'fx')]]) });
    case 'kc': { if (!S || S.flow !== 'debt') return flowDead(); const c = ctx.doc.clients.find((x) => x.id === a[0]); if (!c) return toast(ctx, E['err.notFound']); S.data.person = c.name; S.data.client_id = c.id; S.step = 'amount'; await ctx.sess.set(S); return show(ctx, { text: B.askDebtAmount }); }
    case 'ka': if (!S || S.flow !== 'debt') return flowDead(); S.data.account_id = a[0] === '-' ? null : a[0]; return stepDebt(ctx);
    case 'kn': if (!S || S.flow !== 'debt') return flowDead(); S.data.dueDone = true; return stepDebt(ctx);
    case 'kt': { if (!S || S.flow !== 'task') return flowDead(); const due = a[0] === '-' ? '' : M.addDays(M.today(ctx.doc, ctx.now), Number(a[0])); return finishTask(ctx, due); }
    // eslatmadan takroriy xarajat: avval tasdiq kartasi
    case 'rcp': { const r = ctx.doc.recurring.find((x) => x.id === a[0]); if (!r) return toast(ctx, E['err.notFound']); return show(ctx, { text: `${B.confirm}\n\n🔁 ${esc(r.title)}\n<b>${$(r.currency, r.amount)}</b>`, kb: KB([[b(B.btn.save, `rcy:${r.id}`), b(B.btn.cancel, 'h')]]) }); }
    case 'rcy': try { mut(ctx, () => M.payRecurring(ctx.doc, a[0])); return show(ctx, { text: B.saved.expense, kb: KB([[b(B.btn.menu, 'h')]]) }); } catch (e) { return toast(ctx, errText(e), true); }
  }
  return null;
}

/* ---------- kirish nuqtasi ---------- */
export async function handleUpdate(ctx, u) {
  ctx.dirty = false;
  const msg = u.message, cq = u.callback_query;
  const from = (msg || cq || {}).from; if (!from || from.is_bot) return false;
  ctx.chat = msg ? msg.chat.id : cq.message?.chat.id; if (!ctx.chat) return false;
  ctx.cbid = cq ? cq.id : null; ctx.mid = cq && cq.message ? cq.message.message_id : null;
  let S = await ctx.sess.get(); if (S && Date.now() - S.at > SESSION_MS) { S = null; await ctx.sess.set(null); } ctx.S = S;
  try {
    if (cq) {
      const r = await onCb(ctx, cq.data || ''); if (!ctx.answered) await tg(ctx.env, 'answerCallbackQuery', { callback_query_id: cq.id }).catch(() => {}); return ctx.dirty || r === true;
    }
    if (!msg || typeof msg.text !== 'string') return false;
    const t = msg.text.trim();
    if (/^\/start/.test(t)) { await clearFlow(ctx); await tg(ctx.env, 'sendMessage', { chat_id: ctx.chat, text: B.welcome(esc(from.first_name || '')), parse_mode: 'HTML', reply_markup: MAIN }); await (activeAccs(ctx).length ? home(ctx) : startOnboarding(ctx)); return ctx.dirty; }
    if (/^\/(bekor|cancel)/.test(t)) { await clearFlow(ctx); await say(ctx, B.cancelled, KB([[b(B.btn.menu, 'h')]])); return false; }
    if (/^\/(menu|menyu)/.test(t)) { await clearFlow(ctx); await tg(ctx.env, 'sendMessage', { chat_id: ctx.chat, text: B.nav.home, reply_markup: MAIN }); await home(ctx); return false; }
    if (/^\/(help|yordam)/.test(t)) { await say(ctx, B.helpText, KB([backRow('o')])); return false; }
    if (/^\/id/.test(t)) { await say(ctx, `Chat ID: ${ctx.chat}`); return false; }
    if (NAV_LABELS[t]) { await clearFlow(ctx); await onCb(ctx, NAV_LABELS[t]); return ctx.dirty; }
    await flowText(ctx, t); return ctx.dirty;
  } catch (e) {
    console.error('bot', e && e.stack || e);
    try { await tg(ctx.env, 'sendMessage', { chat_id: ctx.chat, text: '⚠️ ' + errText(e), reply_markup: KB([[b(B.btn.menu, 'h')]]) }); } catch { /* ignore */ }
    ctx.failed = true; return false;
  }
}

// Eslatma yuborish (Vault alarmidan)
export async function sendReminders(ctx) {
  const list = buildReminders(ctx.doc, ctx.now); if (!list.length) return 0;
  const rec = list.filter((x) => x.cat === 'rec');
  const text = `${B.remindTitle}\n\n` + list.map((x) => esc(x.line)).join('\n');
  const kb = KB([...rec.slice(0, 3).map((x) => [b(`💾 ${x.line.slice(3, 30)} — saqlash`, `rcp:${x.id}`)]), [...appBtn({ appUrl: ctx.appUrl }), b(B.btn.menu, 'h')]]);
  const r = await tg(ctx.env, 'sendMessage', { chat_id: ctx.uid, text, parse_mode: 'HTML', reply_markup: kb });
  if (r.ok) { for (const x of list) ctx.doc.notified[x.key] = M.today(ctx.doc, ctx.now); return list.length; }
  return 0;
}
