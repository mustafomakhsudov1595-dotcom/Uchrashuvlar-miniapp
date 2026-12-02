import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, haptic, imgUrl, tg, usd } from '../api.js';

try { tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#07080d'); tg?.setBackgroundColor?.('#07080d'); } catch {}
const STATUS = { new: ['🆕', 'Yangi', 'st-new'], confirmed: ['✅', 'Tasdiqlandi', 'st-ok'], done: ['📦', 'Topshirildi', 'st-done'], cancelled: ['❌', 'Bekor', 'st-bad'] };
const SPEC_HINTS = ['Ekran', 'Protsessor', 'Asosiy kamera', 'Old kamera', 'Batareya', 'Zaryad', 'Himoya', 'Tizim', 'Aloqa'];

function Sheet({ onClose, title, children, footer }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" /><button className="close" onClick={onClose}>✕</button>
        <div className="body"><h2 className="sheet-t">{title}</h2>{children}{footer}</div>
      </div>
    </div>
  );
}
const Toggle = ({ on, onChange, label }) => <button type="button" className={'tgl' + (on ? ' on' : '')} onClick={() => onChange(!on)}><i /><span>{label}</span></button>;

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
      <div className="mark big">🔐</div>
      <h1>Admin panel</h1><p>Faqat adminlar uchun. Parolni kiriting.</p>
      <input type="password" autoFocus value={pw} onChange={(x) => setPw(x.target.value)} placeholder="Parol" autoComplete="current-password" />
      {e && <div className="errtxt">{e}</div>}
      <button className="btn gold wide" disabled={!pw || busy}>{busy ? 'Tekshirilmoqda…' : 'Kirish'}</button>
    </form>
  );
}

