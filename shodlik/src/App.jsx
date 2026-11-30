import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, PRODUCTS } from './products.js';
import { BOT_USERNAME, CURRENCY, MAP_URL, PHONE, SHOP_NAME } from './config.js';

const tg = window.Telegram?.WebApp;
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + CURRENCY;
const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
const notify = (t = 'success') => { try { tg?.HapticFeedback?.notificationOccurred(t); } catch {} };
const img = (f) => `./img/${f}`;
const openLink = (u) => (tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'));
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const STATUS = {
  new: ['🆕', 'Yangi', 1], accepted: ['✅', 'Qabul qilindi', 2], delivering: ['🚚', "Yo'lda / tayyor", 3],
  done: ['🎉', 'Yakunlandi', 4], cancelled: ['❌', 'Bekor qilindi', 0],
};
const catOf = (id) => CATEGORIES.find((c) => c.id === id);

function usePersist(key, init) {
  const [v, setV] = useState(() => store.get(key, init));
  useEffect(() => store.set(key, v), [key, v]);
  return [v, setV];
}

function Pic({ p }) {
  if (p.img) return <img src={img(p.img)} alt={p.name} loading="lazy" />;
  const c = catOf(p.cat)?.c || ['#eee', '#ddd'];
  return <div className="emoji" style={{ background: `linear-gradient(135deg,${c[0]}55,${c[1]}33)` }}><span>{p.emoji || catOf(p.cat)?.icon}</span></div>;
}

function Qty({ q, onChange, big }) {
  return (
    <div className={'qty' + (big ? ' big' : '')}>
      <button onClick={() => onChange(-1)} aria-label="Kamaytirish">−</button>
      <span key={q}>{q}</span>
      <button onClick={() => onChange(1)} aria-label="Ko'paytirish">+</button>
    </div>
  );
}

function Card({ p, q, fav, onFav, onChange, onOpen, i }) {
  const disc = p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  return (
    <div className="card" style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
      <div className="thumb" onClick={() => onOpen(p)}>
        <Pic p={p} />
        <div className="badges">
          {disc > 0 && <span className="badge red">-{disc}%</span>}
          {p.hit && <span className="badge gold">★ Hit</span>}
          {p.isNew && <span className="badge green">Yangi</span>}
        </div>
        <button className={'heart' + (fav ? ' on' : '')} onClick={(e) => { e.stopPropagation(); onFav(p.id); }} aria-label="Sevimli">{fav ? '♥' : '♡'}</button>
      </div>
      <div className="info">
        <div className="name" onClick={() => onOpen(p)}>{p.name}</div>
        <div className="size">{p.size}</div>
        <div className="buy">
          <div className="price"><b>{fmt(p.price)}</b>{p.oldPrice && <s>{fmt(p.oldPrice)}</s>}</div>
          {q ? <Qty q={q} onChange={(d) => onChange(p.id, d)} /> : <button className="plus" onClick={() => onChange(p.id, 1)} aria-label="Savatga">+</button>}
        </div>
      </div>
    </div>
  );
}

function Sheet({ onClose, children }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <i className="grip" />
        <button className="close" onClick={onClose} aria-label="Yopish">✕</button>
        {children}
      </div>
    </div>
  );
}

