// Impro Wallet — yagona biznes-mantiq. Bot ham, Mini App ham, Web ham FAQAT shu fayldagi hisob-kitobdan foydalanadi.
// Hech qanday I/O yo'q: toza funksiyalar (testlash oson). Pul miqdorlari valyuta bo'yicha alohida hisoblanadi (kurs o'ylab topilmaydi).

export const CURRENCIES = ['UZS', 'USD', 'EUR', 'RUB'];
export const SYMBOL = { UZS: 'so‘m', USD: '$', EUR: '€', RUB: '₽' };
export const TX_TYPES = ['income', 'expense', 'transfer'];
// kind: income -> sale | advance | refund | debt | debt_pay ; expense -> exp | refund | debt | debt_pay ; transfer -> transfer
const KINDS = { income: ['sale', 'advance', 'refund', 'debt', 'debt_pay'], expense: ['exp', 'refund', 'debt', 'debt_pay'], transfer: ['transfer'] };
export const PROJECT_STATUS = ['active', 'pending', 'done', 'cancelled'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class UserError extends Error { constructor(key, params) { super(key); this.key = key; this.params = params || {}; } }
const fail = (key, params) => { throw new UserError(key, params); };

/* ---------- yordamchilar ---------- */
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const factor = (cur) => (cur === 'UZS' ? 1 : 100);
export const minor = (cur, n) => Math.round(Number(n) * factor(cur));
export const major = (cur, m) => m / factor(cur);
export const rnd = (cur, n) => major(cur, minor(cur, n));
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const pad = (n) => String(n).padStart(2, '0');
export const isDate = (s) => typeof s === 'string' && DATE_RE.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
export const localDate = (tz, now = Date.now()) => { const d = new Date(now + tz * 60000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
export const monthOf = (iso) => iso.slice(0, 7);
const lastDayOfMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const fmtNum = (n) => { const neg = n < 0; const [i, f] = Math.abs(n).toFixed(2).split('.'); const s = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (f === '00' ? '' : '.' + f); return (neg ? '−' : '') + s; };
export const fmtMoney = (cur, n) => (cur === 'USD' ? '$' + fmtNum(n) : cur === 'EUR' ? '€' + fmtNum(n) : cur === 'RUB' ? fmtNum(n) + ' ₽' : fmtNum(n) + ' so‘m');

/* ---------- boshlang'ich hujjat ---------- */
export const DEFAULT_CARDS = ['income', 'expense', 'profit', 'owedToMe', 'iOwe', 'upcoming', 'projects', 'tasks'];
export const defaultSettings = () => ({
  lang: 'uz', theme: 'auto', currency: 'UZS', tz: 300, suggest: true,
  notif: { on: true, debts: true, overdue: true, deadlines: true, tasks: true, recurring: true, time: '09:00', every: 'daily', quiet: { on: false, from: '22:00', to: '07:00' } },
  cards: [...DEFAULT_CARDS], hiddenCards: [],
});
const SEED_CATS = [
  ['income', 'Loyiha to‘lovi', '💼'], ['income', 'Xizmat', '🛠'], ['income', 'Obuna', '🔁'], ['income', 'Boshqa daromad', '✨'],
  ['expense', 'Hosting va domen', '🌐'], ['expense', 'Reklama', '📣'], ['expense', 'Ish haqi', '👥'], ['expense', 'Ofis va ijara', '🏢'], ['expense', 'Internet va aloqa', '📶'],
  ['expense', 'Transport', '🚕'], ['expense', 'Oziq-ovqat', '🍽'], ['expense', 'Soliq', '🧾'], ['expense', 'Asbob-uskuna', '🖥'], ['expense', 'Boshqa xarajat', '📦'],
];
export function blank(uid) {
  return {
    v: 1, rev: 0, uid: String(uid), createdAt: Date.now(), settings: defaultSettings(),
    accounts: [], categories: SEED_CATS.map(([kind, name, icon]) => ({ id: newId(), name, kind, icon, hidden: false })),
    clients: [], projects: [], tx: [], debts: [], tasks: [], recurring: [], history: [], notified: {}, legacy: null,
  };
}
export function normalize(doc) { // eski/yarim hujjatlarni to'ldiradi
  const b = blank(doc.uid);
  const out = { ...b, ...doc, settings: { ...b.settings, ...(doc.settings || {}), notif: { ...b.settings.notif, ...((doc.settings || {}).notif || {}), quiet: { ...b.settings.notif.quiet, ...(((doc.settings || {}).notif || {}).quiet || {}) } } } };
  for (const k of ['accounts', 'categories', 'clients', 'projects', 'tx', 'debts', 'tasks', 'recurring', 'history']) out[k] = Array.isArray(doc[k]) ? doc[k] : b[k];
  out.notified = doc.notified || {};
  return out;
}

const tzOf = (doc) => doc.settings.tz ?? 300;
export const today = (doc, now) => localDate(tzOf(doc), now);
const find = (arr, id) => arr.find((x) => x.id === id);
const live = (doc) => doc.tx.filter((t) => t.status !== 'cancelled');

/* ---------- tarix (faoliyat jurnali) ---------- */
function log(doc, entity, eid, action, text) {
  doc.history.push({ id: newId(), ts: Date.now(), e: entity, eid, a: action, t: String(text).slice(0, 240) });
  if (doc.history.length > 4000) doc.history.splice(0, doc.history.length - 4000);
}

/* ---------- hisoblar va balans ---------- */
export function effects(t) { // [[account_id, minor-delta]]
  if (t.status === 'cancelled') return [];
  const a = t.account_id;
  if (t.type === 'income') return [[a, +minor(t.currency, t.amount)]];
  if (t.type === 'expense') return [[a, -minor(t.currency, t.amount)]];
  return [[a, -minor(t.currency, t.amount) - minor(t.currency, t.fee || 0)], [t.to_account_id, +minor(t.to_currency || t.currency, t.to_amount ?? t.amount)]];
}
export function balances(doc) {
  const m = {};
  for (const a of doc.accounts) m[a.id] = minor(a.currency, a.opening || 0);
  for (const t of doc.tx) for (const [id, d] of effects(t)) if (id in m) m[id] += d;
  const out = {};
  for (const a of doc.accounts) out[a.id] = major(a.currency, m[a.id]);
  return out;
}
export function addAccount(doc, b) {
  const name = str(b.name, 40); if (!name) fail('err.name');
  const currency = CURRENCIES.includes(b.currency) ? b.currency : doc.settings.currency;
  if (doc.accounts.some((a) => !a.archived && a.name.toLowerCase() === name.toLowerCase())) fail('err.dupAccount');
  const opening = b.opening === undefined || b.opening === '' || b.opening === null ? 0 : Number(b.opening);
  if (!Number.isFinite(opening) || Math.abs(opening) > 1e13) fail('err.amount');
  const a = { id: newId(), name, currency, icon: str(b.icon, 4) || (currency === 'UZS' ? '💵' : '💲'), opening: rnd(currency, opening), archived: false, createdAt: Date.now() };
  doc.accounts.push(a); log(doc, 'account', a.id, 'create', `Hisob yaratildi: ${name}`); return a;
}
export function editAccount(doc, id, b) {
  const a = find(doc.accounts, id); if (!a) fail('err.notFound');
  if ('name' in b) { const n = str(b.name, 40); if (!n) fail('err.name'); a.name = n; }
  if ('icon' in b && b.icon) a.icon = str(b.icon, 4);
  if ('opening' in b) { const o = Number(b.opening); if (!Number.isFinite(o) || Math.abs(o) > 1e13) fail('err.amount'); a.opening = rnd(a.currency, o); }
  if ('archived' in b) { if (b.archived && doc.accounts.filter((x) => !x.archived && x.id !== id).length === 0) fail('err.lastAccount'); a.archived = !!b.archived; }
  log(doc, 'account', id, 'edit', `Hisob o‘zgartirildi: ${a.name}`); return a;
}

/* ---------- davrlar ---------- */
export function period(doc, key, from, to, now) {
  const tz = tzOf(doc), t = today(doc, now), [y, m, d] = t.split('-').map(Number);
  let f, e;
  switch (key) {
    case 'today': f = e = t; break;
    case 'week': { const wd = (new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7; f = addDays(t, -wd); e = addDays(f, 6); break; }
    case 'last_month': { const ld = new Date(Date.UTC(y, m - 2, 1)); f = `${ld.getUTCFullYear()}-${pad(ld.getUTCMonth() + 1)}-01`; e = `${ld.getUTCFullYear()}-${pad(ld.getUTCMonth() + 1)}-${pad(lastDayOfMonth(ld.getUTCFullYear(), ld.getUTCMonth() + 1))}`; break; }
    case 'year': f = `${y}-01-01`; e = `${y}-12-31`; break;
    case 'all': f = '0000-01-01'; e = '9999-12-31'; break;
    case 'custom': if (!isDate(from) || !isDate(to) || from > to) fail('err.period'); f = from; e = to; break;
    default: key = 'month'; f = `${y}-${pad(m)}-01`; e = `${y}-${pad(m)}-${pad(lastDayOfMonth(y, m))}`;
  }
  void tz; void d;
  return { key, from: f, to: e };
}
const inP = (t, p) => t.date >= p.from && t.date <= p.to;

/* ---------- foyda/zarar (faqat haqiqiy daromad va xarajat) ---------- */
// Ko'chirmalar va qarz harakatlari (kind=debt/debt_pay) foydaga kirmaydi, lekin pul qoldig'iga ta'sir qiladi.
const isIncomeKind = (t) => t.type === 'income' && (t.kind === 'sale' || t.kind === 'advance');
const isExpenseKind = (t) => t.type === 'expense' && t.kind === 'exp';
const isIncomeRefund = (t) => t.type === 'expense' && t.kind === 'refund'; // mijozga pul qaytardim -> daromaddan ayriladi
const isExpenseRefund = (t) => t.type === 'income' && t.kind === 'refund'; // menga qaytarishdi -> xarajatdan ayriladi
export function plTotals(txs) {
  const m = {};
  const row = (c) => (m[c] ||= { income: 0, expense: 0 });
  for (const t of txs) {
    if (t.status === 'cancelled') continue;
    const v = minor(t.currency, t.amount);
    if (isIncomeKind(t)) row(t.currency).income += v; else if (isIncomeRefund(t)) row(t.currency).income -= v;
    else if (isExpenseKind(t)) row(t.currency).expense += v; else if (isExpenseRefund(t)) row(t.currency).expense -= v;
  }
  const out = {};
  for (const [c, r] of Object.entries(m)) out[c] = { income: major(c, r.income), expense: major(c, r.expense), profit: major(c, r.income - r.expense) };
  return out;
}

/* ---------- operatsiyalar ---------- */
function cleanTx(doc, b, existing) {
  const type = b.type; if (!TX_TYPES.includes(type)) fail('err.type');
  const kind = KINDS[type].includes(b.kind) ? b.kind : KINDS[type][0];
  const acc = find(doc.accounts, b.account_id); if (!acc || (acc.archived && !existing)) fail('err.account');
  const amount = Number(b.amount); if (!Number.isFinite(amount) || amount <= 0 || amount > 1e13) fail('err.amount');
  const date = b.date ? String(b.date) : today(doc); if (!isDate(date)) fail('err.date');
  const t = { type, kind, amount: rnd(acc.currency, amount), currency: acc.currency, account_id: acc.id, date, note: str(b.note, 200) };
  if (type === 'transfer') {
    const to = find(doc.accounts, b.to_account_id); if (!to || (to.archived && !existing)) fail('err.account2');
    if (to.id === acc.id) fail('err.sameAccount');
    t.to_account_id = to.id; t.to_currency = to.currency;
    if (to.currency === acc.currency) t.to_amount = t.amount;
    else { const ta = Number(b.to_amount); if (!Number.isFinite(ta) || ta <= 0 || ta > 1e13) fail('err.toAmount', { cur: to.currency }); t.to_amount = rnd(to.currency, ta); }
    const fee = b.fee === undefined || b.fee === '' || b.fee === null ? 0 : Number(b.fee);
    if (!Number.isFinite(fee) || fee < 0 || fee > t.amount) fail('err.fee'); t.fee = rnd(acc.currency, fee);
    return t;
  }
  if (b.category_id) { const c = find(doc.categories, b.category_id); if (!c) fail('err.category'); t.category_id = c.id; }
  if (b.project_id) {
    const p = find(doc.projects, b.project_id); if (!p) fail('err.project');
    if (p.currency !== acc.currency) fail('err.projCur', { cur: p.currency });
    t.project_id = p.id; if (!b.client_id && p.client_id) t.client_id = p.client_id;
  }
  if (b.client_id) { if (!find(doc.clients, b.client_id)) fail('err.client'); t.client_id = b.client_id; }
  if (b.debt_id) { const d = find(doc.debts, b.debt_id); if (!d) fail('err.debt'); t.debt_id = d.id; }
  return t;
}
export function addTx(doc, b) {
  if (b.req) { const dup = doc.tx.find((x) => x.req === b.req); if (dup) return { tx: dup, duplicate: true }; } // ikki marta bosishdan himoya
  const t = { id: newId(), ...cleanTx(doc, b), status: 'done', req: b.req ? String(b.req).slice(0, 40) : undefined, createdAt: Date.now(), updatedAt: Date.now() };
  doc.tx.push(t);
  const bal = balances(doc)[t.account_id];
  log(doc, 'tx', t.id, 'create', `${txTitle(doc, t)}: ${fmtMoney(t.currency, t.amount)}`);
  if (t.project_id) log(doc, 'project', t.project_id, 'tx', `${txTitle(doc, t)}: ${fmtMoney(t.currency, t.amount)}`);
  return { tx: t, balance: bal, warnLow: t.type !== 'income' && bal < 0 };
}
export function editTx(doc, id, b) {
  const old = find(doc.tx, id); if (!old) fail('err.notFound');
  if (old.status === 'cancelled') fail('err.cancelledEdit');
  if (old.debt_id) fail('err.debtTxEdit');
  const n = cleanTx(doc, { ...old, ...b, type: old.type, kind: b.kind ?? old.kind }, old);
  const diffs = [];
  for (const k of ['amount', 'account_id', 'category_id', 'project_id', 'client_id', 'date', 'note', 'to_amount', 'fee']) if (String(old[k] ?? '') !== String(n[k] ?? '')) diffs.push(`${k}: ${old[k] ?? '—'} → ${n[k] ?? '—'}`);
  for (const k of ['category_id', 'project_id', 'client_id']) if (!(k in n)) delete old[k];
  Object.assign(old, n, { updatedAt: Date.now() });
  log(doc, 'tx', id, 'edit', diffs.length ? 'O‘zgartirildi: ' + diffs.join('; ') : 'Saqlandi (o‘zgarishsiz)');
  return old;
}
export function cancelTx(doc, id, reason) {
  const t = find(doc.tx, id); if (!t) fail('err.notFound');
  if (t.status === 'cancelled') fail('err.already');
  t.status = 'cancelled'; t.cancelledAt = Date.now(); t.updatedAt = Date.now(); if (reason) t.cancelReason = str(reason, 120);
  log(doc, 'tx', id, 'cancel', `Bekor qilindi: ${fmtMoney(t.currency, t.amount)}`);
  if (t.project_id) log(doc, 'project', t.project_id, 'tx', `Operatsiya bekor qilindi: ${fmtMoney(t.currency, t.amount)}`);
  return t;
}
export function txTitle(doc, t) {
  if (t.type === 'transfer') return 'Hisoblar orasida o‘tkazma';
  const c = t.category_id && find(doc.categories, t.category_id);
  const k = t.kind;
  if (k === 'advance') return 'Avans';
  if (k === 'refund') return t.type === 'income' ? 'Qaytarilgan pul' : 'Mijozga qaytarilgan pul';
  if (k === 'debt') return t.type === 'income' ? 'Qarz olindi' : 'Qarz berildi';
  if (k === 'debt_pay') return t.type === 'income' ? 'Qarz qaytarildi (menga)' : 'Qarz to‘landi';
  return c ? c.name : t.type === 'income' ? 'Daromad' : 'Xarajat';
}
export function txView(doc, t) {
  const a = find(doc.accounts, t.account_id), a2 = t.to_account_id && find(doc.accounts, t.to_account_id);
  const c = t.category_id && find(doc.categories, t.category_id), p = t.project_id && find(doc.projects, t.project_id), cl = t.client_id && find(doc.clients, t.client_id), d = t.debt_id && find(doc.debts, t.debt_id);
  return { ...t, title: txTitle(doc, t), account: a ? a.name : '—', to_account: a2 ? a2.name : undefined, category: c ? c.name : undefined, category_icon: c ? c.icon : undefined, project: p ? p.name : undefined, client: cl ? cl.name : undefined, debt: d ? d.person : undefined };
}
export function listTx(doc, q = {}) {
  const per = q.period ? period(doc, q.period, q.from, q.to) : null;
  const text = str(q.q, 60).toLowerCase();
  let rows = doc.tx.filter((t) => {
    if (per && !inP(t, per)) return false;
    if (q.type && t.type !== q.type) return false;
    if (q.kind === 'pl') { if (!(isIncomeKind(t) || isExpenseKind(t) || isIncomeRefund(t) || isExpenseRefund(t))) return false; } else if (q.kind && t.kind !== q.kind) return false;
    if (q.status === 'cancelled' ? t.status !== 'cancelled' : q.status === 'all' ? false : t.status === 'cancelled') return false;
    if (q.account_id && t.account_id !== q.account_id && t.to_account_id !== q.account_id) return false;
    if (q.category_id && t.category_id !== q.category_id) return false;
    if (q.project_id && t.project_id !== q.project_id) return false;
    if (q.client_id && t.client_id !== q.client_id) return false;
    if (q.debt_id && t.debt_id !== q.debt_id) return false;
    if (q.min && t.amount < Number(q.min)) return false;
    if (q.max && t.amount > Number(q.max)) return false;
    if (text) { const v = txView(doc, t); if (!`${v.title} ${v.note} ${v.account} ${v.category || ''} ${v.project || ''} ${v.client || ''} ${v.debt || ''} ${t.amount} ${t.date}`.toLowerCase().includes(text)) return false; }
    return true;
  });
  rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
  const total = rows.length, limit = Math.min(100, Math.max(1, Number(q.limit) || 30)), offset = Math.max(0, Number(q.offset) || 0);
  const sums = plTotals(rows);
  rows = rows.slice(offset, offset + limit);
  return { total, items: rows.map((t) => txView(doc, t)), more: offset + limit < total, sums, period: per };
}

/* ---------- qarzlar ---------- */
export function debtPaid(doc, d) { return rnd(d.currency, (live(doc).filter((t) => t.debt_id === d.id && t.kind === 'debt_pay').reduce((s, t) => s + minor(d.currency, t.amount), 0) + minor(d.currency, d.prior || 0)) / factor(d.currency)); }
export function debtView(doc, d) {
  const paid = debtPaid(doc, d), left = rnd(d.currency, Math.max(0, d.amount - paid)), t = today(doc);
  const status = d.status === 'cancelled' ? 'cancelled' : left === 0 ? 'closed' : d.due && d.due < t ? 'overdue' : 'open';
  const cl = d.client_id && find(doc.clients, d.client_id);
  return { ...d, paid, left, status, client: cl ? cl.name : undefined, days: d.due ? daysBetween(t, d.due) : null };
}
export function addDebt(doc, b) {
  const dir = b.dir === 'owed_to_me' ? 'owed_to_me' : b.dir === 'i_owe' ? 'i_owe' : fail('err.dir');
  const person = str(b.person, 80); if (!person) fail('err.person');
  const amount = Number(b.amount); if (!Number.isFinite(amount) || amount <= 0 || amount > 1e13) fail('err.amount');
  let currency = CURRENCIES.includes(b.currency) ? b.currency : doc.settings.currency, acc = null;
  if (b.account_id) { acc = find(doc.accounts, b.account_id); if (!acc || acc.archived) fail('err.account'); currency = acc.currency; }
  if (b.due && !isDate(b.due)) fail('err.date');
  if (b.client_id && !find(doc.clients, b.client_id)) fail('err.client');
  const d = { id: newId(), dir, person, client_id: b.client_id || undefined, amount: rnd(currency, amount), currency, due: b.due || '', note: str(b.note, 200), account_id: acc ? acc.id : undefined, status: 'open', createdAt: Date.now() };
  doc.debts.push(d); log(doc, 'debt', d.id, 'create', `${dir === 'owed_to_me' ? 'Menga qarz' : 'Men qarzdorman'}: ${person} — ${fmtMoney(currency, d.amount)}`);
  if (acc) { // pul harakati: men qarz oldim -> kirim, men qarz berdim -> chiqim
    addTx(doc, { type: dir === 'i_owe' ? 'income' : 'expense', kind: 'debt', amount: d.amount, account_id: acc.id, debt_id: d.id, date: b.date || today(doc), note: `Qarz: ${person}`, req: b.req ? b.req + ':d' : undefined, client_id: d.client_id });
  }
  return d;
}
export function payDebt(doc, id, b) {
  const d = find(doc.debts, id); if (!d) fail('err.notFound'); if (d.status === 'cancelled') fail('err.cancelledEdit');
  const v = debtView(doc, d); if (v.left === 0) fail('err.debtClosed');
  const amount = Number(b.amount); if (!Number.isFinite(amount) || amount <= 0) fail('err.amount');
  if (rnd(d.currency, amount) > v.left) fail('err.debtOver', { left: fmtMoney(d.currency, v.left) });
  const acc = find(doc.accounts, b.account_id); if (!acc || acc.archived) fail('err.account'); if (acc.currency !== d.currency) fail('err.debtCur', { cur: d.currency });
  return addTx(doc, { type: d.dir === 'i_owe' ? 'expense' : 'income', kind: 'debt_pay', amount, account_id: acc.id, debt_id: d.id, date: b.date, note: str(b.note, 200) || `Qarz: ${d.person}`, req: b.req, client_id: d.client_id });
}
export function cancelDebt(doc, id) {
  const d = find(doc.debts, id); if (!d) fail('err.notFound'); if (d.status === 'cancelled') fail('err.already');
  d.status = 'cancelled'; for (const t of doc.tx) if (t.debt_id === id && t.status !== 'cancelled') { t.status = 'cancelled'; t.cancelledAt = Date.now(); }
  log(doc, 'debt', id, 'cancel', `Qarz bekor qilindi: ${d.person}`); return d;
}
export function debtsSummary(doc) {
  const owedToMe = {}, iOwe = {};
  for (const d of doc.debts) { const v = debtView(doc, d); if (v.status === 'cancelled' || v.left === 0) continue; const m = d.dir === 'owed_to_me' ? owedToMe : iOwe; m[d.currency] = (m[d.currency] || 0) + minor(d.currency, v.left); }
  const fin = (m) => Object.fromEntries(Object.entries(m).map(([c, v]) => [c, major(c, v)]));
  return { owedToMe: fin(owedToMe), iOwe: fin(iOwe) };
}

/* ---------- mijozlar ---------- */
export function addClient(doc, b) {
  const name = str(b.name, 80); if (!name) fail('err.name');
  if (doc.clients.some((c) => c.name.toLowerCase() === name.toLowerCase())) fail('err.dupClient');
  const c = { id: newId(), name, phone: str(b.phone, 30), note: str(b.note, 300), status: 'active', createdAt: Date.now(), updatedAt: Date.now() };
  doc.clients.push(c); log(doc, 'client', c.id, 'create', `Mijoz qo‘shildi: ${name}`); return c;
}
export function editClient(doc, id, b) {
  const c = find(doc.clients, id); if (!c) fail('err.notFound');
  if ('name' in b) { const n = str(b.name, 80); if (!n) fail('err.name'); if (doc.clients.some((x) => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) fail('err.dupClient'); c.name = n; }
  if ('phone' in b) c.phone = str(b.phone, 30); if ('note' in b) c.note = str(b.note, 300);
  if ('status' in b) c.status = b.status === 'archived' ? 'archived' : 'active';
  c.updatedAt = Date.now(); log(doc, 'client', id, 'edit', `Mijoz o‘zgartirildi: ${c.name}`); return c;
}
export function deleteClient(doc, id) {
  const c = find(doc.clients, id); if (!c) fail('err.notFound');
  if (doc.projects.some((p) => p.client_id === id) || doc.tx.some((t) => t.client_id === id) || doc.debts.some((d) => d.client_id === id)) fail('err.clientUsed');
  doc.clients.splice(doc.clients.indexOf(c), 1); log(doc, 'client', id, 'delete', `Mijoz o‘chirildi: ${c.name}`);
}

/* ---------- loyihalar ---------- */
export function projectFinance(doc, p) {
  const txs = live(doc).filter((t) => t.project_id === p.id);
  const cur = p.currency; let rec = minor(cur, p.prior || 0), exp = 0, refunds = 0, expRef = 0; // prior: Impro Notes'dan import qilingan, hisoblarga tegmaydigan avval olingan summa
  for (const t of txs) { const v = minor(cur, t.amount); if (isIncomeKind(t)) rec += v; else if (isIncomeRefund(t)) refunds += v; else if (isExpenseKind(t)) exp += v; else if (isExpenseRefund(t)) expRef += v; }
  const received = major(cur, rec - refunds), expenses = major(cur, exp - expRef), price = p.price || 0;
  const cancelled = p.status === 'cancelled';
  return {
    price, received, expenses, remaining: cancelled ? 0 : rnd(cur, Math.max(0, price - received)), overpaid: received > price ? rnd(cur, received - price) : 0,
    realizedProfit: rnd(cur, received - expenses), expectedProfit: rnd(cur, price - expenses), // doimo alohida: kutilgan foyda ≠ haqiqiy foyda
    paidPct: price > 0 ? Math.min(100, Math.round((Math.max(0, received) / price) * 100)) : 0,
  };
}
export function projectView(doc, p) {
  const cl = p.client_id && find(doc.clients, p.client_id), t = today(doc);
  const tasks = doc.tasks.filter((x) => x.project_id === p.id);
  return { ...p, client: cl ? cl.name : undefined, fin: projectFinance(doc, p), tasksOpen: tasks.filter((x) => !x.done).length, tasksTotal: tasks.length, daysLeft: p.deadline ? daysBetween(t, p.deadline) : null };
}
export function addProject(doc, b) {
  const name = str(b.name, 120); if (!name) fail('err.name');
  const price = Number(b.price); if (!Number.isFinite(price) || price < 0 || price > 1e13) fail('err.price');
  const currency = CURRENCIES.includes(b.currency) ? b.currency : doc.settings.currency;
  if (b.client_id && !find(doc.clients, b.client_id)) fail('err.client');
  if (b.deadline && !isDate(b.deadline)) fail('err.date');
  const p = { id: newId(), name, client_id: b.client_id || undefined, price: rnd(currency, price), currency, status: PROJECT_STATUS.includes(b.status) ? b.status : 'active', deadline: b.deadline || '', description: str(b.description, 1000), category: str(b.category, 40), docs: [], createdAt: Date.now(), updatedAt: Date.now() };
  doc.projects.push(p); log(doc, 'project', p.id, 'create', `Loyiha yaratildi: ${name} (${fmtMoney(currency, p.price)})`);
  const advance = Number(b.advance);
  let adv = null;
  if (advance > 0) {
    const acc = find(doc.accounts, b.account_id) || doc.accounts.find((a) => !a.archived && a.currency === currency);
    if (!acc || acc.currency !== currency) fail('err.advAccount');
    adv = addTx(doc, { type: 'income', kind: 'advance', amount: advance, account_id: acc.id, project_id: p.id, client_id: p.client_id, note: `Avans: ${name}`, req: b.req ? b.req + ':adv' : undefined });
  }
  return { project: p, advance: adv };
}
export function editProject(doc, id, b) {
  const p = find(doc.projects, id); if (!p) fail('err.notFound');
  const ch = [];
  if ('name' in b) { const n = str(b.name, 120); if (!n) fail('err.name'); if (n !== p.name) ch.push('nom'); p.name = n; }
  if ('price' in b) { const v = Number(b.price); if (!Number.isFinite(v) || v < 0 || v > 1e13) fail('err.price'); if (rnd(p.currency, v) !== p.price) ch.push(`narx ${p.price}→${v}`); p.price = rnd(p.currency, v); }
  if ('client_id' in b) { if (b.client_id && !find(doc.clients, b.client_id)) fail('err.client'); p.client_id = b.client_id || undefined; ch.push('mijoz'); }
  if ('status' in b) { if (!PROJECT_STATUS.includes(b.status)) fail('err.status'); if (b.status !== p.status) ch.push(`holat ${p.status}→${b.status}`); p.status = b.status; }
  if ('deadline' in b) { if (b.deadline && !isDate(b.deadline)) fail('err.date'); p.deadline = b.deadline || ''; ch.push('muddat'); }
  if ('description' in b) p.description = str(b.description, 1000); if ('category' in b) p.category = str(b.category, 40);
  if ('docs' in b && Array.isArray(b.docs)) p.docs = b.docs.slice(0, 20).map((d) => ({ title: str(d.title, 60), url: str(d.url, 300) })).filter((d) => d.title && /^https?:\/\//i.test(d.url));
  p.updatedAt = Date.now(); log(doc, 'project', id, 'edit', `Loyiha o‘zgartirildi${ch.length ? ': ' + ch.join(', ') : ''}`); return p;
}
export function deleteProject(doc, id) {
  const p = find(doc.projects, id); if (!p) fail('err.notFound');
  if (doc.tx.some((t) => t.project_id === id)) fail('err.projectUsed');
  doc.projects.splice(doc.projects.indexOf(p), 1); doc.tasks = doc.tasks.filter((t) => t.project_id !== id); log(doc, 'project', id, 'delete', `Loyiha o‘chirildi: ${p.name}`);
}
export function projectProfile(doc, id) {
  const p = find(doc.projects, id); if (!p) fail('err.notFound');
  const v = projectView(doc, p), txs = doc.tx.filter((t) => t.project_id === id).sort((a, b) => (a.date < b.date ? 1 : -1)).map((t) => txView(doc, t));
  return { project: v, payments: txs.filter((t) => t.type === 'income'), expenses: txs.filter((t) => t.type === 'expense'), tasks: doc.tasks.filter((t) => t.project_id === id), history: doc.history.filter((h) => h.e === 'project' && h.eid === id).slice(-60).reverse(), clientObj: p.client_id ? find(doc.clients, p.client_id) : null };
}

/* ---------- mijoz profili ---------- */
export function clientStats(doc, c) {
  const projs = doc.projects.filter((p) => p.client_id === c.id);
  const paid = {}, owed = {};
  for (const p of projs) { const f = projectFinance(doc, p); paid[p.currency] = (paid[p.currency] || 0) + minor(p.currency, f.received); if (p.status !== 'cancelled') owed[p.currency] = (owed[p.currency] || 0) + minor(p.currency, f.remaining); }
  for (const t of live(doc)) if (t.client_id === c.id && !t.project_id && isIncomeKind(t)) paid[t.currency] = (paid[t.currency] || 0) + minor(t.currency, t.amount);
  for (const d of doc.debts) if (d.client_id === c.id && d.dir === 'owed_to_me') { const v = debtView(doc, d); if (v.status !== 'cancelled') owed[d.currency] = (owed[d.currency] || 0) + minor(d.currency, v.left); }
  const fin = (m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v !== 0).map(([k, v]) => [k, major(k, v)]));
  const last = Math.max(c.updatedAt || 0, ...projs.map((p) => p.updatedAt || 0), ...doc.tx.filter((t) => t.client_id === c.id).map((t) => t.createdAt || 0));
  return { orders: projs.length, active: projs.filter((p) => p.status === 'active' || p.status === 'pending').length, completed: projs.filter((p) => p.status === 'done').length, paid: fin(paid), owed: fin(owed), last };
}
export const clientView = (doc, c) => ({ ...c, stats: clientStats(doc, c) });
export function clientProfile(doc, id) {
  const c = find(doc.clients, id); if (!c) fail('err.notFound');
  return { client: clientView(doc, c), projects: doc.projects.filter((p) => p.client_id === id).map((p) => projectView(doc, p)), payments: doc.tx.filter((t) => t.client_id === id && t.status !== 'cancelled').sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30).map((t) => txView(doc, t)), debts: doc.debts.filter((d) => d.client_id === id).map((d) => debtView(doc, d)), history: doc.history.filter((h) => h.e === 'client' && h.eid === id).slice(-20).reverse() };
}

/* ---------- vazifalar ---------- */
export function addTask(doc, b) {
  const title = str(b.title, 140); if (!title) fail('err.title');
  if (b.due && !isDate(b.due)) fail('err.date'); if (b.project_id && !find(doc.projects, b.project_id)) fail('err.project');
  const t = { id: newId(), title, due: b.due || '', project_id: b.project_id || undefined, done: false, createdAt: Date.now() };
  doc.tasks.push(t); log(doc, 'task', t.id, 'create', `Vazifa: ${title}`); if (t.project_id) log(doc, 'project', t.project_id, 'task', `Vazifa qo‘shildi: ${title}`); return t;
}
export function editTask(doc, id, b) {
  const t = find(doc.tasks, id); if (!t) fail('err.notFound');
  if ('title' in b) { const n = str(b.title, 140); if (!n) fail('err.title'); t.title = n; }
  if ('due' in b) { if (b.due && !isDate(b.due)) fail('err.date'); t.due = b.due || ''; }
  if ('done' in b) { t.done = !!b.done; t.doneAt = t.done ? Date.now() : undefined; log(doc, 'task', id, t.done ? 'done' : 'reopen', `${t.done ? 'Bajarildi' : 'Qayta ochildi'}: ${t.title}`); if (t.project_id) log(doc, 'project', t.project_id, 'task', `${t.done ? 'Bajarildi' : 'Qayta ochildi'}: ${t.title}`); }
  return t;
}
export function deleteTask(doc, id) { const i = doc.tasks.findIndex((t) => t.id === id); if (i < 0) fail('err.notFound'); const [t] = doc.tasks.splice(i, 1); log(doc, 'task', id, 'delete', `Vazifa o‘chirildi: ${t.title}`); }

/* ---------- kategoriyalar ---------- */
export function addCategory(doc, b) {
  const name = str(b.name, 40), kind = b.kind === 'income' ? 'income' : 'expense'; if (!name) fail('err.name');
  if (doc.categories.some((c) => c.kind === kind && c.name.toLowerCase() === name.toLowerCase())) fail('err.dupCategory');
  const c = { id: newId(), name, kind, icon: str(b.icon, 4) || '🏷', hidden: false }; doc.categories.push(c); return c;
}
export function editCategory(doc, id, b) {
  const c = find(doc.categories, id); if (!c) fail('err.notFound');
  if ('name' in b) { const n = str(b.name, 40); if (!n) fail('err.name'); c.name = n; } if ('icon' in b && b.icon) c.icon = str(b.icon, 4); if ('hidden' in b) c.hidden = !!b.hidden; return c;
}

/* ---------- takroriy xarajatlar (avtomatik saqlanmaydi — faqat eslatma va bir bosishda tasdiqlash) ---------- */
export function addRecurring(doc, b) {
  const title = str(b.title, 60); if (!title) fail('err.title');
  const acc = find(doc.accounts, b.account_id); if (!acc) fail('err.account');
  const amount = Number(b.amount); if (!Number.isFinite(amount) || amount <= 0) fail('err.amount');
  const day = Math.min(28, Math.max(1, Math.round(Number(b.day) || 1)));
  const r = { id: newId(), title, amount: rnd(acc.currency, amount), currency: acc.currency, account_id: acc.id, category_id: b.category_id || undefined, day, active: true, lastYm: '' };
  doc.recurring.push(r); return r;
}
export function editRecurring(doc, id, b) { const r = find(doc.recurring, id); if (!r) fail('err.notFound'); if ('active' in b) r.active = !!b.active; return r; }
export function deleteRecurring(doc, id) { const i = doc.recurring.findIndex((r) => r.id === id); if (i < 0) fail('err.notFound'); doc.recurring.splice(i, 1); }
export function dueRecurring(doc, now) {
  const t = today(doc, now), ym = monthOf(t), out = [];
  for (const r of doc.recurring) {
    if (!r.active) continue;
    const date = `${ym}-${pad(r.day)}`;
    if (r.lastYm !== ym) out.push({ ...r, date, days: daysBetween(t, date) });
  }
  return out.sort((a, b) => a.days - b.days);
}
export function payRecurring(doc, id, b = {}) {
  const r = find(doc.recurring, id); if (!r) fail('err.notFound');
  const ym = monthOf(today(doc)); if (r.lastYm === ym) fail('err.already');
  const res = addTx(doc, { type: 'expense', kind: 'exp', amount: r.amount, account_id: r.account_id, category_id: r.category_id, note: r.title, date: b.date, req: b.req });
  r.lastYm = ym; return res;
}

/* ---------- aqlli tavsiyalar (faqat tavsiya, hech narsa o'zi saqlanmaydi) ---------- */
export function suggest(doc) {
  if (!doc.settings.suggest) return { on: false };
  const done = live(doc).filter((t) => t.type !== 'transfer').sort((a, b) => b.createdAt - a.createdAt);
  const cutoff = Date.now() - 90 * 86400000, freq = (kind, f) => { const m = {}; for (const t of done) if (t.createdAt > cutoff && t.type === kind && t[f]) m[t[f]] = (m[t[f]] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k]) => k); };
  const lastAcc = (type) => (done.find((t) => t.type === type) || {}).account_id;
  const uniq = (xs) => [...new Set(xs)];
  return {
    on: true, accountIncome: lastAcc('income'), accountExpense: lastAcc('expense'),
    categoryIncome: freq('income', 'category_id').slice(0, 4), categoryExpense: freq('expense', 'category_id').slice(0, 4),
    projects: uniq(done.map((t) => t.project_id).filter(Boolean)).slice(0, 4), clients: uniq(done.map((t) => t.client_id).filter(Boolean)).slice(0, 4),
    recurring: dueRecurring(doc).filter((r) => r.days <= 3).map((r) => r.id),
  };
}

/* ---------- bosh sahifa ---------- */
export function upcoming(doc, now, horizon = 14) {
  const t = today(doc, now), out = [];
  for (const d of doc.debts) { const v = debtView(doc, d); if (v.status === 'cancelled' || v.left === 0 || !d.due) continue; if (v.days <= horizon) out.push({ type: d.dir === 'i_owe' ? 'pay' : 'receive', kind: 'debt', id: d.id, title: d.person, amount: v.left, currency: d.currency, date: d.due, days: v.days }); }
  for (const r of dueRecurring(doc, now)) if (r.days <= horizon) out.push({ type: 'pay', kind: 'recurring', id: r.id, title: r.title, amount: r.amount, currency: r.currency, date: r.date, days: r.days });
  for (const p of doc.projects) { if (p.status !== 'active' || !p.deadline) continue; const dl = daysBetween(t, p.deadline); if (dl <= horizon) out.push({ type: 'deadline', kind: 'project', id: p.id, title: p.name, date: p.deadline, days: dl }); }
  return out.sort((a, b) => a.days - b.days);
}
export function dashboard(doc, q = {}, now) {
  const per = period(doc, q.period || 'month', q.from, q.to, now), bal = balances(doc);
  const accounts = doc.accounts.filter((a) => !a.archived).map((a) => ({ id: a.id, name: a.name, currency: a.currency, icon: a.icon, balance: bal[a.id] }));
  const total = {}; for (const a of accounts) total[a.currency] = (total[a.currency] || 0) + minor(a.currency, a.balance);
  const totalMoney = Object.fromEntries(Object.entries(total).map(([c, v]) => [c, major(c, v)]));
  const pl = plTotals(doc.tx.filter((t) => inP(t, per)));
  const ds = debtsSummary(doc), recv = { ...ds.owedToMe }, projOwed = {};
  for (const p of doc.projects) if (p.status !== 'cancelled') { const f = projectFinance(doc, p); if (f.remaining > 0) projOwed[p.currency] = (projOwed[p.currency] || 0) + minor(p.currency, f.remaining); }
  for (const [c, v] of Object.entries(projOwed)) recv[c] = rnd(c, (recv[c] || 0) + major(c, v));
  const todayStr = today(doc, now);
  return {
    period: per, accounts, total: totalMoney, pl, owedToMe: recv, owedBreakdown: { debts: ds.owedToMe, projects: Object.fromEntries(Object.entries(projOwed).map(([c, v]) => [c, major(c, v)])) }, iOwe: ds.iOwe,
    upcoming: upcoming(doc, now).slice(0, 8), activeProjects: doc.projects.filter((p) => p.status === 'active').length, pendingTasks: doc.tasks.filter((t) => !t.done).length, overdueTasks: doc.tasks.filter((t) => !t.done && t.due && t.due < todayStr).length,
    recent: live(doc).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt)).slice(0, 6).map((t) => txView(doc, t)), txCount: doc.tx.length,
  };
}