/* ---------- statistika ---------- */
function Chart({ data }) {
  const max = Math.max(1, ...data.map((d) => d.revenue)); const W = 340, H = 130, bw = W / data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="chart">
      {data.map((d, i) => { const h = (d.revenue / max) * H; return <g key={d.date}><rect x={i * bw + 1.5} y={H - h} width={Math.max(2, bw - 3)} height={Math.max(h, d.orders ? 2 : 0)} rx="3" fill="url(#g)" /><title>{d.date}: {usd(d.revenue)} · {d.orders} ta</title></g>; })}
      <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#f5dfa8" /><stop offset="1" stopColor="#b98d4a" /></linearGradient></defs>
      <text x="0" y={H + 14} className="axis">{data[0]?.date.slice(5)}</text><text x={W} y={H + 14} textAnchor="end" className="axis">{data[data.length - 1]?.date.slice(5)}</text>
    </svg>
  );
}
function Bars({ rows, val, label, sub }) {
  const max = Math.max(1, ...rows.map(val));
  if (!rows.length) return <p className="hint">Hali ma‘lumot yo‘q</p>;
  return <div className="bars">{rows.map((r, i) => <div className="bar-row" key={i}><div className="bl"><span>{label(r)}</span><b>{sub(r)}</b></div><div className="bt"><i style={{ width: (val(r) / max) * 100 + '%' }} /></div></div>)}</div>;
}
function Stats({ token }) {
  const [days, setDays] = useState(30); const [s, setS] = useState(null);
  useEffect(() => { setS(null); api('/admin/stats?days=' + days, { token }).then(setS); }, [days, token]);
  return (
    <div className="page">
      <div className="seg">{[7, 30, 90].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} kun</button>)}</div>
      {!s ? <p className="empty">Yuklanmoqda…</p> : <>
        <div className="kpis">
          <div className="kpi gold"><small>Tushum</small><b>{usd(s.revenue)}</b></div>
          <div className="kpi"><small>Buyurtmalar</small><b>{s.orders}</b></div>
          <div className="kpi"><small>O‘rtacha chek</small><b>{usd(s.avg)}</b></div>
          <div className="kpi"><small>Mijozlar</small><b>{s.customers}</b></div>
        </div>
        <div className="panel"><h3>Kunlik tushum</h3><Chart data={s.byDay} /></div>
        <div className="panel"><h3>🏆 Eng ko‘p sotilgan</h3><Bars rows={s.topProducts} val={(r) => r.qty} label={(r) => r.name} sub={(r) => `${r.qty} ta · ${usd(r.revenue)}`} /></div>
        <div className="panel"><h3>📂 Kategoriyalar</h3><Bars rows={s.categories} val={(r) => r.revenue} label={(r) => r.name} sub={(r) => `${r.qty} ta · ${usd(r.revenue)}`} /></div>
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
    const room = 10 - f.images.length; const list = [...files].slice(0, room); if (files.length > room) setE('Eng ko‘pi bilan 10 ta rasm');
    for (const file of list) {
      setUp((n) => n + 1);
      try { const blob = await compress(file); const r = await api('/admin/upload', { method: 'POST', token, raw: true, type: blob.type, body: blob }); setF((x) => ({ ...x, images: [...x.images, r.url].slice(0, 10) })); }
      catch (x) { setE(x.message || 'Rasm yuklanmadi'); } finally { setUp((n) => n - 1); }
    }
  };
  const move = (i, d) => setF((x) => { const a = [...x.images]; const j = i + d; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, images: a }; });
  const save = async () => {
    setBusy(true); setE('');
    const body = { ...f, specs: Object.fromEntries(specs.filter((s) => s.k.trim() && s.v.trim()).map((s) => [s.k.trim(), s.v.trim()])), hl: (typeof f.hl === 'string' ? f.hl.split(',') : f.hl) };
    try { await (product?.id ? api('/admin/products/' + product.id, { method: 'PUT', token, body }) : api('/admin/products', { method: 'POST', token, body })); haptic('medium'); onSaved(); }
    catch (x) { setE(x.message); } finally { setBusy(false); }
  };
  const del = async () => { if (!confirm(`«${f.name}» o‘chirilsinmi? Qaytarib bo‘lmaydi.`)) return; await api('/admin/products/' + product.id, { method: 'DELETE', token }); onSaved(); };
  const hlStr = Array.isArray(f.hl) ? f.hl.join(', ') : f.hl;
  return (
    <Sheet onClose={onClose} title={product?.id ? 'Tahrirlash' : 'Yangi mahsulot'} footer={
      <div className="cta">{product?.id && <button className="btn ghost danger" onClick={del}>🗑</button>}<button className="btn gold" disabled={busy || up > 0 || !f.name || !f.price} onClick={save}>{busy ? 'Saqlanmoqda…' : up ? 'Rasm yuklanmoqda…' : 'Saqlash'}</button></div>}>
      <h3 className="sh">📷 Rasmlar <small>{f.images.length}/10</small></h3>
      <div className="imgs">
        {f.images.map((u, i) => (
          <div className="im" key={u}>
            <img src={imgUrl(u)} alt="" />{i === 0 && <span className="main">Asosiy</span>}
            <div className="imc"><button onClick={() => move(i, -1)}>←</button><button onClick={() => move(i, 1)}>→</button><button onClick={() => set('images', f.images.filter((x) => x !== u))}>✕</button></div>
          </div>
        ))}
        {Array.from({ length: up }).map((_, i) => <div className="im ld" key={'l' + i}>⏳</div>)}
        {f.images.length + up < 10 && <label className="im add">＋<small>Rasm qo‘shish</small><input type="file" accept="image/*" multiple hidden onChange={(x) => { addFiles(x.target.files); x.target.value = ''; }} /></label>}
      </div>
      <p className="hint">Birinchi rasm — asosiy (katalogda ko‘rinadi). Tugmalar bilan tartibini o‘zgartiring. Telefon orqa tomoni, shaffof/bir xil fonli rasm yaxshi chiqadi.</p>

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
      <label>Kartadagi qisqa belgilar (vergul bilan, 4 tagacha)<input value={hlStr} onChange={(x) => set('hl', x.target.value)} placeholder="50 MP, 5000 mAh, 120 Hz" /></label>

      <h3 className="sh">⚙️ Xususiyatlar</h3>
      {specs.map((s, i) => (
        <div className="specrow" key={i}>
          <input list="spec-hints" value={s.k} onChange={(x) => setSpecs(specs.map((y, j) => (j === i ? { ...y, k: x.target.value } : y)))} placeholder="Nomi" />
          <input value={s.v} onChange={(x) => setSpecs(specs.map((y, j) => (j === i ? { ...y, v: x.target.value } : y)))} placeholder="Qiymati" />
          <button onClick={() => setSpecs(specs.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <datalist id="spec-hints">{SPEC_HINTS.map((h) => <option key={h} value={h} />)}</datalist>
      <button type="button" className="btn ghost sm" onClick={() => setSpecs([...specs, { k: '', v: '' }])}>＋ Xususiyat qo‘shish</button>

      <h3 className="sh">🎛 Sozlamalar</h3>
      <div className="tgls"><Toggle on={f.active} onChange={(v) => set('active', v)} label="Do‘konda ko‘rinsin" /><Toggle on={f.hit} onChange={(v) => set('hit', v)} label="Hit belgisi" /><Toggle on={f.is_new} onChange={(v) => set('is_new', v)} label="Yangi belgisi" /></div>
      <label className="colorrow">Yorug‘lik rangi<input type="color" value={f.glow} onChange={(x) => set('glow', x.target.value)} /></label>
      {e && <p className="errtxt">{e}</p>}
    </Sheet>
  );
}

function Products({ token, data, reload }) {
  const [q, setQ] = useState(''); const [cat, setCat] = useState('all'); const [edit, setEdit] = useState(null);
  const list = useMemo(() => data.products.filter((p) => (cat === 'all' || p.category_id === cat) && p.name.toLowerCase().includes(q.toLowerCase())), [data, q, cat]);
  const cname = (id) => data.categories.find((c) => c.id === id)?.name || '—';
  const toggle = async (p) => { await api('/admin/products/' + p.id, { method: 'PATCH', token, body: { active: !p.active } }); reload(); };
  const dup = (p) => setEdit({ ...p, id: undefined, name: p.name + ' (nusxa)' });
  return (
    <div className="page">
      <label className="search"><span>🔍</span><input placeholder="Mahsulot qidirish…" value={q} onChange={(x) => setQ(x.target.value)} /></label>
      <div className="cats"><button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>Hammasi · {data.products.length}</button>{data.categories.map((c) => <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.icon} {c.name}</button>)}</div>
      {list.map((p) => (
        <div className={'prow' + (p.active ? '' : ' off')} key={p.id}>
          <div className="th" onClick={() => setEdit(p)}>{p.images[0] ? <img src={imgUrl(p.images[0])} alt="" /> : '📱'}</div>
          <div className="pi" onClick={() => setEdit(p)}><b>{p.name}</b><small>{cname(p.category_id)} · {p.images.length} rasm</small><span className="pp">{usd(p.price)}{p.old_price ? <s>{usd(p.old_price)}</s> : null}</span></div>
          <div className="pa"><Toggle on={p.active} onChange={() => toggle(p)} label="" /><button onClick={() => dup(p)} title="Nusxa">⧉</button></div>
        </div>
      ))}
      {!list.length && <p className="empty">Mahsulot topilmadi</p>}
      <button className="fab" onClick={() => setEdit({})} aria-label="Qo'shish">＋</button>
      {edit && <Editor token={token} data={data} product={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </div>
  );
}

/* ---------- buyurtmalar ---------- */
function Orders({ token }) {
  const [st, setSt] = useState(''); const [list, setList] = useState(null);
  const load = useCallback(() => api('/admin/orders' + (st ? '?status=' + st : ''), { token }).then((r) => setList(r.orders)), [st, token]);
  useEffect(() => { setList(null); load(); }, [load]);
  const setStatus = async (id, status) => { haptic(); await api('/admin/orders/' + id, { method: 'PUT', token, body: { status } }); load(); };
  const del = async (id) => { if (confirm(`Buyurtma #${id} o‘chirilsinmi?`)) { await api('/admin/orders/' + id, { method: 'DELETE', token }); load(); } };
  return (
    <div className="page">
      <div className="cats"><button className={!st ? 'on' : ''} onClick={() => setSt('')}>Hammasi</button>{Object.entries(STATUS).map(([k, v]) => <button key={k} className={st === k ? 'on' : ''} onClick={() => setSt(k)}>{v[0]} {v[1]}</button>)}</div>
      {!list ? <p className="empty">Yuklanmoqda…</p> : !list.length ? <p className="empty">Buyurtmalar yo‘q</p> : list.map((o) => { const s = STATUS[o.status] || STATUS.new; return (
        <div className="ocard" key={o.id}>
          <div className="ohead"><b>#{o.id}</b><span className={'pill ' + s[2]}>{s[0]} {s[1]}</span></div>
          <div className="odate">{new Date(o.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</div>
          {o.items.map((i, k) => <div className="oitem" key={k}><span>{i.name} × {i.qty}</span><b>{usd(i.price * i.qty)}</b></div>)}
          <div className="otot">{o.pay === 'installment' ? <span>💳 {o.term} oy · oyiga <b>{usd(o.monthly)}</b></span> : <span>💵 Naqd</span>}<b>{usd(o.total)}</b></div>
          <div className="cust">👤 {o.name} · <a href={`tel:${o.phone}`}>{o.phone}</a>{o.tg_user && <> · <a href={`https://t.me/${o.tg_user}`}>@{o.tg_user}</a></>}{o.note && <div className="note2">💬 {o.note}</div>}</div>
          <div className="acts">
            {o.status !== 'confirmed' && o.status !== 'done' && <button className="btn ghost sm" onClick={() => setStatus(o.id, 'confirmed')}>✅ Tasdiqlash</button>}
            {o.status !== 'done' && <button className="btn ghost sm" onClick={() => setStatus(o.id, 'done')}>📦 Topshirildi</button>}
            {o.status !== 'cancelled' && <button className="btn ghost sm danger" onClick={() => setStatus(o.id, 'cancelled')}>❌ Bekor</button>}
            <button className="btn ghost sm" onClick={() => del(o.id)}>🗑</button>
          </div>
        </div>); })}
    </div>
  );
}

/* ---------- sozlamalar ---------- */
function Settings({ token, data, reload, logout }) {
  const [s, setS] = useState(() => ({ ...data.settings, rate: +(data.settings.installment_rate * 100).toFixed(2) })); const [msg, setMsg] = useState('');
  const [admins, setAdmins] = useState([]); const [cat, setCat] = useState({ name: '', icon: '📱' });
  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };
  const loadA = () => api('/admin/me', { token }).then((r) => setAdmins(r.admins)); useEffect(() => { loadA(); }, []);
  const save = async () => { await api('/admin/settings', { method: 'PUT', token, body: { ...s, installment_rate: s.rate / 100 } }); flash('✅ Saqlandi'); reload(); };
  const F = (k, label, ph) => <label>{label}<input value={s[k] ?? ''} onChange={(x) => setS({ ...s, [k]: x.target.value })} placeholder={ph} /></label>;
  const addCat = async () => { if (!cat.name.trim()) return; await api('/admin/categories', { method: 'POST', token, body: cat }); setCat({ name: '', icon: '📱' }); reload(); };
  const renCat = async (c) => { const name = prompt('Kategoriya nomi', c.name); if (!name) return; const icon = prompt('Belgi (emoji)', c.icon) ?? c.icon; await api('/admin/categories/' + c.id, { method: 'PUT', token, body: { name, icon } }); reload(); };
  const delCat = async (c) => { if (!confirm(`«${c.name}» o‘chirilsinmi?`)) return; try { await api('/admin/categories/' + c.id, { method: 'DELETE', token }); reload(); } catch (x) { alert(x.message); } };
  return (
    <div className="page">
      <div className="panel"><h3>📂 Kategoriyalar</h3>
        {data.categories.map((c) => <div className="crow2" key={c.id}><span>{c.icon} {c.name}</span><div><button onClick={() => renCat(c)}>✏️</button><button onClick={() => delCat(c)}>🗑</button></div></div>)}
        <div className="addcat"><input className="ic-in" value={cat.icon} onChange={(x) => setCat({ ...cat, icon: x.target.value })} /><input value={cat.name} onChange={(x) => setCat({ ...cat, name: x.target.value })} placeholder="Yangi kategoriya (masalan: Aksessuarlar)" /><button className="btn gold sm" onClick={addCat}>＋</button></div>
      </div>
      <div className="panel"><h3>🏪 Do‘kon ma‘lumotlari</h3>
        {F('shop_name', 'Do‘kon nomi')}{F('seller', 'Sotuvchi')}{F('phone', 'Telefon (+998…)', '+998975201616')}{F('phone_view', 'Telefon (ko‘rinishi)', '+998 97 520 16 16')}{F('address', 'Manzil')}{F('map_url', 'Xarita havolasi')}{F('hours', 'Ish vaqti')}{F('docs', 'Muddatli to‘lov hujjati', 'Faqat 1 ta pasport')}
        <label>Muddatli to‘lov foizi (oyiga, %)<input type="number" step="0.1" value={s.rate} onChange={(x) => setS({ ...s, rate: x.target.value })} /></label>
        <p className="hint">Masalan 2 → 12 oyga +24%. Muddatlar: {data.settings.terms.join(', ')} oy.</p>
        <button className="btn gold wide" onClick={save}>Saqlash</button>
      </div>
      <div className="panel"><h3>📊 Hisobot va bot</h3>
        <p className="hint">Haftalik hisobot har yakshanba 20:00 da (Toshkent) barcha adminlarga Telegramda keladi.</p>
        <div className="btns"><button className="btn ghost" onClick={async () => { const r = await api('/admin/report', { method: 'POST', token }); flash(`📨 ${r.sent} ta adminga yuborildi`); }}>📨 Hisobotni hozir yuborish</button>
          <button className="btn ghost" onClick={async () => { const r = await api('/admin/setup-bot', { method: 'POST', token }); flash(r.webhook?.ok ? '✅ Bot ulandi' : '⚠️ ' + (r.webhook?.description || 'xato')); }}>🤖 Botni ulash</button></div>
      </div>
      <div className="panel"><h3>👥 Adminlar</h3>
        {!admins.length && <p className="hint">Hali admin yo‘q. Telegramda botga /admin &lt;parol&gt; yozing.</p>}
        {admins.map((a) => <div className="crow2" key={a.tg_id}><span>{a.name || a.tg_id}</span><div><button onClick={async () => { if (confirm('Adminni o‘chirish?')) { await api('/admin/admins/' + a.tg_id, { method: 'DELETE', token }); loadA(); } }}>🗑</button></div></div>)}
      </div>
      {msg && <div className="toast">{msg}</div>}
      <button className="btn ghost wide danger" onClick={logout}>Chiqish</button>
    </div>
  );
}

/* ---------- ilova ---------- */
export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem('adm') || ''); const [ok, setOk] = useState(false);
  const [tab, setTab] = useState('stats'); const [data, setData] = useState(null);
  const logout = () => { localStorage.removeItem('adm'); setToken(''); setOk(false); setData(null); };
  const reload = useCallback(() => api('/admin/data', { token }).then(setData).catch((e) => { if (e.status === 401) logout(); }), [token]);
  useEffect(() => { if (token) api('/admin/me', { token }).then(() => { setOk(true); reload(); }).catch(logout); }, [token]);
  if (!token || !ok) return <div className="app"><Login onLogin={(t) => { setToken(t); }} /></div>;
  if (!data) return <div className="app"><div className="splash"><div className="mark big">⚙️</div></div></div>;
  return (
    <div className="app admin">
      <div className="aurora" />
      <div className="top"><div className="brand"><div className="mark">⚙️</div><div><b>Admin panel</b><small>{data.settings.shop_name}</small></div></div></div>
      {tab === 'stats' && <Stats token={token} />}
      {tab === 'products' && <Products token={token} data={data} reload={reload} />}
      {tab === 'orders' && <Orders token={token} />}
      {tab === 'settings' && <Settings token={token} data={data} reload={reload} logout={logout} />}
      <nav className="tabbar">
        {[['stats', '📊', 'Statistika'], ['products', '📦', 'Mahsulotlar'], ['orders', '🧾', 'Buyurtmalar'], ['settings', '⚙️', 'Sozlamalar']].map(([k, ic, lb]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { haptic(); setTab(k); window.scrollTo({ top: 0 }); }}><span className="ic">{ic}</span>{lb}</button>)}
      </nav>
    </div>
  );
}
