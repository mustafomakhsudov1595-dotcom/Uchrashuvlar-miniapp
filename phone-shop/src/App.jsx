import { useMemo, useState } from 'react';
import data from './products.json';
import { calcInstallment } from './installment.js';
import { MAP_URL, PHONE, PHONE_VIEW, SELLER, SHOP_NAME } from './config.js';

const { brands, products, installment } = data;
const tg = window.Telegram?.WebApp;
const usd = (n) => '$' + n.toLocaleString('en-US').replace(/,/g, ' ');
const img = (f) => `./img/${f}`;
const plan = (p, m) => calcInstallment(p.price, m, installment.monthlyRate);
const maxTerm = Math.max(...installment.terms);
const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
const openLink = (url) => (tg?.openLink ? tg.openLink(url) : window.open(url, '_blank'));

try {
  tg?.ready(); tg?.expand();
  tg?.setHeaderColor?.('#07080d'); tg?.setBackgroundColor?.('#07080d');
} catch {}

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

const KEYS = [['Ekran', '📺', 'Ekran'], ['Protsessor', '⚡', 'Protsessor'], ['Asosiy kamera', '📷', 'Kamera'], ['Batareya', '🔋', 'Batareya']];

function Specs({ p }) {
  const s = p.specs || {};
  const keys = KEYS.filter(([k]) => s[k]);
  const rows = [
    p.mem && ['Xotira (RAM/ROM)', p.mem], p.color && ['Rangi', p.color],
    p.cond && ['Holati', p.cond], p.tag && ['Versiya', p.tag],
    ...Object.entries(s),
  ].filter(Boolean);
  return (
    <>
      {keys.length > 0 && (
        <div className="keys" style={{ marginTop: 20 }}>
          {keys.map(([k, ic, lb]) => (
            <div className="key" key={k}><i>{ic}</i><small>{lb}</small><b>{s[k].split(',')[0]}</b></div>
          ))}
        </div>
      )}
      <h3 className="sh">Barcha xususiyatlari</h3>
      <div className="specs">{rows.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
      {!p.specs && <p className="hint">Batafsil xususiyatlarni sotuvchidan so‘rang: {PHONE_VIEW}</p>}
    </>
  );
}

function Installment({ p, term, setTerm }) {
  const cur = term ? plan(p, term) : null;
  return (
    <div className="inst">
      <h3>💳 Muddatli to‘lov</h3>
      <span className="docs">📄 {installment.docs}</span>
      <div className="terms">
        <button className={'cash' + (!term ? ' on' : '')} onClick={() => { haptic(); setTerm(null); }}>💵 Naqd</button>
        {installment.terms.map((m) => (
          <button key={m} className={term === m ? 'on' : ''} onClick={() => { haptic(); setTerm(m); }}>{m} oy</button>
        ))}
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

const Stage = ({ p, cls, i }) => (
  <div className={cls} style={{ '--glow': p.glow || '#c8d0e0', '--i': i }}>
    <img src={img(p.img)} alt={p.name} loading="lazy" />
  </div>
);

function Card({ p, i, onOpen }) {
  return (
    <div className="card" style={{ '--i': i }} onClick={() => { haptic(); onOpen(p); }}>
      <div className="stage" style={{ '--glow': p.glow || '#c8d0e0', '--i': i }}>
        <div className="badges">
          {p.hit && <span className="badge hit">Hit</span>}
          {p.cond === 'Yangi' && <span className="badge new">Yangi</span>}
        </div>
        <img src={img(p.img)} alt={p.name} loading="lazy" />
      </div>
      <div className="info">
        <div className="name">{p.name}</div>
        <div className="size">{[p.mem, p.color].filter(Boolean).join(' · ') || ' '}</div>
        <div className="hl">{(p.hl || []).map((h) => <span key={h}>{h}</span>)}</div>
        <b className="price">{usd(p.price)}</b>
        <div className="mo">oyiga {usd(plan(p, maxTerm).monthly)} dan</div>
        <div className="go">Batafsil →</div>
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
          <p>Buyurtma berish uchun do‘kon botidagi «🛍 Do‘konni ochish» tugmasidan foydalaning yoki bevosita qo‘ng‘iroq qiling.</p>
          <a className="btn green" style={{ marginTop: 18 }} href={`tel:${PHONE}`}>📞 {PHONE_VIEW}</a>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet onClose={onClose}>
      <h2 style={{ margin: '22px 40px 0 0', fontSize: 22 }}>Buyurtma</h2>
      <div className="order-p">
        <div className="th"><img src={img(p.img)} alt="" /></div>
        <div><div className="name">{p.name}</div><b>{usd(p.price)}</b></div>
      </div>
      <Installment p={p} term={term} setTerm={setTerm} />
      <label>Ismingiz<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ism familiya" /></label>
      <label>Telefon<input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+998 90 123 45 67" /></label>
      <label>Izoh (ixtiyoriy)<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Masalan: ertaga olib ketaman" /></label>
      <p className="hint" style={{ textAlign: 'center' }}>Sotuvchi {SELLER} siz bilan bog‘lanadi.</p>
      <div className="cta"><button className="btn gold" disabled={!ok} onClick={submit}>Buyurtma berish</button></div>
    </Sheet>
  );
}

function Detail({ p, onClose, onOrder }) {
  const [term, setTerm] = useState(null);
  const cta = (
    <div className="cta">
      <button className="btn gold" onClick={() => onOrder(p, term)}>Buyurtma berish</button>
      <a className="btn ghost" href={`tel:${PHONE}`}>📞</a>
    </div>
  );
  return (
    <Sheet onClose={onClose} footer={cta}>
      <Stage p={p} cls="hero-stage" i={0} />
      <div className="title">
        <h2>{p.name}</h2>
        <div className="bigprice">{usd(p.price)}</div>
      </div>
      <div className="tags">
        {[p.mem, p.color, p.cond, p.tag].filter(Boolean).map((t) => <span key={t}>{t}</span>)}
      </div>
      <Installment p={p} term={term} setTerm={setTerm} />
      <Specs p={p} />
    </Sheet>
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
      <div className="aurora" />
      <div className="top">
        <div className="brand">
          <div className="mark">P</div>
          <div><b>{SHOP_NAME}</b><small>Premium smartfonlar</small></div>
        </div>
        <a className="callbtn" href={`tel:${PHONE}`} aria-label="Qo'ng'iroq">📞</a>
      </div>

      <section className="hero">
        <h1>Yangi smartfonlar <em>qulay muddat</em>ga</h1>
        <p>Orzuingizdagi telefonni bugun oling, to‘lovni oylarga bo‘lib to‘lang.</p>
        <div className="perks">
          <span>📄 <b>1 ta</b> pasport</span>
          <span>🗓 <b>3–24</b> oy</span>
          <span>🆕 Yangi telefonlar</span>
        </div>
      </section>

      <div className="bar">
        <label className="search" style={{ margin: 0 }}>
          <span>🔍</span>
          <input placeholder="Telefon qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="cats">
          {brands.map((b) => (
            <button key={b.id} className={b.id === brand ? 'on' : ''} onClick={() => { haptic(); setBrand(b.id); }}>{b.icon} {b.name}</button>
          ))}
        </div>
      </div>

      <div className="sect"><h2>Telefonlar</h2><span>{list.length} ta model</span></div>
      {list.length === 0 ? <p className="empty">Hech narsa topilmadi 😕</p> : (
        <div className="grid" key={brand + query}>{list.map((p, i) => <Card key={p.id} p={p} i={i} onOpen={setOpen} />)}</div>
      )}

      <div className="contact">
        <h3>📍 Do‘kon manzili</h3>
        <p>Sotuvchi: {SELLER} · {PHONE_VIEW}</p>
        <div className="btns">
          <a className="btn ghost" href={`tel:${PHONE}`}>📞 Qo‘ng‘iroq</a>
          <button className="btn gold" onClick={() => openLink(MAP_URL)}>🗺 Xarita</button>
        </div>
      </div>
      <p className="note">Narxlar dollarda ($). Rasmlar — namuna.</p>

      {open && !order && <Detail p={open} onClose={() => setOpen(null)} onOrder={(p, t) => { setOrderTerm(t); setOrder(p); }} />}
      {order && <Order p={order} term={orderTerm} onClose={() => { setOrder(null); setOpen(null); }} />}
    </div>
  );
}
