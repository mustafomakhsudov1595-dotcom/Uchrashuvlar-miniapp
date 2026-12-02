import { useEffect, useMemo, useRef, useState } from 'react';
import { api, haptic, imgUrl, tg, usd } from './api.js';
import { calcInstallment } from './installment.js';

try { tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#07080d'); tg?.setBackgroundColor?.('#07080d'); } catch {}

const STATUS = { new: ['🆕', 'Yangi', 'st-new'], confirmed: ['✅', 'Tasdiqlandi', 'st-ok'], done: ['📦', 'Topshirildi', 'st-done'], cancelled: ['❌', 'Bekor qilindi', 'st-bad'] };

/* ---------- umumiy ---------- */
function Sheet({ onClose, children, footer }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <button className="close" onClick={onClose} aria-label="Yopish">✕</button>
        <div className="body">{children}{footer}</div>
      </div>
    </div>
  );
}

function Installment({ total, term, setTerm, S }) {
  const cur = term ? calcInstallment(total, term, S.installment_rate) : null;
  return (
    <div className="inst">
      <h3>💳 Muddatli to‘lov</h3>
      <span className="docs">📄 {S.docs}</span>
      <div className="terms">
        <button className={'cash' + (!term ? ' on' : '')} onClick={() => { haptic(); setTerm(null); }}>💵 Naqd</button>
        {S.terms.map((m) => <button key={m} className={term === m ? 'on' : ''} onClick={() => { haptic(); setTerm(m); }}>{m} oy</button>)}
      </div>
      {cur ? (
        <div className="calc">
          <div><span>Oyiga</span><b>{usd(cur.monthly)}</b></div>
          <div><span>Jami · {cur.months} oy</span><b>{usd(cur.total)}</b></div>
        </div>
      ) : <div className="mini">Muddatni tanlang — oylik to‘lov darhol hisoblanadi.</div>}
    </div>
  );
}

function Gallery({ images, name, glow }) {
  const [i, setI] = useState(0); const ref = useRef();
  const imgs = images.length ? images : [''];
  return (
    <div className="gal" style={{ '--glow': glow || '#c9d1e4' }}>
      <div className="gal-track" ref={ref} onScroll={(e) => setI(Math.round(e.target.scrollLeft / e.target.clientWidth))}>
        {imgs.map((u, k) => <div className="gal-slide" key={k}>{u ? <img src={imgUrl(u)} alt={name} loading={k ? 'lazy' : 'eager'} /> : <span className="noimg">📱</span>}</div>)}
      </div>
      {imgs.length > 1 && <div className="dots">{imgs.map((_, k) => <i key={k} className={k === i ? 'on' : ''} onClick={() => ref.current.scrollTo({ left: k * ref.current.clientWidth, behavior: 'smooth' })} />)}</div>}
      {imgs.length > 1 && <span className="counter">{i + 1}/{imgs.length}</span>}
    </div>
  );
}

