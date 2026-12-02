import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, haptic, imgUrl, tg, usd } from '../api.js';
import * as I from '../Icons.jsx';

try { tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#07080d'); tg?.setBackgroundColor?.('#07080d'); } catch {}
const STATUS = { new: ['🆕', 'Yangi', 'st-new'], confirmed: ['✅', 'Tasdiqlandi', 'st-ok'], done: ['📦', 'Topshirildi', 'st-done'], cancelled: ['❌', 'Bekor', 'st-bad'] };
const SPEC_HINTS = ['Ekran', 'Protsessor', 'Asosiy kamera', 'Old kamera', 'Batareya', 'Zaryad', 'Himoya', 'Tizim', 'Aloqa'];
const WD = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
const fmtT = (t) => new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
const dayLabel = (t) => { const d = new Date(t), n = new Date(); const k = (x) => x.toDateString(); const y = new Date(n - 864e5); return k(d) === k(n) ? 'Bugun' : k(d) === k(y) ? 'Kecha' : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }); };

/* ---------- dialog va toast (window.confirm o'rniga) ---------- */
let host = null; let toastTimer;
const ask = (o) => new Promise((res) => host?.({ ...o, res }));
export const confirmBox = (title, text, ok = 'Ha', danger = true) => ask({ type: 'confirm', title, text, ok, danger });
export const promptBox = (title, value = '', ph = '') => ask({ type: 'prompt', title, value, ph });
export const flash = (msg) => host?.({ type: 'toast', msg });
function DialogHost() {
  const [d, setD] = useState(null); const [val, setVal] = useState(''); const [toast, setToast] = useState('');
  useEffect(() => { host = (o) => { if (o.type === 'toast') { setToast(o.msg); clearTimeout(toastTimer); toastTimer = setTimeout(() => setToast(''), 2800); } else { setVal(o.value || ''); setD(o); } }; return () => { host = null; }; }, []);
  const close = (r) => { d.res(r); setD(null); };
  return (
    <>
      {d && (
        <div className="dlg-bg" onClick={() => close(d.type === 'prompt' ? null : false)}>
          <div className="dlg" onClick={(e) => e.stopPropagation()}>
            <h3>{d.title}</h3>{d.text && <p>{d.text}</p>}
            {d.type === 'prompt' && <input autoFocus value={val} placeholder={d.ph} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && close(val)} />}
            <div className="dlg-b"><button className="btn ghost" onClick={() => close(d.type === 'prompt' ? null : false)}>Bekor</button>
              <button className={'btn ' + (d.danger ? 'red' : 'gold')} onClick={() => close(d.type === 'prompt' ? val : true)}>{d.ok || 'OK'}</button></div>
          </div>
        </div>
      )}
      {toast && <div className="toast"><I.Check size={17} /> {toast}</div>}
    </>
  );
}

function Sheet({ onClose, title, children, footer }) {
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" /><button className="close" onClick={onClose}><I.Close size={18} /></button>
        <div className="body"><h2 className="sheet-t">{title}</h2>{children}{footer}</div>
      </div>
    </div>
  );
}
const Toggle = ({ on, onChange, label }) => <button type="button" className={'tgl' + (on ? ' on' : '')} onClick={() => onChange(!on)} aria-pressed={on}><i /><span>{label}</span></button>;
const Delta = ({ a, b }) => {
  if (!a && !b) return <em className="dl flat">—</em>;
  if (!b) return <em className="dl up"><I.Up size={11} /> yangi</em>;
  const p = Math.round(((a - b) / b) * 100);
  return <em className={'dl ' + (p > 0 ? 'up' : p < 0 ? 'down' : 'flat')}>{p > 0 ? <I.Up size={11} /> : p < 0 ? <I.Down size={11} /> : null}{Math.abs(p)}%</em>;
};

/* ---------- kirish ---------- */
function Login({ onLogin }) {
  const [pw, setPw] = useState(''); const [e, setE] = useState(''); const [busy, setBusy] = useState(false);
  const go = async (ev) => {
    ev.preventDefault(); setBusy(true); setE('');
    try { const r = await api('/admin/login', { method: 'POST', body: { password: pw } }); localStorage.setItem('adm', r.token); onLogin(r.token); }
    catch (x) { setE(x.message); haptic('heavy'); } finally { setBusy(false); }
  };
  return (
    <form className="login" onSubmit={go}>
      <div className="lock"><I.Lock size={34} /></div>
      <h1>Admin panel</h1><p>Faqat adminlar uchun. Davom etish uchun parolni kiriting.</p>
      <input type="password" autoFocus value={pw} onChange={(x) => setPw(x.target.value)} placeholder="Parol" autoComplete="current-password" />
      {e && <div className="errtxt">{e}</div>}
      <button className="btn gold wide" disabled={!pw || busy}>{busy ? 'Tekshirilmoqda…' : 'Kirish'}</button>
    </form>
  );
}

