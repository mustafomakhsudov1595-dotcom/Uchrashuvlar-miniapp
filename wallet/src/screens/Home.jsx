import { useState } from 'react';
import { t } from '../i18n/index.js';
import { api } from '../api.js';
import { useApp, useData } from '../store.jsx';
import { Empty, ErrorBox, I, Money, Seg, Sheet, Skeleton, Top, curLine, money, relDay, fmtDate } from '../ui.jsx';
import { TxRow, Chev } from './shared.jsx';

const PERIODS = [['today', 'period.today'], ['week', 'period.week'], ['month', 'period.month'], ['year', 'period.year'], ['custom', 'period.custom']];

export default function Home() {
  const { boot, go, setTab, openSheet, filters, setFilter } = useApp();
  const pf = filters.home || { period: 'month' };
  const q = pf.period === 'custom' ? { period: 'custom', from: pf.from, to: pf.to } : { period: pf.period };
  const { data: d, error, loading, reload } = useData('/dashboard', q);
  const setPeriod = (p) => { if (p === 'custom') return openSheet('period', { value: pf, onApply: (r) => setFilter('home', { period: 'custom', ...r }) }); setFilter('home', { period: p }); };
  const openTx = (extra) => { setFilter('tx', { ...extra, period: pf.period, from: pf.from, to: pf.to }); setTab('fin'); setFilter('finTab', { v: 'tx' }); };
  if (boot.newUser) return <Onboarding />;
  const cards = (boot.settings.cards || []).filter((c) => !(boot.settings.hiddenCards || []).includes(c));
  const main = cards.filter((c) => ['income', 'expense', 'profit'].includes(c)), extra = cards.filter((c) => !['income', 'expense', 'profit'].includes(c));
  const lbl = pf.period === 'custom' ? `${fmtDate(pf.from)} — ${fmtDate(pf.to)}` : t('period.' + pf.period);
  const plLine = (key) => (d ? curLine(Object.fromEntries(Object.entries(d.pl).map(([c, v]) => [c, v[key]]))) : '…');
  const renderCard = (c) => {
    if (!d) return null;
    const S = { income: [t('home.income'), plLine('income'), 'income', () => openTx({ type: 'income', kind: 'pl' }), I.up], expense: [t('home.expense'), plLine('expense'), 'expense', () => openTx({ type: 'expense', kind: 'pl' }), I.downArrow], profit: [t('home.profit'), plLine('profit'), 'profit', () => go('reports'), I.chart],
      owedToMe: [t('home.owedToMe'), curLine(d.owedToMe), '', () => { setFilter('finTab', { v: 'debts' }); setTab('fin'); }, I.doc, Object.keys(d.owedBreakdown.projects).length ? t('home.incProjects') : ''], iOwe: [t('home.iOwe'), curLine(d.iOwe), '', () => { setFilter('finTab', { v: 'debts' }); setTab('fin'); }, I.doc],
      upcoming: [t('home.upcoming'), d.upcoming.length ? String(d.upcoming.length) : '—', '', () => go('upcoming'), I.clock, d.upcoming[0] ? `${d.upcoming[0].title} · ${relDay(d.upcoming[0].days)}` : ''], projects: [t('home.projects'), String(d.activeProjects), '', () => { setFilter('proj', { status: 'active' }); setTab('proj'); }, I.folder], tasks: [t('home.tasks'), String(d.pendingTasks), '', () => go('tasks'), I.task, d.overdueTasks ? t('home.overdueTasks', { n: d.overdueTasks }) : ''] }[c];
    if (!S) return null;
    const Ic = S[4];
    return <button key={c} type="button" className="stat" onClick={S[3]}><span className="stat-label"><Ic width={16} height={16} />{S[0]}</span><span className={`stat-val ${S[2]}`}>{S[1]}</span>{S[5] && <span className="stat-note">{S[5]}</span>}</button>;
  };
  return (
    <>
      <Top title={t('nav.home')} sub={t('home.sub')} right={<><button className="icon-btn filled" aria-label={t('c.search')} onClick={() => go('search')}><I.search /></button><button className="icon-btn filled" aria-label={t('nav.settings')} onClick={() => go('settings')}><I.gear /></button></>} />
      {error && !d ? <ErrorBox error={error} onRetry={reload} /> : !d ? <Skeleton rows={4} h={90} /> : (
        <>
          <button type="button" className="hero" onClick={() => { setFilter('finTab', { v: 'accounts' }); setTab('fin'); }} aria-label={t('home.totalMoney')}>
            <span className="hero-kicker">{t('home.totalMoney')}</span>
            {Object.entries(d.total).length ? Object.entries(d.total).map(([c, v], i) => <div key={c} className={i === 0 ? 'hero-big' : 'hero-sub'}><Money cur={c} v={v} /></div>) : <div className="hero-big">0</div>}
            <span className="hero-accs" style={{ display: 'flex' }} role="list">{d.accounts.map((a) => <span key={a.id} className="hero-acc" role="listitem" onClick={(e) => { e.stopPropagation(); go('account', { id: a.id }); }}>{a.icon} {a.name}<b>{money(a.currency, a.balance)}</b></span>)}</span>
          </button>
          <div className="group"><div className="group-title"><span>{t('home.quick')}</span></div>
            <div className="quick">{[['income', I.up, t('qa.income'), 'income'], ['expense', I.downArrow, t('qa.expense'), 'expense'], ['transfer', I.swap, t('qa.transfer'), 'transfer'], ['debt', I.doc, t('qa.debt'), 'debt'], ['client', I.user, t('qa.client'), ''], ['project', I.folder, t('qa.project'), ''], ['task', I.task, t('qa.task'), ''], ['quick', I.spark, t('qa.write'), '']].map(([k, Ic, label, cls]) => <button key={k} type="button" className="qa" onClick={() => (k === 'income' || k === 'expense' ? openSheet('tx', { type: k }) : openSheet(k))}><span className={`ico ${cls}`}><Ic /></span>{label}</button>)}</div>
          </div>
          <div className="group"><div className="group-title"><span>{t('home.summary')} · {lbl}</span><button onClick={() => openSheet('cards')}>{t('home.customize')}</button></div>
            <Seg value={pf.period} onChange={setPeriod} options={PERIODS.map(([v, k]) => [v, t(k)])} />
            <div className="grid2 mt">{main.map(renderCard)}</div>
            {extra.length > 0 && <details className="more mt" open><summary>{t('home.more')} <I.right width={18} height={18} /></summary><div className="grid2">{extra.map(renderCard)}</div></details>}
          </div>
          <div className="group"><div className="group-title"><span>{t('home.recent')}</span><button onClick={() => { setFilter('tx', { period: 'all' }); setFilter('finTab', { v: 'tx' }); setTab('fin'); }}>{t('c.all')}</button></div>
            {d.recent.length ? <ul className="list">{d.recent.map((x) => <li key={x.id}><TxRow tx={x} onClick={() => go('tx', { id: x.id })} /></li>)}</ul> : <Empty title={t('tx.none')} text={t('tx.noneHint')} action={t('qa.income')} onAction={() => openSheet('tx', { type: 'income' })} />}
          </div>
          {loading && <span className="sr" aria-live="polite">{t('c.loading')}</span>}
        </>
      )}
    </>
  );
}