function Detail({ p, q, fav, onFav, onChange, onClose }) {
  const related = PRODUCTS.filter((x) => x.cat === p.cat && x.id !== p.id);
  return (
    <Sheet onClose={onClose}>
      <div className="dimg"><Pic p={p} /></div>
      <div className="dtags"><span className="chip">{catOf(p.cat)?.icon} {catOf(p.cat)?.name}</span><span className="chip">{p.size}</span></div>
      <h2>{p.name}</h2>
      <p className="desc">{p.desc}</p>
      <div className="drow">
        <div className="price"><b>{fmt(p.price)}</b>{p.oldPrice && <s>{fmt(p.oldPrice)}</s>}</div>
        <button className={'heart inline' + (fav ? ' on' : '')} onClick={() => onFav(p.id)}>{fav ? '♥' : '♡'}</button>
      </div>
      {q ? <div className="dbuy"><Qty big q={q} onChange={(d) => onChange(p.id, d)} /><b className="dsum">{fmt(q * p.price)}</b></div>
        : <button className="cta" onClick={() => onChange(p.id, 1)}>Savatga qo'shish · {fmt(p.price)}</button>}
      {related.length > 0 && <><h3 className="sub">Shunga o'xshash</h3><div className="hscroll">
        {related.map((r) => <div key={r.id} className="mini" onClick={() => onChange(r.id, 1)}><div className="mthumb"><Pic p={r} /></div><span>{r.name}</span><b>{fmt(r.price)}</b></div>)}
      </div></>}
    </Sheet>
  );
}

/* ---------- Bosh sahifa ---------- */
function Home({ cart, change, favs, toggleFav, setOpen }) {
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('def');
  const list = useMemo(() => {
    let l = PRODUCTS.filter((p) => (cat === 'all' || (cat === 'fav' ? favs.includes(p.id) : p.cat === cat)) && p.name.toLowerCase().includes(query.trim().toLowerCase()));
    if (sort === 'asc') l = [...l].sort((a, b) => a.price - b.price);
    if (sort === 'desc') l = [...l].sort((a, b) => b.price - a.price);
    return l;
  }, [cat, query, sort, favs]);
  const counts = (id) => PRODUCTS.filter((p) => p.cat === id).length;
  const current = cat === 'all' ? 'Barcha mahsulotlar' : cat === 'fav' ? 'Sevimlilar' : catOf(cat)?.name;

  return (
    <>
      <section className="hero">
        <div className="glow" />
        <img src="./img/sign.jpg" alt="Shodlik" className="herologo" />
        <h1>Kundalik mahsulotlar <em>qulay narxda</em></h1>
        <p>Yangi, sifatli va ishonchli — buyurtmani bir necha bosishda bering.</p>
        <div className="herobtns">
          <button className="gbtn" onClick={() => document.getElementById('list')?.scrollIntoView({ behavior: 'smooth' })}>🛍 Xarid qilish</button>
          <button className="gbtn ghost" onClick={() => openLink(MAP_URL)}>📍 Lokatsiya</button>
        </div>
      </section>

      <div className="search"><span>🔍</span><input placeholder="Mahsulot qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} />{query && <button onClick={() => setQuery('')}>✕</button>}</div>

      <h3 className="sec">Kategoriyalar</h3>
      <div className="cats">
        {[{ id: 'all', name: 'Hammasi', icon: '✨', c: ['#e11d2e', '#8f0f1c'] }, { id: 'fav', name: 'Sevimli', icon: '❤️', c: ['#ff6b81', '#c4264a'] }, ...CATEGORIES].map((c) => (
          <button key={c.id} className={'cat' + (cat === c.id ? ' on' : '')} onClick={() => { setCat(c.id); haptic(); }}>
            <span className="ci" style={{ background: `linear-gradient(135deg,${c.c[0]},${c.c[1]})` }}>{c.icon}</span>
            <b>{c.name}</b>
            {c.id !== 'all' && c.id !== 'fav' && counts(c.id) === 0 && <small>tez orada</small>}
          </button>
        ))}
      </div>

      <div className="listhead" id="list">
        <h3 className="sec nopad">{current} <small>{list.length}</small></h3>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Saralash">
          <option value="def">Odatiy</option><option value="asc">Arzonroq</option><option value="desc">Qimmatroq</option>
        </select>
      </div>

      {list.length === 0 ? (
        <div className="empty">
          <div>{cat === 'fav' ? '💔' : catOf(cat) && !counts(cat) ? '🚧' : '🔎'}</div>
          <b>{cat === 'fav' ? "Sevimlilar hali yo'q" : catOf(cat) && !counts(cat) ? "Tez orada bu bo'limda mahsulotlar bo'ladi" : 'Hech narsa topilmadi'}</b>
          <span>{cat === 'fav' ? "Mahsulotdagi ♡ belgisini bosing" : `Boshqa bo'limni tanlang yoki ${PHONE} ga qo'ng'iroq qiling`}</span>
        </div>
      ) : (
        <div className="grid">{list.map((p, i) => <Card key={p.id} i={i} p={p} q={cart[p.id]} fav={favs.includes(p.id)} onFav={toggleFav} onChange={change} onOpen={setOpen} />)}</div>
      )}
    </>
  );
}

/* ---------- Savat + buyurtma ---------- */
function CartPage({ items, total, change, clear, goHome, goOrders, onOrdered }) {
  const u = tg?.initDataUnsafe?.user;
  const [f, setF] = usePersist('shodlik-form', { name: '', phone: '', address: '', note: '', type: 'delivery', pay: 'cash' });
  useEffect(() => { if (!f.name && u) setF((x) => ({ ...x, name: [u.first_name, u.last_name].filter(Boolean).join(' ') })); }, []); // eslint-disable-line
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [manual, setManual] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = items.length && f.name.trim() && f.phone.replace(/\D/g, '').length >= 9 && (f.type === 'pickup' || f.address.trim());

  const text = () => `🛒 Yangi buyurtma — ${SHOP_NAME}\n\n` + items.map((i, n) => `${n + 1}. ${i.name} (${i.size}) × ${i.q} = ${fmt(i.price * i.q)}`).join('\n') +
    `\n\n💰 Jami: ${fmt(total)}\n🚚 ${f.type === 'pickup' ? 'Olib ketish' : 'Yetkazib berish'} · 💳 ${f.pay === 'card' ? 'Karta' : 'Naqd'}\n👤 ${f.name}\n📞 ${f.phone}` + (f.type === 'delivery' ? `\n📍 ${f.address}` : '') + (f.note ? `\n💬 ${f.note}` : '');

  const submit = async () => {
    setBusy(true); setErr(''); haptic('medium');
    try {
      if (!tg?.initData) throw new Error('no-tg');
      const r = await fetch('/api/order', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': tg.initData },
        body: JSON.stringify({ ...f, items: items.map((i) => ({ id: i.id, q: i.q })) }) });
      if (!r.ok) throw new Error('fail');
      const { order } = await r.json();
      notify(); clear(); onOrdered(order);
    } catch (e) {
      if (e.message === 'no-tg') { try { navigator.clipboard?.writeText(text()); } catch {} setManual(text()); }
      else setErr("Buyurtma yuborilmadi. Internetni tekshirib qayta urinib ko'ring yoki " + PHONE + " ga qo'ng'iroq qiling.");
      notify('error');
    }
    setBusy(false);
  };

  if (manual) return (
    <div className="page"><h2 className="ptitle">📋 Buyurtmangiz tayyor</h2>
      <p className="muted">Bu oyna Telegram tashqarisida ochilgan. Matnni nusxalab, do'konga yuboring yoki qo'ng'iroq qiling.</p>
      <pre className="order">{manual}</pre>
      <button className="cta" onClick={() => { try { navigator.clipboard?.writeText(manual); } catch {} }}>📋 Nusxa olish</button>
      <button className="cta ghost" onClick={() => openLink('tel:' + PHONE)}>📞 Qo'ng'iroq qilish</button>
      <button className="link" onClick={() => setManual('')}>← Orqaga</button></div>
  );

  if (!items.length) return (
    <div className="page center"><div className="bigemoji">🛒</div><h2>Savat bo'sh</h2><p className="muted">Yoqqan mahsulotlarni savatga qo'shing</p>
      <button className="cta" onClick={goHome}>Katalogga o'tish</button></div>
  );

  return (
    <div className="page">
      <div className="ptitlerow"><h2 className="ptitle">🛒 Savat</h2><button className="link sm" onClick={() => { clear(); haptic(); }}>Tozalash</button></div>
      <div className="panel">
        {items.map((i) => (
          <div className="crow" key={i.id}>
            <div className="cimg"><Pic p={i} /></div>
            <div className="cinfo"><div className="name">{i.name}</div><div className="size">{i.size} · {fmt(i.price)}</div><Qty q={i.q} onChange={(d) => change(i.id, d)} /></div>
            <b className="csum">{fmt(i.price * i.q)}</b>
          </div>
        ))}
      </div>

      <h3 className="sub">Qabul qilish usuli</h3>
      <div className="seg">
        <button className={f.type === 'delivery' ? 'on' : ''} onClick={() => setF({ ...f, type: 'delivery' })}>🚚 Yetkazib berish</button>
        <button className={f.type === 'pickup' ? 'on' : ''} onClick={() => setF({ ...f, type: 'pickup' })}>🏪 Olib ketish</button>
      </div>
      <h3 className="sub">To'lov</h3>
      <div className="seg">
        <button className={f.pay === 'cash' ? 'on' : ''} onClick={() => setF({ ...f, pay: 'cash' })}>💵 Naqd</button>
        <button className={f.pay === 'card' ? 'on' : ''} onClick={() => setF({ ...f, pay: 'card' })}>💳 Karta</button>
      </div>

      <h3 className="sub">Ma'lumotlaringiz</h3>
      <div className="panel form">
        <label>Ism<input value={f.name} onChange={set('name')} placeholder="Ism familiya" autoComplete="name" /></label>
        <label>Telefon<input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="+998 90 123 45 67" autoComplete="tel" /></label>
        {f.type === 'delivery' && <label>Manzil<input value={f.address} onChange={set('address')} placeholder="Shahar, ko'cha, uy, mo'ljal" autoComplete="street-address" /></label>}
        <label>Izoh (ixtiyoriy)<input value={f.note} onChange={set('note')} placeholder="Qo'shimcha istaklar" /></label>
      </div>
      {err && <div className="err">{err}</div>}
      <div className="sumbar"><span>Jami to'lov</span><b>{fmt(total)}</b></div>
      <button className="cta" disabled={!ok || busy} onClick={submit}>{busy ? 'Yuborilmoqda…' : '✅ Buyurtma berish'}</button>
      <p className="muted small">Buyurtmadan so'ng operator siz bilan bog'lanadi. Yetkazib berish narxi manzilga qarab aytiladi.</p>
    </div>
  );
}

