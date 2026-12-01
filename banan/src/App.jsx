import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, PRODUCTS } from './products.js';
import { CITY, CURRENCY, MANAGER_USERNAME, PHONE, PHONE_VIEW, SHOP_NAME, SLOGAN } from './config.js';

const tg = window.Telegram?.WebApp;
const fmt = (n) => n.toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ' + CURRENCY;
const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
const img = (f) => `./img/${f}`;
const key = (id, o) => `${id}:${o}`;

function useCart() {
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('banan-cart') || '{}'); } catch { return {}; }
  });
  useEffect(() => { try { localStorage.setItem('banan-cart', JSON.stringify(cart)); } catch {} }, [cart]);
  const change = (k, d) => {
    haptic();
    setCart((c) => {
      const q = (c[k] || 0) + d;
      const n = { ...c };
      if (q <= 0) delete n[k]; else n[k] = q;
      return n;
    });
  };
  return [cart, change, () => setCart({})];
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
      {p.opts.map((o, i) => (
        <button key={i} className={i === sel ? 'on' : ''} onClick={() => onSel(i)}>{o.label}</button>
      ))}
    </div>
  );
}

function Price({ p, o }) {
  const opt = p.opts[o];
  return (
    <div className="price">
      <b>{fmt(opt.price)}</b>
      <small>{opt.label}{p.note && o === 0 ? ` · ${p.note}` : ''}</small>
    </div>
  );
}

function Card({ p, cart, onChange, onOpen }) {
  const [o, setO] = useState(0);
  const q = cart[key(p.id, o)];
  return (
    <div className="card">
      <div className="thumb" onClick={() => onOpen(p)}>
        <img src={img(p.img)} alt={p.name} loading="lazy" />
        {p.badge && <span className="badge">{p.badge}</span>}
      </div>
      <div className="info">
        <div className="name" onClick={() => onOpen(p)}>{p.name}</div>
        <Opts p={p} sel={o} onSel={setO} />
        <Price p={p} o={o} />
        {q ? <Qty q={q} onChange={(d) => onChange(key(p.id, o), d)} /> : (
          <button className="add" onClick={() => onChange(key(p.id, o), 1)}>Savatga</button>
        )}
      </div>
    </div>
  );
}

function Sheet({ onClose, children }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Yopish">✕</button>
        {children}
      </div>
    </div>
  );
}

function Detail({ p, cart, onChange, onClose }) {
  const [o, setO] = useState(0);
  const q = cart[key(p.id, o)];
  return (
    <Sheet onClose={onClose}>
      <div className="dimg"><img src={img(p.img)} alt={p.name} /></div>
      <h2>{p.name}</h2>
      <p className="desc">{p.desc}</p>
      <Opts p={p} sel={o} onSel={setO} />
      <div className="drow">
        <Price p={p} o={o} />
        {q ? <Qty big q={q} onChange={(d) => onChange(key(p.id, o), d)} /> : (
          <button className="add big" onClick={() => onChange(key(p.id, o), 1)}>Savatga qo'shish</button>
        )}
      </div>
    </Sheet>
  );
}