/* ---------- hisobotlar ---------- */
export function report(doc, q = {}, now) {
  const per = period(doc, q.period || 'month', q.from, q.to, now), txs = doc.tx.filter((t) => inP(t, per) && t.status !== 'cancelled');
  const pl = plTotals(txs), byCat = {}, byProj = {};
  for (const t of txs) {
    if (isExpenseKind(t)) { const k = `${t.currency}|${t.category_id || '-'}`; byCat[k] = (byCat[k] || 0) + minor(t.currency, t.amount); }
    if (t.project_id && (isIncomeKind(t) || isExpenseKind(t))) { const k = `${t.currency}|${t.project_id}`; const r = (byProj[k] ||= { income: 0, expense: 0 }); r[isIncomeKind(t) ? 'income' : 'expense'] += minor(t.currency, t.amount); }
  }
  const categories = Object.entries(byCat).map(([k, v]) => { const [c, id] = k.split('|'); const cat = find(doc.categories, id); return { currency: c, id, name: cat ? cat.name : 'Kategoriyasiz', icon: cat ? cat.icon : '📦', amount: major(c, v) }; }).sort((a, b) => b.amount - a.amount);
  const projects = Object.entries(byProj).map(([k, v]) => { const [c, id] = k.split('|'); const p = find(doc.projects, id); return { currency: c, id, name: p ? p.name : '—', income: major(c, v.income), expense: major(c, v.expense), profit: major(c, v.income - v.expense) }; }).sort((a, b) => b.income - a.income);
  // oxirgi 6 oy (taqqoslash uchun)
  const t = today(doc, now), [y, m] = t.split('-').map(Number), months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(Date.UTC(y, m - 1 - i, 1)), ym = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; months.push({ ym, ...plTotals(doc.tx.filter((x) => monthOf(x.date) === ym)) }); }
  const series = {}; for (const mo of months) for (const c of Object.keys(mo)) if (c !== 'ym') series[c] = true;
  return { period: per, pl, categories, projects, months: months.map((mo) => ({ ym: mo.ym, pl: Object.fromEntries(Object.keys(series).map((c) => [c, mo[c] || { income: 0, expense: 0, profit: 0 }])) })), currencies: Object.keys(series), count: txs.length };
}

