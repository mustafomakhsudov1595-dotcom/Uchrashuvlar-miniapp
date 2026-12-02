import { useMemo, useState } from 'react';
import data from './products.json';
import { calcInstallment } from './installment.js';
import { MAP_URL, PHONE, PHONE_VIEW, SELLER, SHOP_NAME } from './config.js';

const { brands, products, installment } = data;
const plan = (p, m) => calcInstallment(p.price, m, installment.monthlyRate);
const tg = window.Telegram?.WebApp;
const usd = (n) => '$' + n.toLocaleString('en-US').replace(/,/g, ' ');
const img = (f) => `./img/${f}`;
const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
const openLink = (url) => (tg?.openLink ? tg.openLink(url) : window.open(url, '_blank'));

try { tg?.ready(); tg?.expand(); } catch {}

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

function Specs({ p }) {
  const rows = [
    p.mem && ['Xotira (RAM/ROM)', p.mem],
    p.color && ['Rangi', p.color],
    p.cond && ['Holati', p.cond],
    p.tag && ['Versiya', p.tag],
    ...Object.entries(p.specs || {}),
  ].filter(Boolean);
  return (
    <>
      <h3 className="sh">Xususiyatlari</h3>
      <div className="specs">
        {rows.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
      </div>
      {!p.specs && <p className="hint left">Batafsil xususiyatlarni sotuvchidan so‘rang: {PHONE_VIEW}</p>}
    </>
  );
}

function Installment({ p, term, setTerm }) {
  const cur = term ? plan(p, term) : null;
  return (
    <div className="inst">
      <h3 className="sh">💳 Muddatli to‘lov</h3>
      <p className="docs">📄 {installment.docs}</p>
      <div className="terms">
        <button className={!term ? 'on' : ''} onClick={() => setTerm(null)}>Naqd</button>
        {installment.terms.map((m) => (
          <button key={m} className={term === m ? 'on' : ''} onClick={() => setTerm(m)}>{m} oy</button>
        ))}
      </div>
      {cur ? (
        <div className="calc">
          <div><span>Oyiga</span><b>{usd(cur.monthly)}</b></div>
          <div><span>Jami ({cur.months} oy)</span><b>{usd(cur.total)}</b></div>
        </div>
      ) : <p className="hint left">Muddatni tanlang — oylik to‘lov hisoblanadi.</p>}
    </div>
  );
}

function Card({ p, onOpen }) {
  return (
    <div className="card" onClick={() => onOpen(p)}>
      <div className="thumb">
        <img src={img(p.img)} alt={p.name} loading="lazy" />
        <div className="badges">
          {p.hit && <span className="badge orange">Hit</span>}
          {p.cond === 'Yangi' && <span className="badge green">Yangi</span>}
        </div>
      </div>
      <div className="info">
        <div className="name">{p.name}</div>
        <div className="size">{[p.mem, p.color].filter(Boolean).join(' · ') || ' '}</div>
        <div className="hl">{(p.hl || []).map((h) => <span key={h}>{h}</span>)}</div>
        <b className="price">{usd(p.price)}</b>
        <div className="mo">oyiga {usd(plan(p, Math.max(...installment.terms)).monthly)} dan</div>
        <button className="add">Batafsil</button>
      </div>
    </div>
  );
}

function Order({ p, term: t0, onClose }) {
  const [term, setTerm] = useState(t0);
  const u = tg?.initDataUnsafe?.user;
  const [f, setF] = useState({ name: [u?.first_name, u?.last_name].filter(Boolean).join(' '), phone: '', note: '' });
  const [done, setDone] = useState(false);
  const ok = f.name.trim() && f.phone.replace(/\D/g, '').length >= 9;

  const submit = () => {
    haptic('medium');
    const payload = JSON.stringify({ id: p.id, term, name: f.name.trim(), phone: f.phone.trim(), note: f.note.trim() });
    try {
      if (tg?.sendData) { tg.sendData(payload); return; } // buyurtmani botga yuboradi va ilovani yopadi
    } catch {}
    setDone(true);
  };

  if (done) {
    return (
      <Sheet onClose={onClose}>
        <div className="done">
          <div className="big-emoji">📞</div>
          <h2>Telegram orqali oching</h2>
          <p className="desc">Buyurtma berish uchun do‘kon botidagi «🛍 Do‘konni ochish» tugmasidan foydalaning yoki bevosita qo‘ng‘iroq qiling.</p>
          <a className="add big wide call" href={`tel:${PHONE}`}>📞 {PHONE_VIEW}</a>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet onClose={onClose}>
      <h2>📋 Buyurtma</h2>
      <div className="order-p"><img src={img(p.img)} alt="" /><div><div className="name">{p.name}</div><b>{usd(p.price)}</b></div></div>
      <Installment p={p} term={term} setTerm={setTerm} />
      <label>Ismingiz<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ism familiya" /></label>
      <label>Telefon<input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+998 90 123 45 67" /></label>
      <label>Izoh (ixtiyoriy)<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Masalan: ertaga olib ketaman" /></label>
      <button className="add big wide" disabled={!ok} onClick={submit}>Buyurtma berish</button>
      <p className="hint">Sotuvchi {SELLER} siz bilan bog‘lanadi. To‘lov do‘konda.</p>
    </Sheet>
  );
}

function Detail({ p, onClose, onOrder }) {
  const [term, setTerm] = useState(null);
  return (
    <Sheet onClose={onClose}>
      <div className="dimg"><img src={img(p.img)} alt={p.name} /></div>
      <h2>{p.name}</h2>
      <b className="bigprice">{usd(p.price)}</b>
      <Installment p={p} term={term} setTerm={setTerm} />
      <Specs p={p} />
      <div className="btns">
        <button className="add big" onClick={() => onOrder(p, term)}>Buyurtma berish</button>
        <a className="add big ghost" href={`tel:${PHONE}`}>📞 Qo‘ng‘iroq</a>
      </div>
    </Sheet>
  );
}

function Contact() {
  return (
    <div className="contact">
      <h3>📍 Do‘kon manzili</h3>
      <p>Sotuvchi: <b>{SELLER}</b></p>
      <div className="btns">
        <a className="add ghost" href={`tel:${PHONE}`}>📞 {PHONE_VIEW}</a>
        <button className="add" onClick={() => openLink(MAP_URL)}>🗺 Xaritada ochish</button>
      </div>
    </div>
  );
}

export default function App() {
  const [brand, setBrand] = useState('all');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [order, setOrder] = useState(null);
  const [orderTerm, setOrderTerm] = useState(null);

  const list = useMemo(
    () => products.filter((p) => (brand === 'all' || p.brand === brand) && p.name.toLowerCase().includes(query.trim().toLowerCase())),
    [brand, query],
  );

  return (
    <div className="app">
      <header>
        <div className="top">
          <h1><span className="logo">📱</span> <span className="grad">{SHOP_NAME}</span></h1>
          <a className="callbtn" href={`tel:${PHONE}`} aria-label="Qo'ng'iroq">📞</a>
        </div>
        <input className="search" placeholder="🔍 Telefon qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="cats">
          {brands.map((b) => (
            <button key={b.id} className={b.id === brand ? 'on' : ''} onClick={() => setBrand(b.id)}>{b.icon} {b.name}</button>
          ))}
        </div>
      </header>

      <main>
        {list.length === 0 ? <p className="empty">Hech narsa topilmadi 😕</p> : (
          <div className="grid">{list.map((p) => <Card key={p.id} p={p} onOpen={setOpen} />)}</div>
        )}
        <Contact />
        <p className="demo">Narxlar dollarda ($). Rasmlar — namuna (Wikimedia Commons).</p>
      </main>

      {open && !order && <Detail p={open} onClose={() => setOpen(null)} onOrder={(p, t) => { setOrderTerm(t); setOrder(p); }} />}
      {order && <Order p={order} term={orderTerm} onClose={() => { setOrder(null); setOpen(null); }} />}
    </div>
  );
}
