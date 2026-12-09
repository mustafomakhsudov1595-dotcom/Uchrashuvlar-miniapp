import { useState } from 'react';
import { t } from '../i18n/index.js';
import { api } from '../api.js';
import { useApp, useData } from '../store.jsx';
import { fmtTs, Chips, Empty, ErrorBox, I, Money, Progress, Seg, Skeleton, Top, curLine, fmtDate, money, relDay, txClass, TYPE_ICON, txLabel } from '../ui.jsx';
import { Chev, SumLine, TxGroups } from './shared.jsx';

export default function Finance() {
  const { filters, setFilter, openSheet } = useApp();
  const tab = (filters.finTab || {}).v || 'tx';
  const set = (v) => setFilter('finTab', { v });
  return (
    <>
      <Top title={t('nav.fin')} right={<button className="icon-btn filled" aria-label={t('c.add')} onClick={() => openSheet('quick')}><I.plus /></button>} />
      <Seg value={tab} onChange={set} options={[['tx', t('fin.tx')], ['accounts', t('fin.accounts')], ['debts', t('fin.debts')]]} />
      <div className="mt">{tab === 'tx' ? <TxList /> : tab === 'accounts' ? <Accounts /> : <Debts />}</div>
    </>
  );
}

const PER = [['today', 'period.today'], ['week', 'period.week'], ['month', 'period.month'], ['year', 'period.year'], ['all', 'period.all'], ['custom', 'period.custom']];
const TYPES = [['', 'c.all'], ['income', 'kind.income'], ['expense', 'kind.expense'], ['transfer', 'kind.transfer']];

