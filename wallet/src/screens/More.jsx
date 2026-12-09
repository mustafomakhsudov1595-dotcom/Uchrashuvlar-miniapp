import { useEffect, useRef, useState } from 'react';
import { t, LANGS } from '../i18n/index.js';
import { api } from '../api.js';
import { useApp, useData, useSubmit } from '../store.jsx';
import { Chips, Empty, ErrorBox, Field, I, Seg, Skeleton, Spinner, Toggle, Top, curLine, fmtDate, money, relDay } from '../ui.jsx';
import { ASK_EXAMPLES } from '../../worker/nlp.js';
import { amountOf, AccountSelect } from '../forms.jsx';
import { Chev } from './shared.jsx';

export default function More() {
  const { go, setTab, setFilter, boot } = useApp();
  const items = [['tasks', I.task, t('more.tasks'), t('more.tasksSub')], ['reports', I.chart, t('more.reports'), t('more.reportsSub')], ['assistant', I.spark, t('more.assistant'), t('more.assistantSub')], ['search', I.search, t('more.search'), t('more.searchSub')],
    ['recurring', I.repeat, t('more.recurring'), t('more.recurringSub')], ['categories', I.tag, t('more.categories'), t('more.categoriesSub')], ['settings', I.gear, t('more.settings'), t('more.settingsSub')], ['help', I.help, t('more.help'), t('more.helpSub')]];
  void setTab; void setFilter; void boot;
  return (
    <>
      <Top title={t('nav.more')} />
      <ul className="list">{items.map(([v, Ic, l, s]) => <li key={v}><button className="row" onClick={() => go(v)}><span className="ico"><Ic /></span><span className="row-main"><span className="row-name">{l}</span><span className="row-sub">{s}</span></span><Chev /></button></li>)}</ul>
    </>
  );
}

