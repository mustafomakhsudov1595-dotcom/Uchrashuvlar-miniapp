import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { api, money, setWebToken, webToken } from '../shared/api.js';
import { confirmDialog, notify, haptic, initData } from '../shared/tg.js';
import { Icon } from '../shared/Icons.jsx';
import { prepareImage, thumbOf, pool } from '../shared/img.js';

const DAY = 86400000;
const MAX_IMG = 200; // amalda cheksiz
const ANGLES = ['Old', 'Yon', 'Orqa', 'Tepadan', 'Pastdan', 'Kesimi (ichi)', 'Bezak', 'Yaqindan'];
const counted = (o) => o.status !== 'cancelled' && o.status !== 'awaiting';
const revenue0 = (list) => list.filter(counted).reduce((t, o) => t + o.total, 0);
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };

export default function App() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('stats');
  const [toast, setToast] = useState('');

  const [login, setLogin] = useState(false);
  const load = useCallback(
    () => api('/admin/data').then((x) => { setLogin(false); setD(x); }).catch((e) => (e.status === 401 || e.status === 403 ? setLogin(true) : setErr(e.message))),
    [],
  );
  useEffect(() => { load(); }, [load]);
  useEffect(() => { // 30 soniyada bir marta jimgina yangilanadi (sahifa ochiq bo'lsa)
    const t = setInterval(() => { if (!document.hidden) api('/admin/data').then(setD).catch(() => {}); }, 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 1800); return () => clearTimeout(t); } }, [toast]);

  if (login) return <Login onOk={load} />;
  if (err) return <div className="empty"><div className="big"><Icon n="info" size={36} /></div><p>{err}</p></div>;
  if (!d) return <div className="page"><div className="hero sk" style={{ height: 110, borderRadius: '0 0 34px 34px' }} /><div className="sk" style={{ height: 120, marginBottom: 12 }} /><div className="sk" style={{ height: 120 }} /></div>;

  const say = (m) => { notify(); setToast(m); };
  const props = { d, reload: load, say };
  const newCount = d.orders.filter((o) => o.status === 'new' || o.status === 'awaiting').length;

  return (
    <>
      <div className="page">
        <header className="hero slim">
          <div className="brand">
            <img className="logo sm" src="/img/logo.jpg" alt="COCO" />
            <div><h1>COCO</h1><p className="tag">Admin panel</p></div>
          </div>
        </header>
        {tab === 'stats' && <Stats {...props} />}
        {tab === 'orders' && <Orders {...props} />}
        {tab === 'catalog' && <Catalog {...props} />}
        {tab === 'settings' && <Settings {...props} />}
      </div>
      {toast && <div className="toast">{toast}</div>}
      <nav className="tabbar">
        {[['stats', 'chart', 'Statistika'], ['orders', 'list', 'Buyurtma', newCount], ['catalog', 'box', 'Katalog'], ['settings', 'settings', 'Sozlama']].map(([id, ico, label, badge]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => { haptic(); setTab(id); }}>
            <span className="ico"><Icon n={ico} size={21} />{badge > 0 && <i>{badge}</i>}</span><small>{label}</small>
          </button>
        ))}
      </nav>
    </>
  );
}

