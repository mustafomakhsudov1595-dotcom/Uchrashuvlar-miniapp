import { useCallback, useEffect, useMemo, useState } from 'react';
import { API, CURRENCY, SHOP_NAME } from './config.js';

const fmt = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ' + CURRENCY;
const img = (f) => (f?.startsWith('u:') ? `${API}/img/${f.slice(2)}` : `./img/${f}`);
const STATUS = { new: ['Yangi', '#ffd60a'], accepted: ['Qabul qilindi', '#2ee59d'], delivering: ["Yo'lda", '#4db8ff'], done: ['Yetkazildi', '#7ee787'], cancelled: ['Bekor qilindi', '#ff4d4d'] };
const BADGES = ['', 'Hit', 'Yangi'];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const dayKey = (ts) => new Date(ts).toLocaleDateString('en-CA');
const dstr = (ts) => new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const MAX_IMGS = 10;
// Har qanday rasmni qabul qiladi: JPG, PNG, WEBP, HEIC... Katta rasmlar kichraytiriladi (JPEG).
async function prepareImage(file, max = 1000) {
  let src, w, h;
  try {
    src = await createImageBitmap(file); w = src.width; h = src.height;
  } catch {
    try {
      src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); });
      w = src.naturalWidth; h = src.naturalHeight;
    } catch {
      // brauzer ocholmadi (masalan HEIC) — fayl o'zini yuboramiz, agar format mos bo'lsa
      if (/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(file.type) && file.size < 7_000_000) return file;
      throw new Error(`«${file.name}» rasmini o'qib bo'lmadi`);
    }
  }
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Rasmni qayta ishlab bo\'lmadi'))), 'image/jpeg', 0.84));
}