/* ---------- qidiruv ---------- */
export function search(doc, qs) {
  const q = str(qs, 60).toLowerCase(); if (q.length < 1) return [];
  const has = (...xs) => xs.join(' ').toLowerCase().includes(q), out = [];
  for (const a of doc.accounts) if (has(a.name, a.currency)) out.push({ type: 'account', id: a.id, title: a.name, sub: a.currency });
  for (const c of doc.clients) if (has(c.name, c.phone, c.note)) out.push({ type: 'client', id: c.id, title: c.name, sub: c.phone || '' });
  for (const p of doc.projects) { const cl = p.client_id && find(doc.clients, p.client_id); if (has(p.name, cl ? cl.name : '', p.description)) out.push({ type: 'project', id: p.id, title: p.name, sub: cl ? cl.name : '' }); }
  for (const d of doc.debts) if (has(d.person, d.note)) { const v = debtView(doc, d); out.push({ type: 'debt', id: d.id, title: d.person, sub: `${d.dir === 'i_owe' ? 'Men to‘lashim kerak' : 'Mendan olinadigan'} · ${fmtMoney(d.currency, v.left)}` }); }
  for (const t of doc.tasks) if (has(t.title)) out.push({ type: 'task', id: t.id, title: t.title, sub: t.due || '' });
  const txs = doc.tx.map((t) => txView(doc, t)).filter((v) => has(v.title, v.note, v.category || '', v.project || '', v.client || '', String(v.amount), v.date)).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 25);
  for (const v of txs) out.push({ type: 'tx', id: v.id, title: v.title, sub: `${v.date} · ${v.account}${v.note ? ' · ' + v.note : ''}`, amount: v.amount, currency: v.currency, txType: v.type, status: v.status });
  return out.slice(0, 80);
}