/* ---------- statistika ---------- */
function Chart({ data }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...data.map((d) => d.revenue)); const W = 340, H = 120, bw = W / data.length;
  const d = data[sel ?? data.length - 1];
  return (
    <div>
      <div className="tip"><b>{usd(d.revenue)}</b><span>{d.date.slice(5).split('-').reverse().join('.')} · {d.orders} ta buyurtma</span></div>
      <svg viewBox={`0 0 ${W} ${H + 4}`} className="chart">
        <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#f5dfa8" /><stop offset="1" stopColor="#b98d4a" /></linearGradient></defs>
        {[0.5, 1].map((k) => <line key={k} x1="0" x2={W} y1={H - H * k} y2={H - H * k} className="gl" />)}
        {data.map((x, i) => { const h = (x.revenue / max) * H; const on = (sel ?? data.length - 1) === i; return (
          <g key={x.date} onClick={() => setSel(i)}>
            <rect x={i * bw} y="0" width={bw} height={H} fill="transparent" />
            <rect x={i * bw + bw * 0.14} y={H - Math.max(h, x.orders ? 3 : 0)} width={bw * 0.72} height={Math.max(h, x.orders ? 3 : 0)} rx="3" fill={on ? 'url(#g)' : 'rgba(232,201,135,.32)'} />
          </g>); })}
      </svg>
    </div>
  );
}
function Bars({ rows, val, label, sub }) {
  const max = Math.max(1, ...rows.map(val));
  if (!rows.length) return <p className="hint">Hali ma‘lumot yo‘q</p>;
  return <div className="bars">{rows.map((r, i) => <div className="bar-row" key={i}><div className="bl"><span><i className="rk">{i + 1}</i>{label(r)}</span><b>{sub(r)}</b></div><div className="bt"><i style={{ width: (val(r) / max) * 100 + '%' }} /></div></div>)}</div>;
}
function OrderMini({ o }) {
  const s = STATUS[o.status] || STATUS.new;
  return <div className="omini"><div><b>#{o.id} · {o.name}</b><small>{o.items.map((i) => i.name).join(', ')}</small></div><div className="r"><b>{usd(o.total)}</b><span className={'pill ' + s[2]}>{s[1]}</span></div></div>;
}
function Dashboard({ token, data, goOrders }) {
  const [days, setDays] = useState(30); const [s, setS] = useState(null); const [recent, setRecent] = useState([]);
  useEffect(() => { setS(null); api('/admin/stats?days=' + days, { token }).then(setS); }, [days, token]);
  useEffect(() => { api('/admin/orders', { token }).then((r) => setRecent(r.orders.slice(0, 4))); }, [token, data.new_orders]);
  return (
    <div className="page">
      {data.new_orders > 0 && (
        <button className="alert" onClick={() => goOrders('new')}><div className="ab"><I.Bell size={20} /></div><div><b>{data.new_orders} ta yangi buyurtma</b><small>Ko‘rib chiqish uchun bosing</small></div><I.Arrow size={18} /></button>
      )}
      <div className="seg">{[7, 30, 90].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} kun</button>)}</div>
      {!s ? <div className="kpis">{[0, 1, 2, 3].map((k) => <div className="kpi sk" key={k} />)}</div> : <>
        <div className="kpis">
          <div className="kpi gold"><small>Tushum</small><b>{usd(s.revenue)}</b><Delta a={s.revenue} b={s.prev.revenue} /></div>
          <div className="kpi"><small>Buyurtmalar</small><b>{s.orders}</b><Delta a={s.orders} b={s.prev.orders} /></div>
          <div className="kpi"><small>O‘rtacha chek</small><b>{usd(s.avg)}</b><Delta a={s.avg} b={s.prev.avg} /></div>
          <div className="kpi"><small>Mijozlar</small><b>{s.customers}</b><Delta a={s.customers} b={s.prev.customers} /></div>
        </div>
        <p className="hint cmp">O‘tgan {days} kunga nisbatan</p>
        <div className="panel"><h3><I.Chart size={17} /> Kunlik tushum</h3><Chart data={s.byDay} /></div>
        {recent.length > 0 && <div className="panel"><div className="ph"><h3><I.Receipt size={17} /> Oxirgi buyurtmalar</h3><button className="lnk" onClick={() => goOrders('')}>Hammasi</button></div>{recent.map((o) => <OrderMini key={o.id} o={o} />)}</div>}
        <div className="panel"><h3>🏆 Eng ko‘p sotilgan</h3><Bars rows={s.topProducts} val={(r) => r.qty} label={(r) => r.name} sub={(r) => `${r.qty} ta · ${usd(r.revenue)}`} /></div>
        <div className="panel"><h3><I.Tag size={17} /> Kategoriyalar</h3><Bars rows={s.categories} val={(r) => r.revenue} label={(r) => r.name} sub={(r) => `${r.qty} ta · ${usd(r.revenue)}`} /></div>
        <div className="panel"><h3><I.Calendar size={17} /> Hafta kunlari</h3>
          <div className="wd">{s.weekday.map((w, i) => { const m = Math.max(1, ...s.weekday.map((x) => x.orders)); return <div key={i}><i style={{ height: 8 + (w.orders / m) * 56 }} className={w.orders === m && m > 0 ? 'top' : ''} /><b>{w.orders}</b><small>{WD[i]}</small></div>; })}</div></div>
        <div className="panel"><h3>To‘lov turi</h3>
          <div className="split"><i style={{ width: (s.orders ? (s.installment / s.orders) * 100 : 0) + '%' }} /></div>
          <div className="legend"><span>💳 Muddatli: <b>{s.installment}</b></span><span>💵 Naqd: <b>{s.cash}</b></span></div></div>
        <div className="panel"><h3>Buyurtma holatlari</h3><div className="chips">{Object.entries(STATUS).map(([k, v]) => <span key={k} className={'pill ' + v[2]}>{v[0]} {v[1]}: {s.status[k] || 0}</span>)}</div></div>
      </>}
    </div>
  );
}