function Checkout({ items, total, onChange, onClose, onDone }) {
  const [step, setStep] = useState('cart');
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [f, setF] = useState(() => {
    const u = tg?.initDataUnsafe?.user;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('banan-form') || '{}'); } catch {}
    return { name: [u?.first_name, u?.last_name].filter(Boolean).join(' '), phone: '', address: '', note: '', ...saved };
  });
  const ok = f.name.trim() && f.phone.replace(/\D/g, '').length >= 9 && f.address.trim();

  const text = () =>
    `🍌 Yangi buyurtma — ${SHOP_NAME}\n\n` +
    items.map((i, n) => `${n + 1}. ${i.name} (${i.label}) × ${i.q} = ${fmt(i.price * i.q)}`).join('\n') +
    `\n\n💰 Jami: ${fmt(total)}\n🚚 Yetkazib berish: bepul (${CITY})\n\n👤 ${f.name}\n📞 ${f.phone}\n📍 ${f.address}` +
    (f.note ? `\n💬 ${f.note}` : '');

  const submit = () => {
    const m = text();
    haptic('medium');
    try { localStorage.setItem('banan-form', JSON.stringify({ name: f.name, phone: f.phone, address: f.address })); } catch {}
    setMsg(m);
    if (MANAGER_USERNAME) {
      const url = `https://t.me/${MANAGER_USERNAME}?text=${encodeURIComponent(m)}`;
      tg?.openTelegramLink ? tg.openTelegramLink(url) : window.open(url, '_blank');
    } else {
      // Bot orqali (reply-tugma bilan ochilgan bo'lsa) buyurtma botga yuboriladi
      try { tg?.sendData?.(JSON.stringify({ items: items.map((i) => ({ name: i.name, opt: i.label, q: i.q, price: i.price })), total, ...f })); } catch {}
    }
    setStep('done');
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(msg); setCopied(true); } catch {}
  };

  if (step === 'done') {
    return (
      <Sheet onClose={onClose}>
        <div className="done">
          <div className="big-emoji">✅</div>
          <h2>Buyurtma qabul qilindi!</h2>
          <p className="desc">{CITY} bo'ylab 1 soat ichida yetkazib beramiz. Agar buyurtma o'zi yuborilmagan bo'lsa — matnni nusxalab yuboring yoki qo'ng'iroq qiling.</p>
          <div className="ordertxt">{msg}</div>
          <div className="row2">
            <button className="add" onClick={copy}>{copied ? '✔ Nusxalandi' : '📋 Nusxalash'}</button>
            <a className="add" href={`tel:${PHONE}`}>📞 Qo'ng'iroq</a>
          </div>
          <button className="add big wide" onClick={() => { onDone(); onClose(); }}>Yopish</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet onClose={onClose}>
      <h2>{step === 'cart' ? '🛒 Savat' : '📋 Buyurtma'}</h2>
      {items.length === 0 ? <p className="desc">Savat bo'sh</p> : step === 'cart' ? (
        <>
          {items.map((i) => (
            <div className="crow" key={i.k}>
              <img src={img(i.img)} alt="" />
              <div className="cinfo">
                <div className="name">{i.name}</div>
                <div className="csub">{i.label} · {fmt(i.price)}</div>
                <Qty q={i.q} onChange={(d) => onChange(i.k, d)} />
              </div>
              <b className="csum">{fmt(i.price * i.q)}</b>
            </div>
          ))}
          <div className="total"><span>Jami:</span><b>{fmt(total)}</b></div>
          <div className="note">🚚 {CITY} shahar ichida <b>bepul yetkazib berish</b> · buyurtma <b>1 soatda</b> yetkaziladi.</div>
          <button className="add big wide" onClick={() => setStep('form')}>Rasmiylashtirish</button>
        </>
      ) : (
        <>
          <label>Ismingiz<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ism familiya" /></label>
          <label>Telefon<input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+998 90 123 45 67" /></label>
          <label>Yetkazish manzili ({CITY})<input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="Ko'cha, uy, mo'ljal" /></label>
          <label>Izoh (ixtiyoriy)<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          <div className="total"><span>Jami:</span><b>{fmt(total)}</b></div>
          <button className="add big wide" disabled={!ok} onClick={submit}>Buyurtma berish</button>
          <button className="link" onClick={() => setStep('cart')}>← Savatga qaytish</button>
        </>
      )}
    </Sheet>
  );
}

export default function App() {
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(null);
  const [showCart, setShowCart] = useState(false);
  const [cart, change, clear] = useCart();

  const list = useMemo(() => PRODUCTS.filter((p) => cat === 'all' || p.cat === cat), [cat]);

  const items = Object.entries(cart).flatMap(([k, q]) => {
    const [id, o] = k.split(':');
    const p = PRODUCTS.find((x) => x.id === id);
    const opt = p?.opts[+o];
    return opt ? [{ k, id, name: p.name, img: p.img, label: opt.label, price: opt.price, q }] : [];
  });
  const count = items.reduce((s, i) => s + i.q, 0);
  const total = items.reduce((s, i) => s + i.q * i.price, 0);

  return (
    <div className="app">
      <header>
        <div className="top">
          <img className="logo" src={img('logo.jpg')} alt="" />
          <div className="brand"><h1>{SHOP_NAME}</h1><span>{SLOGAN}</span></div>
          <button className="cartbtn" onClick={() => setShowCart(true)} aria-label="Savat">
            🛒{count > 0 && <i>{count}</i>}
          </button>
        </div>
        <div className="perks"><span>🍌 Tabiiy · Mazali · Sifatli</span><span>🚚 {CITY}da bepul</span><span>⏱ 1 soatda</span></div>
        <div className="cats">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={c.id === cat ? 'on' : ''} onClick={() => setCat(c.id)}>{c.icon} {c.name}</button>
          ))}
        </div>
      </header>

      <main>
        <div className="grid">
          {list.map((p) => <Card key={p.id} p={p} cart={cart} onChange={change} onOpen={setOpen} />)}
        </div>
        <p className="foot">
          Faqat yetkazib berish xizmati — olib ketish yo'q.<br />
          {CITY} shahar ichida bepul, buyurtma 1 soatda yetkaziladi.<br />
          📞 <a href={`tel:${PHONE}`}>{PHONE_VIEW}</a>
        </p>
      </main>

      {count > 0 && !showCart && (
        <button className="floatcart" onClick={() => setShowCart(true)}>
          <span>🛒 Savat · {count} ta</span><b>{fmt(total)}</b>
        </button>
      )}

      {open && <Detail p={open} cart={cart} onChange={change} onClose={() => setOpen(null)} />}
      {showCart && <Checkout items={items} total={total} onChange={change} onClose={() => setShowCart(false)} onDone={clear} />}
    </div>
  );
}