/* ---------------- Statistika ---------------- */
function Stats({ d }) {
  const [range, setRange] = useState(7);
  const s = useMemo(() => {
    const from = range === 0 ? 0 : startOfDay(Date.now()) - (range - 1) * DAY;
    const inRange = d.orders.filter((o) => new Date(o.createdAt).getTime() >= from);
    const span = range === 0 ? 0 : range * DAY;
    const prev = range === 0 ? [] : d.orders.filter((o) => { const t = new Date(o.createdAt).getTime(); return t >= from - span && t < from && counted(o); });
    const prevRevenue = prev.reduce((t, o) => t + o.total, 0);
    const delta = range === 0 ? null : prevRevenue ? Math.round(((revenue0(inRange) - prevRevenue) / prevRevenue) * 100) : revenue0(inRange) ? 100 : null;
    const delivery = inRange.filter((o) => counted(o) && o.delivery === 'delivery').length;
    const valid = inRange.filter((o) => counted(o));
    const revenue = valid.reduce((t, o) => t + o.total, 0);
    const top = {};
    valid.forEach((o) => o.items.forEach((i) => { top[i.name] = top[i.name] || { name: i.name, qty: 0, sum: 0 }; top[i.name].qty += i.qty; top[i.name].sum += i.qty * i.price; }));
    const days = [];
    for (let k = 6; k >= 0; k--) {
      const t = startOfDay(Date.now()) - k * DAY;
      const v = d.orders.filter((o) => counted(o) && startOfDay(o.createdAt) === t);
      days.push({ label: new Date(t).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }), sum: v.reduce((a, o) => a + o.total, 0), n: v.length });
    }
    const byStatus = {};
    inRange.forEach((o) => { byStatus[o.status] = (byStatus[o.status] || 0) + 1; });
    const months = [];
    for (let k = 0; k < 6; k++) {
      const dt = new Date(); dt.setDate(1); dt.setMonth(dt.getMonth() - k);
      const key = `${dt.getFullYear()}-${dt.getMonth()}`;
      const v = d.orders.filter((o) => counted(o) && (() => { const t = new Date(o.createdAt); return `${t.getFullYear()}-${t.getMonth()}` === key; })());
      months.push({ key, label: dt.toLocaleDateString('uz-UZ', { month: 'long', year: 'numeric' }), sum: v.reduce((x, o) => x + o.total, 0), n: v.length });
    }
    return { months, delta, delivery, pickup: valid.length - delivery, count: inRange.length, revenue, avg: valid.length ? Math.round(revenue / valid.length) : 0, top: Object.values(top).sort((a, b) => b.qty - a.qty).slice(0, 5), days, byStatus, customers: new Set(valid.map((o) => o.userId)).size };
  }, [d.orders, range]);
  const max = Math.max(1, ...s.days.map((x) => x.sum));

  return (
    <>
      <h2 className="title">Statistika</h2>
      <div className="seg4">
        {[[1, 'Bugun'], [7, '7 kun'], [30, '30 kun'], [0, 'Hammasi']].map(([v, l]) => <button key={v} className={range === v ? 'on' : ''} onClick={() => setRange(v)}>{l}</button>)}
      </div>
      <div className="kpis">
        <div className="card kpi hi"><small>Tushum</small><b>{money(s.revenue)}</b>{s.delta !== null && <span className={'delta ' + (s.delta >= 0 ? 'up' : 'down')}>{s.delta >= 0 ? '▲' : '▼'} {Math.abs(s.delta)}% oldingi davrga nisbatan</span>}</div>
        <div className="card kpi"><small>Buyurtmalar</small><b>{s.count}</b></div>
        <div className="card kpi"><small>Mijozlar</small><b>{s.customers}</b></div>
        <div className="card kpi"><small>O'rtacha chek</small><b>{money(s.avg)}</b></div>
      </div>

      <div className="card box">
        <h3>Oxirgi 7 kun tushumi</h3>
        <div className="bars">
          {s.days.map((x) => (
            <div key={x.label} className="bar">
              <span className="v">{x.sum ? Math.round(x.sum / 1000) + 'k' : ''}</span>
              <div className="col"><i style={{ height: (x.sum / max) * 100 + '%' }} /></div>
              <small>{x.label}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="card box">
        <h3>Eng ko'p sotilgan</h3>
        {!s.top.length && <p className="muted">Ma'lumot yo'q</p>}
        {s.top.map((t, i) => <div key={t.name} className="rowb"><span>{i + 1}. {t.name}</span><span><b>{t.qty} ta</b> · <span className="muted">{money(t.sum)}</span></span></div>)}
      </div>

      <div className="card box">
        <h3>Oylar bo'yicha savdo</h3>
        {s.months.map((m) => (
          <div key={m.key} className="rowb"><span>{m.label}</span><span><b>{money(m.sum)}</b> · <span className="muted">{m.n} ta</span></span></div>
        ))}
      </div>

      <div className="card box">
        <h3>Yetkazish turi</h3>
        <div className="split"><i style={{ width: (s.delivery + s.pickup ? (s.pickup / (s.delivery + s.pickup)) * 100 : 50) + '%' }} /></div>
        <div className="rowb"><span><Icon n="store" size={15} /> Olib ketish</span><b>{s.pickup}</b></div>
        <div className="rowb"><span><Icon n="truck" size={15} /> Yetkazib berish</span><b>{s.delivery}</b></div>
      </div>

      <div className="card box">
        <h3>Holatlar bo'yicha</h3>
        {Object.entries(d.statuses).map(([k, l]) => <div key={k} className="rowb"><span><i className={'dot ' + k} /> {l}</span><b>{s.byStatus[k] || 0}</b></div>)}
      </div>
      <p className="muted small">Bekor qilingan buyurtmalar tushumga kirmaydi.</p>
    </>
  );
}

/* ---------------- Buyurtmalar ---------------- */
const NEXT = { new: ['confirmed', 'cancelled'], awaiting: ['confirmed', 'cancelled'], confirmed: ['ready', 'cancelled'], ready: ['delivered'], delivered: [], cancelled: [] };
const BTNL = { confirmed: 'Tasdiqlash', ready: 'Tayyor', delivered: 'Topshirildi', cancelled: 'Bekor qilish' };
const btnLabel = (status, st) => (status === 'awaiting' ? { confirmed: "To'lovni tasdiqlash", cancelled: 'Rad etish' }[st] : BTNL[st]);
const when = (x) => { const t = new Date(x); return isNaN(t) ? x : t.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }); };