/* ---------- vazifalar ---------- */
export function Tasks() {
  const { back, openSheet, toast, bump, confirm, boot } = useApp();
  const { data, error, reload } = useData('/tasks'), [show, setShow] = useState('open');
  if (error && !data) return <><Top title={t('more.tasks')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  const list = (data?.tasks || []).filter((x) => (show === 'open' ? !x.done : show === 'done' ? x.done : true));
  const toggle = async (x) => { try { await api(`/tasks/${x.id}`, { method: 'PUT', body: { done: !x.done } }); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  const del = async (x) => { if (!(await confirm({ title: t('task.deleteTitle'), text: x.title, okLabel: t('c.delete'), danger: true }))) return; try { await api(`/tasks/${x.id}`, { method: 'DELETE' }); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <>
      <Top title={t('more.tasks')} kicker={t('nav.more')} onBack={back} right={<button className="icon-btn filled" aria-label={t('qa.task')} onClick={() => openSheet('task')}><I.plus /></button>} />
      <Chips value={show} onChange={setShow} options={[['open', t('task.open')], ['done', t('task.done')], ['all', t('c.all')]]} />
      <div className="mt">{!data ? <Skeleton rows={3} /> : list.length ? <ul className="list">{list.map((x) => (
        <li key={x.id} className="row-flex"><button className="todo grow" role="checkbox" aria-checked={x.done} onClick={() => toggle(x)}><span className="box">{x.done && <I.check width={16} height={16} />}</span><span className="grow"><span className="todo-text">{x.title}</span><span className="row-sub" style={{ display: 'block', color: !x.done && x.due && x.due < boot.today ? 'var(--exp)' : undefined }}>{x.due ? `${fmtDate(x.due)} · ${relDay(Math.round((Date.parse(x.due) - Date.parse(boot.today)) / 86400000))}` : t('task.noDue')}{x.project ? ` · ${x.project}` : ''}</span></span></button><button className="icon-btn" aria-label={t('c.delete')} onClick={() => del(x)}><I.trash width={18} height={18} /></button></li>))}</ul> : <Empty title={t('task.none')} text={t('task.noneHint')} action={t('qa.task')} onAction={() => openSheet('task')} />}</div>
    </>
  );
}

/* ---------- hisobotlar ---------- */
const RPER = [['month', 'period.month'], ['last_month', 'period.lastMonth'], ['week', 'period.week'], ['year', 'period.year'], ['all', 'period.all'], ['custom', 'period.custom']];
export function Reports() {
  const { back, filters, setFilter, openSheet, go } = useApp();
  const f = filters.rep || { period: 'month' };
  const { data, error, reload } = useData('/report', f.period === 'custom' ? { period: 'custom', from: f.from, to: f.to } : { period: f.period });
  const [cur, setCur] = useState('');
  const pick = (p) => { if (p === 'custom') return openSheet('period', { value: f, onApply: (r) => setFilter('rep', { period: 'custom', ...r }) }); setFilter('rep', { period: p }); };
  if (error && !data) return <><Top title={t('more.reports')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  const cc = cur && data?.currencies.includes(cur) ? cur : data?.currencies[0];
  return (
    <>
      <Top title={t('more.reports')} kicker={t('nav.more')} onBack={back} />
      <Chips value={f.period} onChange={pick} options={RPER.map(([v, k]) => [v, t(k)])} />
      {!data ? <div className="mt"><Skeleton rows={4} h={80} /></div> : (
        <>
          <p className="muted mt">{fmtDate(data.period.from === '0000-01-01' ? '' : data.period.from)}{data.period.from !== '0000-01-01' ? ' — ' : ''}{data.period.to === '9999-12-31' ? t('period.all') : fmtDate(data.period.to)}</p>
          {data.count === 0 ? <Empty title={t('rep.empty')} text={t('rep.emptyHint')} /> : (
            <>
              <div className="card pad mt" style={{ display: 'grid', gap: 10 }}>{Object.entries(data.pl).map(([c, v]) => (
                <div key={c}><p>{t('rep.sentence1', { inc: money(c, v.income), exp: money(c, v.expense) })}</p><p><b>{t('rep.profitIs')}: <span className="num">{money(c, v.profit)}</span></b> <span className="chip">{c}</span></p></div>))}
                {data.categories[0] && <p>{t('rep.topCategory', { name: `${data.categories[0].icon} ${data.categories[0].name}`, v: money(data.categories[0].currency, data.categories[0].amount) })}</p>}
                <p className="hint muted" style={{ fontSize: 13 }}>{t('rep.basis')}</p></div>
              {data.categories.length > 0 && <div className="group"><div className="group-title"><span>{t('rep.byCategory')}</span></div><div className="card pad"><div className="bars">{data.categories.slice(0, 8).map((c) => { const max = data.categories.filter((x) => x.currency === c.currency)[0].amount; return <button key={c.currency + c.id} className="bar-row" style={{ textAlign: 'left' }} onClick={() => { setFilter('tx', { period: f.period, from: f.from, to: f.to, type: 'expense', kind: 'pl', category_id: c.id === '-' ? undefined : c.id }); go('txlist'); }}><div className="l"><span>{c.icon} {c.name}</span><span className="num">{money(c.currency, c.amount)}</span></div><div className="progress"><i style={{ width: `${(c.amount / max) * 100}%`, background: 'var(--exp)' }} /></div></button>; })}</div></div></div>}
              {data.projects.length > 0 && <div className="group"><div className="group-title"><span>{t('rep.byProject')}</span></div><ul className="list">{data.projects.slice(0, 10).map((p) => <li key={p.currency + p.id}><button className="row no-ico" onClick={() => go('project', { id: p.id })}><span className="row-main"><span className="row-name">{p.name}</span><span className="row-sub">{t('rep.income')} {money(p.currency, p.income)} · {t('rep.expense')} {money(p.currency, p.expense)}</span></span><span className="amt num">{money(p.currency, p.profit)}</span></button></li>)}</ul></div>}
            </>)}
          {data.currencies.length > 0 && <div className="group"><div className="group-title"><span>{t('rep.chartTitle', { cur: cc })}</span></div>{data.currencies.length > 1 && <div style={{ marginBottom: 10 }}><Chips value={cc} onChange={setCur} options={data.currencies.map((c) => [c, c])} /></div>}<MonthChart months={data.months} cur={cc} /></div>}
        </>)}
    </>
  );
}
function MonthChart({ months, cur }) {
  const W = 340, H = 190, pad = { l: 8, r: 8, t: 14, b: 26 }, vals = months.flatMap((m) => [m.pl[cur].income, m.pl[cur].expense]), max = Math.max(1, ...vals), bw = (W - pad.l - pad.r) / months.length;
  const short = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)} mln` : n >= 1e3 ? `${Math.round(n / 1e3)} ming` : String(n));
  return (
    <div className="card pad">
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('rep.chartTitle', { cur })}>
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--line)" /><text x={pad.l} y={10} fontSize="10" fill="var(--muted)">{short(max)} {cur}</text>
        {months.map((m, i) => { const x = pad.l + i * bw, ch = H - pad.t - pad.b, hi = (m.pl[cur].income / max) * ch, he = (m.pl[cur].expense / max) * ch; return (<g key={m.ym}><rect x={x + bw * 0.12} y={H - pad.b - hi} width={bw * 0.36} height={hi} rx="3" fill="var(--inc)" /><rect x={x + bw * 0.52} y={H - pad.b - he} width={bw * 0.36} height={he} rx="3" fill="var(--exp)" /><text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--muted)">{m.ym.slice(5)}.{m.ym.slice(2, 4)}</text></g>); })}
      </svg>
      <div className="row-flex" style={{ gap: 16, fontSize: 13 }}><span><i style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--inc)', borderRadius: 3 }} /> {t('rep.income')}</span><span><i style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--exp)', borderRadius: 3 }} /> {t('rep.expense')}</span></div>
      <p className="hint muted" style={{ marginTop: 6, fontSize: 13 }}>{t('rep.chartNote', { cur })}</p>
    </div>
  );
}

/* ---------- yordamchi ---------- */
export function Assistant({ q }) {
  const { back } = useApp();
  const [msgs, setMsgs] = useState([]), [text, setText] = useState(''), [busy, run] = useSubmit(), end = useRef(null), started = useRef(false);
  const ask = (v) => run(async () => {
    const s = (v ?? text).trim(); if (!s) return; setText(''); setMsgs((m) => [...m, { me: true, text: s }]);
    try { const r = await api('/ask', { method: 'POST', body: { text: s } }); setMsgs((m) => [...m, { text: r.text, basis: r.basis }]); } catch (e) { setMsgs((m) => [...m, { text: e.message }]); }
  });
  useEffect(() => { if (q && !started.current) { started.current = true; ask(q); } }, []); // eslint-disable-line
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);
  return (
    <>
      <Top title={t('more.assistant')} kicker={t('nav.more')} onBack={back} sub={t('ai.sub')} />
      <div className="chat">
        {!msgs.length && <div className="bubble bot">{t('ai.hello')}</div>}
        {msgs.map((m, i) => <div key={i} className={`bubble ${m.me ? 'me' : 'bot'}`}>{m.text}{m.basis && <small>{m.basis}</small>}</div>)}
        {busy && <div className="bubble bot"><Spinner /></div>}
        <div ref={end} />
      </div>
      <div className="chips mt" style={{ flexWrap: 'wrap', overflow: 'visible' }}>{ASK_EXAMPLES.map((e) => <button key={e} type="button" onClick={() => ask(e)}>{e}</button>)}</div>
      <div className="nl" style={{ position: 'sticky', bottom: 'calc(var(--tabbar-h) + var(--safe-bottom) + 8px)' }}><input className="input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') ask(); }} placeholder={t('ai.placeholder')} aria-label={t('more.assistant')} /><button className="btn btn-accent" onClick={() => ask()} disabled={busy || !text.trim()} aria-label={t('c.next')}><I.send /></button></div>
    </>
  );
}

/* ---------- qidiruv ---------- */
const SR = { tx: ['tx', I.wallet], project: ['project', I.folder], client: ['client', I.user], debt: ['debt', I.doc], task: ['tasks', I.task], account: ['account', I.bank] };
export function Search() {
  const { back, go } = useApp();
  const [q, setQ] = useState(''), [res, setRes] = useState(null), [err, setErr] = useState(null);
  useEffect(() => { if (!q.trim()) { setRes(null); return undefined; } const h = setTimeout(() => api('/search', { query: { q } }).then((r) => { setRes(r.results); setErr(null); }).catch(setErr), 250); return () => clearTimeout(h); }, [q]);
  return (
    <>
      <Top title={t('more.search')} onBack={back} />
      <label className="input row-flex" style={{ padding: '0 12px' }}><I.search width={18} height={18} /><input style={{ border: 0, outline: 0, background: 'none', color: 'inherit', font: 'inherit', width: '100%', minHeight: 44 }} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search.ph')} aria-label={t('c.search')} /></label>
      <div className="mt">{err ? <ErrorBox error={err} /> : res === null ? <p className="muted">{t('search.hint')}</p> : res.length ? <ul className="list">{res.map((r) => { const [v, Ic] = SR[r.type]; return <li key={r.type + r.id}><button className="row" onClick={() => go(v, v === 'tasks' ? {} : { id: r.id })}><span className="ico"><Ic /></span><span className="row-main"><span className="row-name">{r.title}</span><span className="row-sub">{r.sub}</span></span><span className="row-end">{r.amount !== undefined && <span className="amt num">{money(r.currency, r.amount)}</span>}<span className="chip">{t('stype.' + r.type)}</span></span></button></li>; })}</ul> : <Empty title={t('search.none')} text={t('search.noneHint')} />}</div>
    </>
  );
}

/* ---------- yaqin to'lovlar ---------- */
export function Upcoming() {
  const { back, go, confirm, toast, bump } = useApp();
  const { data, error, reload } = useData('/dashboard', { period: 'month' });
  if (error && !data) return <><Top title={t('home.upcoming')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  const payRec = async (u) => { if (!(await confirm({ title: t('rec.saveNow'), text: `${u.title} — ${money(u.currency, u.amount)}`, okLabel: t('c.save') }))) return; try { await api(`/recurring/${u.id}/pay`, { method: 'POST', body: {} }); toast(t('ok.expense')); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <>
      <Top title={t('home.upcoming')} onBack={back} sub={t('up.sub')} />
      {!data ? <Skeleton rows={3} /> : data.upcoming.length ? <ul className="list">{data.upcoming.map((u) => (
        <li key={u.kind + u.id}><button className="row" onClick={() => (u.kind === 'debt' ? go('debt', { id: u.id }) : u.kind === 'project' ? go('project', { id: u.id }) : payRec(u))}><span className={`ico ${u.type === 'receive' ? 'income' : u.type === 'deadline' ? '' : 'debt'}`}>{u.kind === 'recurring' ? <I.repeat /> : u.kind === 'project' ? <I.folder /> : <I.doc />}</span><span className="row-main"><span className="row-name">{u.title}</span><span className="row-sub">{fmtDate(u.date)} · {t('up.' + u.type)}</span></span><span className="row-end">{u.amount ? <span className="amt num">{money(u.currency, u.amount)}</span> : null}<span className={`chip ${u.days < 0 ? 'bad' : 'warn'}`}>{relDay(u.days)}</span></span></button></li>))}</ul> : <Empty title={t('up.none')} />}
    </>
  );
}

/* ---------- kategoriyalar ---------- */
export function Categories() {
  const { back, boot, bump, toast } = useApp();
  const [name, setName] = useState(''), [kind, setKind] = useState('expense'), [icon, setIcon] = useState('🏷'), [busy, run] = useSubmit();
  const add = () => run(async () => { if (!name.trim()) return; try { await api('/categories', { method: 'POST', body: { name: name.trim(), kind, icon } }); setName(''); toast(t('ok.saved')); await bump(); } catch (e) { toast(e.message, 'bad'); } });
  const hide = async (c) => { try { await api(`/categories/${c.id}`, { method: 'PUT', body: { hidden: !c.hidden } }); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <>
      <Top title={t('more.categories')} kicker={t('nav.more')} onBack={back} sub={t('cat.sub')} />
      {['income', 'expense'].map((k) => <div className="group" key={k}><div className="group-title"><span>{t('kind.' + k)}</span></div><ul className="list">{boot.categories.filter((c) => c.kind === k).map((c) => <li key={c.id} className="row-flex"><span className="ico" style={{ margin: '8px 0 8px 14px' }}>{c.icon}</span><span className="grow" style={c.hidden ? { opacity: 0.5 } : undefined}><b>{c.name}</b></span><button className="link-btn" style={{ marginRight: 10 }} onClick={() => hide(c)}>{c.hidden ? t('c.show') : t('c.hide')}</button></li>)}</ul></div>)}
      <div className="group"><div className="group-title"><span>{t('cat.add')}</span></div><div className="card pad"><Seg value={kind} onChange={setKind} options={[['expense', t('kind.expense')], ['income', t('kind.income')]]} /><div className="row2 mt"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('cat.namePh')} maxLength={40} aria-label={t('acc.name')} /><input className="input" value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={4} aria-label={t('acc.icon')} /></div><button className="btn btn-accent block mt" onClick={add} disabled={busy || !name.trim()}>{t('c.add')}</button></div></div>
    </>
  );
}

/* ---------- takroriy xarajatlar ---------- */
export function Recurring() {
  const { back, boot, bump, toast, confirm } = useApp();
  const { data, error, reload } = useData('/recurring'), [f, setF] = useState({ title: '', amount: '', account_id: '', day: '1', category_id: '' }), [busy, run] = useSubmit();
  const accs = boot.accounts.filter((a) => !a.archived);
  const add = () => run(async () => { const a = amountOf(f.amount); if (!f.title.trim() || !a) return toast(t('err.amount'), 'bad'); try { await api('/recurring', { method: 'POST', body: { title: f.title.trim(), amount: a, account_id: f.account_id || accs[0]?.id, day: Number(f.day), category_id: f.category_id || undefined } }); setF({ title: '', amount: '', account_id: '', day: '1', category_id: '' }); toast(t('ok.saved')); await bump(); } catch (e) { toast(e.message, 'bad'); } });
  const pay = async (r) => { if (!(await confirm({ title: t('rec.saveNow'), text: `${r.title} — ${money(r.currency, r.amount)}`, okLabel: t('c.save') }))) return; try { await api(`/recurring/${r.id}/pay`, { method: 'POST', body: {} }); toast(t('ok.expense')); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  const toggle = async (r) => { await api(`/recurring/${r.id}`, { method: 'PUT', body: { active: !r.active } }).catch((e) => toast(e.message, 'bad')); await bump(); };
  const del = async (r) => { if (!(await confirm({ title: t('c.delete'), text: r.title, okLabel: t('c.delete'), danger: true }))) return; await api(`/recurring/${r.id}`, { method: 'DELETE' }).catch((e) => toast(e.message, 'bad')); await bump(); };
  if (error && !data) return <><Top title={t('more.recurring')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  const dueIds = new Set((data?.due || []).map((d) => d.id));
  return (
    <>
      <Top title={t('more.recurring')} kicker={t('nav.more')} onBack={back} sub={t('rec.sub')} />
      {!data ? <Skeleton rows={2} /> : data.recurring.length ? <ul className="list">{data.recurring.map((r) => (
        <li key={r.id} className="row no-ico" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}><span className="row-main"><span className="row-name">{r.title}</span><span className="row-sub">{t('rec.everyMonth', { d: r.day })} · <span className="num">{money(r.currency, r.amount)}</span>{!r.active ? ` · ${t('rec.paused')}` : ''}</span></span>
          <span className="row-flex">{r.active && dueIds.has(r.id) && <button className="btn btn-accent sm" onClick={() => pay(r)}>{t('rec.saveNow')}</button>}<button className="link-btn" onClick={() => toggle(r)}>{r.active ? t('rec.pause') : t('rec.resume')}</button><button className="icon-btn" aria-label={t('c.delete')} onClick={() => del(r)}><I.trash width={18} height={18} /></button></span></li>))}</ul> : <Empty title={t('rec.none')} text={t('rec.noneHint')} />}
      <div className="group"><div className="group-title"><span>{t('rec.add')}</span></div><div className="card pad">
        <Field label={t('rec.title')}><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={t('rec.titlePh')} maxLength={60} /></Field>
        <div className="row2"><Field label={t('f.amount')}><input className="input" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="0" /></Field><Field label={t('rec.day')}><select className="input" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })}>{Array.from({ length: 28 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</select></Field></div>
        <AccountSelect label={t('f.account')} value={f.account_id || accs[0]?.id} onChange={(v) => setF({ ...f, account_id: v })} accounts={accs} />
        <Field label={t('f.category')}><select className="input" value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })}><option value="">{t('f.noCategory')}</option>{boot.categories.filter((c) => c.kind === 'expense' && !c.hidden).map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select></Field>
        <button className="btn btn-accent block mt" onClick={add} disabled={busy}>{t('c.add')}</button><p className="hint muted mt">{t('rec.safe')}</p></div></div>
    </>
  );
}

/* ---------- sozlamalar ---------- */
export function Settings() {
  const { back, boot, bump, toast, openSheet, go, setTab, setFilter } = useApp();
  const s = boot.settings, n = s.notif;
  const save = async (patch) => { try { await api('/settings', { method: 'PUT', body: patch }); await bump(); } catch (e) { toast(e.message, 'bad'); } };
  const nsave = (p) => save({ notif: p });
  const [legacy, setLegacy] = useState(null);
  useEffect(() => { api('/legacy').then(setLegacy).catch(() => {}); }, []);
  return (
    <>
      <Top title={t('more.settings')} kicker={t('nav.more')} onBack={back} />
      <div className="group" style={{ marginTop: 0 }}><div className="group-title"><span>{t('set.general')}</span></div><div className="card pad">
        <Field label={t('set.language')}><select className="input" value={s.lang} onChange={(e) => save({ lang: e.target.value })}>{LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        {s.lang !== 'uz' && <p className="hint muted">{t('set.langPartial')}</p>}
        <Field label={t('set.theme')}><Seg value={s.theme} onChange={(v) => save({ theme: v })} options={[['auto', t('set.themeAuto')], ['light', t('set.themeLight')], ['dark', t('set.themeDark')]]} /></Field>
        <Field label={t('set.currency')}><select className="input" value={s.currency} onChange={(e) => save({ currency: e.target.value })}>{['UZS', 'USD', 'EUR', 'RUB'].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <div style={{ marginTop: 10 }}><Toggle checked={s.suggest} onChange={(v) => save({ suggest: v })} label={t('set.suggest')} sub={t('set.suggestSub')} /></div></div></div>
      <div className="group"><div className="group-title"><span>{t('set.notif')}</span></div><div className="card">
        <Toggle checked={n.on} onChange={(v) => nsave({ on: v })} label={t('set.notifOn')} sub={t('set.notifOnSub')} />
        {n.on && <>{[['debts', 'set.nDebts'], ['overdue', 'set.nOverdue'], ['deadlines', 'set.nDeadlines'], ['tasks', 'set.nTasks'], ['recurring', 'set.nRecurring']].map(([k, l]) => <div key={k} style={{ borderTop: '1px solid var(--line)' }}><Toggle checked={n[k]} onChange={(v) => nsave({ [k]: v })} label={t(l)} /></div>)}
          <div style={{ padding: '4px 14px 14px', borderTop: '1px solid var(--line)' }}><div className="row2"><Field label={t('set.time')}><input className="input" type="time" value={n.time} onChange={(e) => nsave({ time: e.target.value })} /></Field><Field label={t('set.every')}><select className="input" value={n.every} onChange={(e) => nsave({ every: e.target.value })}><option value="daily">{t('set.daily')}</option><option value="once">{t('set.once')}</option></select></Field></div></div>
          <div style={{ borderTop: '1px solid var(--line)' }}><Toggle checked={n.quiet.on} onChange={(v) => nsave({ quiet: { on: v } })} label={t('set.quiet')} sub={t('set.quietSub')} /></div>
          {n.quiet.on && <div style={{ padding: '0 14px 14px' }} className="row2"><Field label={t('period.from')}><input className="input" type="time" value={n.quiet.from} onChange={(e) => nsave({ quiet: { from: e.target.value } })} /></Field><Field label={t('period.to')}><input className="input" type="time" value={n.quiet.to} onChange={(e) => nsave({ quiet: { to: e.target.value } })} /></Field></div>}</>}
      </div><p className="hint muted" style={{ margin: '8px 4px' }}>{t('set.notifNote')}</p></div>
      <div className="group"><div className="group-title"><span>{t('set.manage')}</span></div><ul className="list">
        <li><button className="row" onClick={() => openSheet('cards')}><span className="ico"><I.grid /></span><span className="row-main"><span className="row-name">{t('home.customize')}</span></span><Chev /></button></li>
        <li><button className="row" onClick={() => go('categories')}><span className="ico"><I.tag /></span><span className="row-main"><span className="row-name">{t('more.categories')}</span></span><Chev /></button></li>
        <li><button className="row" onClick={() => { setFilter('finTab', { v: 'accounts' }); setTab('fin'); }}><span className="ico"><I.bank /></span><span className="row-main"><span className="row-name">{t('fin.accounts')}</span></span><Chev /></button></li>
        {legacy && legacy.found && <li><button className="row" onClick={() => go('import')}><span className="ico"><I.download /></span><span className="row-main"><span className="row-name">{t('legacy.title')}</span><span className="row-sub">{legacy.importedAt ? t('legacy.done') : t('legacy.available')}</span></span><Chev /></button></li>}
      </ul></div>
      <p className="hint muted center mt2">Impro Wallet · v1.0</p>
    </>
  );
}
export function ImportLegacy() {
  const { back, bump, toast, confirm } = useApp();
  const { data, error, reload } = useData('/legacy'), [busy, run] = useSubmit(), [res, setRes] = useState(null);
  const go = () => run(async () => { if (!(await confirm({ title: t('legacy.confirmTitle'), text: t('legacy.confirmText'), okLabel: t('legacy.do') }))) return; try { const r = await api('/legacy/import', { method: 'POST', body: {} }); setRes(r.result); toast(t('ok.saved')); await bump(); } catch (e) { toast(e.message, 'bad'); } });
  if (error && !data) return <><Top title={t('legacy.title')} onBack={back} /><ErrorBox error={error} onRetry={reload} /></>;
  return (
    <>
      <Top title={t('legacy.title')} kicker={t('more.settings')} onBack={back} />
      {!data ? <Skeleton rows={2} /> : !data.found ? <Empty title={t('legacy.none')} /> : (
        <>
          <div className="card pad"><p>{t('legacy.text', data.summary)}</p><p className="hint muted mt">{t('legacy.rules')}</p></div>
          {res && <div className="info-box">{t('legacy.result', res)}</div>}
          <button className="btn btn-accent block mt" onClick={go} disabled={busy}>{busy ? <Spinner /> : data.importedAt ? t('legacy.again') : t('legacy.do')}</button>
        </>)}
    </>
  );
}
export function Help() {
  const { back } = useApp();
  return (
    <>
      <Top title={t('more.help')} kicker={t('nav.more')} onBack={back} />
      <div className="card pad" style={{ display: 'grid', gap: 12 }}>{['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((k) => <div key={k}><b>{t('help.' + k + 't')}</b><p className="muted">{t('help.' + k)}</p></div>)}</div>
    </>
  );
}
void money; void curLine; void Chips;