/* ---------- bootstrap (barcha formalar uchun kerakli ma'lumot) ---------- */
export function bootstrap(doc, now) {
  const bal = balances(doc), t = today(doc, now);
  return {
    today: t, settings: doc.settings,
    accounts: doc.accounts.map((a) => ({ ...a, balance: bal[a.id] })),
    categories: doc.categories, clients: doc.clients.map((c) => ({ id: c.id, name: c.name, phone: c.phone, status: c.status })),
    projects: doc.projects.map((p) => ({ id: p.id, name: p.name, currency: p.currency, status: p.status, client_id: p.client_id })),
    suggest: suggest(doc), legacy: doc.legacy ? { importedAt: doc.legacy.importedAt } : null, newUser: doc.accounts.length === 0,
  };
}
export function updateSettings(doc, b) {
  const s = doc.settings;
  if (['uz', 'ru', 'en'].includes(b.lang)) s.lang = b.lang;
  if (['auto', 'light', 'dark'].includes(b.theme)) s.theme = b.theme;
  if (CURRENCIES.includes(b.currency)) s.currency = b.currency;
  if ('suggest' in b) s.suggest = !!b.suggest;
  if (b.notif && typeof b.notif === 'object') {
    const n = s.notif, x = b.notif;
    for (const k of ['on', 'debts', 'overdue', 'deadlines', 'tasks', 'recurring']) if (k in x) n[k] = !!x[k];
    if (/^\d{2}:\d{2}$/.test(x.time || '')) n.time = x.time; if (['daily', 'once'].includes(x.every)) n.every = x.every;
    if (x.quiet && typeof x.quiet === 'object') { if ('on' in x.quiet) n.quiet.on = !!x.quiet.on; for (const k of ['from', 'to']) if (/^\d{2}:\d{2}$/.test(x.quiet[k] || '')) n.quiet[k] = x.quiet[k]; }
  }
  if (Array.isArray(b.cards)) { const ok = b.cards.filter((c) => DEFAULT_CARDS.includes(c)); s.cards = [...new Set([...ok, ...DEFAULT_CARDS])]; }
  if (Array.isArray(b.hiddenCards)) s.hiddenCards = b.hiddenCards.filter((c) => DEFAULT_CARDS.includes(c));
  return s;
}
