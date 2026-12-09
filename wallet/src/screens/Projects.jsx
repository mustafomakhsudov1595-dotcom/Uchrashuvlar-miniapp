import { useState } from 'react';
import { t } from '../i18n/index.js';
import { api } from '../api.js';
import { useApp, useData } from '../store.jsx';
import { fmtTs, Chips, Empty, ErrorBox, I, Progress, Skeleton, Top, curLine, fmtDate, money, relDay } from '../ui.jsx';
import { openLink } from '../telegram.js';
import { TxGroups } from './shared.jsx';

const STATUS_CLASS = { active: 'good', pending: 'warn', done: 'transfer', cancelled: 'pending' };
const ST = ['all', 'active', 'pending', 'done', 'cancelled'];

export default function Projects() {
  const { filters, setFilter, openSheet, go } = useApp();
  const f = filters.proj || { status: 'all' }, set = (p) => setFilter('proj', (x) => ({ ...x, ...p }));
  const { data, error, reload } = useData('/projects', { status: f.status, q: f.q });
  return (
    <>
      <Top title={t('nav.proj')} right={<button className="icon-btn filled" aria-label={t('qa.project')} onClick={() => openSheet('project')}><I.plus /></button>} />
      <label className="input row-flex" style={{ padding: '0 12px' }}><I.search width={18} height={18} /><input style={{ border: 0, outline: 0, background: 'none', color: 'inherit', font: 'inherit', width: '100%', minHeight: 44 }} value={f.q || ''} onChange={(e) => set({ q: e.target.value })} placeholder={t('proj.searchPh')} aria-label={t('c.search')} /></label>
      <div className="mt"><Chips value={f.status || 'all'} onChange={(v) => set({ status: v })} options={ST.map((s) => [s, t(s === 'all' ? 'c.all' : 'pstatus.' + s)])} /></div>
      <div className="mt">
        {error && !data ? <ErrorBox error={error} onRetry={reload} /> : !data ? <Skeleton rows={3} h={110} /> : data.projects.length ? (
          <div style={{ display: 'grid', gap: 12 }}>{data.projects.map((p) => <ProjectCard key={p.id} p={p} onClick={() => go('project', { id: p.id })} />)}</div>
        ) : <Empty title={f.q || f.status !== 'all' ? t('proj.noneFilter') : t('proj.none')} text={f.q || f.status !== 'all' ? undefined : t('proj.noneHint')} action={t('qa.project')} onAction={() => openSheet('project')} />}
      </div>
    </>
  );
}
export function ProjectCard({ p, onClick }) {
  const f = p.fin;
  return (
    <button type="button" className="card pad" style={{ textAlign: 'left', width: '100%' }} onClick={onClick}>
      <div className="row-flex" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 17 }}>{p.name}</b><span className={`chip ${STATUS_CLASS[p.status]}`}>{t('pstatus.' + p.status)}</span></div>
      {p.client && <div className="muted" style={{ fontSize: 14 }}><I.user width={14} height={14} style={{ verticalAlign: -2 }} /> {p.client}</div>}
      <div className="grid2 mt" style={{ gap: 8, gridTemplateColumns: '1fr 1fr' }}>
        <div><div className="stat-note">{t('proj.price')}</div><b className="num">{money(p.currency, f.price)}</b></div><div><div className="stat-note">{t('proj.received')}</div><b className="num" style={{ color: 'var(--inc)' }}>{money(p.currency, f.received)}</b></div>
        <div><div className="stat-note">{t('proj.remaining')}</div><b className="num">{money(p.currency, f.remaining)}</b></div><div><div className="stat-note">{t('proj.expenses')}</div><b className="num" style={{ color: 'var(--exp)' }}>{money(p.currency, f.expenses)}</b></div>
      </div>
      <div style={{ marginTop: 10 }}><Progress pct={f.paidPct} /></div>
      {p.deadline && p.status !== 'done' && p.status !== 'cancelled' && <div className="stat-note" style={{ marginTop: 6 }}><I.cal width={13} height={13} style={{ verticalAlign: -2 }} /> {fmtDate(p.deadline)} · {relDay(p.daysLeft)}</div>}
    </button>
  );
}