export default function Admin({ defaults }) {
  const [token, setToken] = useState(() => { try { return localStorage.getItem('banan-admin') || ''; } catch { return ''; } });
  const [tab, setTab] = useState('stats');
  const [catalog, setCatalog] = useState(null);
  const [orders, setOrders] = useState([]);
  const [toast, setToast] = useState('');
  const flash = (t) => { setToast(t); setTimeout(() => setToast(''), 2200); };

  const logout = () => { try { localStorage.removeItem('banan-admin'); } catch {} setToken(''); };
  const call = useCallback(async (path, opt = {}) => {
    const r = await fetch(API + path, { ...opt, headers: { ...(opt.headers || {}), authorization: `Bearer ${token}` } });
    if (r.status === 401) { logout(); throw new Error('Sessiya tugadi'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Xatolik');
    return d;
  }, [token]);

  const loadAll = useCallback(async () => {
    try {
      const [c, o] = await Promise.all([fetch(`${API}/catalog`).then((r) => r.json()), call('/admin/orders')]);
      setCatalog(c.catalog || defaults);
      setOrders(o.orders);
    } catch (e) { flash(e.message); }
  }, [call, defaults]);
  useEffect(() => { if (token) loadAll(); }, [token, loadAll]);

  if (!token) return <Login onOk={(t) => { try { localStorage.setItem('banan-admin', t); } catch {} setToken(t); }} />;
  if (!catalog) return <div className="adm"><p className="empty">Yuklanmoqda…</p>{toast && <div className="toast">{toast}</div>}</div>;

  const saveCatalog = async (c, msg = 'Saqlandi ✓') => {
    try { await call('/admin/catalog', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) }); setCatalog(c); try { localStorage.removeItem('banan-catalog'); } catch {} flash(msg); return true; }
    catch (e) { flash('❌ ' + e.message); return false; }
  };
  const setStatus = async (id, status) => {
    try { await call(`/admin/orders/${id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status }) }); setOrders((a) => a.map((o) => (o.id === id ? { ...o, status } : o))); flash('Holat yangilandi'); }
    catch (e) { flash('❌ ' + e.message); }
  };
  const delOrder = async (id) => {
    if (!confirm(`#${id} buyurtmani o'chirasizmi?`)) return;
    try { await call(`/admin/orders/${id}`, { method: 'DELETE' }); setOrders((a) => a.filter((o) => o.id !== id)); flash("O'chirildi"); } catch (e) { flash('❌ ' + e.message); }
  };

  const newCount = orders.filter((o) => o.status === 'new').length;
  const TABS = [['stats', '📊', 'Statistika'], ['orders', '📦', 'Buyurtmalar'], ['products', '🍎', 'Mahsulotlar'], ['cats', '🗂', 'Kategoriyalar']];

  return (
    <div className="adm">
      <div className="glow g1" />
      <header className="admhead">
        <div><h1>🛠 Admin panel</h1><span>{SHOP_NAME}</span></div>
        <div className="hbtns"><button onClick={loadAll} aria-label="Yangilash">↻</button><button onClick={logout}>Chiqish</button></div>
      </header>
      <div className="admtabs">
        {TABS.map(([k, i, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{i} {l}{k === 'orders' && newCount > 0 && <i>{newCount}</i>}</button>
        ))}
      </div>
      <div className="admbody" key={tab}>
        {tab === 'stats' && <Stats orders={orders} catalog={catalog} />}
        {tab === 'orders' && <Orders orders={orders} setStatus={setStatus} del={delOrder} />}
        {tab === 'products' && <Products catalog={catalog} save={saveCatalog} call={call} flash={flash} />}
        {tab === 'cats' && <Cats catalog={catalog} save={saveCatalog} flash={flash} />}
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function Login({ onOk }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await fetch(`${API}/admin/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) });
      const d = await r.json();
      if (d.ok) onOk(d.token); else setErr("Parol noto'g'ri");
    } catch { setErr('Aloqa xatosi'); }
    setBusy(false);
  };
  return (
    <div className="adm login">
      <div className="glow g1" />
      <form onSubmit={go}>
        <div className="lock">🔐</div>
        <h2>Admin panel</h2>
        <p>{SHOP_NAME}</p>
        <input type="password" autoFocus placeholder="Parol" value={pw} onChange={(e) => setPw(e.target.value)} />
        {err && <div className="err">{err}</div>}
        <button className="add big wide" disabled={!pw || busy}>{busy ? 'Tekshirilmoqda…' : 'Kirish'}</button>
        <a className="link" href="#" onClick={() => { history.replaceState(null, '', location.pathname); location.reload(); }}>← Do'konga qaytish</a>
      </form>
    </div>
  );
}

function Stats({ orders, catalog }) {
  const s = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled');
    const revenue = valid.reduce((a, o) => a + o.total, 0);
    const today = dayKey(Date.now());
    const todayOrders = valid.filter((o) => dayKey(o.ts) === today);
    const days = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5); return { key: dayKey(d), label: d.toLocaleDateString('ru-RU', { weekday: 'short' }), n: 0, sum: 0 }; });
    valid.forEach((o) => { const d = days.find((x) => x.key === dayKey(o.ts)); if (d) { d.n++; d.sum += o.total; } });
    const prod = {}, catSum = {};
    valid.forEach((o) => o.items.forEach((i) => {
      const p = (prod[i.name] ||= { name: i.name, q: 0, sum: 0 }); p.q += i.q; p.sum += i.price * i.q;
      const cid = catalog.products.find((x) => x.id === i.id)?.cat;
      const cn = catalog.categories.find((c) => c.id === cid);
      const k = cn ? `${cn.icon} ${cn.name}` : 'Boshqa';
      catSum[k] = (catSum[k] || 0) + i.price * i.q;
    }));
    const byStatus = Object.keys(STATUS).map((k) => [k, orders.filter((o) => o.status === k).length]);
    const clients = new Set(valid.map((o) => o.phone.replace(/\D/g, '').slice(-9))).size;
    return { valid, revenue, todayOrders, days, top: Object.values(prod).sort((a, b) => b.sum - a.sum).slice(0, 6), cats: Object.entries(catSum).sort((a, b) => b[1] - a[1]), byStatus, clients, avg: valid.length ? revenue / valid.length : 0 };
  }, [orders, catalog]);
  const max = Math.max(1, ...s.days.map((d) => d.sum));
  const maxTop = Math.max(1, ...s.top.map((t) => t.sum));
  const totalCat = s.cats.reduce((a, c) => a + c[1], 0) || 1;
  return (
    <>
      <div className="kpis">
        <div className="kpi gold"><small>Umumiy tushum</small><b>{fmt(s.revenue)}</b></div>
        <div className="kpi"><small>Buyurtmalar</small><b>{s.valid.length}</b></div>
        <div className="kpi"><small>Bugun</small><b>{s.todayOrders.length}</b><em>{fmt(s.todayOrders.reduce((a, o) => a + o.total, 0))}</em></div>
        <div className="kpi"><small>O'rtacha chek</small><b>{fmt(s.avg)}</b></div>
        <div className="kpi"><small>Mijozlar</small><b>{s.clients}</b></div>
        <div className="kpi"><small>Mahsulotlar</small><b>{catalog.products.length}</b><em>{catalog.products.filter((p) => p.hidden).length} ta yashirin</em></div>
      </div>
      <h3 className="ah">So'nggi 7 kun</h3>
      <div className="chart">
        {s.days.map((d) => (
          <div key={d.key} className="bar"><em>{d.n || ''}</em><div style={{ height: `${Math.max(3, (d.sum / max) * 100)}%` }} title={fmt(d.sum)} /><span>{d.label}</span></div>
        ))}
      </div>
      <h3 className="ah">Holatlar bo'yicha</h3>
      <div className="chips">{s.byStatus.map(([k, n]) => <span key={k} style={{ borderColor: STATUS[k][1] + '88', color: STATUS[k][1] }}>{STATUS[k][0]}: <b>{n}</b></span>)}</div>
      <h3 className="ah">Eng ko'p sotilgan</h3>
      {s.top.length === 0 ? <p className="muted">Hali ma'lumot yo'q</p> : s.top.map((t) => (
        <div className="hrow" key={t.name}><div className="hl"><span>{t.name}</span><b>{fmt(t.sum)} · {t.q} ta</b></div><div className="hb"><div style={{ width: `${(t.sum / maxTop) * 100}%` }} /></div></div>
      ))}
      <h3 className="ah">Kategoriyalar ulushi</h3>
      {s.cats.length === 0 ? <p className="muted">Hali ma'lumot yo'q</p> : s.cats.map(([k, v]) => (
        <div className="hrow" key={k}><div className="hl"><span>{k}</span><b>{Math.round((v / totalCat) * 100)}% · {fmt(v)}</b></div><div className="hb"><div style={{ width: `${(v / totalCat) * 100}%` }} /></div></div>
      ))}
    </>
  );
}

function Orders({ orders, setStatus, del }) {
  const [f, setF] = useState('all');
  const list = orders.filter((o) => f === 'all' || o.status === f);
  return (
    <>
      <div className="chipsrow">
        {[['all', 'Hammasi'], ...Object.entries(STATUS).map(([k, v]) => [k, v[0]])].map(([k, l]) => (
          <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{l}{k !== 'all' && <small> {orders.filter((o) => o.status === k).length}</small>}</button>
        ))}
      </div>
      {list.length === 0 && <p className="empty">Buyurtmalar yo'q</p>}
      {list.map((o) => (
        <div className="aorder" key={o.id}>
          <div className="ohead"><b>#{o.id}</b><span className="status" style={{ color: STATUS[o.status][1], background: STATUS[o.status][1] + '1f' }}>{STATUS[o.status][0]}</span></div>
          <div className="odate">{dstr(o.ts)}{o.tg?.username ? ` · @${o.tg.username}` : ''}</div>
          <div className="cust"><b>{o.name}</b><a href={`tel:${o.phone}`}>📞 {o.phone}</a><span>📍 {o.address}</span>{o.note && <span>💬 {o.note}</span>}</div>
          <ul>{o.items.map((i, n) => <li key={n}><span>{i.name} <small>({i.label})</small> × {i.q}</span><b>{fmt(i.price * i.q)}</b></li>)}</ul>
          <div className="ofoot"><span>Jami: <b>{fmt(o.total)}</b></span></div>
          <div className="stbtns">
            {Object.entries(STATUS).map(([k, v]) => <button key={k} className={o.status === k ? 'on' : ''} style={o.status === k ? { background: v[1], color: '#111' } : {}} onClick={() => o.status !== k && setStatus(o.id, k)}>{v[0]}</button>)}
          </div>
          <button className="del" onClick={() => del(o.id)}>🗑 O'chirish</button>
        </div>
      ))}
    </>
  );
}

function Products({ catalog, save, call, flash }) {
  const [edit, setEdit] = useState(null);
  const [q, setQ] = useState('');
  const list = catalog.products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  const catOf = (id) => catalog.categories.find((c) => c.id === id);
  const blank = () => ({ id: 'p' + uid(), cat: catalog.categories[0]?.id || '', name: '', img: '', badge: '', desc: '', note: '', hidden: false, opts: [{ label: '', price: '' }], _new: true });

  const submit = async (p) => {
    const { _new, ...clean } = p;
    clean.img = clean.imgs[0] || '';
    if (clean.imgs.length < 2) delete clean.imgs;
    clean.opts = clean.opts.map((o) => ({ label: o.label.trim(), price: Math.round(Number(o.price)) }));
    if (!clean.badge) delete clean.badge;
    if (!clean.note) delete clean.note;
    const products = _new ? [clean, ...catalog.products] : catalog.products.map((x) => (x.id === clean.id ? clean : x));
    if (await save({ ...catalog, products }, _new ? "Mahsulot qo'shildi ✓" : 'Saqlandi ✓')) setEdit(null);
  };
  const remove = async (p) => { if (confirm(`«${p.name}» ni o'chirasizmi?`)) await save({ ...catalog, products: catalog.products.filter((x) => x.id !== p.id) }, "O'chirildi"); };
  const toggle = (p) => save({ ...catalog, products: catalog.products.map((x) => (x.id === p.id ? { ...x, hidden: !x.hidden } : x)) }, p.hidden ? "Sotuvga qo'yildi" : 'Yashirildi');
  const move = (p, d) => {
    const a = [...catalog.products]; const i = a.findIndex((x) => x.id === p.id); const j = i + d;
    if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save({ ...catalog, products: a }, 'Tartib saqlandi');
  };

  return (
    <>
      <div className="toolbar"><input className="aq" placeholder="🔍 Qidirish…" value={q} onChange={(e) => setQ(e.target.value)} /><button className="add" onClick={() => setEdit(blank())}>＋ Yangi</button></div>
      {catalog.categories.length === 0 && <p className="note">Avval «Kategoriyalar» bo'limida kategoriya qo'shing.</p>}
      {list.map((p) => (
        <div className={'arow' + (p.hidden ? ' off' : '')} key={p.id}>
          <img src={img(p.img)} alt="" onError={(e) => { e.target.style.visibility = 'hidden'; }} />
          <div className="ainfo">
            <b>{p.name}</b>
            <small>{catOf(p.cat) ? `${catOf(p.cat).icon} ${catOf(p.cat).name}` : '—'}{p.imgs?.length > 1 ? ` · 🖼 ${p.imgs.length}` : ''}{p.hidden ? ' · yashirin' : ''}</small>
            <small className="pr">{p.opts.map((o) => `${o.label}: ${fmt(o.price)}`).join(' | ')}</small>
          </div>
          <div className="acts">
            <button onClick={() => setEdit({ ...p, opts: p.opts.map((o) => ({ ...o })) })}>✏️</button>
            <button onClick={() => toggle(p)}>{p.hidden ? '👁‍🗨' : '👁'}</button>
            <button onClick={() => remove(p)}>🗑</button>
            <button onClick={() => move(p, -1)}>↑</button>
            <button onClick={() => move(p, 1)}>↓</button>
          </div>
        </div>
      ))}
      {edit && <ProductForm p={edit} cats={catalog.categories} call={call} flash={flash} onClose={() => setEdit(null)} onSave={submit} />}
    </>
  );
}

function ProductForm({ p: init, cats, call, flash, onClose, onSave }) {
  const [p, setP] = useState(() => ({ ...init, imgs: init.imgs?.length ? init.imgs : init.img ? [init.img] : [] }));
  const [up, setUp] = useState('');
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const setOpt = (i, k, v) => setP((x) => ({ ...x, opts: x.opts.map((o, n) => (n === i ? { ...o, [k]: v } : o)) }));
  const ok = p.name.trim() && p.cat && p.opts.length && p.opts.every((o) => o.label.trim() && Number(o.price) > 0);
  const upload = async (fileList) => {
    const files = [...fileList].filter((f) => f.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp|gif|avif)$/i.test(f.name));
    if (!files.length) return flash('❌ Rasm tanlanmadi');
    const room = MAX_IMGS - p.imgs.length;
    if (room <= 0) return flash(`Ko'pi bilan ${MAX_IMGS} ta rasm`);
    if (files.length > room) flash(`Faqat ${room} tasi qo'shiladi (maks. ${MAX_IMGS})`);
    const added = [];
    for (let i = 0; i < Math.min(files.length, room); i++) {
      setUp(`${i + 1}/${Math.min(files.length, room)}`);
      try {
        const blob = await prepareImage(files[i]);
        const d = await call('/admin/img', { method: 'POST', headers: { 'content-type': blob.type || 'image/jpeg' }, body: blob });
        added.push('u:' + d.id);
        setP((x) => ({ ...x, imgs: [...x.imgs, 'u:' + d.id] }));
      } catch (e) { flash('❌ ' + e.message); }
    }
    setUp('');
  };
  const rmImg = (i) => set('imgs', p.imgs.filter((_, n) => n !== i));
  const mkCover = (i) => set('imgs', [p.imgs[i], ...p.imgs.filter((_, n) => n !== i)]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" /><button className="close" onClick={onClose}>✕</button>
        <h2>{p._new ? 'Yangi mahsulot' : 'Mahsulotni tahrirlash'}</h2>
        <div className="lbl">Rasmlar ({p.imgs.length}/{MAX_IMGS}) · birinchisi asosiy</div>
        <div className={'gal' + (drag ? ' drag' : '')} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}>
          {p.imgs.map((f, i) => (
            <div className="gt" key={f + i}>
              <img src={img(f)} alt="" onClick={() => i && mkCover(i)} />
              {i === 0 ? <em>★ Asosiy</em> : <em className="mk" onClick={() => mkCover(i)}>Asosiy qil</em>}
              <button onClick={() => rmImg(i)} aria-label="O'chirish">✕</button>
            </div>
          ))}
          {p.imgs.length < MAX_IMGS && (
            <label className="gt addimg">
              <span>{up ? `⏳ ${up}` : '＋'}</span><small>{up ? 'yuklanmoqda' : 'Rasm qo\'shish'}</small>
              <input type="file" accept="image/*" multiple hidden disabled={!!up} onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
            </label>
          )}
        </div>
        <label>Nomi<input value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="Masalan: Olma AAA" /></label>
        <label>Kategoriya<select value={p.cat} onChange={(e) => set('cat', e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select></label>
        <label>Belgi<select value={p.badge || ''} onChange={(e) => set('badge', e.target.value)}>{BADGES.map((b) => <option key={b} value={b}>{b || "Yo'q"}</option>)}</select></label>
        <label>Tavsif<textarea rows="3" value={p.desc} onChange={(e) => set('desc', e.target.value)} placeholder="Mahsulot haqida qisqacha" /></label>
        <label>Qo'shimcha izoh (ixtiyoriy)<input value={p.note || ''} onChange={(e) => set('note', e.target.value)} placeholder="Masalan: 13 300 so'm/kg" /></label>
        <div className="lbl">Narx variantlari</div>
        {p.opts.map((o, i) => (
          <div className="optrow" key={i}>
            <input value={o.label} onChange={(e) => setOpt(i, 'label', e.target.value)} placeholder="Quti · 14 kg" />
            <input type="number" inputMode="numeric" value={o.price} onChange={(e) => setOpt(i, 'price', e.target.value)} placeholder="Narx" />
            {p.opts.length > 1 && <button onClick={() => set('opts', p.opts.filter((_, n) => n !== i))}>✕</button>}
          </div>
        ))}
        <button className="ghost sm" onClick={() => set('opts', [...p.opts, { label: '', price: '' }])}>＋ Variant qo'shish</button>
        <label className="chk"><input type="checkbox" checked={!!p.hidden} onChange={(e) => set('hidden', e.target.checked)} /> Sotuvdan yashirish (tugagan)</label>
        <button className="add big wide" disabled={!ok || !!up || busy} onClick={async () => { setBusy(true); await onSave(p); setBusy(false); }}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      </div>
    </div>
  );
}

function Cats({ catalog, save, flash }) {
  const [edit, setEdit] = useState(null);
  const count = (id) => catalog.products.filter((p) => p.cat === id).length;
  const submit = async () => {
    const c = { id: edit.id, name: edit.name.trim(), icon: edit.icon.trim() || '🍽' };
    if (!c.name) return;
    const categories = edit._new ? [...catalog.categories, c] : catalog.categories.map((x) => (x.id === c.id ? c : x));
    if (await save({ ...catalog, categories }, 'Saqlandi ✓')) setEdit(null);
  };
  const remove = async (c) => {
    if (count(c.id)) return flash(`❌ Ichida ${count(c.id)} ta mahsulot bor — avval ularni boshqa kategoriyaga o'tkazing`);
    if (confirm(`«${c.name}» kategoriyasini o'chirasizmi?`)) await save({ ...catalog, categories: catalog.categories.filter((x) => x.id !== c.id) }, "O'chirildi");
  };
  const move = (c, d) => {
    const a = [...catalog.categories]; const i = a.findIndex((x) => x.id === c.id); const j = i + d;
    if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save({ ...catalog, categories: a }, 'Tartib saqlandi');
  };
  return (
    <>
      <div className="toolbar"><span className="muted">{catalog.categories.length} ta kategoriya</span><button className="add" onClick={() => setEdit({ id: 'c' + uid(), name: '', icon: '🍎', _new: true })}>＋ Yangi</button></div>
      {catalog.categories.map((c) => (
        <div className="arow" key={c.id}>
          <div className="cicon">{c.icon}</div>
          <div className="ainfo"><b>{c.name}</b><small>{count(c.id)} ta mahsulot</small></div>
          <div className="acts"><button onClick={() => setEdit({ ...c })}>✏️</button><button onClick={() => remove(c)}>🗑</button><button onClick={() => move(c, -1)}>↑</button><button onClick={() => move(c, 1)}>↓</button></div>
        </div>
      ))}
      {edit && (
        <div className="overlay" onClick={() => setEdit(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="grab" /><button className="close" onClick={() => setEdit(null)}>✕</button>
            <h2>{edit._new ? 'Yangi kategoriya' : 'Kategoriyani tahrirlash'}</h2>
            <label>Nomi<input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Masalan: Quruq mevalar" /></label>
            <label>Emoji belgi<input value={edit.icon} onChange={(e) => setEdit({ ...edit, icon: e.target.value })} placeholder="🍎" /></label>
            <button className="add big wide" disabled={!edit.name.trim()} onClick={submit}>Saqlash</button>
          </div>
        </div>
      )}
    </>
  );
}
