import { useEffect, useMemo, useState } from 'react';
import { createContext, useContext } from 'react';
import { DEFAULT_CATALOG } from './products.js';
import Admin from './Admin.jsx';
import { API, CITY, CURRENCY, MANAGER_USERNAME, PHONE, PHONE_VIEW, SHOP_NAME, SLOGAN } from './config.js';

const tg = window.Telegram?.WebApp;
const fmt = (n) => n.toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ' + CURRENCY;
const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
export const img = (f) => (f?.startsWith('u:') ? `${API}/img/${f.slice(2)}` : `./img/${f}`);
const wantsAdmin = () => /(^|[?&#])admin(=|&|$)/.test(location.search + location.hash);
const CatCtx = createContext({ cats: [], products: [] });
const useCat = () => useContext(CatCtx);
const STATUS = { new: ['Yangi', '#ffd60a'], accepted: ['Qabul qilindi', '#2ee59d'], delivering: ["Yo'lda", '#4db8ff'], done: ['Yetkazildi', '#2ee59d'], cancelled: ['Bekor qilindi', '#ff4d4d'] };
const key = (id, o) => `${id}:${o}`;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || ''); } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const dateStr = (ts) => new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const ICONS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  cart: 'M3 4h2l2.4 11.2a1 1 0 001 .8h9.2a1 1 0 001-.8L20 8H6M9 20.5a1 1 0 100-2 1 1 0 000 2zM17 20.5a1 1 0 100-2 1 1 0 000 2z',
  bag: 'M6 7h12l1 13H5zM9 7a3 3 0 016 0',
  info: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 11v6M12 7.5v.01',
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  back: 'M15 5l-7 7 7 7',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
};
const Icon = ({ n, s = 22 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[n]} /></svg>
);

function useCart() {
  const [cart, setCart] = useState(() => load('banan-cart', {}));
  useEffect(() => save('banan-cart', cart), [cart]);
  const change = (k, d) => {
    haptic();
    setCart((c) => {
      const q = (c[k] || 0) + d;
      const n = { ...c };
      if (q <= 0) delete n[k]; else n[k] = q;
      return n;
    });
  };
  return [cart, change, () => setCart({}), setCart];
}

function Qty({ q, onChange, big }) {
  return (
    <div className={'qty' + (big ? ' big' : '')}>
      <button onClick={() => onChange(-1)} aria-label="Kamaytirish">−</button>
      <span>{q}</span>
      <button onClick={() => onChange(1)} aria-label="Ko'paytirish">+</button>
    </div>
  );
}

function Opts({ p, sel, onSel }) {
  if (p.opts.length < 2) return null;
  return (
    <div className="opts">
      {p.opts.map((o, i) => <button key={i} className={i === sel ? 'on' : ''} onClick={() => onSel(i)}>{o.label}</button>)}
    </div>
  );
}

function Card({ p, cart, onChange, onOpen }) {
  const [o, setO] = useState(0);
  const opt = p.opts[o];
  const q = cart[key(p.id, o)];
  return (
    <div className="card">
      <div className="thumb" onClick={() => onOpen(p)}>
        <img src={img(p.img)} alt={p.name} loading="lazy" />
        <div className="shade" />
        {p.badge && <span className={'badge ' + (p.badge === 'Hit' ? 'hit' : '')}>{p.badge === 'Hit' ? '🔥 Hit' : '✨ ' + p.badge}</span>}
        <span className="pricechip">{fmt(opt.price)}</span>
      </div>
      <div className="info">
        <div className="name" onClick={() => onOpen(p)}>{p.name}</div>
        <div className="unit">{opt.label}{p.note && o === 0 ? ` · ${p.note}` : ''}</div>
        <Opts p={p} sel={o} onSel={setO} />
        {q ? <Qty q={q} onChange={(d) => onChange(key(p.id, o), d)} /> : (
          <button className="add" onClick={() => onChange(key(p.id, o), 1)}>Savatga <span>＋</span></button>
        )}
      </div>
    </div>
  );
}

function Sheet({ onClose, children }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <button className="close" onClick={onClose} aria-label="Yopish">✕</button>
        {children}
      </div>
    </div>
  );
}