/* ---------- mahsulotlar ---------- */
async function compress(file) {
  const bmp = await createImageBitmap(file); const s = Math.min(1, 1100 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  let b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.84));
  if (b.type !== 'image/webp') b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.84));
  return b;
}
const EMPTY = { name: '', category_id: null, price: '', old_price: '', mem: '', color: '', cond: 'Yangi', tag: '', description: '', specs: {}, hl: [], images: [], glow: '#c9d1e4', hit: false, is_new: false, active: true };

function Editor({ token, data, product, onClose, onSaved }) {
  const [f, setF] = useState(() => ({ ...EMPTY, category_id: data.categories[0]?.id, ...product, price: product?.price ?? '', old_price: product?.old_price ?? '', mem: product?.mem ?? '', color: product?.color ?? '', cond: product?.cond ?? '', tag: product?.tag ?? '', glow: product?.glow || '#c9d1e4' }));
  const [specs, setSpecs] = useState(() => Object.entries(product?.specs || {}).map(([k, v]) => ({ k, v })));
  const [up, setUp] = useState(0); const [busy, setBusy] = useState(false); const [e, setE] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const addFiles = async (files) => {
    const room = 10 - f.images.length - up; const list = [...files].slice(0, Math.max(0, room)); if (files.length > room) setE('Eng ko‘pi bilan 10 ta rasm');
    for (const file of list) {
      setUp((n) => n + 1);
      try { const blob = await compress(file); const r = await api('/admin/upload', { method: 'POST', token, raw: true, type: blob.type, body: blob }); setF((x) => ({ ...x, images: [...x.images, r.url].slice(0, 10) })); }
      catch (x) { setE(x.message || 'Rasm yuklanmadi'); } finally { setUp((n) => n - 1); }
    }
  };
  const move = (i, d) => setF((x) => { const a = [...x.images]; const j = i + d; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, images: a }; });
  const mkMain = (i) => setF((x) => { const a = [...x.images]; const [m] = a.splice(i, 1); return { ...x, images: [m, ...a] }; });
  const save = async () => {
    setBusy(true); setE('');
    const body = { ...f, specs: Object.fromEntries(specs.filter((s) => s.k.trim() && s.v.trim()).map((s) => [s.k.trim(), s.v.trim()])), hl: (typeof f.hl === 'string' ? f.hl.split(',') : f.hl) };
    try { await (product?.id ? api('/admin/products/' + product.id, { method: 'PUT', token, body }) : api('/admin/products', { method: 'POST', token, body })); haptic('medium'); flash(product?.id ? 'Saqlandi' : 'Mahsulot qo‘shildi'); onSaved(); }
    catch (x) { setE(x.message); } finally { setBusy(false); }
  };
  const del = async () => { if (!(await confirmBox('Mahsulotni o‘chirish', `«${f.name}» butunlay o‘chiriladi. Qaytarib bo‘lmaydi.`, 'O‘chirish'))) return; await api('/admin/products/' + product.id, { method: 'DELETE', token }); flash('O‘chirildi'); onSaved(); };
  const hlStr = Array.isArray(f.hl) ? f.hl.join(', ') : f.hl;
  const disc = f.old_price && f.price ? Math.round((1 - f.price / f.old_price) * 100) : 0;
  return (
    <Sheet onClose={onClose} title={product?.id ? 'Tahrirlash' : 'Yangi mahsulot'} footer={
      <div className="cta">{product?.id && <button className="btn ghost sq red-t" onClick={del} aria-label="O'chirish"><I.Trash size={20} /></button>}<button className="btn gold" disabled={busy || up > 0 || !f.name || !f.price} onClick={save}>{busy ? 'Saqlanmoqda…' : up ? 'Rasm yuklanmoqda…' : 'Saqlash'}</button></div>}>
      <div className="pv" style={{ '--glow': f.glow }}>
        <div className="pvi">{f.images[0] ? <img src={imgUrl(f.images[0])} alt="" /> : <span>📱</span>}</div>
        <div><small>Do‘konda shunday ko‘rinadi</small><b>{f.name || 'Mahsulot nomi'}</b><span>{f.price ? usd(f.price) : '$0'}{disc > 0 && <em>-{disc}%</em>}</span></div>
      </div>

      <div className="fsec"><h3><I.Image size={17} /> Rasmlar <small>{f.images.length + up}/10</small></h3>
        <div className="imgs">
          {f.images.map((u, i) => (
            <div className="im" key={u}>
              <img src={imgUrl(u)} alt="" />{i === 0 && <span className="main">Asosiy</span>}
              <div className="imc"><button onClick={() => move(i, -1)} aria-label="Chapga">←</button>{i > 0 && <button onClick={() => mkMain(i)} aria-label="Asosiy qilish">★</button>}<button onClick={() => move(i, 1)} aria-label="O'ngga">→</button><button onClick={() => set('images', f.images.filter((x) => x !== u))} aria-label="O'chirish">✕</button></div>
            </div>
          ))}
          {Array.from({ length: up }).map((_, i) => <div className="im ld" key={'l' + i}><i className="spin" /></div>)}
          {f.images.length + up < 10 && <label className="im add"><I.Plus size={26} /><small>Rasm qo‘shish</small><input type="file" accept="image/*" multiple onChange={(x) => { addFiles(x.target.files); x.target.value = ''; }} /></label>}
        </div>
        <p className="hint">Birinchi rasm — asosiy. ★ bilan asosiy qiling, ← → bilan tartiblang. Rasmlar avtomatik siqiladi.</p>
      </div>

      <div className="fsec"><h3><I.Tag size={17} /> Asosiy ma‘lumotlar</h3>
        <label>Nomi<input value={f.name} onChange={(x) => set('name', x.target.value)} placeholder="Masalan: Samsung Galaxy A57" /></label>
        <label>Kategoriya<select value={f.category_id || ''} onChange={(x) => set('category_id', Number(x.target.value))}>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select></label>
        <div className="two">
          <label>Narxi ($)<input type="number" inputMode="decimal" value={f.price} onChange={(x) => set('price', x.target.value)} placeholder="470" /></label>
          <label>Eski narx ($)<input type="number" inputMode="decimal" value={f.old_price} onChange={(x) => set('old_price', x.target.value)} placeholder="chegirma uchun" /></label>
        </div>
        <div className="two">
          <label>Xotira (RAM/ROM)<input value={f.mem} onChange={(x) => set('mem', x.target.value)} placeholder="8/256 GB" /></label>
          <label>Rangi<input value={f.color} onChange={(x) => set('color', x.target.value)} placeholder="Silver" /></label>
        </div>
        <div className="two">
          <label>Holati<input value={f.cond} onChange={(x) => set('cond', x.target.value)} placeholder="Yangi" /></label>
          <label>Versiya<input value={f.tag} onChange={(x) => set('tag', x.target.value)} placeholder="CH/A" /></label>
        </div>
        <label>Tavsif<textarea rows="4" value={f.description} onChange={(x) => set('description', x.target.value)} placeholder="Mahsulot haqida qisqacha ma‘lumot…" /></label>
        <label>Kartadagi belgilar (vergul bilan, 4 tagacha)<input value={hlStr} onChange={(x) => set('hl', x.target.value)} placeholder="50 MP, 5000 mAh, 120 Hz" /></label>
      </div>

      <div className="fsec"><h3><I.Gear size={17} /> Xususiyatlar</h3>
        {specs.map((s, i) => (
          <div className="specrow" key={i}>
            <input list="spec-hints" value={s.k} onChange={(x) => setSpecs(specs.map((y, j) => (j === i ? { ...y, k: x.target.value } : y)))} placeholder="Nomi" />
            <input value={s.v} onChange={(x) => setSpecs(specs.map((y, j) => (j === i ? { ...y, v: x.target.value } : y)))} placeholder="Qiymati" />
            <button onClick={() => setSpecs(specs.filter((_, j) => j !== i))} aria-label="O'chirish"><I.Close size={16} /></button>
          </div>
        ))}
        <datalist id="spec-hints">{SPEC_HINTS.map((h) => <option key={h} value={h} />)}</datalist>
        <button type="button" className="btn ghost sm" onClick={() => setSpecs([...specs, { k: '', v: '' }])}><I.Plus size={16} /> Xususiyat qo‘shish</button>
      </div>

      <div className="fsec"><h3><I.Eye size={17} /> Ko‘rinish</h3>
        <div className="tgls"><Toggle on={f.active} onChange={(v) => set('active', v)} label="Do‘konda ko‘rinsin" /><Toggle on={f.hit} onChange={(v) => set('hit', v)} label="Hit belgisi (slayderda chiqadi)" /><Toggle on={f.is_new} onChange={(v) => set('is_new', v)} label="Yangi belgisi" /></div>
        <label className="colorrow">Yorug‘lik rangi<input type="color" value={f.glow} onChange={(x) => set('glow', x.target.value)} /></label>
      </div>
      {e && <p className="errtxt">{e}</p>}
    </Sheet>
  );
}

