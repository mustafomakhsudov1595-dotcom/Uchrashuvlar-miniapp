import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import { t } from './i18n/index.js';
import { useApp, useSubmit } from './store.jsx';
import { Chips, Field, I, Seg, Sheet, Spinner, money, fmtDate } from './ui.jsx';
import { parseAmounts, norm } from '../worker/nlp.js';
import { rnd, CURRENCIES } from '../worker/model.js';

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
// "500 ming", "1.5 mln", "120 000" — hammasini tushunadi (nlp.js bilan bir xil)
export function amountOf(text) {
  const s = String(text || '').trim(); if (!s) return null;
  if (/^[\d\s.,]+$/.test(s)) { const v = parseFloat(s.replace(/\s/g, '').replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : null; }
  const a = parseAmounts(norm(s)); return a.length ? a[0].value : null;
}
const toNum = (v) => (v === '' || v === undefined || v === null ? undefined : Number(v));

function useDirty(form, initial) {
  const { setDirty } = useApp();
  const init = useRef(JSON.stringify(initial));
  useEffect(() => { setDirty(JSON.stringify(form) !== init.current); }, [form, setDirty]);
}
const useActiveAccounts = () => { const { boot } = useApp(); return boot.accounts.filter((a) => !a.archived); };

/* ---------- tanlagichlar ---------- */
export function AccountSelect({ value, onChange, accounts, allowNone, currency, label }) {
  const list = currency ? accounts.filter((a) => a.currency === currency) : accounts;
  return (
    <Field label={label}>
      <select className="input" value={value || ''} onChange={(e) => onChange(e.target.value)}>
        {allowNone ? <option value="">{t('f.noAccount')}</option> : !value && <option value="">{t('f.chooseAccount')}</option>}
        {list.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.name} — {money(a.currency, a.balance)}</option>)}
      </select>
    </Field>
  );
}
function OptSelect({ label, value, onChange, items, empty }) {
  return <Field label={label}><select className="input" value={value || ''} onChange={(e) => onChange(e.target.value)}><option value="">{empty}</option>{items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>;
}
const DateField = ({ label, value, onChange, optional }) => <Field label={label}><input className="input" type="date" value={value || ''} onChange={(e) => onChange(e.target.value)} aria-label={label} />{optional && <span className="hint">{t('f.optional')}</span>}</Field>;

/* ---------- operatsiya (daromad / xarajat) — qadam-baqadam ---------- */
export function TxSheet({ type: type0, preset = {}, fromNL }) {
  const { boot, closeSheet, requestClose, bump, toast } = useApp();
  const accs = useActiveAccounts(), sg = boot.suggest || {}, [busy, run] = useSubmit();
  const type = type0 === 'income' ? 'income' : 'expense';
  const defAcc = (preset.account_id && accs.find((a) => a.id === preset.account_id)?.id) || (sg.on && (type === 'income' ? sg.accountIncome : sg.accountExpense) && accs.find((a) => a.id === (type === 'income' ? sg.accountIncome : sg.accountExpense))?.id) || (accs.length === 1 ? accs[0].id : '');
  const initial = useMemo(() => ({ amount: preset.amount ? String(preset.amount) : '', account_id: defAcc, category_id: preset.category_id || '', project_id: preset.project_id || '', client_id: preset.client_id || '', date: preset.date || boot.today, note: preset.note || '', kind: preset.kind || (type === 'income' ? 'sale' : 'exp') }), []); // eslint-disable-line
  const [f, setF] = useState(initial);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  useDirty(f, initial);
  const needAcc = accs.length > 1;
  const order = ['amount', 'category', ...(needAcc ? ['account'] : []), 'confirm'];
  const [step, setStep] = useState(preset.amount && (f.account_id || !needAcc) ? 'confirm' : 'amount');
  const [err, setErr] = useState('');
  const req = useRef(uid());
  const acc = accs.find((a) => a.id === f.account_id) || accs[0], cur = acc ? acc.currency : boot.settings.currency;
  const amount = amountOf(f.amount);
  const cats = boot.categories.filter((c) => c.kind === type && !c.hidden), top = (type === 'income' ? sg.categoryIncome : sg.categoryExpense) || [];
  const orderedCats = [...top.map((id) => cats.find((c) => c.id === id)).filter(Boolean), ...cats.filter((c) => !top.includes(c.id))];
  const projects = boot.projects.filter((p) => p.status !== 'cancelled' && (!acc || p.currency === acc.currency));
  const idx = order.indexOf(step);
  const next = () => setStep(order[Math.min(order.length - 1, idx + 1)]);
  const prev = () => setStep(order[Math.max(0, idx - 1)]);
  const onAmountNext = () => { if (!amount) { setErr(t('err.amount')); return; } setErr(''); next(); };
  const proj = boot.projects.find((p) => p.id === f.project_id);
  const after = acc ? rnd(acc.currency, acc.balance + (type === 'income' ? 1 : -1) * (amount || 0)) : null;

  const save = () => run(async () => {
    if (!amount) { setErr(t('err.amount')); return; }
    if (!acc) { setErr(t('err.account')); return; }
    try {
      const r = await api('/tx', { method: 'POST', body: { type, kind: f.kind, amount, account_id: acc.id, category_id: f.category_id || undefined, project_id: f.project_id || undefined, client_id: f.client_id || undefined, date: f.date, note: f.note, req: req.current } });
      toast(t(type === 'income' ? 'ok.income' : 'ok.expense') + (r.warnLow ? ' ' + t('f.balanceLow') : ''));
      closeSheet(); await bump();
    } catch (e) { setErr(e.message); }
  });
  const title = (type === 'income' ? t('qa.income') : t('qa.expense')) + (f.kind === 'advance' ? ` (${t('kind.advance')})` : '');
  const footer = step === 'confirm'
    ? <><button className="btn btn-ghost" onClick={idx > 0 ? prev : requestClose}>{idx > 0 ? t('c.back') : t('c.cancel')}</button><button className="btn btn-accent" onClick={save} disabled={busy}>{busy ? <Spinner /> : <><I.check width={20} height={20} /> {t('c.save')}</>}</button></>
    : step === 'amount' ? <button className="btn btn-accent block" onClick={onAmountNext}>{t('c.next')}</button>
      : <><button className="btn btn-ghost" onClick={prev}>{t('c.back')}</button>{step === 'category' && <button className="btn btn-ghost" onClick={next}>{t('c.skip')}</button>}</>;
  return (
    <Sheet title={title} onClose={requestClose} steps={order.map((_, i) => i <= idx)} footer={footer} tall={step === 'confirm'}>
      {fromNL && step === 'confirm' && <div className="info-box">{t('f.nlCheck')}</div>}
      {step === 'amount' && (
        <div className="amount-wrap">
          <input className="input amount-in" inputMode="decimal" autoFocus placeholder="0" value={f.amount} onChange={(e) => { set('amount', e.target.value); setErr(''); }} onKeyDown={(e) => { if (e.key === 'Enter') onAmountNext(); }} aria-label={t('f.amount')} aria-invalid={!!err} />
          <div className="amount-cur num">{amount ? `= ${money(cur, amount)}` : t('f.amountHint')}</div>
          {err && <div className="error center" role="alert">{err}</div>}
          {acc && needAcc && <div className="center muted" style={{ fontSize: 14 }}>{acc.icon} {acc.name}</div>}
        </div>
      )}
      {step === 'category' && (
        <>
          <p className="muted" style={{ margin: '8px 0 12px' }}>{t('f.pickCategory')} · <b className="num">{money(cur, amount || 0)}</b></p>
          <div className="chips" style={{ flexWrap: 'wrap', overflow: 'visible' }}>
            {orderedCats.map((c) => <button key={c.id} type="button" aria-pressed={f.category_id === c.id} onClick={() => { set('category_id', c.id); next(); }}>{c.icon} {c.name}{top.includes(c.id) ? ' ★' : ''}</button>)}
          </div>
          {top.length > 0 && <p className="hint muted" style={{ marginTop: 10 }}>★ {t('f.frequent')}</p>}
        </>
      )}
      {step === 'account' && (
        <>
          <p className="muted" style={{ margin: '8px 0 12px' }}>{t('f.pickAccount')}</p>
          <ul className="list">{accs.map((a) => (
            <li key={a.id}><button type="button" className="row" onClick={() => { set('account_id', a.id); if (projects.length && f.project_id && boot.projects.find((p) => p.id === f.project_id)?.currency !== a.currency) set('project_id', ''); next(); }}>
              <span className="ico">{a.icon}</span><span className="row-main"><span className="row-name">{a.name}{(type === 'income' ? sg.accountIncome : sg.accountExpense) === a.id ? ' ★' : ''}</span><span className="row-sub">{a.currency}</span></span><span className="amt num">{money(a.currency, a.balance)}</span>
            </button></li>))}</ul>
        </>
      )}
      {step === 'confirm' && (
        <>
          <div className="preview" style={{ marginTop: 8 }}>
            <div className="line"><span>{type === 'income' ? t('kind.income') : t('kind.expense')}</span><b className={`amt ${type}`}>{type === 'income' ? '+' : '−'}{money(cur, amount || 0)}</b></div>
            {acc && <div className="line"><span>{acc.name}</span><span className="num">{money(cur, acc.balance)} → <b>{money(cur, after)}</b></span></div>}
          </div>
          {acc && type === 'expense' && after < 0 && <div className="warn-box" role="alert">{t('f.lowBalance')}</div>}
          {needAcc && <AccountSelect label={t('f.account')} value={f.account_id} onChange={(v) => set('account_id', v)} accounts={accs} />}
          <OptSelect label={t('f.category')} value={f.category_id} onChange={(v) => set('category_id', v)} items={cats.map((c) => [c.id, `${c.icon} ${c.name}`])} empty={t('f.noCategory')} />
          <OptSelect label={t('f.project')} value={f.project_id} onChange={(v) => { set('project_id', v); const p = boot.projects.find((x) => x.id === v); if (p && p.client_id && !f.client_id) set('client_id', p.client_id); }} items={projects.map((p) => [p.id, p.name])} empty={t('f.none')} />
          {proj && acc && proj.currency !== acc.currency && <div className="warn-box">{t('err.projCur', { cur: proj.currency })}</div>}
          <OptSelect label={t('f.client')} value={f.client_id} onChange={(v) => set('client_id', v)} items={boot.clients.filter((c) => c.status !== 'archived').map((c) => [c.id, c.name])} empty={t('f.none')} />
          <DateField label={t('f.date')} value={f.date} onChange={(v) => set('date', v)} />
          <Field label={t('f.note')}><input className="input" value={f.note} maxLength={200} onChange={(e) => set('note', e.target.value)} placeholder={t('f.optional')} /></Field>
          {err && <div className="error mt" role="alert">{err}</div>}
        </>
      )}
    </Sheet>
  );
}

/* ---------- hisoblar orasida o'tkazma ---------- */
export function TransferSheet({ preset = {} }) {
  const { boot, closeSheet, requestClose, bump, toast } = useApp();
  const accs = useActiveAccounts(), [busy, run] = useSubmit(), req = useRef(uid());
  const initial = useMemo(() => ({ from: preset.account_id || accs[0]?.id || '', to: preset.to_account_id || accs.find((a) => a.id !== (preset.account_id || accs[0]?.id))?.id || '', amount: preset.amount ? String(preset.amount) : '', to_amount: '', fee: '', date: boot.today, note: '' }), []); // eslint-disable-line
  const [f, setF] = useState(initial); const set = (k, v) => setF((x) => ({ ...x, [k]: v })); useDirty(f, initial);
  const [err, setErr] = useState(''), from = accs.find((a) => a.id === f.from), to = accs.find((a) => a.id === f.to);
  const amount = amountOf(f.amount), fee = amountOf(f.fee) || 0, cross = from && to && from.currency !== to.currency, toAmount = cross ? amountOf(f.to_amount) : amount;
  const save = () => run(async () => {
    if (!amount) return setErr(t('err.amount')); if (!from || !to) return setErr(t('err.account2')); if (from.id === to.id) return setErr(t('err.sameAccount')); if (cross && !toAmount) return setErr(t('err.toAmount', { cur: to.currency }));
    try { await api('/tx', { method: 'POST', body: { type: 'transfer', amount, to_amount: cross ? toAmount : undefined, fee: fee || undefined, account_id: from.id, to_account_id: to.id, date: f.date, note: f.note, req: req.current } }); toast(t('ok.transfer')); closeSheet(); await bump(); } catch (e) { setErr(e.message); }
  });
  if (accs.length < 2) return <Sheet title={t('qa.transfer')} onClose={requestClose}><div className="info-box">{t('f.needTwo')}</div></Sheet>;
  return (
    <Sheet title={t('qa.transfer')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={save} disabled={busy}>{busy ? <Spinner /> : t('c.save')}</button></>}>
      <AccountSelect label={t('f.fromAccount')} value={f.from} onChange={(v) => set('from', v)} accounts={accs} />
      <AccountSelect label={t('f.toAccount')} value={f.to} onChange={(v) => set('to', v)} accounts={accs.filter((a) => a.id !== f.from)} />
      <Field label={`${t('f.howMuch')}${from ? ` (${from.currency})` : ''}`}><input className="input" inputMode="decimal" value={f.amount} onChange={(e) => { set('amount', e.target.value); setErr(''); }} placeholder="0" aria-label={t('f.amount')} /></Field>
      {cross && <Field label={t('f.receivedAmount', { cur: to.currency })} hint={t('f.crossHint')}><input className="input" inputMode="decimal" value={f.to_amount} onChange={(e) => set('to_amount', e.target.value)} placeholder="0" /></Field>}
      <Field label={t('f.fee')} hint={t('f.optional')}><input className="input" inputMode="decimal" value={f.fee} onChange={(e) => set('fee', e.target.value)} placeholder="0" /></Field>
      <DateField label={t('f.date')} value={f.date} onChange={(v) => set('date', v)} />
      {from && to && amount > 0 && (
        <div className="preview" aria-live="polite"><b>{t('f.balanceChange')}</b>
          <div className="line"><span>{from.name}</span><span className="num">{money(from.currency, from.balance)} → <b>{money(from.currency, rnd(from.currency, from.balance - amount - fee))}</b></span></div>
          <div className="line"><span>{to.name}</span><span className="num">{money(to.currency, to.balance)} → <b>{money(to.currency, rnd(to.currency, to.balance + (toAmount || 0)))}</b></span></div>
          <span className="muted" style={{ fontSize: 13 }}>{t('f.notIncome')}</span>
        </div>)}
      {err && <div className="error mt" role="alert">{err}</div>}
    </Sheet>
  );
}

/* ---------- qarz ---------- */
export function DebtSheet({ preset = {} }) {
  const { boot, closeSheet, requestClose, bump, toast } = useApp();
  const accs = useActiveAccounts(), [busy, run] = useSubmit(), req = useRef(uid());
  const initial = useMemo(() => ({ dir: preset.dir || 'owed_to_me', person: preset.person || '', client_id: preset.client_id || '', amount: preset.amount ? String(preset.amount) : '', account_id: preset.account_id || '', currency: preset.currency || boot.settings.currency, due: '', note: '' }), []); // eslint-disable-line
  const [f, setF] = useState(initial); const set = (k, v) => setF((x) => ({ ...x, [k]: v })); useDirty(f, initial);
  const [err, setErr] = useState(''), acc = accs.find((a) => a.id === f.account_id), cur = acc ? acc.currency : f.currency, amount = amountOf(f.amount);
  const save = () => run(async () => {
    if (!f.person.trim()) return setErr(t('err.person')); if (!amount) return setErr(t('err.amount'));
    try { await api('/debts', { method: 'POST', body: { dir: f.dir, person: f.person.trim(), client_id: f.client_id || undefined, amount, account_id: f.account_id || undefined, currency: cur, due: f.due || undefined, note: f.note, req: req.current } }); toast(t('ok.debt')); closeSheet(); await bump(); } catch (e) { setErr(e.message); }
  });
  return (
    <Sheet title={t('qa.debt')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={save} disabled={busy}>{busy ? <Spinner /> : t('c.save')}</button></>}>
      <div className="mt"><Seg value={f.dir} onChange={(v) => set('dir', v)} options={[['owed_to_me', t('debt.owedToMe')], ['i_owe', t('debt.iOwe')]]} /></div>
      <p className="hint muted" style={{ marginTop: 8 }}>{f.dir === 'owed_to_me' ? t('debt.owedToMeHint') : t('debt.iOweHint')}</p>
      <Field label={t('f.person')}>
        <input className="input" list="clients-dl" value={f.person} onChange={(e) => { const v = e.target.value; set('person', v); const c = boot.clients.find((x) => x.name.toLowerCase() === v.trim().toLowerCase()); set('client_id', c ? c.id : ''); setErr(''); }} placeholder={t('f.personPh')} autoFocus />
        <datalist id="clients-dl">{boot.clients.map((c) => <option key={c.id} value={c.name} />)}</datalist>
      </Field>
      <Field label={`${t('f.amount')} (${cur})`}><input className="input" inputMode="decimal" value={f.amount} onChange={(e) => { set('amount', e.target.value); setErr(''); }} placeholder="0" aria-invalid={!!err && !amount} /></Field>
      <AccountSelect label={t('debt.account')} value={f.account_id} onChange={(v) => set('account_id', v)} accounts={accs} allowNone />
      {!acc && <Field label={t('f.currency')}><select className="input" value={f.currency} onChange={(e) => set('currency', e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>}
      {acc && amount > 0 && <div className="info-box">{f.dir === 'i_owe' ? t('debt.willReceive', { acc: acc.name, v: money(cur, amount) }) : t('debt.willGive', { acc: acc.name, v: money(cur, amount) })}</div>}
      <DateField label={t('debt.due')} value={f.due} onChange={(v) => set('due', v)} optional />
      <Field label={t('f.note')}><input className="input" value={f.note} maxLength={200} onChange={(e) => set('note', e.target.value)} placeholder={t('f.optional')} /></Field>
      {err && <div className="error mt" role="alert">{err}</div>}
    </Sheet>
  );
}
export function DebtPaySheet({ debt }) {
  const { boot, closeSheet, requestClose, bump, toast } = useApp();
  const accs = useActiveAccounts().filter((a) => a.currency === debt.currency), [busy, run] = useSubmit(), req = useRef(uid());
  const initial = useMemo(() => ({ amount: String(debt.left), account_id: accs[0]?.id || '', date: boot.today, note: '' }), []); // eslint-disable-line
  const [f, setF] = useState(initial); const set = (k, v) => setF((x) => ({ ...x, [k]: v })); useDirty(f, initial);
  const [err, setErr] = useState(''), amount = amountOf(f.amount);
  const save = () => run(async () => {
    if (!amount) return setErr(t('err.amount'));
    try { await api(`/debts/${debt.id}/pay`, { method: 'POST', body: { amount, account_id: f.account_id, date: f.date, note: f.note, req: req.current } }); toast(t('ok.payment')); closeSheet(); await bump(); } catch (e) { setErr(e.message); }
  });
  return (
    <Sheet title={t('debt.addPayment')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={save} disabled={busy || !accs.length}>{busy ? <Spinner /> : t('c.save')}</button></>}>
      <p className="muted" style={{ marginTop: 8 }}>{debt.person} · {t('debt.left')}: <b className="num">{money(debt.currency, debt.left)}</b></p>
      {!accs.length && <div className="warn-box">{t('err.debtCur', { cur: debt.currency })}</div>}
      <AccountSelect label={debt.dir === 'i_owe' ? t('debt.payFrom') : t('debt.receiveTo')} value={f.account_id} onChange={(v) => set('account_id', v)} accounts={accs} />
      <Field label={`${t('f.amount')} (${debt.currency})`}><input className="input" inputMode="decimal" value={f.amount} onChange={(e) => { set('amount', e.target.value); setErr(''); }} autoFocus /></Field>
      <DateField label={t('f.date')} value={f.date} onChange={(v) => set('date', v)} />
      <Field label={t('f.note')}><input className="input" value={f.note} onChange={(e) => set('note', e.target.value)} placeholder={t('f.optional')} /></Field>
      {err && <div className="error mt" role="alert">{err}</div>}
    </Sheet>
  );
}

/* ---------- loyiha ---------- */
export function ProjectSheet({ project }) {
  const { boot, closeSheet, requestClose, bump, toast, go } = useApp();
  const accs = useActiveAccounts(), [busy, run] = useSubmit(), edit = !!project, req = useRef(uid());
  const initial = useMemo(() => ({ name: project?.name || '', price: project ? String(project.price) : '', currency: project?.currency || boot.settings.currency, client_id: project?.client_id || '', newClient: '', advance: '', account_id: '', deadline: project?.deadline || '', description: project?.description || '', category: project?.category || '', status: project?.status || 'active', docs: project?.docs || [] }), []); // eslint-disable-line
  const [f, setF] = useState(initial); const set = (k, v) => setF((x) => ({ ...x, [k]: v })); useDirty(f, initial);
  const [err, setErr] = useState(''), [more, setMore] = useState(edit), price = f.price === '0' ? 0 : amountOf(f.price), adv = amountOf(f.advance);
  const advAccs = accs.filter((a) => a.currency === f.currency);
  const save = () => run(async () => {
    if (!f.name.trim()) return setErr(t('err.name')); if (price === null || price === undefined) return setErr(t('err.price'));
    try {
      let client_id = f.client_id || undefined;
      if (!edit && f.client_id === '__new' && f.newClient.trim()) client_id = (await api('/clients', { method: 'POST', body: { name: f.newClient.trim() } })).client.id; else if (f.client_id === '__new') client_id = undefined;
      const body = { name: f.name.trim(), price, currency: f.currency, client_id, deadline: f.deadline || undefined, description: f.description, category: f.category };
      if (edit) { await api(`/projects/${project.id}`, { method: 'PUT', body: { ...body, client_id: client_id || '', deadline: f.deadline || '', status: f.status, docs: f.docs } }); toast(t('ok.saved')); closeSheet(); await bump(); }
      else { const r = await api('/projects', { method: 'POST', body: { ...body, advance: adv || undefined, account_id: adv ? (f.account_id || advAccs[0]?.id) : undefined, req: req.current } }); toast(t('ok.project')); closeSheet(); await bump(); go('project', { id: r.project.id }); }
    } catch (e) { setErr(e.message); }
  });
  return (
    <Sheet title={edit ? t('proj.edit') : t('qa.project')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={save} disabled={busy}>{busy ? <Spinner /> : edit ? t('c.save') : t('proj.create')}</button></>}>
      <Field label={t('proj.name')}><input className="input" value={f.name} onChange={(e) => { set('name', e.target.value); setErr(''); }} placeholder={t('proj.namePh')} autoFocus maxLength={120} /></Field>
      <div className="row2">
        <Field label={t('proj.price')}><input className="input" inputMode="decimal" value={f.price} onChange={(e) => { set('price', e.target.value); setErr(''); }} placeholder="0" /></Field>
        <Field label={t('f.currency')}><select className="input" value={f.currency} onChange={(e) => set('currency', e.target.value)} disabled={edit}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
      </div>
      {!more && <button type="button" className="link-btn mt" onClick={() => setMore(true)}>+ {t('proj.moreFields')}</button>}
      {more && (
        <>
          {edit && <Field label={t('proj.status')}><select className="input" value={f.status} onChange={(e) => set('status', e.target.value)}>{['active', 'pending', 'done', 'cancelled'].map((s) => <option key={s} value={s}>{t('pstatus.' + s)}</option>)}</select></Field>}
          <Field label={t('f.client')}>
            <select className="input" value={f.client_id} onChange={(e) => set('client_id', e.target.value)}><option value="">{t('f.none')}</option>{boot.clients.filter((c) => c.status !== 'archived').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}{!edit && <option value="__new">+ {t('cli.new')}</option>}</select>
          </Field>
          {f.client_id === '__new' && <Field><input className="input" value={f.newClient} onChange={(e) => set('newClient', e.target.value)} placeholder={t('cli.namePh')} /></Field>}
          {!edit && <><Field label={t('proj.advance')} hint={t('f.optional')}><input className="input" inputMode="decimal" value={f.advance} onChange={(e) => set('advance', e.target.value)} placeholder="0" /></Field>
            {adv > 0 && (advAccs.length ? <AccountSelect label={t('proj.advanceTo')} value={f.account_id || advAccs[0].id} onChange={(v) => set('account_id', v)} accounts={advAccs} /> : <div className="warn-box">{t('err.advAccount')}</div>)}</>}
          <DateField label={t('proj.deadline')} value={f.deadline} onChange={(v) => set('deadline', v)} optional />
          <Field label={t('f.category')}><input className="input" value={f.category} onChange={(e) => set('category', e.target.value)} placeholder={t('proj.categoryPh')} maxLength={40} /></Field>
          <Field label={t('proj.description')}><textarea className="input" value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={1000} /></Field>
          {edit && <DocsEditor docs={f.docs} onChange={(v) => set('docs', v)} />}
        </>
      )}
      {err && <div className="error mt" role="alert">{err}</div>}
    </Sheet>
  );
}
function DocsEditor({ docs, onChange }) {
  const [title, setTitle] = useState(''), [url, setUrl] = useState('');
  return (
    <Field label={t('proj.docs')} hint={t('proj.docsHint')}>
      {docs.map((d, i) => <div key={i} className="row-flex"><span className="grow"><b>{d.title}</b> <span className="muted">{d.url.slice(0, 32)}</span></span><button type="button" className="icon-btn" aria-label={t('c.delete')} onClick={() => onChange(docs.filter((_, j) => j !== i))}><I.close /></button></div>)}
      <div className="row2"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('proj.docTitle')} /><input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" inputMode="url" /></div>
      <button type="button" className="btn btn-ghost sm" disabled={!title.trim() || !/^https?:\/\//i.test(url)} onClick={() => { onChange([...docs, { title: title.trim(), url: url.trim() }]); setTitle(''); setUrl(''); }}>+ {t('c.add')}</button>
    </Field>
  );
}

/* ---------- mijoz ---------- */
export function ClientSheet({ client }) {
  const { closeSheet, requestClose, bump, toast, go } = useApp();
  const [busy, run] = useSubmit(), edit = !!client;
  const initial = useMemo(() => ({ name: client?.name || '', phone: client?.phone || '', note: client?.note || '' }), []); // eslint-disable-line
  const [f, setF] = useState(initial); const set = (k, v) => setF((x) => ({ ...x, [k]: v })); useDirty(f, initial);
  const [err, setErr] = useState(''), [more, setMore] = useState(edit);
  const save = () => run(async () => {
    if (!f.name.trim()) return setErr(t('err.name'));
    try { if (edit) { await api(`/clients/${client.id}`, { method: 'PUT', body: f }); toast(t('ok.saved')); closeSheet(); await bump(); } else { const r = await api('/clients', { method: 'POST', body: f }); toast(t('ok.client')); closeSheet(); await bump(); go('client', { id: r.client.id }); } } catch (e) { setErr(e.message); }
  });
  return (
    <Sheet title={edit ? t('cli.edit') : t('qa.client')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={save} disabled={busy}>{busy ? <Spinner /> : t('c.save')}</button></>}>
      <Field label={t('cli.name')} hint={!edit ? t('cli.quickHint') : undefined}><input className="input" value={f.name} onChange={(e) => { set('name', e.target.value); setErr(''); }} placeholder={t('cli.namePh')} autoFocus maxLength={80} onKeyDown={(e) => { if (e.key === 'Enter' && !more) save(); }} /></Field>
      {!more && <button type="button" className="link-btn mt" onClick={() => setMore(true)}>+ {t('cli.moreFields')}</button>}
      {more && <><Field label={t('cli.phone')}><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} inputMode="tel" placeholder="+998" maxLength={30} /></Field><Field label={t('f.note')}><textarea className="input" value={f.note} onChange={(e) => set('note', e.target.value)} maxLength={300} /></Field></>}
      {err && <div className="error mt" role="alert">{err}</div>}
    </Sheet>
  );
}

/* ---------- vazifa ---------- */
export function TaskSheet({ preset = {} }) {
  const { boot, closeSheet, requestClose, bump, toast } = useApp();
  const [busy, run] = useSubmit();
  const initial = useMemo(() => ({ title: '', due: preset.due || '', project_id: preset.project_id || '' }), []); // eslint-disable-line
  const [f, setF] = useState(initial); const set = (k, v) => setF((x) => ({ ...x, [k]: v })); useDirty(f, initial);
  const [err, setErr] = useState('');
  const save = () => run(async () => { if (!f.title.trim()) return setErr(t('err.title')); try { await api('/tasks', { method: 'POST', body: { title: f.title.trim(), due: f.due || undefined, project_id: f.project_id || undefined } }); toast(t('ok.task')); closeSheet(); await bump(); } catch (e) { setErr(e.message); } });
  return (
    <Sheet title={t('qa.task')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={save} disabled={busy}>{busy ? <Spinner /> : t('c.save')}</button></>}>
      <Field label={t('task.title')}><input className="input" value={f.title} onChange={(e) => { set('title', e.target.value); setErr(''); }} autoFocus maxLength={140} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} /></Field>
      <div className="mt"><Chips value={f.due} onChange={(v) => set('due', v)} options={[['', t('task.noDue')], [boot.today, t('rel.today')], [new Date(Date.parse(boot.today) + 86400000).toISOString().slice(0, 10), t('rel.tomorrow')]]} /></div>
      <DateField label={t('task.due')} value={f.due} onChange={(v) => set('due', v)} optional />
      <OptSelect label={t('f.project')} value={f.project_id} onChange={(v) => set('project_id', v)} items={boot.projects.map((p) => [p.id, p.name])} empty={t('f.none')} />
      {err && <div className="error mt" role="alert">{err}</div>}
    </Sheet>
  );
}

/* ---------- hisob ---------- */
const ICONS = ['💵', '💳', '🏦', '💲', '💶', '🪙', '👛', '📱'];
export function AccountSheet({ account, first }) {
  const { boot, closeSheet, requestClose, bump, toast } = useApp();
  const [busy, run] = useSubmit(), edit = !!account;
  const initial = useMemo(() => ({ name: account?.name || '', currency: account?.currency || boot.settings.currency, opening: account ? String(account.opening) : '', icon: account?.icon || '💵' }), []); // eslint-disable-line
  const [f, setF] = useState(initial); const set = (k, v) => setF((x) => ({ ...x, [k]: v })); useDirty(f, initial);
  const [err, setErr] = useState('');
  const presets = [['Naqd pul', 'UZS', '💵'], ['Bank kartasi', 'UZS', '💳'], ['Dollar hisobi', 'USD', '💲']];
  const save = () => run(async () => {
    if (!f.name.trim()) return setErr(t('err.name'));
    const opening = f.opening === '' ? 0 : f.opening === '0' ? 0 : amountOf(f.opening) ?? (/^-/.test(f.opening) ? Number(f.opening) : null); if (opening === null || Number.isNaN(opening)) return setErr(t('err.amount'));
    try { if (edit) await api(`/accounts/${account.id}`, { method: 'PUT', body: { name: f.name.trim(), opening, icon: f.icon } }); else await api('/accounts', { method: 'POST', body: { name: f.name.trim(), currency: f.currency, opening, icon: f.icon } }); toast(t(edit ? 'ok.saved' : 'ok.account')); closeSheet(); await bump(); } catch (e) { setErr(e.message); }
  });
  return (
    <Sheet title={edit ? t('acc.edit') : first ? t('acc.first') : t('acc.new')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={save} disabled={busy}>{busy ? <Spinner /> : t('c.save')}</button></>}>
      {!edit && <><p className="muted" style={{ margin: '6px 0 0' }}>{t('acc.pickHint')}</p><div className="chips mt" style={{ flexWrap: 'wrap', overflow: 'visible' }}>{presets.map(([n, c, ic]) => <button key={n} type="button" aria-pressed={f.name === n} onClick={() => setF((x) => ({ ...x, name: n, currency: c, icon: ic }))}>{ic} {n}</button>)}</div></>}
      <Field label={t('acc.name')}><input className="input" value={f.name} onChange={(e) => { set('name', e.target.value); setErr(''); }} maxLength={40} placeholder="Uzcard" /></Field>
      <div className="row2"><Field label={t('f.currency')}><select className="input" value={f.currency} onChange={(e) => set('currency', e.target.value)} disabled={edit}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label={t('acc.opening')}><input className="input" inputMode="decimal" value={f.opening} onChange={(e) => { set('opening', e.target.value); setErr(''); }} placeholder="0" /></Field></div>
      <p className="hint muted" style={{ marginTop: 6 }}>{t('acc.openingHint')}</p>
      <Field label={t('acc.icon')}><div className="chips">{ICONS.map((ic) => <button key={ic} type="button" aria-pressed={f.icon === ic} onClick={() => set('icon', ic)} aria-label={ic}>{ic}</button>)}</div></Field>
      {err && <div className="error mt" role="alert">{err}</div>}
    </Sheet>
  );
}

/* ---------- operatsiyani tahrirlash ---------- */
export function TxEditSheet({ tx }) {
  const { boot, closeSheet, requestClose, bump, toast } = useApp();
  const accs = useActiveAccounts(), [busy, run] = useSubmit();
  const initial = useMemo(() => ({ amount: String(tx.amount), account_id: tx.account_id, category_id: tx.category_id || '', project_id: tx.project_id || '', client_id: tx.client_id || '', date: tx.date, note: tx.note || '', to_amount: tx.to_amount ? String(tx.to_amount) : '', fee: tx.fee ? String(tx.fee) : '' }), []); // eslint-disable-line
  const [f, setF] = useState(initial); const set = (k, v) => setF((x) => ({ ...x, [k]: v })); useDirty(f, initial);
  const [err, setErr] = useState(''), isT = tx.type === 'transfer';
  const cats = boot.categories.filter((c) => c.kind === tx.type), acc = boot.accounts.find((a) => a.id === f.account_id);
  const save = () => run(async () => {
    const amount = amountOf(f.amount); if (!amount) return setErr(t('err.amount'));
    try { await api(`/tx/${tx.id}`, { method: 'PUT', body: isT ? { amount, to_amount: amountOf(f.to_amount) || undefined, fee: amountOf(f.fee) || 0, date: f.date, note: f.note } : { amount, account_id: f.account_id, category_id: f.category_id || '', project_id: f.project_id || '', client_id: f.client_id || '', date: f.date, note: f.note } }); toast(t('ok.saved')); closeSheet(); await bump(); } catch (e) { setErr(e.message); }
  });
  return (
    <Sheet title={t('tx.edit')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={save} disabled={busy}>{busy ? <Spinner /> : t('c.save')}</button></>}>
      <Field label={`${t('f.amount')} (${tx.currency})`}><input className="input" inputMode="decimal" value={f.amount} onChange={(e) => { set('amount', e.target.value); setErr(''); }} /></Field>
      {isT ? <>{tx.to_currency !== tx.currency && <Field label={t('f.receivedAmount', { cur: tx.to_currency })}><input className="input" inputMode="decimal" value={f.to_amount} onChange={(e) => set('to_amount', e.target.value)} /></Field>}<Field label={t('f.fee')}><input className="input" inputMode="decimal" value={f.fee} onChange={(e) => set('fee', e.target.value)} /></Field></> : (
        <>
          <AccountSelect label={t('f.account')} value={f.account_id} onChange={(v) => set('account_id', v)} accounts={accs.filter((a) => a.currency === tx.currency || a.id === tx.account_id)} />
          <OptSelect label={t('f.category')} value={f.category_id} onChange={(v) => set('category_id', v)} items={cats.map((c) => [c.id, `${c.icon} ${c.name}`])} empty={t('f.noCategory')} />
          <OptSelect label={t('f.project')} value={f.project_id} onChange={(v) => set('project_id', v)} items={boot.projects.filter((p) => !acc || p.currency === acc.currency).map((p) => [p.id, p.name])} empty={t('f.none')} />
          <OptSelect label={t('f.client')} value={f.client_id} onChange={(v) => set('client_id', v)} items={boot.clients.map((c) => [c.id, c.name])} empty={t('f.none')} />
        </>)}
      <DateField label={t('f.date')} value={f.date} onChange={(v) => set('date', v)} />
      <Field label={t('f.note')}><input className="input" value={f.note} onChange={(e) => set('note', e.target.value)} maxLength={200} /></Field>
      {err && <div className="error mt" role="alert">{err}</div>}
    </Sheet>
  );
}

/* ---------- boshqa davr ---------- */
export function PeriodSheet({ value, onApply }) {
  const { boot, closeSheet, requestClose } = useApp();
  const [from, setFrom] = useState(value?.from || boot.today.slice(0, 8) + '01'), [to, setTo] = useState(value?.to || boot.today), [err, setErr] = useState('');
  return (
    <Sheet title={t('period.custom')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={() => { if (from > to) return setErr(t('err.period')); onApply({ from, to }); closeSheet(); }}>{t('c.apply')}</button></>}>
      <div className="row2"><DateField label={t('period.from')} value={from} onChange={setFrom} /><DateField label={t('period.to')} value={to} onChange={setTo} /></div>
      {err && <div className="error mt" role="alert">{err}</div>}<p className="hint muted mt">{fmtDate(from)} — {fmtDate(to)}</p>
    </Sheet>
  );
}

/* ---------- tezkor amallar + oddiy o'zbekcha yozuv ---------- */
export function QuickSheet() {
  const { closeSheet, requestClose, openSheet, toast, go, setTab, boot } = useApp();
  const [text, setText] = useState(''), [busy, run] = useSubmit(), [err, setErr] = useState('');
  const ACTIONS = [['income', I.up, t('qa.income'), () => openSheet('tx', { type: 'income' })], ['expense', I.downArrow, t('qa.expense'), () => openSheet('tx', { type: 'expense' })], ['transfer', I.swap, t('qa.transfer'), () => openSheet('transfer')], ['client', I.user, t('qa.client'), () => openSheet('client')], ['project', I.folder, t('qa.project'), () => openSheet('project')], ['debt', I.doc, t('qa.debt'), () => openSheet('debt')], ['task', I.task, t('qa.task'), () => openSheet('task')]];
  const submit = () => run(async () => {
    const v = text.trim(); if (!v) return;
    try {
      const r = await api('/parse', { method: 'POST', body: { text: v } });
      if (r.intent === 'tx') return openSheet('tx', { type: r.tx.type, preset: { ...r.tx, amount: r.tx.amount || undefined }, fromNL: true });
      if (r.intent === 'transfer') return openSheet('transfer', { preset: { amount: r.tx.amount, account_id: r.tx.account_id, to_account_id: r.tx.to_account_id } });
      if (r.intent === 'debt') return openSheet('debt', { preset: { dir: r.debt.dir || undefined, person: r.debt.person, client_id: r.debt.client_id, amount: r.debt.amount, account_id: r.debt.account_id, currency: r.debt.currency } });
      const a = await api('/ask', { method: 'POST', body: { text: v } });
      if (a.ok) { closeSheet(); go('assistant', { q: v }); return; }
      setErr(t('nl.unknown'));
    } catch (e) { setErr(e.message); }
  });
  void toast; void setTab; void boot;
  return (
    <Sheet title={t('qa.title')} onClose={requestClose}>
      <Field label={t('nl.label')} hint={t('nl.hint')}>
        <div className="nl"><input className="input" value={text} onChange={(e) => { setText(e.target.value); setErr(''); }} placeholder={t('nl.placeholder')} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} autoFocus aria-label={t('nl.label')} /><button className="btn btn-accent" onClick={submit} disabled={busy || !text.trim()} aria-label={t('c.next')}>{busy ? <Spinner /> : <I.send />}</button></div>
        {err && <div className="error" role="alert">{err}</div>}
      </Field>
      <div className="quick mt2" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>{ACTIONS.map(([k, Ic, label, fn]) => <button key={k} type="button" className="qa" onClick={fn}><span className={`ico ${k === 'income' ? 'income' : k === 'expense' ? 'expense' : k === 'transfer' ? 'transfer' : k === 'debt' ? 'debt' : ''}`}><Ic /></span>{label}</button>)}</div>
    </Sheet>
  );
}