function Gallery({ p }) {
  const list = p.imgs?.length ? p.imgs : [p.img];
  const [i, setI] = useState(0);
  return (
    <div className="gallery">
      <div className="gscroll" onScroll={(e) => setI(Math.round(e.target.scrollLeft / e.target.clientWidth))}>
        {list.map((f, n) => <img key={n} src={img(f)} alt={p.name} loading={n ? 'lazy' : 'eager'} />)}
      </div>
      {p.badge && <span className="badge hit">{p.badge}</span>}
      {list.length > 1 && <>
        <span className="gcount">{i + 1}/{list.length}</span>
        <div className="gdots">{list.map((_, n) => <i key={n} className={n === i ? 'on' : ''} />)}</div>
      </>}
    </div>
  );
}

function Detail({ p, cart, onChange, onClose }) {
  const [o, setO] = useState(0);
  const opt = p.opts[o];
  const q = cart[key(p.id, o)];
  const { cats } = useCat();
  const cat = cats.find((c) => c.id === p.cat);
  return (
    <Sheet onClose={onClose}>
      <Gallery p={p} />
      <div className="dcat">{cat?.icon} {cat?.name}</div>
      <h2>{p.name}</h2>
      <p className="desc">{p.desc}</p>
      <div className="facts">
        {p.opts.map((x, i) => <div key={i}><small>{x.label}</small><b>{fmt(x.price)}</b></div>)}
        {p.note && <div><small>Kilogrammiga</small><b>{p.note}</b></div>}
        <div><small>Yetkazish</small><b>{CITY}da bepul</b></div>
        <div><small>Muddat</small><b>1 soat</b></div>
      </div>
      <Opts p={p} sel={o} onSel={setO} />
      <div className="drow">
        <div className="dprice"><small>Narxi</small><b>{fmt(opt.price)}</b></div>
        {q ? <Qty big q={q} onChange={(d) => onChange(key(p.id, o), d)} /> : (
          <button className="add big" onClick={() => onChange(key(p.id, o), 1)}>Savatga qo'shish</button>
        )}
      </div>
    </Sheet>
  );
}

function Perks() {
  return (
    <div className="perks">
      <div><i>🚚</i><b>Bepul</b><small>{CITY} ichida</small></div>
      <div><i>⏱</i><b>1 soat</b><small>eshigingizgacha</small></div>
      <div><i>✅</i><b>Sifat</b><small>kafolati</small></div>
    </div>
  );
}

function Home({ go, openCat, cart, change, onOpen }) {
  const { cats, products: PRODUCTS } = useCat();
  const hits = PRODUCTS.filter((p) => p.badge);
  return (
    <>
      <section className="hero">
        <div className="ring"><img src={img('logo.jpg')} alt="" /></div>
        <div className="kicker">✦ Meva · Yetkazib berish ✦</div>
        <h1>{SHOP_NAME}</h1>
        <p>{SLOGAN}. Quyoshning mehri — dasturxoningizga.</p>
        <button className="cta" onClick={() => go('catalog')}>Katalogni ochish <span>→</span></button>
      </section>
      <Perks />
      <div className="sec"><h3>Kategoriyalar</h3></div>
      <div className="cattiles">
        {cats.map((c) => {
          const ps = PRODUCTS.filter((p) => p.cat === c.id);
          if (!ps.length) return null;
          return (
            <button key={c.id} className="cattile" onClick={() => openCat(c.id)}>
              <img src={img(ps[0].img)} alt="" />
              <div className="shade" />
              <span className="ci">{c.icon}</span>
              <b>{c.name}</b><small>{ps.length} xil mahsulot</small>
            </button>
          );
        })}
        <button className="cattile all" onClick={() => openCat('all')}>
          <span className="ci">🍌</span><b>Hammasi</b><small>{PRODUCTS.length} ta mahsulot</small>
        </button>
      </div>
      <div className="sec"><h3>Hit va yangi mahsulotlar</h3><button onClick={() => go('catalog')}>Barchasi</button></div>
      <div className="hscroll">
        {hits.map((p) => (
          <div className="hcard" key={p.id}>
            <Card p={p} cart={cart} onChange={change} onOpen={onOpen} />
          </div>
        ))}
      </div>
    </>
  );
}