function Products({ token, data, reload }) {
  const [q, setQ] = useState(''); const [cat, setCat] = useState('all'); const [vis, setVis] = useState('all'); const [sort, setSort] = useState('new');
  const [edit, setEdit] = useState(null); const [menu, setMenu] = useState(null);
  const list = useMemo(() => {
    const a = data.products.filter((p) => (cat === 'all' || p.category_id === cat) && (vis === 'all' || (vis === 'on' ? p.active : !p.active)) && p.name.toLowerCase().includes(q.toLowerCase()));
    const f = { new: (x, y) => y.id - x.id, asc: (x, y) => x.price - y.price, desc: (x, y) => y.price - x.price, name: (x, y) => x.name.localeCompare(y.name) }[sort];
    return a.sort(f);
  }, [data, q, cat, vis, sort]);
  const cname = (id) => data.categories.find((c) => c.id === id)?.name || '—';
  const hidden = data.products.filter((p) => !p.active).length;
  const toggle = async (p) => { await api('/admin/products/' + p.id, { method: 'PATCH', token, body: { active: !p.active } }); flash(p.active ? 'Yashirildi' : 'Do‘konda ko‘rinadi'); reload(); };
  const quick = async (p) => { const v = await promptBox('Yangi narx ($)', String(p.price), 'masalan 470'); if (v == null) return; const n = Number(v); if (!(n > 0)) return flash('Narx noto‘g‘ri'); await api('/admin/products/' + p.id, { method: 'PUT', token, body: { ...p, price: n } }); flash('Narx yangilandi'); reload(); };
  const del = async (p) => { if (!(await confirmBox('Mahsulotni o‘chirish', `«${p.name}» butunlay o‘chiriladi.`, 'O‘chirish'))) return; await api('/admin/products/' + p.id, { method: 'DELETE', token }); flash('O‘chirildi'); reload(); };
  return (
    <div className="page">
      <div className="sumline"><b>{data.products.length}</b> ta mahsulot{hidden > 0 && <span> · {hidden} ta yashirin</span>}</div>
      <label className="search"><I.Search size={18} /><input placeholder="Mahsulot qidirish…" value={q} onChange={(x) => setQ(x.target.value)} /></label>
      <div className="cats"><button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>Hammasi</button>{data.categories.map((c) => <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.icon} {c.name}</button>)}</div>
      <div className="fbar">
        <div className="seg sm">{[['all', 'Hammasi'], ['on', 'Faol'], ['off', 'Yashirin']].map(([k, l]) => <button key={k} className={vis === k ? 'on' : ''} onClick={() => setVis(k)}>{l}</button>)}</div>
        <select value={sort} onChange={(x) => setSort(x.target.value)} aria-label="Saralash"><option value="new">Yangilari</option><option value="asc">Narx ↑</option><option value="desc">Narx ↓</option><option value="name">Nomi</option></select>
      </div>
      {list.map((p) => (
        <div className={'prow' + (p.active ? '' : ' off')} key={p.id}>
          <div className="th" style={{ '--glow': p.glow || '#c9d1e4' }} onClick={() => setEdit(p)}>{p.images[0] ? <img src={imgUrl(p.images[0])} alt="" /> : '📱'}</div>
          <div className="pi" onClick={() => setEdit(p)}>
            <b>{p.name}</b>
            <small>{cname(p.category_id)} · <I.Image size={11} /> {p.images.length}</small>
            <div className="bd">{p.hit && <i className="b1">Hit</i>}{p.is_new && <i className="b2">Yangi</i>}{!p.active && <i className="b3">Yashirin</i>}</div>
          </div>
          <div className="pa">
            <button className="pp" onClick={() => quick(p)}>{usd(p.price)}</button>
            <button className="dots-b" onClick={() => setMenu(p)} aria-label="Amallar"><I.Dots size={20} /></button>
          </div>
        </div>
      ))}
      {!list.length && <div className="emptybox"><div className="eic"><I.Box size={32} /></div><h2>Mahsulot topilmadi</h2><p>Qidiruvni o‘zgartiring yoki yangi mahsulot qo‘shing</p></div>}
      <button className="fab" onClick={() => setEdit({})} aria-label="Qo'shish"><I.Plus size={28} /></button>
      {menu && (
        <Sheet onClose={() => setMenu(null)} title={menu.name}>
          <div className="menu">
            <button onClick={() => { setEdit(menu); setMenu(null); }}><I.Edit size={19} /> Tahrirlash</button>
            <button onClick={() => { const m = menu; setMenu(null); quick(m); }}><I.Tag size={19} /> Narxni o‘zgartirish</button>
            <button onClick={() => { setEdit({ ...menu, id: undefined, name: menu.name + ' (nusxa)' }); setMenu(null); }}><I.Copy size={19} /> Nusxa olish</button>
            <button onClick={() => { toggle(menu); setMenu(null); }}>{menu.active ? <><I.EyeOff size={19} /> Do‘kondan yashirish</> : <><I.Eye size={19} /> Do‘konda ko‘rsatish</>}</button>
            <button className="dn" onClick={() => { const m = menu; setMenu(null); del(m); }}><I.Trash size={19} /> O‘chirish</button>
          </div>
        </Sheet>
      )}
      {edit && <Editor token={token} data={data} product={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </div>
  );
}

/* ---------- buyurtmalar ---------- */
function Orders({ token, initial, reloadData }) {
  const [st, setSt] = useState(initial || ''); const [all, setAll] = useState(null); const [q, setQ] = useState(''); const [open, setOpen] = useState({});
  const load = useCallback(() => api('/admin/orders', { token }).then((r) => setAll(r.orders)), [token]);
  useEffect(() => { load(); }, [load]);
  const setStatus = async (id, status) => { haptic(); await api('/admin/orders/' + id, { method: 'PUT', token, body: { status } }); flash(STATUS[status][1]); await load(); reloadData(); };
  const del = async (id) => { if (!(await confirmBox('Buyurtmani o‘chirish', `Buyurtma #${id} butunlay o‘chiriladi.`, 'O‘chirish'))) return; await api('/admin/orders/' + id, { method: 'DELETE', token }); flash('O‘chirildi'); await load(); reloadData(); };
  const counts = useMemo(() => { const c = { '': all?.length || 0 }; (all || []).forEach((o) => { c[o.status] = (c[o.status] || 0) + 1; }); return c; }, [all]);
  const list = useMemo(() => (all || []).filter((o) => (!st || o.status === st) && (!q || `#${o.id} ${o.name} ${o.phone} ${o.tg_user || ''} ${o.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(q.toLowerCase()))), [all, st, q]);
  const sum = list.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
  const groups = []; list.forEach((o) => { const l = dayLabel(o.created_at); const g = groups[groups.length - 1]; if (g && g.l === l) g.items.push(o); else groups.push({ l, items: [o] }); });
  return (
    <div className="page">
      <label className="search"><I.Search size={18} /><input placeholder="Ism, telefon, #raqam, mahsulot…" value={q} onChange={(x) => setQ(x.target.value)} /></label>
      <div className="cats"><button className={!st ? 'on' : ''} onClick={() => setSt('')}>Hammasi · {counts['']}</button>{Object.entries(STATUS).map(([k, v]) => <button key={k} className={st === k ? 'on' : ''} onClick={() => setSt(k)}>{v[0]} {v[1]} · {counts[k] || 0}</button>)}</div>
      {all && list.length > 0 && <div className="sumline"><b>{list.length}</b> ta buyurtma · jami <b className="gd">{usd(sum)}</b></div>}
      {!all ? <p className="empty">Yuklanmoqda…</p> : !list.length ? <div className="emptybox"><div className="eic"><I.Receipt size={32} /></div><h2>Buyurtma yo‘q</h2><p>Yangi buyurtmalar shu yerda paydo bo‘ladi</p></div> : groups.map((g) => (
        <div key={g.l}><div className="dgl">{g.l}</div>
          {g.items.map((o) => { const s = STATUS[o.status] || STATUS.new; const isOpen = open[o.id] ?? o.status === 'new'; return (
            <div className={'ocard o-' + o.status} key={o.id}>
              <button className="ohd" onClick={() => setOpen({ ...open, [o.id]: !isOpen })}>
                <div><b>#{o.id} · {o.name}</b><small>{fmtT(o.created_at)} · {o.items.reduce((a, i) => a + i.qty, 0)} ta mahsulot</small></div>
                <div className="r"><b>{usd(o.total)}</b><span className={'pill ' + s[2]}>{s[0]} {s[1]}</span></div>
              </button>
              {isOpen && <div className="obody">
                {o.items.map((i, k) => <div className="oitem" key={k}><span>{i.name} × {i.qty}</span><b>{usd(i.price * i.qty)}</b></div>)}
                <div className="otot">{o.pay === 'installment' ? <span>💳 {o.term} oy · oyiga <b>{usd(o.monthly)}</b></span> : <span>💵 Naqd</span>}<b>{usd(o.total)}</b></div>
                <div className="cust"><I.Users size={15} /> {o.name}{o.tg_user && <> · <a href={`https://t.me/${o.tg_user}`}>@{o.tg_user}</a></>}{o.note && <div className="note2">💬 {o.note}</div>}</div>
                <div className="acts">
                  <a className="btn gold sm" href={`tel:${o.phone}`}><I.Phone size={16} /> {o.phone}</a>
                  {o.status !== 'confirmed' && o.status !== 'done' && <button className="btn ghost sm" onClick={() => setStatus(o.id, 'confirmed')}><I.Check size={16} /> Tasdiqlash</button>}
                  {o.status !== 'done' && <button className="btn ghost sm" onClick={() => setStatus(o.id, 'done')}><I.Box size={16} /> Topshirildi</button>}
                  {o.status !== 'cancelled' && <button className="btn ghost sm red-t" onClick={() => setStatus(o.id, 'cancelled')}><I.Close size={16} /> Bekor</button>}
                  <button className="btn ghost sm sq2 red-t" onClick={() => del(o.id)} aria-label="O'chirish"><I.Trash size={16} /></button>
                </div>
              </div>}
            </div>); })}
        </div>
      ))}
    </div>
  );
}

