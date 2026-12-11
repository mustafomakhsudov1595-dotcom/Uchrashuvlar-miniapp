import { useEffect, useMemo, useState } from 'react';
import { api } from '../shared/api.js';
import { fmt, imgSrc, STATUS, dt, haptic } from '../shared/format.js';

const tg = window.Telegram?.WebApp;
const openLink = (u) => (tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'));

function useCart() {
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('dolcina-cart') || '{}'); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem('dolcina-cart', JSON.stringify(cart)); } catch {} }, [cart]);
  const change = (id, d) => { haptic(); setCart((c) => { const q = (c[id] || 0) + d, n = { ...c }; if (q <= 0) delete n[id]; else n[id] = q; return n; }); };
  return [cart, change, () => setCart({})];
}

function Qty({ q, onChange }) {
  return (
    <div className="qty">
      <button onClick={() => onChange(-1)} aria-label="Kamaytirish">−</button><span>{q}</span><button onClick={() => onChange(1)} aria-label="Ko'paytirish">+</button>
    </div>
  );
}

function Card({ p, q, change, open }) {
  const disc = p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  return (
    <div className="card">
      <div className="thumb" onClick={() => open(p)}>
        <img src={imgSrc(p.img)} alt={p.name} loading="lazy" />
        <div className="badges">{disc > 0 && <span className="badge red">-{disc}%</span>}{p.hit && <span className="badge gold">Hit</span>}</div>
      </div>
      <div className="cinfo">
        <div className="cname" onClick={() => open(p)}>{p.name}</div>
        <div className="price"><b>{fmt(p.price)}</b>{p.oldPrice && <s>{fmt(p.oldPrice)}</s>}</div>
        {q ? <Qty q={q} onChange={(d) => change(p.id, d)} /> : <button className="add" onClick={() => change(p.id, 1)}>Savatga +</button>}
      </div>
    </div>
  );
}

function Sheet({ onClose, children }) {
  return (<div className="overlay" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}><button className="close" onClick={onClose}>✕</button>{children}</div></div>);
}

function Home({ menu, cart, change, open }) {
  const [cat, setCat] = useState('all');
  const list = menu.products.filter((p) => cat === 'all' || p.cat === cat);
  return (
    <>
      <div className="hero">
        <img src="/img/logo.jpg" alt="Dolcina Gelato" />
        <p>Italyancha gelato — tayoqchada 🍦</p>
        <span className="pill">Har biri {fmt(menu.settings.price)} · kamida {menu.settings.minQty} dona</span>
      </div>
      <div className="chips">
        <button className={'chip' + (cat === 'all' ? ' on' : '')} onClick={() => setCat('all')}>✨ Hammasi</button>
        {menu.categories.map((c) => <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>{c.icon} {c.name}</button>)}
      </div>
      <div className="grid">{list.map((p) => <Card key={p.id} p={p} q={cart[p.id]} change={change} open={open} />)}</div>
      {!list.length && <div className="empty"><i>🍦</i>Bu bo'limda hozircha mahsulot yo'q</div>}
    </>
  );
}

function Promo({ menu, cart, change, open }) {
  const sale = menu.products.filter((p) => p.oldPrice);
  if (!sale.length) return <div className="empty"><i>🎁</i>Hozircha aksiya yo'q.<br />Yangiliklarni kuzatib boring!</div>;
  return (
    <div className="sec">
      <h2>🔥 Aksiyalar</h2>
      {menu.categories.map((c) => {
        const items = sale.filter((p) => p.cat === c.id);
        if (!items.length) return null;
        return (
          <div key={c.id} style={{ marginBottom: 14 }}>
            <div className="promo"><h3>{c.icon} {c.name}{c.discountPct > 0 ? ` — -${c.discountPct}%` : ''}</h3><small>Aksiya narxlari amal qiladi</small></div>
            <div className="grid" style={{ padding: '10px 0 0' }}>{items.map((p) => <Card key={p.id} p={p} q={cart[p.id]} change={change} open={open} />)}</div>
          </div>
        );
      })}
    </div>
  );
}