// Operatsiyalar ro'yxati: filtrlar (davr, tur, hisob, kategoriya, loyiha), qidiruv, sahifalash. Filtrlar orqaga qaytganda saqlanadi.
export function TxList({ fixed = {}, accountId, compact }) {
  const { boot, filters, setFilter, openSheet } = useApp();
  const f = { period: 'month', ...(compact ? {} : filters.tx || {}) }, set = (patch) => setFilter('tx', (x) => ({ ...x, ...patch }));
  const [limit, setLimit] = useState(30), [showMore, setShowMore] = useState(false);
  const q = { ...(compact ? { period: 'all' } : { period: f.period, from: f.from, to: f.to, type: f.type, kind: f.kind, account_id: f.account_id, category_id: f.category_id, project_id: f.project_id, q: f.q, status: f.status }), ...fixed, limit };
  const { data, error, loading, reload } = useData('/tx', q);
  const pickPeriod = (p) => { if (p === 'custom') return openSheet('period', { value: f, onApply: (r) => set({ period: 'custom', ...r }) }); set({ period: p }); setLimit(30); };
  const active = [f.account_id, f.category_id, f.project_id, f.status, f.kind === 'pl' ? 'pl' : ''].filter(Boolean).length;
  return (
    <>
      {!compact && (
        <>
          <div className="nl"><label className="input row-flex" style={{ padding: '0 12px' }}><I.search width={18} height={18} /><input style={{ border: 0, outline: 0, background: 'none', color: 'inherit', font: 'inherit', width: '100%', minHeight: 44 }} value={f.q || ''} onChange={(e) => set({ q: e.target.value })} placeholder={t('tx.searchPh')} aria-label={t('c.search')} /></label>
            <button className="btn btn-ghost" onClick={() => setShowMore(!showMore)} aria-expanded={showMore}>{t('c.filter')}{active ? ` (${active})` : ''}</button></div>
          <div className="mt"><Chips value={f.period} onChange={pickPeriod} options={PER.map(([v, k]) => [v, t(k)])} /></div>
          <div className="mt"><Chips value={f.type || ''} onChange={(v) => set({ type: v || undefined, kind: v ? f.kind : undefined })} options={TYPES.map(([v, k]) => [v, t(k)])} /></div>
          {showMore && (
            <div className="card pad mt">
              <div className="row2">
                <select className="input" value={f.account_id || ''} onChange={(e) => set({ account_id: e.target.value || undefined })} aria-label={t('f.account')}><option value="">{t('f.account')}: {t('c.all')}</option>{boot.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
                <select className="input" value={f.category_id || ''} onChange={(e) => set({ category_id: e.target.value || undefined })} aria-label={t('f.category')}><option value="">{t('f.category')}: {t('c.all')}</option>{boot.categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select>
              </div>
              <div className="row2 mt"><select className="input" value={f.project_id || ''} onChange={(e) => set({ project_id: e.target.value || undefined })} aria-label={t('f.project')}><option value="">{t('f.project')}: {t('c.all')}</option>{boot.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                <select className="input" value={f.status || ''} onChange={(e) => set({ status: e.target.value || undefined })} aria-label={t('tx.status')}><option value="">{t('tx.statusActive')}</option><option value="cancelled">{t('tx.cancelledOnly')}</option><option value="all">{t('c.all')}</option></select></div>
              {f.kind === 'pl' && <p className="hint muted mt">{t('tx.plHint')}</p>}
              <button className="link-btn" onClick={() => setFilter('tx', { period: f.period })}>{t('c.reset')}</button>
            </div>)}
        </>
      )}
      {error && !data ? <div className="mt"><ErrorBox error={error} onRetry={reload} /></div> : !data ? <div className="mt"><Skeleton rows={5} /></div> : (
        <>
          {!compact && <SumLine sums={data.sums} />}
          <div className="mt">{data.items.length ? <TxGroups items={data.items} accountId={accountId} /> : <Empty title={t('tx.none')} text={f.q || active ? t('tx.noneFilter') : t('tx.noneHint')} action={f.q || active ? t('c.reset') : t('qa.income')} onAction={() => (f.q || active ? setFilter('tx', { period: f.period }) : openSheet('tx', { type: 'income' }))} />}</div>
          {data.more && <button className="btn btn-ghost block mt" onClick={() => setLimit(limit + 30)} disabled={loading}>{t('c.loadMore')} ({data.items.length}/{data.total})</button>}
        </>
      )}
    </>
  );
}

/* ---------- hisoblar ---------- */
function Accounts() {
  const { openSheet, go, boot } = useApp();
  const { data, error, reload } = useData('/accounts');
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Skeleton rows={3} />;
  const list = data.accounts.filter((a) => !a.archived), arch = data.accounts.filter((a) => a.archived);
  const totals = {}; for (const a of list) totals[a.currency] = (totals[a.currency] || 0) + a.balance;
  return (
    <>
      <div className="card pad"><span className="muted">{t('home.totalMoney')}</span><div className="big-amt">{curLine(totals)}</div></div>
      <div className="group"><ul className="list">{list.map((a) => <li key={a.id}><button className="row" onClick={() => go('account', { id: a.id })}><span className="ico">{a.icon}</span><span className="row-main"><span className="row-name">{a.name}</span><span className="row-sub">{a.currency}</span></span><span className="row-end"><span className="amt num">{money(a.currency, a.balance)}</span><Chev /></span></button></li>)}</ul></div>
      <button className="btn btn-accent block mt" onClick={() => openSheet('account')}><I.plus width={20} height={20} /> {t('acc.new')}</button>
      {list.length >= 2 && <button className="btn btn-ghost block mt" onClick={() => openSheet('transfer')}><I.swap width={20} height={20} /> {t('qa.transfer')}</button>}
      {arch.length > 0 && <details className="more mt2"><summary>{t('acc.archived')} ({arch.length}) <I.right width={18} height={18} /></summary><ul className="list">{arch.map((a) => <li key={a.id}><button className="row" onClick={() => go('account', { id: a.id })}><span className="ico">{a.icon}</span><span className="row-main"><span className="row-name">{a.name}</span></span><span className="amt num">{money(a.currency, a.balance)}</span></button></li>)}</ul></details>}
      {boot.accounts.length === 0 && <Empty title={t('acc.none')} text={t('onb.text')} />}
    </>
  );
}
export function AccountDetail({ id }) {
  const { openSheet, back, confirm, toast, bump } = useApp();
  const { data, error, reload } = useData(`/accounts/${id}`);
  const [seg, setSeg] = useState('all');
  if (error && !data) return <><Top title={t('nav.fin')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  if (!data) return <><Top title="…" onBack={back} /><Skeleton rows={4} /></>;
  const a = data.account;
  const archive = async () => { if (!(await confirm({ title: a.archived ? t('acc.restore') : t('acc.archive'), text: a.archived ? '' : t('acc.archiveText'), okLabel: t('c.yes') }))) return; try { await api(`/accounts/${id}`, { method: 'PUT', body: { archived: !a.archived } }); toast(t('ok.saved')); await bump(); if (!a.archived) back(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <>
      <Top title={`${a.icon} ${a.name}`} kicker={t('nav.fin')} onBack={back} right={<button className="icon-btn filled" aria-label={t('c.edit')} onClick={() => openSheet('account', { account: a })}><I.edit /></button>} />
      <div className="hero"><span className="hero-kicker">{t('acc.balance')} · {a.currency}</span><div className="hero-big"><Money cur={a.currency} v={a.balance} /></div></div>
      <div className="grid2 mt"><div className="stat"><span className="stat-label">{t('acc.incoming')}</span><span className="stat-val income">{money(a.currency, data.incoming)}</span></div><div className="stat"><span className="stat-label">{t('acc.outgoing')}</span><span className="stat-val expense">{money(a.currency, data.outgoing)}</span></div>
        <div className="stat"><span className="stat-label">{t('acc.transfersIn')}</span><span className="stat-val">{money(a.currency, data.transfersIn)}</span></div><div className="stat"><span className="stat-label">{t('acc.transfersOut')}</span><span className="stat-val">{money(a.currency, data.transfersOut)}</span></div></div>
      <div className="group"><div className="group-title"><span>{t('acc.history')}</span></div>
        <Chips value={seg} onChange={setSeg} options={[['all', t('c.all')], ['income', t('kind.income')], ['expense', t('kind.expense')], ['transfer', t('kind.transfer')]]} />
        <div className="mt"><TxList compact accountId={id} fixed={{ account_id: id, type: seg === 'all' ? undefined : seg }} /></div></div>
      {data.history.length > 0 && <div className="group"><div className="group-title"><span>{t('c.log')}</span></div><ul className="list">{data.history.map((h) => <li key={h.id} className="row no-ico"><span className="row-main"><span className="row-name" style={{ whiteSpace: 'normal' }}>{h.t}</span><span className="row-sub">{fmtTs(h.ts)}</span></span></li>)}</ul></div>}
      <button className="btn btn-ghost block mt2" onClick={archive}>{a.archived ? t('acc.restore') : t('acc.archive')}</button>
    </>
  );
}

/* ---------- operatsiya tafsiloti ---------- */
export function TxDetail({ id }) {
  const { back, openSheet, confirm, toast, bump, go } = useApp();
  const { data, error, reload } = useData(`/tx/${id}`);
  if (error && !data) return <><Top title={t('tx.title')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  if (!data) return <><Top title={t('tx.title')} onBack={back} /><Skeleton rows={4} /></>;
  const x = data.tx, c = txClass(x), Ic = TYPE_ICON[c], cancelled = x.status === 'cancelled';
  const sign = x.type === 'income' ? '+' : x.type === 'expense' ? '−' : '';
  const reverse = async () => {
    const ok = await confirm({ title: t('tx.reverseTitle'), text: t('tx.reverseText', { v: money(x.currency, x.amount) }), okLabel: t('tx.reverse'), danger: true }); if (!ok) return;
    try { await api(`/tx/${id}/cancel`, { method: 'POST', body: {} }); toast(t('ok.reversed')); await bump(); } catch (e) { toast(e.message, 'bad'); }
  };
  const rows = [[t('f.date'), fmtDate(x.date)], [t('f.account'), x.type === 'transfer' ? `${x.account} → ${x.to_account}` : x.account], x.category && [t('f.category'), `${x.category_icon} ${x.category}`], x.project && [t('f.project'), x.project, () => go('project', { id: x.project_id })], x.client && [t('f.client'), x.client, () => go('client', { id: x.client_id })], x.debt && [t('qa.debt'), x.debt, () => go('debt', { id: x.debt_id })], x.fee ? [t('f.fee'), money(x.currency, x.fee)] : null, x.type === 'transfer' && x.to_currency !== x.currency ? [t('f.receivedAmount', { cur: x.to_currency }), money(x.to_currency, x.to_amount)] : null, x.note && [t('f.note'), x.note]].filter(Boolean);
  return (
    <>
      <Top title={x.title} kicker={t('tx.title')} onBack={back} />
      <div className={`card pad ${cancelled ? 'cancelled' : ''}`}><div className="row-flex"><span className={`ico ${c}`}><Ic /></span><span className={`chip ${cancelled ? 'bad' : c}`}>{cancelled ? t('tx.cancelled') : txLabel(x)}</span></div><div className={`big-amt amt ${c}`} style={{ marginTop: 8 }}>{sign}{money(x.currency, x.amount)}</div></div>
      <div className="info mt">{rows.map(([l, v, fn]) => <div className="info-row" key={l}><span className="info-label">{l}</span>{fn ? <button className="info-value link-btn" onClick={fn}>{v}</button> : <span className="info-value">{v}</span>}</div>)}</div>
      {!cancelled && <div className="actions two">{!x.debt_id && <button className="btn btn-ghost" onClick={() => openSheet('txedit', { tx: x })}><I.edit width={20} height={20} /> {t('c.edit')}</button>}<button className="btn btn-danger" onClick={reverse}><I.undo width={20} height={20} /> {t('tx.reverse')}</button></div>}
      <div className="group"><div className="group-title"><span>{t('c.history')}</span></div>
        <ul className="list">{data.history.length ? data.history.map((h) => <li key={h.id} className="row no-ico"><span className="row-main"><span className="row-name" style={{ whiteSpace: 'normal' }}>{h.t}</span><span className="row-sub">{fmtTs(h.ts)}</span></span></li>) : <li className="row no-ico"><span className="muted">{t('c.noHistory')}</span></li>}</ul></div>
    </>
  );
}

/* ---------- qarzlar ---------- */
const dstatus = (v) => (v.status === 'overdue' ? ['bad', t('debt.overdue', { n: -v.days })] : v.status === 'closed' ? ['good', t('debt.closed')] : v.status === 'cancelled' ? ['pending', t('tx.cancelled')] : v.days !== null ? ['warn', relDay(v.days)] : ['pending', t('debt.noDue')]);
function Debts() {
  const { openSheet, go } = useApp();
  const { data, error, reload } = useData('/debts'), proj = useData('/projects', { status: 'all' });
  const [show, setShow] = useState('open');
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Skeleton rows={3} />;
  const open = data.debts.filter((d) => d.status === 'open' || d.status === 'overdue'), closed = data.debts.filter((d) => d.status === 'closed' || d.status === 'cancelled');
  const list = (dir) => open.filter((d) => d.dir === dir), owedProjects = (proj.data?.projects || []).filter((p) => p.status !== 'cancelled' && p.fin.remaining > 0);
  const Row = (d) => { const [cls, txt] = dstatus(d); return <li key={d.id}><button className="row" onClick={() => go('debt', { id: d.id })}><span className={`ico ${d.status === 'overdue' ? '' : 'debt'}`} style={d.status === 'overdue' ? { background: 'var(--exp-soft)', color: 'var(--exp)' } : undefined}><I.doc /></span><span className="row-main"><span className="row-name">{d.person}</span><span className="row-sub">{d.due ? fmtDate(d.due) : t('debt.noDue')}</span></span><span className="row-end"><span className="amt debt num">{money(d.currency, d.left)}</span><span className={`chip ${cls}`}>{txt}</span></span></button></li>; };
  return (
    <>
      <div className="grid2"><div className="stat"><span className="stat-label">{t('home.owedToMe')}</span><span className="stat-val">{curLine(data.summary.owedToMe)}</span><span className="stat-note">{t('debt.onlyDebts')}</span></div><div className="stat"><span className="stat-label">{t('home.iOwe')}</span><span className="stat-val">{curLine(data.summary.iOwe)}</span></div></div>
      <button className="btn btn-accent block mt" onClick={() => openSheet('debt')}><I.plus width={20} height={20} /> {t('qa.debt')}</button>
      <div className="group"><div className="group-title"><span>{t('home.owedToMe')}</span></div>
        {list('owed_to_me').length || owedProjects.length ? <ul className="list">{list('owed_to_me').map(Row)}{owedProjects.map((p) => <li key={p.id}><button className="row" onClick={() => go('project', { id: p.id })}><span className="ico pending"><I.clock /></span><span className="row-main"><span className="row-name">{p.client || p.name}</span><span className="row-sub">{t('debt.projectLeft', { name: p.name })}</span></span><span className="row-end"><span className="amt num">{money(p.currency, p.fin.remaining)}</span><span className="chip pending">{t('debt.pending')}</span></span></button></li>)}</ul> : <Empty title={t('debt.noneOwedToMe')} />}</div>
      <div className="group"><div className="group-title"><span>{t('home.iOwe')}</span></div>{list('i_owe').length ? <ul className="list">{list('i_owe').map(Row)}</ul> : <Empty title={t('debt.noneIOwe')} />}</div>
      {closed.length > 0 && <div className="group"><div className="group-title"><span>{t('debt.history')}</span><button onClick={() => setShow(show === 'open' ? 'closed' : 'open')}>{show === 'open' ? t('c.show') : t('c.hide')}</button></div>{show === 'closed' && <ul className="list">{closed.map(Row)}</ul>}</div>}
    </>
  );
}
export function DebtDetail({ id }) {
  const { back, openSheet, confirm, toast, bump, go } = useApp();
  const { data, error, reload } = useData(`/debts/${id}`);
  if (error && !data) return <><Top title={t('qa.debt')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  if (!data) return <><Top title={t('qa.debt')} onBack={back} /><Skeleton rows={4} /></>;
  const d = data.debt, [cls, txt] = dstatus(d), pct = d.amount ? Math.round((d.paid / d.amount) * 100) : 0;
  const cancel = async () => { if (!(await confirm({ title: t('debt.cancelTitle'), text: t('debt.cancelText'), okLabel: t('c.yes'), danger: true }))) return; try { await api(`/debts/${id}/cancel`, { method: 'POST', body: {} }); toast(t('ok.saved')); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <>
      <Top title={d.person} kicker={d.dir === 'i_owe' ? t('debt.iOwe') : t('debt.owedToMe')} onBack={back} />
      <div className="card pad"><div className="row-flex" style={{ justifyContent: 'space-between' }}><span className={`chip ${cls}`}>{txt}</span><span className="muted">{t('debt.total')}: <b className="num">{money(d.currency, d.amount)}</b></span></div><div className="big-amt num" style={{ margin: '8px 0' }}>{money(d.currency, d.left)}</div><span className="muted">{t('debt.left')}</span><div style={{ marginTop: 10 }}><Progress pct={pct} /></div><div className="muted mt" style={{ fontSize: 14 }}>{t('debt.paid')}: {money(d.currency, d.paid)} ({pct}%)</div></div>
      <div className="info mt">{d.due && <div className="info-row"><span className="info-label">{t('debt.due')}</span><span className="info-value">{fmtDate(d.due)}</span></div>}{d.client && <div className="info-row"><span className="info-label">{t('f.client')}</span><button className="info-value link-btn" onClick={() => go('client', { id: d.client_id })}>{d.client}</button></div>}{d.note && <div className="info-row"><span className="info-label">{t('f.note')}</span><span className="info-value">{d.note}</span></div>}</div>
      {d.status !== 'cancelled' && d.left > 0 && <div className="actions"><button className="btn btn-accent" onClick={() => openSheet('debtpay', { debt: d })}><I.plus width={20} height={20} /> {t('debt.addPayment')}</button></div>}
      <div className="group"><div className="group-title"><span>{t('debt.payments')}</span></div>{data.payments.filter((p) => p.kind !== 'debt').length ? <ul className="list">{data.payments.filter((p) => p.kind !== 'debt').map((p) => <li key={p.id}><button className={`row ${p.status === 'cancelled' ? 'cancelled' : ''}`} onClick={() => go('tx', { id: p.id })}><span className="ico debt"><I.doc /></span><span className="row-main"><span className="row-name">{p.title}</span><span className="row-sub">{fmtDate(p.date)} · {p.account}</span></span><span className="amt debt num">{money(p.currency, p.amount)}</span></button></li>)}</ul> : <Empty title={t('debt.noPayments')} />}</div>
      {d.status !== 'cancelled' && <button className="btn btn-danger block mt2" onClick={cancel}>{t('debt.cancel')}</button>}
      <div className="group"><div className="group-title"><span>{t('c.history')}</span></div><ul className="list">{data.history.map((h) => <li key={h.id} className="row no-ico"><span className="row-main"><span className="row-name" style={{ whiteSpace: 'normal' }}>{h.t}</span><span className="row-sub">{fmtTs(h.ts)}</span></span></li>)}</ul></div>
    </>
  );
}