/* ---------- Buyurtmalar ---------- */
function Orders({ fresh, reorder, goHome }) {
  const [orders, setOrders] = useState(() => store.get('shodlik-orders', []));
  const [loading, setLoading] = useState(!!tg?.initData);
  useEffect(() => {
    if (!tg?.initData) return;
    fetch('/api/orders', { headers: { 'x-init-data': tg.initData } }).then((r) => r.json()).then((d) => { if (d.orders) { setOrders(d.orders); store.set('shodlik-orders', d.orders); } }).catch(() => {}).finally(() => setLoading(false));
  }, [fresh]);
  if (loading && !orders.length) return <div className="page center"><div className="spinner" /></div>;
  if (!orders.length) return <div className="page center"><div className="bigemoji">📦</div><h2>Buyurtmalar yo'q</h2><p className="muted">Birinchi buyurtmangiz shu yerda ko'rinadi</p><button className="cta" onClick={goHome}>Xarid qilish</button></div>;
  return (
    <div className="page"><h2 className="ptitle">📦 Buyurtmalarim</h2>
      {orders.map((o) => {
        const [em, label, step] = STATUS[o.status] || STATUS.new;
        return (
          <div className="panel order-card" key={o.id}>
            <div className="ohead"><b>#{o.id}</b><span className={'st ' + o.status}>{em} {label}</span></div>
            <div className="odate">{new Date(o.ts).toLocaleString('uz-UZ', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · {o.type === 'pickup' ? '🏪 Olib ketish' : '🚚 Yetkazib berish'}</div>
            {o.status !== 'cancelled' && <div className="steps">{[1, 2, 3, 4].map((s) => <i key={s} className={s <= step ? 'on' : ''} />)}</div>}
            <ul>{o.items.map((i) => <li key={i.id}><span>{i.name} × {i.q}</span><b>{fmt(i.price * i.q)}</b></li>)}</ul>
            <div className="ofoot"><b>{fmt(o.total)}</b><button className="gbtn small" onClick={() => reorder(o)}>🔁 Qayta buyurtma</button></div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Ma'lumot ---------- */
function Info() {
  const perks = [['💰', 'Qulay narxlar', "Hamyonbop va ochiq narxlar"], ['🥐', 'Yangi mahsulotlar', 'Kundalik yangi non va mahsulotlar'], ['📱', 'Oson buyurtma', 'Telegram orqali bir necha bosishda'], ['🚚', 'Yetkazib berish', "Manzilingizga olib boramiz"]];
  const steps = ["Katalogdan mahsulot tanlang", "Savatga qo'shing", "Ism, telefon va manzilni yozing", "Operator tasdiqlaydi — biz yetkazamiz"];
  return (
    <div className="page">
      <div className="infohero"><img src="./img/sign.jpg" alt="Shodlik" /><p>Oilangiz uchun kerakli barcha kundalik mahsulotlar bir joyda.</p></div>
      <div className="perks">{perks.map(([e, t, d]) => <div className="perk" key={t}><span>{e}</span><b>{t}</b><small>{d}</small></div>)}</div>
      <h3 className="sub">Qanday buyurtma beriladi?</h3>
      <div className="panel">{steps.map((s, i) => <div className="step" key={s}><i>{i + 1}</i><span>{s}</span></div>)}</div>
      <h3 className="sub">Aloqa</h3>
      <div className="panel contact">
        <button onClick={() => openLink('tel:' + PHONE)}><span>📞</span><div><b>{PHONE}</b><small>Qo'ng'iroq qilish</small></div><i>›</i></button>
        <button onClick={() => openLink(MAP_URL)}><span>📍</span><div><b>Do'kon lokatsiyasi</b><small>Google Maps'da ochish</small></div><i>›</i></button>
        <button onClick={() => (tg?.openTelegramLink ? tg.openTelegramLink(`https://t.me/${BOT_USERNAME}`) : openLink(`https://t.me/${BOT_USERNAME}`))}><span>🤖</span><div><b>@{BOT_USERNAME}</b><small>Telegram bot</small></div><i>›</i></button>
      </div>
      <p className="muted small center">© {SHOP_NAME} market</p>
    </div>
  );
}

/* ---------- App ---------- */
export default function App() {
  const [tab, setTab] = useState('home');
  const [open, setOpen] = useState(null);
  const [cart, setCart] = usePersist('shodlik-cart2', {});
  const [favs, setFavs] = usePersist('shodlik-favs', []);
  const [fresh, setFresh] = useState(0);
  const [bump, setBump] = useState(0);
  const first = useRef(true);

  const change = (id, d) => {
    haptic();
    setCart((c) => { const q = (c[id] || 0) + d; const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = q; return n; });
    if (d > 0) setBump((b) => b + 1);
  };
  const toggleFav = (id) => { haptic(); setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id])); };
  const items = PRODUCTS.filter((p) => cart[p.id]).map((p) => ({ ...p, q: cart[p.id] }));
  const count = items.reduce((s, i) => s + i.q, 0);
  const total = items.reduce((s, i) => s + i.q * i.price, 0);

  useEffect(() => { if (first.current) { first.current = false; return; } window.scrollTo({ top: 0 }); }, [tab]);
  const reorder = (o) => { const c = {}; o.items.forEach((i) => { if (PRODUCTS.find((p) => p.id === i.id)) c[i.id] = i.q; }); setCart(c); setTab('cart'); notify(); };
  const ordered = (o) => { setFresh((x) => x + 1); setTab('orders'); const l = store.get('shodlik-orders', []); store.set('shodlik-orders', [o, ...l]); };
  const goTab = (t) => { setTab(t); haptic(); };

  return (
    <div className="app">
      <header className="topbar">
        <img src="./logo.png" alt="" className="tlogo" />
        <div className="tname"><b>Shodlik</b><small>market</small></div>
        <button className="tcart" key={bump} onClick={() => goTab('cart')} aria-label="Savat">🛒{count > 0 && <i>{count}</i>}</button>
      </header>

      <main key={tab} className="view">
        {tab === 'home' && <Home cart={cart} change={change} favs={favs} toggleFav={toggleFav} setOpen={setOpen} />}
        {tab === 'cart' && <CartPage items={items} total={total} change={change} clear={() => setCart({})} goHome={() => setTab('home')} onOrdered={ordered} />}
        {tab === 'orders' && <Orders fresh={fresh} reorder={reorder} goHome={() => setTab('home')} />}
        {tab === 'info' && <Info />}
      </main>

      {tab === 'home' && count > 0 && (
        <button className="floatcart" onClick={() => goTab('cart')}><span>🛒 Savat · {count} ta</span><b>{fmt(total)}</b></button>
      )}

      <nav className="nav">
        {[['home', '🏠', 'Katalog'], ['cart', '🛒', 'Savat'], ['orders', '📦', 'Buyurtmalar'], ['info', 'ℹ️', "Ma'lumot"]].map(([id, ic, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => goTab(id)}>
            <span>{ic}{id === 'cart' && count > 0 && <i>{count}</i>}</span><small>{label}</small>
          </button>
        ))}
      </nav>

      {open && <Detail p={open} q={cart[open.id]} fav={favs.includes(open.id)} onFav={toggleFav} onChange={change} onClose={() => setOpen(null)} />}
    </div>
  );
}