const SECTIONS = ['overview', 'finance', 'client', 'tasks', 'payments', 'docs', 'history'];
export function ProjectDetail({ id }) {
  const { back, openSheet, filters, setFilter, confirm, toast, bump, go } = useApp();
  const { data, error, reload } = useData(`/projects/${id}`);
  const sec = ((filters.projSec || {})[id]) || 'overview', setSec = (s) => setFilter('projSec', (x) => ({ ...x, [id]: s }));
  if (error && !data) return <><Top title={t('nav.proj')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  if (!data) return <><Top title="…" onBack={back} /><Skeleton rows={4} h={90} /></>;
  const p = data.project, f = p.fin, c = p.currency;
  const del = async () => { if (!(await confirm({ title: t('proj.deleteTitle'), text: t('proj.deleteText'), okLabel: t('c.delete'), danger: true }))) return; try { await api(`/projects/${id}`, { method: 'DELETE' }); toast(t('ok.deleted')); back(); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  const setStatus = async (s) => { try { await api(`/projects/${id}`, { method: 'PUT', body: { status: s } }); toast(t('ok.saved')); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  const toggleTask = async (x) => { try { await api(`/tasks/${x.id}`, { method: 'PUT', body: { done: !x.done } }); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <>
      <Top title={p.name} kicker={t('nav.proj')} onBack={back} right={<button className="icon-btn filled" aria-label={t('c.edit')} onClick={() => openSheet('project', { project: p })}><I.edit /></button>} sub={<span className={`chip ${STATUS_CLASS[p.status]}`}>{t('pstatus.' + p.status)}</span>} />
      <div className="hero" style={{ paddingBottom: 26 }}>
        <span className="hero-kicker">{t('proj.remaining')}</span><div className="hero-big num">{money(c, f.remaining)}</div>
        <div className="hero-sub" style={{ fontSize: 14, fontWeight: 600 }}>{t('proj.received')} {money(c, f.received)} / {money(c, f.price)} · {f.paidPct}%</div>
        <div className="bar" style={{ marginTop: 12 }}><Progress pct={f.paidPct} /></div>
      </div>
      <div className="mt"><Chips value={sec} onChange={setSec} options={SECTIONS.map((s) => [s, t('psec.' + s)])} /></div>
      <div className="mt">
        {sec === 'overview' && (
          <>
            <div className="info">
              {p.client && <div className="info-row"><span className="info-label">{t('f.client')}</span><button className="info-value link-btn" onClick={() => go('client', { id: p.client_id })}>{p.client}</button></div>}
              <div className="info-row"><span className="info-label">{t('proj.price')}</span><span className="info-value num">{money(c, f.price)}</span></div>
              {p.deadline && <div className="info-row"><span className="info-label">{t('proj.deadline')}</span><span className="info-value">{fmtDate(p.deadline)} · {relDay(p.daysLeft)}</span></div>}
              {p.category && <div className="info-row"><span className="info-label">{t('f.category')}</span><span className="info-value">{p.category}</span></div>}
              <div className="info-row"><span className="info-label">{t('psec.tasks')}</span><span className="info-value">{p.tasksTotal - p.tasksOpen}/{p.tasksTotal}</span></div>
            </div>
            {p.description && <div className="card pad mt" style={{ whiteSpace: 'pre-wrap' }}>{p.description}</div>}
            <div className="actions two"><button className="btn btn-accent" onClick={() => openSheet('tx', { type: 'income', preset: { project_id: id, client_id: p.client_id, kind: 'sale' } })}><I.up width={20} height={20} /> {t('proj.addPayment')}</button><button className="btn btn-ghost" onClick={() => openSheet('tx', { type: 'expense', preset: { project_id: id } })}><I.downArrow width={20} height={20} /> {t('proj.addExpense')}</button></div>
            <div className="group"><div className="group-title"><span>{t('proj.status')}</span></div><Chips value={p.status} onChange={setStatus} options={['active', 'pending', 'done', 'cancelled'].map((s) => [s, t('pstatus.' + s)])} /></div>
            <button className="btn btn-danger block mt2" onClick={del}>{t('proj.delete')}</button>
          </>)}
        {sec === 'finance' && (
          <>
            <div className="grid2"><div className="stat"><span className="stat-label">{t('proj.price')}</span><span className="stat-val num">{money(c, f.price)}</span></div><div className="stat"><span className="stat-label">{t('proj.received')}</span><span className="stat-val income">{money(c, f.received)}</span></div>
              <div className="stat"><span className="stat-label">{t('proj.remaining')}</span><span className="stat-val">{money(c, f.remaining)}</span></div><div className="stat"><span className="stat-label">{t('proj.expenses')}</span><span className="stat-val expense">{money(c, f.expenses)}</span></div></div>
            <div className="card pad mt"><div className="row-flex" style={{ justifyContent: 'space-between' }}><b>{t('proj.realized')}</b><b className="num" style={{ fontSize: 20 }}>{money(c, f.realizedProfit)}</b></div><p className="hint muted" style={{ marginTop: 4 }}>{t('proj.realizedHint')}</p>
              <div className="row-flex" style={{ justifyContent: 'space-between', marginTop: 14 }}><b>{t('proj.expected')}</b><b className="num" style={{ fontSize: 20, color: 'var(--muted)' }}>{money(c, f.expectedProfit)}</b></div><p className="hint muted" style={{ marginTop: 4 }}>{t('proj.expectedHint')}</p>
              {f.overpaid > 0 && <div className="warn-box">{t('proj.overpaid', { v: money(c, f.overpaid) })}</div>}</div>
            <div className="group"><div className="group-title"><span>{t('proj.expenses')}</span></div><TxGroups items={data.expenses} emptyTitle={t('proj.noExpenses')} /></div>
          </>)}
        {sec === 'client' && (p.client ? (data.clientObj ? <div className="card pad"><b style={{ fontSize: 18 }}>{data.clientObj.name}</b>{data.clientObj.phone && <p><a href={`tel:${data.clientObj.phone}`}>{data.clientObj.phone}</a></p>}{data.clientObj.note && <p className="muted">{data.clientObj.note}</p>}<button className="btn btn-ghost sm mt" onClick={() => go('client', { id: p.client_id })}>{t('cli.open')}</button></div> : null) : <Empty title={t('proj.noClient')} action={t('c.edit')} onAction={() => openSheet('project', { project: p })} />)}
        {sec === 'tasks' && (
          <>
            {data.tasks.length ? <ul className="list">{data.tasks.map((x) => <li key={x.id}><button className="todo" role="checkbox" aria-checked={x.done} onClick={() => toggleTask(x)}><span className="box">{x.done && <I.check width={16} height={16} />}</span><span className="todo-text grow">{x.title}{x.due ? <span className="muted"> · {fmtDate(x.due)}</span> : null}</span></button></li>)}</ul> : <Empty title={t('task.none')} />}
            <button className="btn btn-ghost block mt" onClick={() => openSheet('task', { preset: { project_id: id } })}><I.plus width={20} height={20} /> {t('qa.task')}</button>
          </>)}
        {sec === 'payments' && (<><TxGroups items={data.payments} emptyTitle={t('proj.noPayments')} /><button className="btn btn-accent block mt" onClick={() => openSheet('tx', { type: 'income', preset: { project_id: id, client_id: p.client_id, kind: 'sale' } })}><I.plus width={20} height={20} /> {t('proj.addPayment')}</button></>)}
        {sec === 'docs' && (p.docs.length ? <ul className="list">{p.docs.map((d, i) => <li key={i}><button className="row" onClick={() => openLink(d.url)}><span className="ico"><I.link /></span><span className="row-main"><span className="row-name">{d.title}</span><span className="row-sub">{d.url}</span></span></button></li>)}</ul> : <Empty title={t('proj.noDocs')} text={t('proj.docsHint')} action={t('c.edit')} onAction={() => openSheet('project', { project: p })} />)}
        {sec === 'history' && <ul className="list">{data.history.map((h) => <li key={h.id} className="row no-ico"><span className="row-main"><span className="row-name" style={{ whiteSpace: 'normal' }}>{h.t}</span><span className="row-sub">{fmtTs(h.ts)}</span></span></li>)}</ul>}
      </div>
      {void curLine || void useState || void reload}
    </>
  );
}