function Onboarding() {
  const { openSheet } = useApp();
  const [legacy, setLegacy] = useState(undefined);
  useState(() => { api('/legacy').then(setLegacy).catch(() => setLegacy(null)); });
  const { go } = useApp();
  return (
    <>
      <Top title={t('onb.title')} sub={t('onb.sub')} />
      <Empty title={t('onb.createFirst')} text={t('onb.text')} action={t('acc.first')} onAction={() => openSheet('account', { first: true })} icon={<span className="ico income"><I.wallet /></span>} />
      {legacy && legacy.found && <div className="card pad mt2"><b>{t('legacy.title')}</b><p className="muted" style={{ margin: '6px 0 12px' }}>{t('legacy.text', legacy.summary || {})}</p><button className="btn btn-ghost sm" onClick={() => go('import')}>{t('legacy.open')}</button></div>}
      <div className="group"><div className="group-title"><span>{t('onb.try')}</span></div><div className="card pad"><p>{t('onb.nlText')}</p></div></div>
    </>
  );
}

export function CardsSheet() {
  const { boot, requestClose, closeSheet, bump, toast } = useApp();
  const [order, setOrder] = useState([...boot.settings.cards]), [hidden, setHidden] = useState([...(boot.settings.hiddenCards || [])]);
  const move = (i, d) => setOrder((o) => { const n = [...o]; const j = i + d; if (j < 0 || j >= n.length) return n; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const save = async () => { try { await api('/settings', { method: 'PUT', body: { cards: order, hiddenCards: hidden } }); toast(t('ok.saved')); closeSheet(); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <Sheet title={t('home.customize')} onClose={requestClose} footer={<><button className="btn btn-ghost" onClick={requestClose}>{t('c.cancel')}</button><button className="btn btn-accent" onClick={save}>{t('c.save')}</button></>}>
      <p className="muted" style={{ margin: '6px 0 12px' }}>{t('home.customizeHint')}</p>
      <ul className="list">{order.map((c, i) => (
        <li key={c} className="row no-ico" style={{ minHeight: 56 }}>
          <button type="button" className="toggle" role="switch" aria-checked={!hidden.includes(c)} style={{ padding: 0 }} onClick={() => setHidden((h) => (h.includes(c) ? h.filter((x) => x !== c) : [...h, c]))}><span><b>{t('card.' + c)}</b></span><span className="sw" /></button>
          <span className="row-flex"><button className="icon-btn" onClick={() => move(i, -1)} aria-label="↑" disabled={i === 0}><I.up width={18} height={18} /></button><button className="icon-btn" onClick={() => move(i, 1)} aria-label="↓" disabled={i === order.length - 1}><I.downArrow width={18} height={18} /></button></span>
        </li>))}</ul>
    </Sheet>
  );
}
export { Chev };