function Catalog({ cat, setCat, cart, change, onOpen }) {
  const { cats, products: PRODUCTS } = useCat();
  const CATEGORIES = [{ id: 'all', name: 'Hammasi', icon: '🍌' }, ...cats];
  const [query, setQuery] = useState('');
  const list = useMemo(() => PRODUCTS.filter((p) =>
    (cat === 'all' || p.cat === cat) && p.name.toLowerCase().includes(query.trim().toLowerCase())), [cat, query, PRODUCTS]);
  return (
    <>
      <div className="searchbox"><Icon n="search" s={18} /><input placeholder="Mahsulot qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      <div className="cats">
        {CATEGORIES.map((c) => (
          <button key={c.id} className={c.id === cat ? 'on' : ''} onClick={() => setCat(c.id)}>{c.icon} {c.name}</button>
        ))}
      </div>
      {list.length === 0 ? <p className="empty">Hech narsa topilmadi 😕</p> : (
        <div className="grid">{list.map((p) => <Card key={p.id} p={p} cart={cart} onChange={change} onOpen={onOpen} />)}</div>
      )}
    </>
  );
}

function CartView({ items, total, count, change, onClear, go, addOrder }) {
  const [step, setStep] = useState('cart');
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [f, setF] = useState(() => {
    const u = tg?.initDataUnsafe?.user;
    return { name: [u?.first_name, u?.last_name].filter(Boolean).join(' '), phone: '', address: '', note: '', ...load('banan-form', {}) };
  });
  const ok = f.name.trim() && f.phone.replace(/\D/g, '').length >= 9 && f.address.trim();

  const text = () =>
    `🍌 Yangi buyurtma — ${SHOP_NAME}\n\n` +
    items.map((i, n) => `${n + 1}. ${i.name} (${i.label}) × ${i.q} = ${fmt(i.price * i.q)}`).join('\n') +
    `\n\n💰 Jami: ${fmt(total)}\n🚚 Yetkazib berish: bepul (${CITY})\n\n👤 ${f.name}\n📞 ${f.phone}\n📍 ${f.address}` +
    (f.note ? `\n💬 ${f.note}` : '');

  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    haptic('medium');
    save('banan-form', { name: f.name, phone: f.phone, address: f.address });
    let srv = null;
    try {
      const r = await fetch(`${API}/order`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ items: items.map((i) => ({ id: i.id, o: i.o, q: i.q })), ...f, initData: tg?.initData || '' }),
      });
      const d = await r.json();
      if (d.ok) srv = d;
    } catch {}
    const m = text();
    addOrder({ srvId: srv?.id, items: items.map((i) => ({ k: i.k, name: i.name, label: i.label, price: i.price, q: i.q, img: i.img })), total, ...f });
    setMsg(m); setSent(!!srv); setStep('done'); onClear(); setBusy(false);
    if (!srv) {
      if (MANAGER_USERNAME) {
        const url = `https://t.me/${MANAGER_USERNAME}?text=${encodeURIComponent(m)}`;
        tg?.openTelegramLink ? tg.openTelegramLink(url) : window.open(url, '_blank');
      } else {
        try { tg?.sendData?.(JSON.stringify({ items: items.map((i) => ({ name: i.name, opt: i.label, q: i.q, price: i.price })), total, ...f })); } catch {}
      }
    }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(msg); setCopied(true); } catch {} };

  if (step === 'done') {
    return (
      <div className="done">
        <div className="big-emoji">🎉</div>
        <h2>Buyurtma qabul qilindi!</h2>
        <p className="desc">{CITY} bo'ylab 1 soat ichida eshigingizgacha yetkazamiz. Buyurtmangiz «Buyurtmalar» bo'limida saqlanadi.</p>
        <div className="ordertxt">{msg}</div>
        {!sent && <p className="hint">Buyurtma serverga yetmadi — matnni nusxalab yuboring yoki qo'ng'iroq qiling.</p>}
        <div className="row2">
          <button className="ghost" onClick={copy}>{copied ? '✔ Nusxalandi' : '📋 Nusxalash'}</button>
          <a className="ghost" href={`tel:${PHONE}`}>📞 Qo'ng'iroq</a>
        </div>
        <button className="add big wide" onClick={() => go('orders')}>Buyurtmalarimni ko'rish</button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="emptybox">
        <div className="big-emoji">🛒</div>
        <h3>Savat hozircha bo'sh</h3>
        <p>Mazali mevalarni tanlang — biz tez yetkazamiz.</p>
        <button className="cta" onClick={() => go('catalog')}>Katalogga o'tish</button>
      </div>
    );
  }

  return step === 'cart' ? (
    <>
      <div className="sec"><h3>Savat · {count} ta</h3><button onClick={onClear}><Icon n="trash" s={14} /> Tozalash</button></div>
      {items.map((i) => (
        <div className="crow" key={i.k}>
          <img src={img(i.img)} alt="" />
          <div className="cinfo">
            <div className="name">{i.name}</div>
            <div className="csub">{i.label} · {fmt(i.price)}</div>
            <Qty q={i.q} onChange={(d) => change(i.k, d)} />
          </div>
          <b className="csum">{fmt(i.price * i.q)}</b>
        </div>
      ))}
      <div className="summary">
        <div><span>Mahsulotlar</span><b>{fmt(total)}</b></div>
        <div><span>Yetkazib berish</span><b className="free">Bepul</b></div>
        <div className="tot"><span>Jami</span><b>{fmt(total)}</b></div>
      </div>
      <div className="note">🚚 {CITY} shahar ichida <b>bepul</b> · buyurtma <b>1 soatda</b> yetkaziladi.</div>
      <button className="add big wide" onClick={() => setStep('form')}>Rasmiylashtirish</button>
    </>
  ) : (
    <>
      <div className="sec"><h3>Buyurtma ma'lumotlari</h3></div>
      <label>Ismingiz<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ism familiya" /></label>
      <label>Telefon<input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+998 90 123 45 67" /></label>
      <label>Yetkazish manzili ({CITY})<input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="Ko'cha, uy, mo'ljal" /></label>
      <label>Izoh (ixtiyoriy)<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      <div className="summary"><div className="tot"><span>Jami</span><b>{fmt(total)}</b></div></div>
      <button className="add big wide" disabled={!ok || busy} onClick={submit}>{busy ? 'Yuborilmoqda...' : 'Buyurtma berish'}</button>
      <button className="link" onClick={() => setStep('cart')}>← Savatga qaytish</button>
    </>
  );
}