function Cart({ menu, cart, change, clear, onDone }) {
  const [step, setStep] = useState('cart');
  const [f, setF] = useState(() => { try { return JSON.parse(localStorage.getItem('dolcina-form') || '{}'); } catch { return {}; } });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const lines = menu.products.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] }));
  const count = lines.reduce((a, l) => a + l.qty, 0);
  const total = lines.reduce((a, l) => a + l.qty * l.price, 0);
  const min = menu.settings.minQty;
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const noBranch = !menu.branches.length;
  const bid = menu.branches.some((b) => b.id === f.branchId) ? f.branchId : menu.branches[0]?.id;
  const type = noBranch ? 'delivery' : f.type || 'pickup';

  if (done) return (
    <div className="empty"><i>🎉</i><h2 style={{ color: 'var(--text)' }}>Buyurtma #{done.id} qabul qilindi!</h2>
      <p>Jami: <b>{fmt(done.total)}</b><br />Tez orada siz bilan bog'lanamiz.</p>
      <button className="btn" onClick={() => { setDone(null); setStep('cart'); onDone(); }}>Bosh sahifaga</button></div>
  );
  if (!lines.length) return <div className="empty"><i>🛒</i>Savat bo'sh<br />Menyudan muzqaymoq tanlang</div>;

  const submit = async () => {
    setErr(''); setBusy(true);
    try {
      try { localStorage.setItem('dolcina-form', JSON.stringify({ name: f.name, phone: f.phone, address: f.address, type, branchId: bid })); } catch {}
      const r = await api.order({ items: lines.map((l) => ({ id: l.id, qty: l.qty })), name: f.name, phone: f.phone, type, address: f.address, comment: f.comment, branchId: bid });
      haptic('medium'); clear(); setDone(r);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="sec">
      <h2>{step === 'cart' ? '🛒 Savat' : '📝 Buyurtmani rasmiylashtirish'}</h2>
      {count < min && <div className="warn">Minimal buyurtma — {min} dona. Yana {min - count} ta qo'shing.</div>}
      {step === 'cart' ? (
        <>
          <div className="box">
            {lines.map((l) => (
              <div className="line" key={l.id}>
                <img src={imgSrc(l.img)} alt="" />
                <div className="grow"><b>{l.name}</b><div className="price"><b style={{ fontSize: 14 }}>{fmt(l.price)}</b>{l.oldPrice && <s>{fmt(l.oldPrice)}</s>}</div></div>
                <div style={{ width: 104 }}><Qty q={l.qty} onChange={(d) => change(l.id, d)} /></div>
              </div>
            ))}
            <div className="line"><b className="grow">Jami ({count} dona)</b><b style={{ fontSize: 18, color: 'var(--dark)' }}>{fmt(total)}</b></div>
          </div>
          <button className="btn" style={{ marginTop: 14 }} disabled={count < min} onClick={() => setStep('form')}>Davom etish</button>
        </>
      ) : (
        <>
          <div className="seg">
            {!noBranch && <button className={type === 'pickup' ? 'on' : ''} onClick={() => set('type', 'pickup')}>🏪 Olib ketish</button>}
            <button className={type === 'delivery' ? 'on' : ''} onClick={() => set('type', 'delivery')}>🚚 Yetkazib berish</button>
          </div>
          <label className="field"><span>Ismingiz</span><input value={f.name || ''} onChange={(e) => set('name', e.target.value)} autoComplete="name" /></label>
          <label className="field"><span>Telefon raqam</span><input type="tel" inputMode="tel" placeholder="+998 90 123 45 67" value={f.phone || ''} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" /></label>
          {type === 'delivery' && <><label className="field"><span>Manzil</span><textarea rows={2} value={f.address || ''} onChange={(e) => set('address', e.target.value)} /></label><p className="muted" style={{ marginTop: -4 }}>{menu.settings.deliveryNote}</p></>}
          {type === 'pickup' && (
            <div style={{ marginBottom: 12 }}>
              <div className="field" style={{ marginBottom: 6 }}><span>Qaysi filialdan olib ketasiz?</span></div>
              {menu.branches.map((b) => (
                <div key={b.id} onClick={() => set('branchId', b.id)} style={{ border: '2px solid ' + (bid === b.id ? 'var(--red)' : 'var(--line)'), background: bid === b.id ? 'rgba(227,30,36,.06)' : '#fff', borderRadius: 14, padding: '10px 12px', marginBottom: 8, cursor: 'pointer' }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}><b>{bid === b.id ? '● ' : '○ '}{b.name}</b>{b.mapUrl && <a href={b.mapUrl} onClick={(e) => { e.preventDefault(); e.stopPropagation(); openLink(b.mapUrl); }} style={{ fontWeight: 700, fontSize: 13 }}>📍 Xarita</a>}</div>
                  <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{[b.address, b.hours, b.phone].filter(Boolean).join(' · ')}</div>
                </div>
              ))}
            </div>
          )}
          <label className="field"><span>Izoh (ixtiyoriy)</span><input value={f.comment || ''} onChange={(e) => set('comment', e.target.value)} /></label>
          {err && <div className="warn" style={{ background: '#FDE0E0', color: '#9b1116' }}>{err}</div>}
          <div className="row" style={{ marginBottom: 10, justifyContent: 'space-between' }}><b>Jami: {fmt(total)}</b><span className="muted">{count} dona</span></div>
          <div className="row"><button className="btn sec2" style={{ width: 90 }} onClick={() => setStep('cart')}>←</button><button className="btn" disabled={busy || count < min} onClick={submit}>{busy ? 'Yuborilmoqda…' : 'Buyurtma berish'}</button></div>
        </>
      )}
    </div>
  );
}

function Orders() {
  const [st, setSt] = useState({ loading: true });
  useEffect(() => { api.myOrders().then((r) => setSt({ ...r })).catch(() => setSt({ orders: [] })); }, []);
  if (st.loading) return <div className="empty">Yuklanmoqda…</div>;
  if (!st.orders?.length) return <div className="empty"><i>🧾</i>{st.guest ? "Buyurtmalar tarixi Telegram ichida ko'rinadi" : "Hali buyurtma yo'q"}</div>;
  return (
    <div className="sec"><h2>🧾 Buyurtmalarim</h2>
      {st.orders.map((o) => (
        <div className="box" key={o.id} style={{ marginBottom: 10 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>#{o.id}</b><span className="status" style={{ background: STATUS[o.status].color }}>{STATUS[o.status].label}</span></div>
          <div className="muted" style={{ fontSize: 13 }}>{dt(o.createdAt)}{o.branch ? ' · 🏪 ' + o.branch.name : o.type === 'delivery' ? ' · 🚚 Yetkazib berish' : ''}</div>
          <div style={{ margin: '6px 0' }}>{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</div>
          <b>{fmt(o.total)}</b>
        </div>
      ))}
    </div>
  );
}

function Info({ menu }) {
  const s = menu.settings;
  return (
    <div className="sec">
      <div className="hero" style={{ borderRadius: 22, padding: 16 }}><img src="/img/logo.jpg" alt="" style={{ width: 110, height: 110 }} /></div>
      <h2 style={{ marginTop: 16 }}>Gelato nima?</h2>
      <div className="box"><ul className="facts">
        <li>🇮🇹 <b>Italiyadan</b> kelgan an'anaviy muzqaymoq — hunarmandlar usulida tayyorlanadi.</li>
        <li>🥛 <b>Yog'i kam</b>: gelatoda 4–9%, oddiy muzqaymoqda 14–25% — yengil va mayin.</li>
        <li>🌬 <b>Havo kam</b>: zichroq, shuning uchun ta'mi to'yingan va boy.</li>
        <li>🌡 <b>Yumshoq harorat</b> (−12…−14°C): ta'm tezroq ochiladi.</li>
        <li>🌿 Pista, shokolad, kokos va mevalar — <b>tabiiy ta'mlar</b>.</li>
      </ul></div>
      {menu.branches.length > 0 && <h2 style={{ marginTop: 18 }}>Filiallarimiz</h2>}
      {menu.branches.map((b) => (
        <div className="box" key={b.id} style={{ marginBottom: 12 }}>
          <h3 style={{ margin: '0 0 8px' }}>{b.name}</h3>
          {b.address && <p style={{ margin: '0 0 6px' }}>📍 {b.address}</p>}
          {b.hours && <p style={{ margin: '0 0 6px' }}>🕘 {b.hours}</p>}
          {b.phone && <p style={{ margin: '0 0 6px' }}>📞 <a href={'tel:' + b.phone.replace(/\s/g, '')}>{b.phone}</a></p>}
          {b.mapUrl && <button className="btn" style={{ marginTop: 8 }} onClick={() => openLink(b.mapUrl)}>📍 Xaritada ochish</button>}
        </div>
      ))}
      <p className="muted" style={{ textAlign: 'center' }}>💰 Har bir dona — {fmt(s.price)}, kamida {s.minQty} dona buyurtma.</p>
    </div>
  );
}

export default function App() {
  const [menu, setMenu] = useState(null);
  const [err, setErr] = useState(false);
  const [tab, setTab] = useState('home');
  const [cart, change, clear] = useCart();
  const [sel, setSel] = useState(null);

  const load = () => api.menu().then(setMenu).catch(() => setErr(true));
  useEffect(() => { load(); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);

  // eski/o'chirilgan mahsulotlarni savatdan tozalash
  useEffect(() => { if (menu) Object.keys(cart).forEach((id) => { if (!menu.products.some((p) => p.id === id)) change(id, -999); }); }, [menu]);

  const count = useMemo(() => Object.values(cart).reduce((a, b) => a + b, 0), [cart]);
  const total = useMemo(() => menu ? menu.products.reduce((a, p) => a + (cart[p.id] || 0) * p.price, 0) : 0, [menu, cart]);

  if (err) return <div className="empty"><i>📡</i>Ulanishda xatolik<br /><button className="btn sm" style={{ marginTop: 12 }} onClick={() => { setErr(false); load(); }}>Qayta urinish</button></div>;
  if (!menu) return <div className="empty"><i>🍦</i>Yuklanmoqda…</div>;

  const tabs = [['home', '🍦', 'Menyu'], ['promo', '🔥', 'Aksiya'], ['cart', '🛒', 'Savat'], ['orders', '🧾', 'Buyurtma'], ['info', 'ℹ️', 'Info']];
  return (
    <>
      {tab === 'home' && <Home menu={menu} cart={cart} change={change} open={setSel} />}
      {tab === 'promo' && <Promo menu={menu} cart={cart} change={change} open={setSel} />}
      {tab === 'cart' && <Cart menu={menu} cart={cart} change={change} clear={clear} onDone={() => setTab('home')} />}
      {tab === 'orders' && <Orders />}
      {tab === 'info' && <Info menu={menu} />}

      {count > 0 && tab !== 'cart' && <div className="cartbar" onClick={() => setTab('cart')}><span>🛒 {count} dona{count < menu.settings.minQty ? ` · yana ${menu.settings.minQty - count} ta kerak` : ''}</span><span>{fmt(total)} →</span></div>}
      <nav className="tabbar">{tabs.map(([id, ic, label]) => (
        <button key={id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}><i>{ic}</i>{label}{id === 'cart' && count > 0 && <em>{count}</em>}</button>
      ))}</nav>

      {sel && (
        <Sheet onClose={() => setSel(null)}>
          <img className="big" src={imgSrc(sel.img)} alt={sel.name} />
          <h2 style={{ margin: '0 0 6px' }}>{sel.name}</h2>
          <p className="muted" style={{ marginTop: 0 }}>{sel.desc}</p>
          <div className="price" style={{ marginBottom: 12 }}><b style={{ fontSize: 20 }}>{fmt(sel.price)}</b>{sel.oldPrice && <s>{fmt(sel.oldPrice)}</s>}</div>
          {cart[sel.id] ? <Qty q={cart[sel.id]} onChange={(d) => change(sel.id, d)} /> : <button className="btn" onClick={() => change(sel.id, 1)}>Savatga qo'shish</button>}
        </Sheet>
      )}
    </>
  );
}
