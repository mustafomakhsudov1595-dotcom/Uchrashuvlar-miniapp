import { useEffect, useMemo, useRef, useState } from 'react';
import { api, haptic, imgUrl, tg, money } from './api.js';
import { Logo } from './Logo.jsx';
import * as I from './Icons.jsx';

try { tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#f2f2f7'); tg?.setBackgroundColor?.('#f2f2f7'); } catch {}

const STATUS = { new: ['Yangi', 'st-new'], confirmed: ['Tasdiqlandi', 'st-ok'], done: ['Topshirildi', 'st-done'], cancelled: ['Bekor qilindi', 'st-bad'] };
const FOR = ['Hammasi', 'Erkaklar', 'Ayollar', 'Unisex'];
const SORTS = [['new', 'Yangilari'], ['asc', 'Arzonlari'], ['desc', 'Qimmatlari']];
const NOTES = [['Yuqori nota', '🍋'], ['Yurak nota', '🌹'], ['Baza nota', '🪵']];

/* ---------- umumiy ---------- */
function Sheet({ onClose, children, footer }) {
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <button className="close" onClick={onClose} aria-label="Yopish"><I.Close size={16} /></button>
        <div className="sbody">{children}</div>
        {footer}
      </div>
    </div>
  );
}

function Photo({ src, name }) {
  return src ? <img src={imgUrl(src)} alt={name} loading="lazy" /> : <span className="noimg"><I.Flask size={44} /></span>;
}