/* ---------- sozlamalar ---------- */
function Settings({ token, data, reload, logout }) {
  const [s, setS] = useState(() => ({ ...data.settings, rate: +(data.settings.installment_rate * 100).toFixed(2) }));
  const [admins, setAdmins] = useState([]); const [cat, setCat] = useState({ name: '', icon: '📱' }); const [next, setNext] = useState('');
  const loadA = () => api('/admin/me', { token }).then((r) => { setAdmins(r.admins); setNext(r.next_report); }); useEffect(() => { loadA(); }, []);
  const save = async () => { await api('/admin/settings', { method: 'PUT', token, body: { ...s, installment_rate: s.rate / 100 } }); flash('Saqlandi'); reload(); };
  const F = (k, label, ph) => <label>{label}<input value={s[k] ?? ''} onChange={(x) => setS({ ...s, [k]: x.target.value })} placeholder={ph} /></label>;
  const addCat = async () => { if (!cat.name.trim()) return; await api('/admin/categories', { method: 'POST', token, body: cat }); setCat({ name: '', icon: '📱' }); flash('Kategoriya qo‘shildi'); reload(); };
  const renCat = async (c) => { const name = await promptBox('Kategoriya nomi', c.name); if (!name) return; const icon = (await promptBox('Belgi (emoji)', c.icon)) ?? c.icon; await api('/admin/categories/' + c.id, { method: 'PUT', token, body: { name, icon } }); flash('Saqlandi'); reload(); };
  const delCat = async (c) => { if (!(await confirmBox('Kategoriyani o‘chirish', `«${c.name}» o‘chiriladi.`, 'O‘chirish'))) return; try { await api('/admin/categories/' + c.id, { method: 'DELETE', token }); flash('O‘chirildi'); reload(); } catch (x) { flash(x.message); } };
  const cnt = (id) => data.products.filter((p) => p.category_id === id).length;
  const ex = [3, 12, 24].map((m) => `${m} oy → +${+(s.rate * m).toFixed(1)}%`).join(' · ');
  return (
    <div className="page">
      <div className="panel"><h3><I.Tag size={17} /> Kategoriyalar</h3>
        {data.categories.map((c) => <div className="crow2" key={c.id}><span>{c.icon} {c.name} <small>{cnt(c.id)} ta</small></span><div><button onClick={() => renCat(c)} aria-label="Tahrirlash"><I.Edit size={17} /></button><button onClick={() => delCat(c)} aria-label="O'chirish"><I.Trash size={17} /></button></div></div>)}
        <div className="addcat"><input className="ic-in" value={cat.icon} onChange={(x) => setCat({ ...cat, icon: x.target.value })} /><input value={cat.name} onChange={(x) => setCat({ ...cat, name: x.target.value })} placeholder="Yangi kategoriya (Aksessuarlar…)" /><button className="btn gold sm" onClick={addCat} aria-label="Qo'shish"><I.Plus size={18} /></button></div>
      </div>
      <div className="panel"><h3><I.Info size={17} /> Do‘kon ma‘lumotlari</h3>
        {F('shop_name', 'Do‘kon nomi')}{F('seller', 'Sotuvchi')}{F('phone', 'Telefon (+998…)', '+998975201616')}{F('phone_view', 'Telefon (ko‘rinishi)', '+998 97 520 16 16')}{F('address', 'Manzil')}{F('map_url', 'Xarita havolasi')}{F('hours', 'Ish vaqti')}{F('docs', 'Muddatli to‘lov hujjati', 'Faqat 1 ta pasport')}
        <label>Muddatli to‘lov foizi (oyiga, %)<input type="number" step="0.1" value={s.rate} onChange={(x) => setS({ ...s, rate: x.target.value })} /></label>
        <p className="hint">Misol: {ex}. Muddatlar: {data.settings.terms.join(', ')} oy.</p>
        <button className="btn gold wide" onClick={save}>Saqlash</button>
      </div>
      <div className="panel"><h3><I.Send size={17} /> Hisobot va bot</h3>
        <p className="hint">Haftalik hisobot har yakshanba 20:00 da (Toshkent) adminlarga Telegramda keladi.{next && <> Keyingisi: <b>{new Date(next).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</b></>}</p>
        <div className="btns"><button className="btn ghost" onClick={async () => { const r = await api('/admin/report', { method: 'POST', token }); flash(`${r.sent} ta adminga yuborildi`); }}><I.Send size={16} /> Hisobot</button>
          <button className="btn ghost" onClick={async () => { const r = await api('/admin/setup-bot', { method: 'POST', token }); flash(r.webhook?.ok ? 'Bot ulandi' : (r.webhook?.description || 'Xato')); }}><I.Refresh size={16} /> Botni ulash</button></div>
      </div>
      <div className="panel"><h3><I.Users size={17} /> Adminlar</h3>
        {!admins.length && <p className="hint">Hali admin yo‘q. Telegramda botga /admin &lt;parol&gt; yozing.</p>}
        {admins.map((a) => <div className="crow2" key={a.tg_id}><span>{a.name || a.tg_id}</span><div><button onClick={async () => { if (await confirmBox('Adminni o‘chirish', a.name || String(a.tg_id), 'O‘chirish')) { await api('/admin/admins/' + a.tg_id, { method: 'DELETE', token }); loadA(); } }} aria-label="O'chirish"><I.Trash size={17} /></button></div></div>)}
      </div>
      <button className="btn ghost wide red-t" onClick={logout}>Chiqish</button>
    </div>
  );
}

/* ---------- ilova ---------- */
const TABS = [['stats', I.Chart, 'Statistika'], ['products', I.Box, 'Mahsulotlar'], ['orders', I.Receipt, 'Buyurtmalar'], ['settings', I.Gear, 'Sozlamalar']];
export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem('adm') || ''); const [ok, setOk] = useState(false);
  const [tab, setTab] = useState('stats'); const [data, setData] = useState(null); const [ordFilter, setOrdFilter] = useState(''); const [spin, setSpin] = useState(false); const [sc, setSc] = useState(false);
  const logout = () => { localStorage.removeItem('adm'); setToken(''); setOk(false); setData(null); };
  const reload = useCallback(() => api('/admin/data', { token }).then(setData).catch((e) => { if (e.status === 401) logout(); }), [token]);
  useEffect(() => { if (token) api('/admin/me', { token }).then(() => { setOk(true); reload(); }).catch(logout); }, [token]);
  useEffect(() => { const f = () => setSc(window.scrollY > 8); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  const go = (t, f) => { haptic(); if (f !== undefined) setOrdFilter(f); setTab(t); window.scrollTo({ top: 0 }); };
  if (!token || !ok) return <div className="app"><div className="aurora" /><Login onLogin={(t) => setToken(t)} /><DialogHost /></div>;
  if (!data) return <div className="app"><div className="splash"><div className="mark big"><I.Gear size={30} /></div></div></div>;
  const refresh = async () => { setSpin(true); await reload(); setTimeout(() => setSpin(false), 500); flash('Yangilandi'); };
  return (
    <div className="app admin">
      <div className="aurora" />
      <header className={'top' + (sc ? ' sc' : '')}>
        <div className="brand"><div className="mark"><I.Gear size={20} /></div><div><b>Admin panel</b><small>{data.settings.shop_name}</small></div></div>
        <button className={'ibtn' + (spin ? ' spin' : '')} onClick={refresh} aria-label="Yangilash"><I.Refresh size={19} /></button>
      </header>
      <main key={tab} className="view">
        {tab === 'stats' && <Dashboard token={token} data={data} goOrders={(f) => go('orders', f)} />}
        {tab === 'products' && <Products token={token} data={data} reload={reload} />}
        {tab === 'orders' && <Orders key={ordFilter} token={token} initial={ordFilter} reloadData={reload} />}
        {tab === 'settings' && <Settings token={token} data={data} reload={reload} logout={logout} />}
      </main>
      <nav className="tabbar">
        {TABS.map(([k, Ic, lb]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k, k === 'orders' ? '' : undefined)}><span className="ic"><Ic size={22} />{k === 'orders' && data.new_orders > 0 && <i>{data.new_orders}</i>}</span><em>{lb}</em></button>)}
      </nav>
      <DialogHost />
    </div>
  );
}