function Orders({ d, reload, say }) {
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [due, setDue] = useState('');
  const [viewer, setViewer] = useState('');
  const term = q.trim().toLowerCase();
  const dayKey = (x) => { const t = new Date(x); return isNaN(t) ? '' : `${t.getFullYear()}-${t.getMonth()}-${t.getDate()}`; };
  const keyOf = (plus) => dayKey(Date.now() + plus * DAY);
  const counts = Object.fromEntries(Object.keys(d.statuses).map((k) => [k, d.orders.filter((o) => o.status === k).length]));
  let list = d.orders.filter((o) => (f === 'all' || o.status === f) && (!term || `${o.id} ${o.name} ${o.phone} ${o.username}`.toLowerCase().includes(term))
    && (!due || (counted(o) && dayKey(o.date) === keyOf(due === 'today' ? 0 : 1))));
  if (due) list = [...list].sort((x, y) => new Date(x.date) - new Date(y.date));
  async function setStatus(o, status) {
    if (status === 'cancelled' && !(await confirmDialog(`#${o.id} buyurtma bekor qilinsinmi?`))) return;
    try { await api('/admin/orders/' + o.id, { method: 'PUT', body: { status } }); say(d.statuses[status]); reload(); } catch (e) { say(e.message); }
  }
  return (
    <>
      <h2 className="title">Buyurtmalar</h2>
      <div className="searchbar">
        <Icon n="search" size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Raqam, ism yoki telefon…" />
        {q && <button onClick={() => setQ('')}><Icon n="x" size={16} sw={2.6} /></button>}
      </div>
      <div className="seg2 three">
        {[['', 'Hammasi'], ['today', 'Bugun kerak'], ['tomorrow', 'Ertaga kerak']].map(([v, l]) => <button key={v} className={due === v ? 'on' : ''} onClick={() => setDue(v)}>{l}</button>)}
      </div>
      <div className="chips nosticky">
        <button className={f === 'all' ? 'on' : ''} onClick={() => setF('all')}>Hammasi · {d.orders.length}</button>
        {Object.entries(d.statuses).map(([k, l]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{l} · {counts[k]}</button>)}
      </div>
      {viewer && <div className="viewer" onClick={() => setViewer('')}><img src={viewer} alt="Chek" /><button><Icon n="x" size={20} sw={2.6} /></button></div>}
      {!list.length && <div className="empty"><div className="big"><Icon n="list" size={36} /></div><p>Buyurtmalar yo'q</p></div>}
      {list.map((o) => (
        <div key={o.id} className={'card order s-' + o.status}>
          <div className="rowb"><b className="serif">#{o.id} · {o.name}</b><span className={'st ' + o.status}>{d.statuses[o.status]}</span></div>
          <div className="muted small">Buyurtma: {when(o.createdAt)}</div>
          {o.date && <div className="when"><Icon n="clock" size={16} /> Kerak: <b>{when(o.date)}</b></div>}
          <div className="items">{o.items.map((i) => <div key={i.id + (i.option || '')} className="rowb"><span>{i.name}{i.option ? ` (${i.option})` : ''} × {i.qty}{i.set && i.contents?.length > 0 && <small className="setc">{i.contents.map((c) => `${c.qty * i.qty} ta ${c.name}`).join(' · ')}</small>}</span><span className="muted">{money(i.price * i.qty)}</span></div>)}</div>
          {o.discount > 0 && <div className="meta muted">Promokod {o.promo}: −{money(o.discount)}</div>}
          <div className={'paytag ' + (o.payment === 'card' ? (o.paid ? 'paid' : 'wait') : 'cash')}>
            <Icon n={o.payment === 'card' ? 'card' : 'cash'} size={16} />
            {o.payment === 'card' ? (o.paid ? "Karta — to'langan ✓" : "Karta — to'lov tekshirilishi kerak") : 'Naqd pul'}
          </div>
          {o.receipt && <button className="receipt-thumb" onClick={() => setViewer(o.receipt)}><img src={o.receipt} alt="Chek" /><span>Chekni ko'rish</span></button>}
          {o.fee > 0 && <div className="meta muted"><Icon n="truck" size={15} />Yetkazish: {money(o.fee)}</div>}
          {o.inscription && <div className="meta">✍️ Yozuv: <b>«{o.inscription}»</b></div>}
          <div className="rowb"><b className="acc">{money(o.total)}</b><span className="muted">{o.delivery === 'delivery' ? 'Yetkazib berish' : 'Olib ketish'}</span></div>
          {o.address && <div className="meta"><Icon n="pin" size={15} />{o.address}</div>}
          {o.geo && <a className="meta maplink" href={`https://www.google.com/maps?q=${o.geo.lat},${o.geo.lng}`} target="_blank" rel="noreferrer"><Icon n="pin" size={15} />Xaritada ochish (mijoz yuborgan joylashuv)</a>}
          {o.comment && <div className="meta muted">“{o.comment}”</div>}
          <div className="row wrap">
            <a className="btn sm ghost" href={'tel:' + o.phone}><Icon n="phone" size={15} /> {o.phone}</a>
            {o.username && <a className="btn sm ghost" href={'https://t.me/' + o.username}><Icon n="send" size={15} /> @{o.username}</a>}
          </div>
          {NEXT[o.status].length > 0 && (
            <div className="row actions">
              {NEXT[o.status].map((st) => (
                <button key={st} className={'btn sm grow ' + (st === 'cancelled' ? 'danger' : '')} onClick={() => setStatus(o, st)}>{btnLabel(o.status, st)}</button>
              ))}
            </div>
          )}
        </div>
      ))}
    </>
  );
}

/* ---------------- Katalog (mahsulotlar + kategoriyalar) ---------------- */
function Catalog(props) {
  const [sub, setSub] = useState('products');
  return (
    <>
      <div className="seg2 three">
        <button className={sub === 'products' ? 'on' : ''} onClick={() => setSub('products')}>Mahsulotlar</button>
        <button className={sub === 'sets' ? 'on' : ''} onClick={() => setSub('sets')}>Setlar</button>
        <button className={sub === 'cats' ? 'on' : ''} onClick={() => setSub('cats')}>Kategoriya</button>
      </div>
      {sub === 'cats' ? <Categories {...props} /> : <Products key={sub} kind={sub === 'sets' ? 'set' : 'product'} {...props} />}
    </>
  );
}

/* ---------------- Mahsulotlar ---------------- */
function Products({ d, reload, say, kind = 'product' }) {
  const [edit, setEdit] = useState(null);
  const isSet = kind === 'set';
  const blank = { kind, name: '', price: '', description: '', categoryId: d.categories[0]?.id, images: [], labels: [], active: true, options: [], badge: '', contents: [], serves: '' };
  const list = d.products.filter((p) => (p.kind || 'product') === kind);
  return (
    <>
      <div className="row between"><h2 className="title">{isSet ? 'Setlar' : 'Mahsulotlar'}</h2><button className="btn sm" onClick={() => setEdit(blank)} disabled={!isSet && !d.categories.length}><Icon n="plus" size={16} sw={2.6} />{isSet ? "Set qo'shish" : "Qo'shish"}</button></div>
      {!isSet && !d.categories.length && <p className="muted">Avval kategoriya yarating.</p>}
      {isSet && !list.length && <div className="empty"><div className="big"><Icon n="box" size={36} /></div><p>Hali set yo'q.<br />Botdagi mahsulotlardan set yig'ing: masalan, tort + shirinlik bitta chegirmali narxda.</p></div>}
      {list.map((p) => (
        <div key={p.id} className={'card prow' + (p.active ? '' : ' off')}>
          <button className="prow-main" onClick={() => setEdit(p)}>
            <img src={thumbOf(p.images[0])} alt="" loading="lazy" />
            <div className="grow"><h3>{p.name}</h3><div className="muted small">{isSet ? `${p.serves ? p.serves + ' kishilik · ' : ''}${(p.contents || []).length} ta tarkib` : d.categories.find((c) => c.id === p.categoryId)?.name}</div><b className="acc">{p.options?.length ? 'dan ' : ''}{money(p.options?.length ? Math.min(...p.options.map((o) => o.price)) : p.price)}</b>{p.badge && <span className={'st bdg b-' + p.badge}>{p.badge}</span>}</div>
          </button>
          <label className="switch" title={p.active ? "Ko'rinadi" : 'Yashirin'}>
            <input type="checkbox" checked={p.active} onChange={async (e) => { try { await api('/admin/products/' + p.id, { method: 'PUT', body: { active: e.target.checked } }); say(e.target.checked ? "Ko'rinadi" : 'Yashirildi'); reload(); } catch (er) { say(er.message); } }} />
            <i />
          </label>
        </div>
      ))}
      {edit && <ProductForm p={edit} d={d} close={() => setEdit(null)} done={(m) => { setEdit(null); say(m); reload(); }} />}
    </>
  );
}

function ProductForm({ p, d, close, done }) {
  const [f, setF] = useState({ ...p, price: p.price === '' ? '' : String(p.price), labels: (p.images || []).map((_, i) => (p.labels || [])[i] || '') });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const isNew = !p.id;
  const isSet = f.kind === 'set';
  const setOpt = (k, patch) => setF((x) => ({ ...x, options: x.options.map((o, j) => (j === k ? { ...o, ...patch } : o)) }));

  const [prog, setProg] = useState('');
  const uploadRef = useRef(null);
  useEffect(() => {
    const onPaste = (e) => { const fs = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/')); if (fs.length) { e.preventDefault(); uploadRef.current?.(fs); } };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);
  const [drag, setDrag] = useState(false);
  const moveImg = (i, d) => setF((x) => {
    const j = i + d; if (j < 0 || j >= x.images.length) return x;
    const sw = (arr) => { const c = [...arr]; [c[i], c[j]] = [c[j], c[i]]; return c; };
    return { ...x, images: sw(x.images), labels: sw(x.labels) };
  });
  const touch = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
  async function upload(e) { const files = [...e.target.files]; e.target.value = ''; return uploadFiles(files); }
  async function uploadFiles(files) {
    files = files.filter((x) => x && (x.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp)$/i.test(x.name || '')));
    if (!files.length) return;
    setBusy(true); setErr('');
    const room = MAX_IMG - f.images.length;
    const list = files.slice(0, Math.max(0, room));
    const skipped = files.length - list.length;
    let done = 0, failed = 0, lastErr = '';
    const tick = () => setProg(`Yuklanmoqda: ${done}/${list.length}…`);
    tick();
    const up = async (body, type, headers = {}) => { // tarmoq uzilsa bir marta qayta urinadi
      for (let t = 0; t < 2; t++) {
        try { return await api('/admin/upload', { method: 'POST', body, raw: true, headers: { 'content-type': type || 'image/jpeg', ...headers } }); }
        catch (er) { if (t === 1 || er.message !== 'Failed to fetch') throw er; }
      }
    };
    // 3 ta rasm parallel: tayyorlash va yuklash bir vaqtda ketadi
    const results = await pool(list, 3, async (file) => {
      try {
        const { main, thumb } = await prepareImage(file);
        const r = await up(main, main.type);
        if (thumb) { try { await up(thumb, 'image/jpeg', { 'x-thumb-for': r.url.slice(9) }); } catch { /* kichik nusxa bo'lmasa ham asl rasm ishlaydi */ } }
        done++; tick();
        return r.url;
      } catch (er) { done++; failed++; lastErr = `${file.name || 'rasm'}: ${er.message || 'yuklanmadi'}`; tick(); return null; }
    });
    const urls = results.filter(Boolean); // tanlangan tartibda
    if (urls.length) setF((x) => ({ ...x, images: [...x.images, ...urls], labels: [...x.labels, ...urls.map(() => '')] }));
    const notes = [];
    if (skipped > 0) notes.push(`Bir mahsulotga ${MAX_IMG} tagacha rasm qo'shiladi — ${skipped} ta rasm qo'shilmadi`);
    if (lastErr) notes.push(failed > 1 ? `${failed} ta rasm yuklanmadi. Oxirgisi — ${lastErr}` : lastErr);
    if (notes.length) setErr(notes.join('. '));
    setProg(''); setBusy(false);
  }
  uploadRef.current = uploadFiles;
  async function save() {
    if (!f.name.trim()) return setErr('Nom kiriting');
    if (!f.images.length) return setErr('Kamida bitta rasm qo\'ying');
    if (isSet && !(f.contents || []).length) return setErr("Set tarkibiga kamida bitta mahsulot qo'shing");
    setBusy(true); setErr('');
    try {
      const body = { ...f, serves: Number(f.serves) || 0, contents: f.contents || [], price: Number(String(f.price).replace(/\D/g, '')), options: (f.options || []).map((o) => ({ label: o.label, price: Number(String(o.price).replace(/\D/g, '')) })) };
      await api(isNew ? '/admin/products' : '/admin/products/' + p.id, { method: isNew ? 'POST' : 'PUT', body });
      done('Saqlandi');
    } catch (e) { setErr(e.message); setBusy(false); }
  }
  async function dup() {
    setBusy(true); setErr('');
    try {
      const body = { ...f, name: f.name + (isSet ? ' (nusxa)' : ' (nusxa)'), price: Number(String(f.price).replace(/\D/g, '')), active: false };
      await api('/admin/products', { method: 'POST', body });
      done('Nusxa yaratildi (yashirin)');
    } catch (e) { setErr(e.message); setBusy(false); }
  }
  async function del() {
    if (!(await confirmDialog("Mahsulot o'chirilsinmi?"))) return;
    await api('/admin/products/' + p.id, { method: 'DELETE' });
    done("O'chirildi");
  }
  return (
    <div className="sheet-bg" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" /><div className="pad">
        <h2 className="title">{isNew ? (isSet ? 'Yangi set' : 'Yangi mahsulot') : 'Tahrirlash'}</h2>
        <div className={'thumbs dz' + (drag ? ' over' : '')}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); uploadFiles([...e.dataTransfer.files]); }}>
          {f.images.map((u, i) => (
            <div key={u} className={'imgcard' + (i === 0 ? ' main' : '')}>
              <div className="ic-pic"><img src={thumbOf(u)} alt="" />{i === 0 && <span className="ic-main">Asosiy</span>}
                <button className="ic-x" aria-label="O'chirish" onClick={() => setF({ ...f, images: f.images.filter((_, k) => k !== i), labels: f.labels.filter((_, k) => k !== i) })}><Icon n="x" size={12} sw={3} /></button>
              </div>
              <select className="ic-sel" value={f.labels[i] || ''} onChange={(e) => setF({ ...f, labels: f.labels.map((l, k) => (k === i ? e.target.value : l)) })}>
                <option value="">Belgisiz</option>
                {ANGLES.map((a) => <option key={a}>{a}</option>)}
                {f.labels[i] && !ANGLES.includes(f.labels[i]) && <option>{f.labels[i]}</option>}
              </select>
              <div className="ic-ord">
                <button disabled={i === 0} onClick={() => moveImg(i, -1)} aria-label="Oldinga"><Icon n="left" size={16} sw={2.6} /></button>
                <button disabled={i === f.images.length - 1} onClick={() => moveImg(i, 1)} aria-label="Orqaga"><Icon n="right" size={16} sw={2.6} /></button>
              </div>
            </div>
          ))}
          {f.images.length < MAX_IMG && (
            <>
              <label className="thumb add" title="Fayl tanlash"><Icon n="image" size={24} /><small>{touch ? 'Galereya' : 'Fayl tanlash'}</small><input type="file" accept="image/*,.heic,.heif" multiple hidden onChange={upload} /></label>
              {touch && <label className="thumb add" title="Kameradan"><Icon n="camera" size={24} /><small>Kamera</small><input type="file" accept="image/*" capture="environment" hidden onChange={upload} /></label>}
            </>
          )}
        </div>
        {!touch && f.images.length < MAX_IMG && <p className="muted small dzhint">Rasmni shu yerga <b>sudrab tashlang</b> yoki <b>Ctrl+V</b> bilan qo'ying</p>}
        <p className="muted small dzhint">Rasm soni cheklanmagan. Yon, tepa, past, kesim ko'rinishlarini qo'shib, har biriga belgi bering. Birinchi rasm — asosiy.</p>
        <label className="field"><span>Nomi</span><input className="input" value={f.name} onChange={set('name')} /></label>
        <label className="field"><span>{(f.options || []).length ? 'Asosiy narx (variant bo\'lsa shart emas)' : "Narxi (so'm)"}</span><input className="input" inputMode="numeric" value={f.price} onChange={set('price')} /></label>
        {isSet && (
          <>
            <label className="field"><span>Necha kishilik (ixtiyoriy)</span><input className="input" inputMode="numeric" placeholder="Masalan: 3" value={f.serves || ''} onChange={(e) => setF({ ...f, serves: e.target.value.replace(/\D/g, '') })} /></label>
            <ContentsEditor f={f} setF={setF} d={d} />
          </>
        )}
        <div className="field">
          <span>O'lcham / og'irlik variantlari (ixtiyoriy)</span>
          {(f.options || []).map((o, k) => (
            <div key={k} className="optrow">
              <input className="input" placeholder="1 kg" value={o.label} onChange={(e) => setOpt(k, { label: e.target.value })} />
              <input className="input" inputMode="numeric" placeholder="Narxi" value={o.price} onChange={(e) => setOpt(k, { price: e.target.value.replace(/\D/g, '') })} />
              <button type="button" className="btn sm danger" onClick={() => setF({ ...f, options: f.options.filter((_, j) => j !== k) })}><Icon n="x" size={14} sw={2.6} /></button>
            </div>
          ))}
          {(f.options || []).length < 8 && <button type="button" className="btn sm ghost" onClick={() => setF({ ...f, options: [...(f.options || []), { label: '', price: '' }] })}><Icon n="plus" size={15} sw={2.6} />Variant qo'shish</button>}
        </div>
        <label className="field"><span>Belgi</span>
          <select className="input" value={f.badge || ''} onChange={set('badge')}>
            <option value="">Belgisiz</option><option>Yangi</option><option>Mashhur</option><option>Aksiya</option><option>Tugagan</option>
          </select></label>
        {!isSet && <label className="field"><span>Kategoriya</span>
          <select className="input" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: +e.target.value })}>
            {d.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>}
        <label className="field"><span>Tavsif</span><textarea className="input" value={f.description} onChange={set('description')} /></label>
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Mijozlarga ko'rsatilsin</label>
        {prog && <p className="muted small" style={{ textAlign: 'center' }}>{prog}</p>}
        {err && <p className="err">{err}</p>}
        <button className="btn block" disabled={busy} onClick={save}>{busy ? 'Kuting…' : 'Saqlash'}</button>
        {!isNew && <button className="btn block ghost" style={{ marginTop: 10 }} onClick={dup}><Icon n="copy" size={17} />Nusxa yaratish</button>}
        {!isNew && <button className="btn block danger" style={{ marginTop: 10 }} onClick={del}>O'chirish</button>}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Kategoriyalar ---------------- */
function Categories({ d, reload, say }) {
  const [name, setName] = useState('');
  const run = async (fn, msg) => { try { await fn(); say(msg); reload(); } catch (e) { say(e.message); } };
  const count = (id) => d.products.filter((p) => p.categoryId === id).length;
  return (
    <>
      <h2 className="title">Kategoriyalar</h2>
      <div className="row" style={{ marginBottom: 14 }}>
        <input className="input" placeholder="Yangi kategoriya nomi" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={!name.trim()} onClick={() => run(async () => { await api('/admin/categories', { method: 'POST', body: { name } }); setName(''); }, "Qo'shildi")}><Icon n="plus" size={20} sw={2.6} /></button>
      </div>
      {[...d.categories].sort((a, b) => a.sort - b.sort).map((c) => (
        <div key={c.id} className="card crow">
          <div className="grow"><b>{c.name}</b><div className="muted small">{count(c.id)} ta mahsulot</div></div>
          <button className="btn sm ghost" onClick={() => { const n = prompt('Yangi nom', c.name); if (n?.trim()) run(() => api('/admin/categories/' + c.id, { method: 'PUT', body: { name: n } }), "O'zgartirildi"); }}><Icon n="edit" size={16} /></button>
          <button className="btn sm danger" onClick={async () => { if (await confirmDialog(`«${c.name}» o'chirilsinmi?`)) run(() => api('/admin/categories/' + c.id, { method: 'DELETE' }), "O'chirildi"); }}><Icon n="trash" size={16} /></button>
        </div>
      ))}
    </>
  );
}

/* ---------------- Kirish (parol bir marta so'raladi) ---------------- */
function Login({ onOk }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function go(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      if (initData) await api('/admin/login', { method: 'POST', body: { password: pw } });
      else { const r = await api('/admin/web-login', { method: 'POST', body: { password: pw } }); setWebToken(r.token); } // brauzer: token saqlanadi
      notify(); onOk();
    }
    catch (er) { setErr(er.message); notify('error'); setBusy(false); }
  }
  return (
    <form className="login" onSubmit={go}>
      <img src="/img/logo.jpg" alt="COCO" />
      <h2 className="serif">Admin panel</h2>
      <p className="muted">Parolni bir marta kiriting — {initData ? "keyingi safar so'ralmaydi." : "bu qurilmada 30 kun eslab qolinadi."}</p>
      <input className="input" type="password" autoFocus placeholder="Parol" value={pw} onChange={(e) => setPw(e.target.value)} />
      {err && <p className="err">{err}</p>}
      <button className="btn block" disabled={busy || !pw}>{busy ? 'Tekshirilmoqda…' : 'Kirish'}</button>
    </form>
  );
}

/* ---------------- Sozlamalar ---------------- */
function Settings({ say }) {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [prog, setProg] = useState(null);
  useEffect(() => { api('/admin/settings').then(setS).catch((e) => say(e.message)); }, []); // eslint-disable-line
  if (!s) return <div className="sk" style={{ height: 200 }} />;
  const set = (k) => (e) => setS({ ...s, [k]: e.target.value });
  async function save() {
    setBusy(true);
    try { await api('/admin/settings', { method: 'PUT', body: { open: s.open, banner: s.banner, hours: s.hours, deliveryFee: Number(s.deliveryFee) || 0, minLeadHours: Number(s.minLeadHours) || 0, dailyLimit: Number(s.dailyLimit) || 0, autoConfirm: s.autoConfirm } }); say('Saqlandi'); }
    catch (e) { say(e.message); }
    setBusy(false);
  }
  async function broadcast() {
    if (!msg.trim()) return;
    if (!(await confirmDialog(`Xabar ${s.users} ta mijozga yuborilsinmi?`))) return;
    setBusy(true); setProg({ sent: 0, failed: 0 });
    let offset = 0, sent = 0, failed = 0;
    try {
      for (;;) {
        const r = await api('/admin/broadcast', { method: 'POST', body: { text: msg, offset } });
        sent += r.sent; failed += r.failed; offset = r.next; setProg({ sent, failed, total: r.total });
        if (r.done || !r.total) break;
      }
      say(`Yuborildi: ${sent}`); setMsg('');
    } catch (e) { say(e.message); }
    setBusy(false);
  }
  return (
    <>
      <h2 className="title">Sozlamalar</h2>
      <div className="card box">
        <label className="check big"><input type="checkbox" checked={s.open} onChange={(e) => setS({ ...s, open: e.target.checked })} /> Buyurtmalar qabul qilinmoqda</label>
        <label className="check"><input type="checkbox" checked={!!s.autoConfirm} onChange={(e) => setS({ ...s, autoConfirm: e.target.checked })} /> Naqd buyurtmalarni avtomatik tasdiqlash</label>
        <p className="muted small" style={{ margin: '-8px 0 14px' }}>Yoqilsa, naqd buyurtma darrov sotuvchi va dastavchikka ketadi. Kartali buyurtmalar baribir to'lov tasdiqlangach ketadi.</p>
        <p className="muted small" style={{ margin: '0 0 14px' }}>O'chirsangiz, mijozlar buyurtma bera olmaydi va "qabul qilinmayapti" yozuvi chiqadi.</p>
        <label className="field"><span>E'lon (menyu tepasida ko'rinadi)</span><textarea className="input" maxLength={200} value={s.banner} onChange={set('banner')} placeholder="Masalan: 8-mart uchun maxsus tortlar — oldindan buyurtma qiling!" /></label>
        <label className="field"><span>Ish vaqti</span><input className="input" value={s.hours} onChange={set('hours')} /></label>
        <div className="two">
          <label className="field"><span>Yetkazish narxi (so'm)</span><input className="input" inputMode="numeric" value={s.deliveryFee} onChange={set('deliveryFee')} /></label>
          <label className="field"><span>Oldindan necha soat</span><input className="input" inputMode="numeric" value={s.minLeadHours} onChange={set('minLeadHours')} /></label>
        </div>
        <label className="field"><span>Kunlik buyurtma limiti (0 = cheklovsiz)</span><input className="input" inputMode="numeric" value={s.dailyLimit} onChange={set('dailyLimit')} /></label>
        <button className="btn block" disabled={busy} onClick={save}>Saqlash</button>
      </div>

      {!initData && <button className="btn block danger" style={{ marginBottom: 14 }} onClick={() => { setWebToken(''); location.reload(); }}>Chiqish</button>}
      <div className="card box">
        <h3><Icon n="copy" size={18} /> Ma'lumotlarni yuklab olish</h3>
        <p className="muted small" style={{ marginTop: -6 }}>Buyurtmalar Excel'da ochiladi. Zaxira nusxa — hamma ma'lumot (mahsulot, buyurtma, fikr). Oyiga bir marta saqlab qo'ying.</p>
        <div className="row wrap">
          <button className="btn sm" onClick={() => download('orders', say)}>Buyurtmalar (Excel)</button>
          <button className="btn sm dark" onClick={() => download('backup', say)}>Zaxira nusxa</button>
        </div>
      </div>
      <Staff say={say} />
      <ReviewsAdmin say={say} />
      <Promos say={say} />

      <div className="card box">
        <h3><Icon n="megaphone" size={18} /> Mijozlarga xabar</h3>
        <p className="muted small" style={{ marginTop: -6 }}>Botni ishga tushirgan yoki buyurtma bergan mijozlar: <b>{s.users}</b> ta. HTML: &lt;b&gt;qalin&lt;/b&gt;, &lt;i&gt;qiya&lt;/i&gt;.</p>
        <textarea className="input" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Masalan: Bugun barcha tortlarga 10% chegirma! 🎂" maxLength={1500} />
        {prog && <p className="muted small">Yuborildi: {prog.sent}{prog.failed ? `, xato: ${prog.failed}` : ''}{prog.total ? ` / ${prog.total}` : ''}</p>}
        <button className="btn block dark" style={{ marginTop: 10 }} disabled={busy || !msg.trim() || !s.users} onClick={broadcast}><Icon n="send" size={17} />Yuborish</button>
      </div>
    </>
  );
}

function Promos({ say }) {
  const [list, setList] = useState([]);
  const [f, setF] = useState({ code: '', type: 'percent', value: '', maxUses: '', expires: '' });
  const load = () => api('/admin/promos').then(setList).catch(() => {});
  useEffect(() => { load(); }, []); // eslint-disable-line
  async function add() {
    try { await api('/admin/promos', { method: 'POST', body: f }); setF({ code: '', type: 'percent', value: '', maxUses: '', expires: '' }); say("Promokod qo'shildi"); load(); }
    catch (e) { say(e.message); }
  }
  return (
    <div className="card box">
      <h3><Icon n="box" size={18} /> Promokodlar</h3>
      {list.map((p) => (
        <div key={p.code} className="rowb promo-row">
          <div><b>{p.code}</b> <span className="muted small">{p.type === 'percent' ? `-${p.value}%` : `-${money(p.value)}`} · {p.uses}{p.max_uses ? '/' + p.max_uses : ''} marta{p.expires ? ' · ' + p.expires + ' gacha' : ''}</span></div>
          <div className="row">
            <label className="switch"><input type="checkbox" checked={!!p.active} onChange={async (e) => { await api('/admin/promos/' + p.code, { method: 'PUT', body: { active: e.target.checked } }); load(); }} /><i /></label>
            <button className="btn sm danger" onClick={async () => { if (await confirmDialog(p.code + " o'chirilsinmi?")) { await api('/admin/promos/' + p.code, { method: 'DELETE' }); load(); } }}><Icon n="trash" size={14} /></button>
          </div>
        </div>
      ))}
      {!list.length && <p className="muted small" style={{ marginTop: -6 }}>Hozircha promokod yo'q.</p>}
      <div className="optrow3">
        <input className="input" placeholder="KOD" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} />
        <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="percent">%</option><option value="fixed">so'm</option></select>
        <input className="input" inputMode="numeric" placeholder="Qiymat" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value.replace(/\D/g, '') })} />
      </div>
      <div className="optrow3 b">
        <input className="input" inputMode="numeric" placeholder="Limit (0=∞)" value={f.maxUses} onChange={(e) => setF({ ...f, maxUses: e.target.value.replace(/\D/g, '') })} />
        <input className="input" type="date" value={f.expires} onChange={(e) => setF({ ...f, expires: e.target.value })} />
      </div>
      <button className="btn block dark" style={{ marginTop: 10 }} disabled={!f.code || !f.value} onClick={add}><Icon n="plus" size={17} sw={2.6} />Promokod qo'shish</button>
    </div>
  );
}

/* ---------------- Xodimlar (rollar) ---------------- */
const ROLES = { boss: 'Boshliq', seller: 'Sotuvchi', courier: 'Dastavchik' };
function Staff({ say }) {
  const [d, setD] = useState({ staff: [], joinLink: '' });
  const load = () => api('/admin/staff').then(setD).catch(() => {});
  useEffect(() => { load(); }, []); // eslint-disable-line
  async function copy(t) { try { await navigator.clipboard.writeText(t); say('Nusxalandi'); } catch { say("Havolani qo'lda nusxalang"); } }
  const msg = "COCO botiga xodim sifatida qo'shiling. Havolani ochib Start bosing:";
  return (
    <div className="card box">
      <h3><Icon n="send" size={18} /> Xodimlar (sotuvchi va dastavchik)</h3>
      <ol className="easy">
        <li>Xodimga shu havolani yuboring</li>
        <li>U havolani ochib <b>Start</b> bosadi</li>
        <li>Sizga botda xabar keladi — <b>«🧾 Sotuvchi»</b> yoki <b>«🚚 Dastavchik»</b> tugmasini bosasiz. Tamom!</li>
      </ol>
      <input className="input" readOnly value={d.joinLink} onFocus={(e) => e.target.select()} />
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn sm grow" disabled={!d.joinLink} onClick={() => copy(d.joinLink)}><Icon n="copy" size={15} />Nusxalash</button>
        <a className="btn sm ghost grow" href={'https://t.me/share/url?url=' + encodeURIComponent(d.joinLink) + '&text=' + encodeURIComponent(msg)}><Icon n="send" size={15} />Yuborish</a>
      </div>
      <p className="muted small" style={{ margin: '12px 0 4px' }}>Yoki xodim botga <b>/xodim</b> deb yozsa ham bo'ladi.</p>

      <div className="kicker-sm">Hozirgi xodimlar</div>
      {d.staff.map((x) => (
        <div key={x.user_id} className="rowb staffrow">
          <div className="grow"><b>{x.name || 'Nomsiz'}</b> {x.username && <span className="muted small">@{x.username}</span>}</div>
          <select className="input mini" value={x.role} onChange={async (e) => { await api('/admin/staff/' + x.user_id, { method: 'PUT', body: { role: e.target.value } }); say("Rol o'zgardi"); load(); }}>
            <option value="seller">Sotuvchi</option><option value="courier">Dastavchik</option>
          </select>
          <button className="btn sm danger" onClick={async () => { if (await confirmDialog((x.name || 'Xodim') + ' olib tashlansinmi?')) { await api('/admin/staff/' + x.user_id, { method: 'DELETE' }); load(); } }}><Icon n="trash" size={14} /></button>
        </div>
      ))}
      {!d.staff.length && <p className="muted small">Hozircha xodim yo'q.</p>}
      <div className="rolecards">
        <div><b>Sotuvchi</b><span>Nima tayyorlash kerak + mijoz raqami</span></div>
        <div><b>Dastavchik</b><span>Manzil/lokatsiya + mijoz raqami</span></div>
      </div>
    </div>
  );
}

/* ---------------- Set tarkibi muharriri (faqat botdagi mahsulotlardan) ---------------- */
function ContentsEditor({ f, setF, d }) {
  const rows = f.contents || [];
  const prods = d.products.filter((p) => (p.kind || 'product') === 'product');
  const prodOf = (id) => prods.find((p) => p.id === id);
  const priceOf = (c) => { const p = prodOf(c.productId); if (!p) return 0; if (p.options?.length) return (p.options.find((o) => o.label === c.option) || p.options[0]).price; return p.price; };
  const set = (k, patch) => setF((x) => ({ ...x, contents: x.contents.map((c, j) => (j === k ? { ...c, ...patch } : c)) }));
  const separate = rows.reduce((t, c) => t + priceOf(c) * (Number(c.qty) || 1), 0);
  const price = Number(String(f.price).replace(/\D/g, '')) || 0;
  const label = (c) => { const p = prodOf(c.productId); return p ? p.name : c.name; };
  return (
    <div className="field contents-ed">
      <span>Set tarkibida nima bor? (botdagi mahsulotlardan)</span>
      {rows.map((c, k) => {
        const p = prodOf(c.productId);
        return (
          <div key={k} className="crow2">
            <input className="input qty-in" inputMode="numeric" value={c.qty} onChange={(e) => set(k, { qty: e.target.value.replace(/\D/g, '') })} aria-label="Soni" />
            <span className="times">×</span>
            <div className="cname"><b>{label(c)}</b>
              {p?.options?.length > 0 && (
                <select className="input mini" value={c.option || p.options[0].label} onChange={(e) => set(k, { option: e.target.value })}>
                  {p.options.map((o) => <option key={o.label} value={o.label}>{o.label} — {money(o.price)}</option>)}
                </select>
              )}
              {p && !p.options?.length && <small className="muted">{money(p.price)}</small>}
            </div>
            <button type="button" className="btn sm danger" onClick={() => setF({ ...f, contents: rows.filter((_, j) => j !== k) })}><Icon n="x" size={14} sw={2.6} /></button>
          </div>
        );
      })}
      {prods.length ? (
        <select className="input pick-full" value="" onChange={(e) => { const p = prodOf(+e.target.value); if (p) setF({ ...f, contents: [...rows, { productId: p.id, qty: 1, option: p.options?.[0]?.label || '', name: p.name }] }); }}>
          <option value="">+ Mahsulot qo'shish…</option>
          {prods.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.options?.length ? 'dan ' + money(Math.min(...p.options.map((o) => o.price))) : money(p.price)}</option>)}
        </select>
      ) : <p className="muted small">Avval «Mahsulotlar» bo'limida mahsulot qo'shing, keyin ulardan set yig'iladi.</p>}
      {rows.length > 0 && separate > 0 && (
        <p className="save-hint">Alohida sotib olinsa: <b>{money(separate)}</b>{price > 0 && separate > price && <> · mijoz <b>{money(separate - price)}</b> tejaydi</>}{price > 0 && price >= separate && <> · <span style={{ color: 'var(--warn)' }}>set narxi alohida narxdan arzon emas</span></>}</p>
      )}
    </div>
  );
}

/* ---------------- Mijozlar fikri (boshliq boshqaradi) ---------------- */
function ReviewsAdmin({ say }) {
  const [list, setList] = useState([]);
  const load = () => api('/admin/reviews').then(setList).catch(() => {});
  useEffect(() => { load(); }, []); // eslint-disable-line
  const avg = list.length ? (list.reduce((t, r) => t + r.rating, 0) / list.length).toFixed(1) : '—';
  return (
    <div className="card box">
      <h3><Icon n="star" size={18} /> Mijozlar fikri</h3>
      <p className="muted small" style={{ marginTop: -6 }}>O'rtacha baho: <b>{avg}</b> · jami {list.length} ta. Saytda faqat matni bor va ko'rinadigan fikrlar chiqadi.</p>
      {!list.length && <p className="muted small">Hozircha baho yo'q. Buyurtma «Topshirildi» bo'lganda mijozga baholash so'rovi yuboriladi.</p>}
      {list.slice(0, 30).map((r) => (
        <div key={r.id} className={'rowb rvrow' + (r.visible ? '' : ' off')}>
          <div className="grow">
            <b>{r.name}</b> <span className="stars ro">{[1, 2, 3, 4, 5].map((n) => <Icon key={n} n="star" size={13} sw={1.6} className={n <= r.rating ? 'on' : ''} />)}</span> <span className="muted small">#{r.order_id}</span>
            {r.text && <div className="small">«{r.text}»</div>}
          </div>
          <label className="switch" title={r.visible ? "Saytda ko'rinadi" : 'Yashirin'}><input type="checkbox" checked={!!r.visible} onChange={async (e) => { await api('/admin/reviews/' + r.id, { method: 'PUT', body: { visible: e.target.checked } }); load(); }} /><i /></label>
          <button className="btn sm danger" onClick={async () => { if (await confirmDialog("Fikr o'chirilsinmi?")) { await api('/admin/reviews/' + r.id, { method: 'DELETE' }); load(); } }}><Icon n="trash" size={14} /></button>
        </div>
      ))}
    </div>
  );
}

async function download(type, say) {
  try {
    const r = await fetch('/api/admin/export?type=' + type, { headers: { 'x-init-data': initData, ...(webToken() ? { 'x-admin-token': webToken() } : {}) } });
    if (!r.ok) throw new Error('Yuklab bo\'lmadi');
    const blob = await r.blob();
    const name = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') || '')?.[1] || 'coco.' + (type === 'backup' ? 'json' : 'csv');
    if (initData && window.Telegram?.WebApp?.downloadFile) { // Telegram ichida brauzerga o'tmasdan
      const url = URL.createObjectURL(blob);
      try { window.Telegram.WebApp.downloadFile({ url, file_name: name }); return; } catch {}
    }
    const el = document.createElement('a'); el.href = URL.createObjectURL(blob); el.download = name; document.body.appendChild(el); el.click(); el.remove();
  } catch (e) { say(e.message); }
}