function Orders({ orders, reorder, go }) {
  if (!orders.length) {
    return (
      <div className="emptybox">
        <div className="big-emoji">📦</div>
        <h3>Buyurtmalar yo'q</h3>
        <p>Birinchi buyurtmangizni bering — u shu yerda ko'rinadi.</p>
        <button className="cta" onClick={() => go('catalog')}>Xarid qilish</button>
      </div>
    );
  }
  return (
    <>
      <div className="sec"><h3>Mening buyurtmalarim</h3></div>
      {orders.map((o) => (
        <div className="order" key={o.id}>
          <div className="ohead"><b>Buyurtma #{o.srvId || o.id}</b><span className="status" style={{ color: (STATUS[o.status] || STATUS.new)[1], background: (STATUS[o.status] || STATUS.new)[1] + '1f' }}>{(STATUS[o.status] || STATUS.new)[0]}</span></div>
          <div className="odate">{dateStr(o.ts)} · {o.address}</div>
          <div className="oimgs">{o.items.slice(0, 5).map((i) => <img key={i.k} src={img(i.img)} alt="" />)}</div>
          <ul>{o.items.map((i) => <li key={i.k}><span>{i.name} <small>({i.label})</small> × {i.q}</span><b>{fmt(i.price * i.q)}</b></li>)}</ul>
          <div className="ofoot"><span>Jami: <b>{fmt(o.total)}</b></span><button className="ghost sm" onClick={() => reorder(o)}>↻ Qayta buyurtma</button></div>
        </div>
      ))}
    </>
  );
}

function Info() {
  const faq = [
    ['Yetkazib berish qancha turadi?', `${CITY} shahar ichida yetkazib berish mutlaqo bepul.`],
    ['Buyurtma qancha vaqtda keladi?', 'Buyurtmangiz 1 soat ichida eshigingizgacha yetkaziladi.'],
    ['Borib olish mumkinmi?', "Yo'q — biz faqat yetkazib berish xizmatini ko'rsatamiz."],
    ['Qadoqlar qanday?', "Ko'pchilik mevalar quti bilan sotiladi (masalan, olma 14 kg). Apelsin va kivi — kilolab. Dragon, avokado va marakuya — quti yoki donalab."],
  ];
  return (
    <>
      <div className="infohero">
        <div className="ring sm"><img src={img('logo.jpg')} alt="" /></div>
        <h2>{SHOP_NAME}</h2>
        <p>{SLOGAN}. Eng sara mevalar — {CITY} bo'ylab tez va bepul yetkazib beramiz.</p>
      </div>
      <Perks />
      <div className="sec"><h3>Aloqa</h3></div>
      <a className="contact" href={`tel:${PHONE}`}><span><Icon n="phone" s={20} /></span><div><small>Telefon</small><b>{PHONE_VIEW}</b></div><i>Qo'ng'iroq →</i></a>
      <div className="contact"><span>📍</span><div><small>Manzil</small><b>{CITY} shahri</b></div></div>
      <div className="sec"><h3>Ko'p so'raladigan savollar</h3></div>
      {faq.map(([q, a]) => (
        <details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>
      ))}
      <p className="foot">© {SHOP_NAME}</p>
    </>
  );
}