function Gallery({ images, name }) {
  const [i, setI] = useState(0); const ref = useRef();
  const imgs = images.length ? images : [''];
  return (
    <div className="gal">
      <div className="gal-track" ref={ref} onScroll={(e) => setI(Math.round(e.target.scrollLeft / e.target.clientWidth))}>
        {imgs.map((u, k) => <div className="gal-slide" key={k}>{u ? <img src={imgUrl(u)} alt={name} loading={k ? 'lazy' : 'eager'} /> : <span className="noimg"><I.Flask size={64} /></span>}</div>)}
      </div>
      {imgs.length > 1 && <div className="dots">{imgs.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>}
    </div>
  );
}

function Qty({ q, onChange }) {
  return <div className="qty"><button onClick={() => onChange(-1)} aria-label="Kamaytirish">−</button><b>{q}</b><button onClick={() => onChange(1)} aria-label="Ko'paytirish">+</button></div>;
}

/* ---------- katalog ---------- */
function Card({ p, brands, qty, onOpen, onAdd, wide }) {
  const disc = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  return (
    <article className={'pc' + (wide ? ' wide' : '')} onClick={() => { haptic(); onOpen(p); }}>
      <div className="ph">
        {(disc > 0 || p.hit || p.is_new) && <div className="badges">{disc > 0 && <span className="bd sale">−{disc}%</span>}{p.is_new && <span className="bd new">Yangi</span>}{p.hit && !p.is_new && <span className="bd hit">Hit</span>}</div>}
        <Photo src={p.images[0]} name={p.name} />
      </div>
      <div className="pb">
        <small>{brands[p.category_id] || ' '}</small>
        <h3>{p.name}</h3>
        <p>{[p.mem, p.cond].filter(Boolean).join(' · ') || ' '}</p>
        <div className="pf">
          <div className="pr"><b>{money(p.price)}</b>{p.old_price && <s>{money(p.old_price)}</s>}</div>
          <button className={'add' + (qty ? ' in' : '')} onClick={(e) => { e.stopPropagation(); haptic(); onAdd(p.id, 1, p.name); }} aria-label="Savatga">
            {qty ? <span>{qty}</span> : <I.Plus size={18} />}
          </button>
        </div>
      </div>
    </article>
  );
}

function Skeletons() {
  return <div className="grid">{[0, 1, 2, 3].map((k) => <div className="pc sk" key={k}><div className="ph" /><div className="pb"><i /><i className="s" /><i className="b" /></div></div>)}</div>;
}

function Home({ cat, setOpen, cart, add, name }) {
  const [brand, setBrand] = useState('all'); const [query, setQuery] = useState(''); const [who, setWho] = useState('Hammasi'); const [sort, setSort] = useState('new');
  const brands = useMemo(() => Object.fromEntries(cat.categories.map((c) => [c.id, c.name])), [cat]);
  const match = (p) => who === 'Hammasi' || (p.cond || '').toLowerCase().includes(who.slice(0, 5).toLowerCase()) || /unisex/i.test(p.cond || '');
  const list = useMemo(() => {
    const l = cat.products.filter((p) => (brand === 'all' || p.category_id === brand) && match(p) && `${p.name} ${brands[p.category_id] || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
    return sort === 'asc' ? [...l].sort((a, b) => a.price - b.price) : sort === 'desc' ? [...l].sort((a, b) => b.price - a.price) : l;
  }, [cat, brand, query, who, sort]);
  const hits = cat.products.filter((p) => p.hit).slice(0, 6);
  const nextSort = () => { haptic(); setSort(SORTS[(SORTS.findIndex((s) => s[0] === sort) + 1) % SORTS.length][0]); };
  return (
    <>
      <div className="large"><small>{name ? `Salom, ${name}` : 'Xush kelibsiz'}</small><h1>Aromatlar</h1></div>
      <label className="search"><I.Search size={18} /><input placeholder="Aromat yoki brend" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <div className="seg" role="tablist">{FOR.map((x) => <button key={x} className={who === x ? 'on' : ''} onClick={() => { haptic(); setWho(x); }}>{x}</button>)}</div>

      <div className="chips">
        <button className={brand === 'all' ? 'on' : ''} onClick={() => { haptic(); setBrand('all'); }}>Hammasi</button>
        {cat.categories.map((c) => <button key={c.id} className={brand === c.id ? 'on' : ''} onClick={() => { haptic(); setBrand(c.id); }}>{c.name}</button>)}
      </div>

      <div className="promo">
        <div><b>Sovg‘a qadoqi bepul</b><span>Premium qutida, 1997-yildan beri ishonchli</span></div>
        <I.Gift size={34} />
      </div>

      {hits.length > 0 && brand === 'all' && !query && who === 'Hammasi' && (
        <section>
          <div className="h2"><h2>Mashhur</h2></div>
          <div className="hscroll">{hits.map((p) => <Card key={p.id} p={p} wide brands={brands} qty={cart[p.id]} onOpen={setOpen} onAdd={add} />)}</div>
        </section>
      )}

      <div className="h2"><h2>Barcha aromatlar</h2><button className="sortbtn" onClick={nextSort}><I.Swap size={14} />{SORTS.find((s) => s[0] === sort)[1]}</button></div>
      {list.length === 0 ? <p className="empty">Hech narsa topilmadi</p> : <div className="grid">{list.map((p) => <Card key={p.id} p={p} brands={brands} qty={cart[p.id]} onOpen={setOpen} onAdd={add} />)}</div>}

      <div className="assure">
        <div><span className="sq g"><I.Shield size={20} /></span><b>100% original</b></div>
        <div><span className="sq o"><I.Truck size={20} /></span><b>Yetkazib berish</b></div>
        <div><span className="sq y"><I.Crown size={20} /></span><b>1997-yildan</b></div>
      </div>
    </>
  );
}

function Detail({ p, S, qty, onAdd, onClose, goCart, related, onSwitch, brand, onQty }) {
  const body = useRef();
  useEffect(() => { body.current?.closest('.sheet')?.scrollTo({ top: 0 }); }, [p.id]);
  const s = p.specs || {};
  const notes = NOTES.filter(([k]) => s[k]);
  const rest = Object.entries(s).filter(([k]) => !NOTES.some(([n]) => n === k));
  const info = [['Hajmi', p.mem], ['Kimlar uchun', p.cond], ['Turi', p.tag], ['Aromat oilasi', p.color], ...rest].filter(([, v]) => v);
  const disc = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  const cta = (
    <div className="cta">
      <div className="cprice"><small>Narxi</small><b>{money(p.price)}</b></div>
      {qty ? <div className="cbtns"><Qty q={qty} onChange={(d) => onQty(p.id, d)} /><button className="btn" onClick={() => { onClose(); goCart(); }}>Savat</button></div>
        : <button className="btn" onClick={() => onAdd(p.id, 1, p.name)}><I.Cart size={18} /> Savatga qo‘shish</button>}
    </div>
  );
  return (
    <Sheet onClose={onClose} footer={cta}>
      <div ref={body} />
      <Gallery images={p.images} name={p.name} />
      <div className="dtitle">
        {brand && <small>{brand}</small>}
        <h2>{p.name}</h2>
        <div className="dprice"><b>{money(p.price)}</b>{p.old_price && <s>{money(p.old_price)}</s>}{disc > 0 && <em>−{disc}%</em>}</div>
      </div>
      {p.description && <p className="descr">{p.description}</p>}
      {notes.length > 0 && <div className="pyr">{notes.map(([k, ic]) => <div key={k}><i>{ic}</i><small>{k.replace(' nota', '')}</small><b>{s[k]}</b></div>)}</div>}
      {info.length > 0 && <div className="group">{info.map(([k, v]) => <div className="row" key={k}><span>{k}</span><b>{v}</b></div>)}</div>}
      <a className="group link" href={`tel:${S.phone}`}><div className="row"><span className="sq g"><I.Phone size={18} /></span><span className="grow">Sotuvchiga qo‘ng‘iroq</span><I.Chevron size={16} /></div></a>
      {related.length > 0 && (
        <>
          <div className="h2 in"><h2>Sizga yoqishi mumkin</h2></div>
          <div className="hscroll sm">{related.map((r) => (
            <button key={r.id} className="rc" onClick={() => onSwitch(r)}><div className="ph"><Photo src={r.images[0]} name={r.name} /></div><b>{r.name}</b><span>{money(r.price)}</span></button>
          ))}</div>
        </>
      )}
    </Sheet>
  );
}

/* ---------- savat ---------- */
function Cart({ cat, S, cart, add, clear, goHome, onDone }) {
  const items = cat.products.filter((p) => cart[p.id]).map((p) => ({ ...p, q: cart[p.id] }));
  const total = items.reduce((s, i) => s + i.q * i.price, 0);
  const [busy, setBusy] = useState(false); const [e, setE] = useState(''); const [gift, setGift] = useState(false);
  const u = tg?.initDataUnsafe?.user;
  const [f, setF] = useState(() => ({ name: [u?.first_name, u?.last_name].filter(Boolean).join(' '), phone: localStorage.getItem('phone') || '', address: localStorage.getItem('addr') || '', note: '' }));
  const ok = f.name.trim() && f.phone.replace(/\D/g, '').length >= 9;
  if (!items.length) return <div className="emptybox"><div className="eic"><I.Cart size={34} /></div><h2>Savat bo‘sh</h2><p>Katalogdan o‘zingizga yoqqan aromatni tanlang</p><button className="btn" onClick={goHome}>Katalogga o‘tish</button></div>;
  const submit = async () => {
    setBusy(true); setE(''); haptic('medium');
    try {
      localStorage.setItem('phone', f.phone); localStorage.setItem('addr', f.address);
      const note = [gift && '🎁 Sovg‘a qadoqi', f.address && `📍 ${f.address}`, f.note].filter(Boolean).join(' · ');
      const r = await api('/orders', { method: 'POST', body: { items: items.map((i) => ({ id: i.id, qty: i.q })), name: f.name, phone: f.phone, note } });
      clear(); onDone(r);
    } catch (x) { setE(x.message); } finally { setBusy(false); }
  };
  const inp = (k, label, props) => <label className="row field"><span>{label}</span><input value={f[k]} onChange={(x) => setF({ ...f, [k]: x.target.value })} {...props} /></label>;
  return (
    <div className="page">
      <div className="large"><h1>Savat</h1></div>
      <div className="group">
        {items.map((i) => (
          <div className="crow" key={i.id}>
            <div className="th"><Photo src={i.images[0]} name={i.name} /></div>
            <div className="cinfo"><b>{i.name}</b><small>{[i.mem, i.cond].filter(Boolean).join(' · ')}</small><Qty q={i.q} onChange={(d) => add(i.id, d)} /></div>
            <b className="csum">{money(i.price * i.q)}</b>
          </div>
        ))}
      </div>
      <div className="group">
        <button className="row sw" onClick={() => { haptic(); setGift(!gift); }}><span className="sq y"><I.Gift size={18} /></span><span className="grow"><b>Sovg‘a qadoqi</b><small>Premium qutida, bepul</small></span><i className={'tg' + (gift ? ' on' : '')}><u /></i></button>
      </div>
      <p className="cap">Ma‘lumotlaringiz</p>
      <div className="group">
        {inp('name', 'Ism', { placeholder: 'Ism familiya', autoComplete: 'name' })}
        {inp('phone', 'Telefon', { type: 'tel', inputMode: 'tel', placeholder: '+998 90 123 45 67', autoComplete: 'tel' })}
        {inp('address', 'Manzil', { placeholder: 'Shahar, ko‘cha, uy', autoComplete: 'street-address' })}
        {inp('note', 'Izoh', { placeholder: 'Ixtiyoriy' })}
      </div>
      <div className="group"><div className="row"><span>Mahsulotlar</span><b>{money(total)}</b></div><div className="row"><span>Yetkazib berish</span><b>Kelishiladi</b></div><div className="row big"><span>Jami</span><b>{money(total)}</b></div></div>
      {e && <p className="errtxt">{e}</p>}
      <button className="btn wide" disabled={!ok || busy} onClick={submit}>{busy ? 'Yuborilmoqda…' : 'Buyurtma berish'}</button>
      <p className="cap center">Sotuvchi {S.seller} siz bilan bog‘lanadi. {S.docs}</p>
    </div>
  );
}

/* ---------- buyurtmalarim ---------- */
function Orders({ S }) {
  const [list, setList] = useState(null);
  useEffect(() => { api('/orders/mine').then((r) => setList(r.orders)).catch(() => setList([])); }, []);
  const empty = (t, d) => <div className="emptybox"><div className="eic"><I.Receipt size={34} /></div><h2>{t}</h2><p>{d}</p></div>;
  if (!tg?.initData) return empty('Buyurtmalarim', 'Buyurtmalar tarixini ko‘rish uchun do‘konni Telegram ichidan oching.');
  if (!list) return <p className="empty">Yuklanmoqda…</p>;
  if (!list.length) return empty('Hali buyurtma yo‘q', 'Birinchi buyurtmangizni bering — u shu yerda ko‘rinadi.');
  return (
    <div className="page">
      <div className="large"><h1>Buyurtmalar</h1></div>
      {list.map((o) => { const st = STATUS[o.status] || STATUS.new; return (
        <div className="group ocard" key={o.id}>
          <div className="row"><b>Buyurtma #{o.id}</b><span className={'pill ' + st[1]}>{st[0]}</span></div>
          <div className="odate">{new Date(o.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</div>
          {o.items.map((i, k) => <div className="row sm" key={k}><span>{i.name} × {i.qty}</span><b>{money(i.price * i.qty)}</b></div>)}
          <div className="row big"><span>Jami</span><b>{money(o.total)}</b></div>
        </div>); })}
      <a className="btn ghost wide" href={`tel:${S.phone}`}><I.Phone size={18} /> Sotuvchiga qo‘ng‘iroq</a>
    </div>
  );
}

/* ---------- ma'lumot ---------- */
function Info({ S }) {
  const open = (u) => (tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'));
  return (
    <div className="page">
      <div className="large"><h1>Ma‘lumot</h1></div>
      <div className="group profile"><Logo size={74} tone="green" /><div><b>{S.shop_name}</b><small>1997-yildan beri · Premium parfyumeriya</small></div></div>
      <div className="group">
        <div className="row"><span className="sq g"><I.Crown size={18} /></span><span className="grow">Sotuvchi</span><b>{S.seller}</b></div>
        <a className="row" href={`tel:${S.phone}`}><span className="sq b"><I.Phone size={18} /></span><span className="grow">Telefon</span><b>{S.phone_view}</b></a>
        <div className="row"><span className="sq o"><I.Clock size={18} /></span><span className="grow">Ish vaqti</span><b>{S.hours}</b></div>
        <button className="row" onClick={() => open(S.map_url)}><span className="sq r"><I.Map size={18} /></span><span className="grow">Manzil</span><b className="addr">{S.address}</b><I.Chevron size={15} /></button>
      </div>
      <p className="cap">Qanday buyurtma beriladi?</p>
      <div className="group">
        {[['Aromat tanlang', 'Katalogdan yoqqan atirni savatga qo‘shing.'], ['Sovg‘a qadoq', 'Xohlasangiz, premium qutida tayyorlaymiz.'], ['Buyurtma bering', 'Sotuvchi siz bilan bog‘lanadi.'], ['Qabul qiling', 'Do‘konda yoki yetkazib berish orqali.']].map(([t, d], n) => (
          <div className="row step" key={t}><i>{n + 1}</i><span className="grow"><b>{t}</b><small>{d}</small></span></div>))}
      </div>
      <p className="cap center">Narxlar AQSH dollarida ($).</p>
    </div>
  );
}

/* ---------- ilova ---------- */
const TABS = [['home', I.Home, 'Katalog'], ['cart', I.Cart, 'Savat'], ['orders', I.Receipt, 'Buyurtmalar'], ['info', I.Info, 'Ma‘lumot']];

export default function App() {
  const [cat, setCat] = useState(null); const [fail, setFail] = useState(false);
  const [tab, setTab] = useState('home'); const [open, setOpen] = useState(null); const [done, setDone] = useState(null);
  const [toast, setToast] = useState(null); const [scrolled, setScrolled] = useState(false); const tt = useRef();
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('mp_cart') || '{}'); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem('mp_cart', JSON.stringify(cart)); } catch {} }, [cart]);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 6); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  const load = () => { setFail(false); api('/catalog').then(setCat).catch(() => setFail(true)); };
  useEffect(load, []);
  useEffect(() => {
    if (cat) setCart((c) => { const ids = new Set(cat.products.map((p) => p.id)); const n = Object.fromEntries(Object.entries(c).filter(([k]) => ids.has(Number(k)))); return Object.keys(n).length === Object.keys(c).length ? c : n; });
  }, [cat]);
  const add = (id, d, name) => {
    setCart((c) => { const q = (c[id] || 0) + d; const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = Math.min(q, 20); return n; });
    if (d > 0 && name) { clearTimeout(tt.current); setToast(name); tt.current = setTimeout(() => setToast(null), 2400); }
  };
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const go = (t) => { haptic(); setTab(t); setToast(null); window.scrollTo({ top: 0 }); };
  const user = tg?.initDataUnsafe?.user?.first_name;

  if (fail) return <div className="app"><div className="emptybox" style={{ paddingTop: 120 }}><div className="eic">📡</div><h2>Ulanib bo‘lmadi</h2><p>Internetni tekshirib, qayta urinib ko‘ring</p><button className="btn" onClick={load}>Qayta urinish</button></div></div>;
  const header = (S) => (
    <header className={'nav' + (scrolled ? ' sc' : '')}>
      <div className="brand"><Logo size={40} tone="green" /><div><b>{S?.shop_name || 'Million Parfums'}</b><small>SINCE 1997</small></div></div>
      {S && <div className="hbtns">
        <a className="ibtn" href={`tel:${S.phone}`} aria-label="Qo'ng'iroq"><I.Phone size={18} /></a>
        <button className="ibtn" onClick={() => go('cart')} aria-label="Savat"><I.Cart size={18} />{count > 0 && <i>{count}</i>}</button>
      </div>}
    </header>
  );
  if (!cat) return <div className="app">{header(null)}<div style={{ height: 70 }} /><Skeletons /></div>;
  const S = cat.settings;
  const related = open ? cat.products.filter((p) => p.id !== open.id).slice(0, 6) : [];
  const brandOf = (p) => cat.categories.find((c) => c.id === p.category_id)?.name;
  return (
    <div className="app">
      {header(S)}
      <main key={tab} className="view">
        {tab === 'home' && <Home cat={cat} setOpen={setOpen} cart={cart} add={add} name={user} />}
        {tab === 'cart' && <Cart cat={cat} S={S} cart={cart} add={add} clear={() => setCart({})} goHome={() => go('home')} onDone={setDone} />}
        {tab === 'orders' && <Orders S={S} />}
        {tab === 'info' && <Info S={S} />}
      </main>

      {toast && <div className="toast" role="status"><I.Check size={18} /><span><b>{toast}</b> savatga qo‘shildi</span><button onClick={() => go('cart')}>Ko‘rish</button></div>}

      <nav className="tabbar" aria-label="Asosiy menyu">
        {TABS.map(([k, Ic, lb]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)} aria-current={tab === k}>
            <span className="ic"><Ic size={25} solid={tab === k} />{k === 'cart' && count > 0 && <i>{count}</i>}</span><em>{lb}</em>
          </button>
        ))}
      </nav>

      {open && <Detail p={open} S={S} brand={brandOf(open)} qty={cart[open.id]} onAdd={add} onQty={add} onClose={() => setOpen(null)} goCart={() => go('cart')} related={related} onSwitch={setOpen} />}
      {done && (
        <Sheet onClose={() => { setDone(null); go('orders'); }}>
          <div className="done"><div className="okring"><I.Check size={34} /></div><h2>Buyurtma #{done.id} qabul qilindi</h2>
            <p>Jami {money(done.total)}<br />Sotuvchi tez orada siz bilan bog‘lanadi.</p>
            <button className="btn wide" onClick={() => { setDone(null); go('orders'); }}>Buyurtmalarimga o‘tish</button></div>
        </Sheet>
      )}
    </div>
  );
}
