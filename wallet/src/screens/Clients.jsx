import { t } from '../i18n/index.js';
import { api } from '../api.js';
import { useApp, useData } from '../store.jsx';
import { fmtTs, Chips, Empty, ErrorBox, I, Skeleton, Top, curLine, money, fmtDate } from '../ui.jsx';
import { ProjectCard } from './Projects.jsx';
import { TxGroups } from './shared.jsx';

const FIL = ['all', 'active', 'debtors', 'archived'];
export default function Clients() {
  const { filters, setFilter, openSheet, go } = useApp();
  const f = filters.cli || { status: 'all', sort: 'recent' }, set = (p) => setFilter('cli', (x) => ({ ...x, ...p }));
  const { data, error, reload } = useData('/clients', { status: f.status, q: f.q, sort: f.sort });
  return (
    <>
      <Top title={t('nav.cli')} right={<button className="icon-btn filled" aria-label={t('qa.client')} onClick={() => openSheet('client')}><I.plus /></button>} />
      <label className="input row-flex" style={{ padding: '0 12px' }}><I.search width={18} height={18} /><input style={{ border: 0, outline: 0, background: 'none', color: 'inherit', font: 'inherit', width: '100%', minHeight: 44 }} value={f.q || ''} onChange={(e) => set({ q: e.target.value })} placeholder={t('cli.searchPh')} aria-label={t('c.search')} /></label>
      <div className="mt"><Chips value={f.status || 'all'} onChange={(v) => set({ status: v })} options={FIL.map((s) => [s, t('cfil.' + s)])} /></div>
      <div className="mt row-flex"><span className="muted" style={{ fontSize: 14 }}>{t('c.sort')}:</span><select className="input" style={{ minHeight: 40, width: 'auto' }} value={f.sort || 'recent'} onChange={(e) => set({ sort: e.target.value })} aria-label={t('c.sort')}><option value="recent">{t('sort.recent')}</option><option value="name">{t('sort.name')}</option><option value="owed">{t('sort.owed')}</option></select></div>
      <div className="mt">
        {error && !data ? <ErrorBox error={error} onRetry={reload} /> : !data ? <Skeleton rows={4} /> : data.clients.length ? (
          <ul className="list">{data.clients.map((c) => (
            <li key={c.id}><button className="row" onClick={() => go('client', { id: c.id })}><span className="ico"><I.user /></span><span className="row-main"><span className="row-name">{c.name}</span><span className="row-sub">{c.phone || t('cli.projectsN', { n: c.stats.orders })}</span></span><span className="row-end">{Object.keys(c.stats.owed).length ? <><span className="amt num">{curLine(c.stats.owed)}</span><span className="chip warn">{t('cli.owes')}</span></> : <span className="chip">{t('cli.projectsN', { n: c.stats.orders })}</span>}</span></button></li>))}</ul>
        ) : <Empty title={f.q || f.status !== 'all' ? t('cli.noneFilter') : t('cli.none')} text={f.q || f.status !== 'all' ? undefined : t('cli.noneHint')} action={t('qa.client')} onAction={() => openSheet('client')} />}
      </div>
    </>
  );
}
export function ClientDetail({ id }) {
  const { back, openSheet, confirm, toast, bump, go } = useApp();
  const { data, error, reload } = useData(`/clients/${id}`);
  if (error && !data) return <><Top title={t('nav.cli')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  if (!data) return <><Top title="…" onBack={back} /><Skeleton rows={4} /></>;
  const c = data.client, s = c.stats;
  const archive = async () => { try { await api(`/clients/${id}`, { method: 'PUT', body: { status: c.status === 'archived' ? 'active' : 'archived' } }); toast(t('ok.saved')); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  const del = async () => { if (!(await confirm({ title: t('cli.deleteTitle'), text: t('cli.deleteText'), okLabel: t('c.delete'), danger: true }))) return; try { await api(`/clients/${id}`, { method: 'DELETE' }); toast(t('ok.deleted')); back(); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <>
      <Top title={c.name} kicker={t('nav.cli')} onBack={back} right={<button className="icon-btn filled" aria-label={t('c.edit')} onClick={() => openSheet('client', { client: c })}><I.edit /></button>} sub={c.phone ? <a href={`tel:${c.phone}`}><I.phone width={14} height={14} style={{ verticalAlign: -2 }} /> {c.phone}</a> : undefined} />
      <div className="grid2"><div className="stat"><span className="stat-label">{t('cli.orders')}</span><span className="stat-val">{s.orders}</span><span className="stat-note">{t('cli.activeN', { n: s.active })} · {t('cli.doneN', { n: s.completed })}</span></div>
        <div className="stat"><span className="stat-label">{t('cli.paid')}</span><span className="stat-val income">{curLine(s.paid)}</span></div><div className="stat wide"><span className="stat-label">{t('cli.outstanding')}</span><span className="stat-val">{curLine(s.owed)}</span></div></div>
      {c.note && <div className="card pad mt">{c.note}</div>}
      <div className="group"><div className="group-title"><span>{t('nav.proj')}</span><button onClick={() => openSheet('project', {})}>+ {t('qa.project')}</button></div>{data.projects.length ? <div style={{ display: 'grid', gap: 12 }}>{data.projects.map((p) => <ProjectCard key={p.id} p={p} onClick={() => go('project', { id: p.id })} />)}</div> : <Empty title={t('cli.noProjects')} />}</div>
      {data.debts.length > 0 && <div className="group"><div className="group-title"><span>{t('fin.debts')}</span></div><ul className="list">{data.debts.map((d) => <li key={d.id}><button className="row" onClick={() => go('debt', { id: d.id })}><span className="ico debt"><I.doc /></span><span className="row-main"><span className="row-name">{d.person}</span><span className="row-sub">{d.dir === 'i_owe' ? t('debt.iOwe') : t('debt.owedToMe')}</span></span><span className="amt debt num">{money(d.currency, d.left)}</span></button></li>)}</ul></div>}
      <div className="group"><div className="group-title"><span>{t('cli.payments')}</span></div><TxGroups items={data.payments} emptyTitle={t('cli.noPayments')} /></div>
      <div className="group"><div className="group-title"><span>{t('c.log')}</span></div><ul className="list">{data.history.map((h) => <li key={h.id} className="row no-ico"><span className="row-main"><span className="row-name" style={{ whiteSpace: 'normal' }}>{h.t}</span><span className="row-sub">{fmtTs(h.ts)}</span></span></li>)}</ul></div>
      <div className="actions two"><button className="btn btn-ghost" onClick={archive}>{c.status === 'archived' ? t('cli.restore') : t('cli.archive')}</button><button className="btn btn-danger" onClick={del}>{t('c.delete')}</button></div>
      {void fmtDate || void reload}
    </>
  );
}