export default function App() {
  const [view, setView] = useState('home');
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(null);
  const [cart, change, clear, setCart] = useCart();
  const [orders, setOrders] = useState(() => load('banan-orders', []));
  const [catalog, setCatalog] = useState(() => load('banan-catalog', DEFAULT_CATALOG));
  useEffect(() => {
    fetch(`${API}/catalog`).then((r) => r.json()).then((d) => { if (d.catalog) { setCatalog(d.catalog); save('banan-catalog', d.catalog); } }).catch(() => {});
  }, []);
  const PRODUCTS = useMemo(() => catalog.products.filter((p) => !p.hidden), [catalog]);
  useEffect(() => {
    const ids = orders.filter((o) => o.srvId && o.status !== 'done' && o.status !== 'cancelled').map((o) => o.srvId);
    if (view !== 'orders' || !ids.length) return;
    fetch(`${API}/order-status`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids }) })
      .then((r) => r.json()).then((d) => setOrders((a) => a.map((o) => (d.statuses?.[o.srvId] ? { ...o, status: d.statuses[o.srvId] } : o)))).catch(() => {});
  }, [view]);
  useEffect(() => save('banan-orders', orders), [orders]);

  const items = Object.entries(cart).flatMap(([k, q]) => {
    const [id, o] = k.split(':');
    const p = PRODUCTS.find((x) => x.id === id);
    const opt = p?.opts[+o];
    return opt ? [{ k, id, o: +o, name: p.name, img: p.img, label: opt.label, price: opt.price, q }] : [];
  });
  const count = items.reduce((s, i) => s + i.q, 0);
  const total = items.reduce((s, i) => s + i.q * i.price, 0);

  const go = (v) => { setView(v); window.scrollTo({ top: 0 }); };
  const openCat = (c) => { setCat(c); go('catalog'); };
  const addOrder = (o) => setOrders((a) => [{ id: Date.now(), ts: Date.now(), status: 'new', ...o }, ...a]);
  const reorder = (o) => { const n = {}; o.items.forEach((i) => { n[i.k] = i.q; }); setCart(n); go('cart'); };

  const TABS = [['home', 'Bosh', 'home'], ['catalog', 'Katalog', 'grid'], ['cart', 'Savat', 'cart'], ['orders', 'Buyurtmalar', 'bag'], ['info', 'Info', 'info']];

  const [isAdmin, setIsAdmin] = useState(wantsAdmin());
  useEffect(() => { const h = () => setIsAdmin(wantsAdmin()); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  if (isAdmin) return <Admin defaults={DEFAULT_CATALOG} />;

  return (
    <CatCtx.Provider value={{ cats: catalog.categories, products: PRODUCTS }}>
    <div className="app">
      <div className="glow g1" /><div className="glow g2" />
      <header>
        <img className="logo" src={img('logo.jpg')} alt="" />
        <div className="brand"><h1>{SHOP_NAME}</h1><span>{SLOGAN}</span></div>
        <a className="call" href={`tel:${PHONE}`} aria-label="Qo'ng'iroq"><Icon n="phone" s={18} /></a>
      </header>

      <main key={view}>
        {view === 'home' && <Home go={go} openCat={openCat} cart={cart} change={change} onOpen={setOpen} />}
        {view === 'catalog' && <Catalog cat={cat} setCat={setCat} cart={cart} change={change} onOpen={setOpen} />}
        {view === 'cart' && <CartView items={items} total={total} count={count} change={change} onClear={clear} go={go} addOrder={addOrder} />}
        {view === 'orders' && <Orders orders={orders} reorder={reorder} go={go} />}
        {view === 'info' && <Info />}
      </main>

      <nav className="tabbar">
        {TABS.map(([v, label, icon]) => (
          <button key={v} className={view === v ? 'on' : ''} onClick={() => go(v)}>
            <span className="ti"><Icon n={icon} s={21} />{v === 'cart' && count > 0 && <i>{count}</i>}</span>
            <small>{label}</small>
          </button>
        ))}
      </nav>

      {open && <Detail p={open} cart={cart} onChange={change} onClose={() => setOpen(null)} />}
    </div>
    </CatCtx.Provider>
  );
}