function Specs({ p, S }) {
  const s = p.specs || {};
  const KEYS = [['Ekran', '📺'], ['Protsessor', '⚡'], ['Asosiy kamera', '📷'], ['Batareya', '🔋']];
  const keys = KEYS.filter(([k]) => s[k]);
  const rows = [p.mem && ['Xotira (RAM/ROM)', p.mem], p.color && ['Rangi', p.color], p.cond && ['Holati', p.cond], p.tag && ['Versiya', p.tag], ...Object.entries(s)].filter(Boolean);
  return (
    <>
      {p.description && <><h3 className="sh">Tavsif</h3><p className="descr">{p.description}</p></>}
      {keys.length > 0 && <div className="keys" style={{ marginTop: 20 }}>{keys.map(([k, ic]) => <div className="key" key={k}><i>{ic}</i><small>{k === 'Asosiy kamera' ? 'Kamera' : k}</small><b>{s[k].split(',')[0]}</b></div>)}</div>}
      {rows.length > 0 && <><h3 className="sh">Barcha xususiyatlari</h3><div className="specs">{rows.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</div></>}
      {!Object.keys(s).length && <p className="hint">Batafsil xususiyatlarni sotuvchidan so‘rang: {S.phone_view}</p>}
    </>
  );
}

function Qty({ q, onChange }) {
  return <div className="qty"><button onClick={() => onChange(-1)} aria-label="Kamaytirish">−</button><b>{q}</b><button onClick={() => onChange(1)} aria-label="Ko'paytirish">+</button></div>;
}

/* ---------- katalog ---------- */
function Card({ p, i, S, onOpen, qty, onAdd }) {
  const maxT = Math.max(...S.terms);
  const disc = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  return (
    <div className="card" style={{ '--i': Math.min(i, 8) }} onClick={() => { haptic(); onOpen(p); }}>
      <div className="stage" style={{ '--glow': p.glow || '#c9d1e4', '--i': i }}>
        <div className="badges">
          {disc > 0 && <span className="badge sale">-{disc}%</span>}
          {p.hit && <span className="badge hit">Hit</span>}
          {p.is_new && <span className="badge new">Yangi</span>}
        </div>
        {p.images[0] ? <img src={imgUrl(p.images[0])} alt={p.name} loading="lazy" /> : <span className="noimg">📱</span>}
      </div>
      <div className="info">
        <div className="name">{p.name}</div>
        <div className="size">{[p.mem, p.color].filter(Boolean).join(' · ') || ' '}</div>
        <div className="hl">{(p.hl || []).map((h) => <span key={h}>{h}</span>)}</div>
        <b className="price">{usd(p.price)}{p.old_price && <s>{usd(p.old_price)}</s>}</b>
        <div className="mo">oyiga {usd(calcInstallment(p.price, maxT, S.installment_rate).monthly)} dan</div>
        <button className={'go' + (qty ? ' in' : '')} onClick={(e) => { e.stopPropagation(); haptic(); onAdd(p.id, 1); }}>{qty ? `✓ Savatda · ${qty}` : '🛒 Savatga'}</button>
      </div>
    </div>
  );
}

function Detail({ p, S, qty, onAdd, onClose, goCart }) {
  const [term, setTerm] = useState(null);
  const cta = (
    <div className="cta">
      {qty ? <button className="btn gold" onClick={() => { onClose(); goCart(); }}>🛒 Savatga o‘tish · {qty}</button> : <button className="btn gold" onClick={() => onAdd(p.id, 1)}>🛒 Savatga qo‘shish</button>}
      <a className="btn ghost" href={`tel:${S.phone}`}>📞</a>
    </div>
  );
  return (
    <Sheet onClose={onClose} footer={cta}>
      <Gallery images={p.images} name={p.name} glow={p.glow} />
      <div className="title"><h2>{p.name}</h2><div className="bigprice">{usd(p.price)}{p.old_price && <s>{usd(p.old_price)}</s>}</div></div>
      <div className="tags">{[p.mem, p.color, p.cond, p.tag].filter(Boolean).map((t) => <span key={t}>{t}</span>)}</div>
      <Installment total={p.price} term={term} setTerm={setTerm} S={S} />
      <Specs p={p} S={S} />
    </Sheet>
  );
}

function Home({ cat, S, setOpen, cart, add }) {
  const [brand, setBrand] = useState('all'); const [query, setQuery] = useState('');
  const list = useMemo(() => cat.products.filter((p) => (brand === 'all' || p.category_id === brand) && p.name.toLowerCase().includes(query.trim().toLowerCase())), [cat, brand, query]);
  return (
    <>
      <section className="hero">
        <h1>Yangi smartfonlar <em>qulay muddat</em>ga</h1>
        <p>Orzuingizdagi telefonni bugun oling, to‘lovni oylarga bo‘lib to‘lang.</p>
        <div className="perks"><span>📄 <b>1 ta</b> pasport</span><span>🗓 <b>{Math.min(...S.terms)}–{Math.max(...S.terms)}</b> oy</span><span>🆕 Yangi telefonlar</span></div>
      </section>
      <div className="bar">
        <label className="search"><span>🔍</span><input placeholder="Telefon qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="cats">
          <button className={brand === 'all' ? 'on' : ''} onClick={() => { haptic(); setBrand('all'); }}>✨ Hammasi</button>
          {cat.categories.map((c) => <button key={c.id} className={brand === c.id ? 'on' : ''} onClick={() => { haptic(); setBrand(c.id); }}>{c.icon} {c.name}</button>)}
        </div>
      </div>
      <div className="sect"><h2>Telefonlar</h2><span>{list.length} ta model</span></div>
      {list.length === 0 ? <p className="empty">Hech narsa topilmadi 😕</p> : <div className="grid" key={brand + query}>{list.map((p, i) => <Card key={p.id} p={p} i={i} S={S} qty={cart[p.id]} onOpen={setOpen} onAdd={add} />)}</div>}
    </>
  );
}

/* ---------- savat ---------- */
function Cart({ cat, S, cart, add, clear, goHome, onDone }) {
  const items = cat.products.filter((p) => cart[p.id]).map((p) => ({ ...p, q: cart[p.id] }));
  const total = items.reduce((s, i) => s + i.q * i.price, 0);
  const [term, setTerm] = useState(null); const [busy, setBusy] = useState(false); const [e, setE] = useState('');
  const u = tg?.initDataUnsafe?.user;
  const [f, setF] = useState(() => ({ name: [u?.first_name, u?.last_name].filter(Boolean).join(' '), phone: localStorage.getItem('phone') || '', note: '' }));
  const ok = f.name.trim() && f.phone.replace(/\D/g, '').length >= 9;
  const calc = term ? calcInstallment(total, term, S.installment_rate) : null;
  if (!items.length) return <div className="emptybox"><div className="big-emoji">🛒</div><h2>Savat bo‘sh</h2><p>Katalogdan telefon tanlang</p><button className="btn gold" onClick={goHome}>Katalogga o‘tish</button></div>;
  const submit = async () => {
    setBusy(true); setE(''); haptic('medium');
    try {
      localStorage.setItem('phone', f.phone);
      const r = await api('/orders', { method: 'POST', body: { items: items.map((i) => ({ id: i.id, qty: i.q })), pay: { type: term ? 'installment' : 'cash', term }, ...f } });
      clear(); onDone(r);
    } catch (x) { setE(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="page">
      <h2 className="ptitle">Savat</h2>
      {items.map((i) => (
        <div className="crow" key={i.id}>
          <div className="th">{i.images[0] ? <img src={imgUrl(i.images[0])} alt="" /> : '📱'}</div>
          <div className="cinfo"><div className="name">{i.name}</div><div className="size">{[i.mem, i.color].filter(Boolean).join(' · ')}</div><Qty q={i.q} onChange={(d) => add(i.id, d)} /></div>
          <b className="csum">{usd(i.price * i.q)}</b>
        </div>
      ))}
      <div className="sumrow"><span>Mahsulotlar</span><b>{usd(total)}</b></div>
      <Installment total={total} term={term} setTerm={setTerm} S={S} />
      <div className="sumrow big"><span>{calc ? `Oyiga (${calc.months} oy)` : 'To‘lash kerak'}</span><b>{usd(calc ? calc.monthly : total)}</b></div>
      <h3 className="sh">Ma‘lumotlaringiz</h3>
      <label>Ismingiz<input value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} placeholder="Ism familiya" /></label>
      <label>Telefon<input type="tel" value={f.phone} onChange={(x) => setF({ ...f, phone: x.target.value })} placeholder="+998 90 123 45 67" /></label>
      <label>Izoh (ixtiyoriy)<input value={f.note} onChange={(x) => setF({ ...f, note: x.target.value })} placeholder="Masalan: ertaga olib ketaman" /></label>
      {e && <p className="errtxt">{e}</p>}
      <button className="btn gold wide" disabled={!ok || busy} onClick={submit}>{busy ? 'Yuborilmoqda…' : 'Buyurtma berish'}</button>
      <p className="hint center">Sotuvchi {S.seller} siz bilan bog‘lanadi. To‘lov do‘konda.</p>
    </div>
  );
}

/* ---------- buyurtmalarim ---------- */
function Orders({ S }) {
  const [list, setList] = useState(null);
  useEffect(() => { api('/orders/mine').then((r) => setList(r.orders)).catch(() => setList([])); }, []);
  if (!tg?.initData) return <div className="emptybox"><div className="big-emoji">🧾</div><h2>Buyurtmalarim</h2><p>Buyurtmalar tarixini ko‘rish uchun do‘konni Telegram ichidan oching.</p></div>;
  if (!list) return <p className="empty">Yuklanmoqda…</p>;
  if (!list.length) return <div className="emptybox"><div className="big-emoji">🧾</div><h2>Hali buyurtma yo‘q</h2><p>Birinchi buyurtmangizni bering — u shu yerda ko‘rinadi.</p></div>;
  return (
    <div className="page">
      <h2 className="ptitle">Buyurtmalarim</h2>
      {list.map((o) => { const st = STATUS[o.status] || STATUS.new; return (
        <div className="ocard" key={o.id}>
          <div className="ohead"><b>#{o.id}</b><span className={'pill ' + st[2]}>{st[0]} {st[1]}</span></div>
          <div className="odate">{new Date(o.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</div>
          {o.items.map((i, k) => <div className="oitem" key={k}><span>{i.name} × {i.qty}</span><b>{usd(i.price * i.qty)}</b></div>)}
          <div className="otot">{o.pay === 'installment' ? <span>💳 {o.term} oy · oyiga <b>{usd(o.monthly)}</b></span> : <span>💵 Naqd</span>}<b>{usd(o.total)}</b></div>
        </div>); })}
      <a className="btn ghost wide" href={`tel:${S.phone}`}>📞 Sotuvchiga qo‘ng‘iroq</a>
    </div>
  );
}

/* ---------- ma'lumot ---------- */
function Info({ S }) {
  const open = (u) => (tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'));
  const steps = [['1', 'Telefon tanlang', 'Katalogdan kerakli modelni savatga qo‘shing.'], ['2', 'Muddatni belgilang', `${Math.min(...S.terms)} oydan ${Math.max(...S.terms)} oygacha.`], ['3', 'Buyurtma bering', 'Sotuvchi siz bilan bog‘lanadi.'], ['4', 'Do‘konga keling', `${S.docs} bilan rasmiylashtiring.`]];
  return (
    <div className="page">
      <h2 className="ptitle">Ma‘lumot</h2>
      <div className="infocard"><div className="mark big">P</div><div><b>{S.shop_name}</b><small>Premium smartfonlar</small></div></div>
      <div className="specs" style={{ marginTop: 14 }}>
        <div><span>Sotuvchi</span><b>{S.seller}</b></div>
        <div><span>Telefon</span><b>{S.phone_view}</b></div>
        <div><span>Ish vaqti</span><b>{S.hours}</b></div>
        <div><span>Manzil</span><b>{S.address}</b></div>
      </div>
      <div className="btns" style={{ marginTop: 12 }}><a className="btn ghost" href={`tel:${S.phone}`}>📞 Qo‘ng‘iroq</a><button className="btn gold" onClick={() => open(S.map_url)}>🗺 Xarita</button></div>
      <h3 className="sh">Muddatli to‘lov qanday ishlaydi?</h3>
      {steps.map(([n, t, d]) => <div className="step" key={n}><i>{n}</i><div><b>{t}</b><small>{d}</small></div></div>)}
      <p className="hint center">Narxlar dollarda ($). Rasmlar — namuna.</p>
    </div>
  );
}

/* ---------- ilova ---------- */
export default function App() {
  const [cat, setCat] = useState(null); const [fail, setFail] = useState(false);
  const [tab, setTab] = useState('home'); const [open, setOpen] = useState(null); const [done, setDone] = useState(null);
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('cart2') || '{}'); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem('cart2', JSON.stringify(cart)); } catch {} }, [cart]);
  const load = () => { setFail(false); api('/catalog').then(setCat).catch(() => setFail(true)); };
  useEffect(load, []);
  useEffect(() => { // eski mahsulotlar savatdan tushib qolsin
    if (cat) setCart((c) => { const ids = new Set(cat.products.map((p) => p.id)); const n = Object.fromEntries(Object.entries(c).filter(([k]) => ids.has(Number(k)))); return Object.keys(n).length === Object.keys(c).length ? c : n; });
  }, [cat]);
  const add = (id, d) => setCart((c) => { const q = (c[id] || 0) + d; const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = Math.min(q, 20); return n; });
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const go = (t) => { haptic(); setTab(t); window.scrollTo({ top: 0 }); };

  if (fail) return <div className="app"><div className="emptybox" style={{ paddingTop: 120 }}><div className="big-emoji">📡</div><h2>Ulanib bo‘lmadi</h2><button className="btn gold" onClick={load}>Qayta urinish</button></div></div>;
  if (!cat) return <div className="app"><div className="splash"><div className="mark big">P</div></div></div>;
  const S = cat.settings;
  return (
    <div className="app">
      <div className="aurora" />
      <div className="top">
        <div className="brand"><div className="mark">{(S.shop_name || 'P')[0]}</div><div><b>{S.shop_name}</b><small>Premium smartfonlar</small></div></div>
        <a className="callbtn" href={`tel:${S.phone}`} aria-label="Qo'ng'iroq">📞</a>
      </div>
      {tab === 'home' && <Home cat={cat} S={S} setOpen={setOpen} cart={cart} add={add} />}
      {tab === 'cart' && <Cart cat={cat} S={S} cart={cart} add={add} clear={() => setCart({})} goHome={() => go('home')} onDone={setDone} />}
      {tab === 'orders' && <Orders S={S} />}
      {tab === 'info' && <Info S={S} />}

      <nav className="tabbar">
        {[['home', '🏠', 'Katalog'], ['cart', '🛒', 'Savat'], ['orders', '🧾', 'Buyurtmalar'], ['info', 'ℹ️', 'Ma‘lumot']].map(([k, ic, lb]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}><span className="ic">{ic}{k === 'cart' && count > 0 && <i>{count}</i>}</span>{lb}</button>
        ))}
      </nav>

      {open && <Detail p={open} S={S} qty={cart[open.id]} onAdd={add} onClose={() => setOpen(null)} goCart={() => go('cart')} />}
      {done && (
        <Sheet onClose={() => { setDone(null); go('orders'); }}>
          <div className="done"><div className="big-emoji">✅</div><h2>Buyurtma #{done.id} qabul qilindi!</h2>
            <p>{done.pay === 'installment' ? `Oyiga ${usd(done.monthly)} · ${done.term} oy` : `Jami ${usd(done.total)}`}<br />Sotuvchi tez orada siz bilan bog‘lanadi.</p>
            <button className="btn gold wide" onClick={() => { setDone(null); go('orders'); }}>Buyurtmalarimga o‘tish</button></div>
        </Sheet>
      )}
    </div>
  );
}
