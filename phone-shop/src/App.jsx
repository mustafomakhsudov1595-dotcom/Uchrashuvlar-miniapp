import { useEffect, useMemo, useRef, useState } from 'react';
import { api, haptic, imgUrl, tg, usd } from './api.js';
import { calcInstallment } from './installment.js';
import * as I from './Icons.jsx';

try { tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#07080d'); tg?.setBackgroundColor?.('#07080d'); } catch {}

const STATUS = { new: ['🆕', 'Yangi', 'st-new'], confirmed: ['✅', 'Tasdiqlandi', 'st-ok'], done: ['📦', 'Topshirildi', 'st-done'], cancelled: ['❌', 'Bekor qilindi', 'st-bad'] };
const monthly = (p, t, S) => calcInstallment(p.price, t, S.installment_rate).monthly;

/* ---------- umumiy ---------- */
function Sheet({ onClose, children, footer }) {
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <button className="close" onClick={onClose} aria-label="Yopish"><I.Close size={18} /></button>
        <div className="body">{children}{footer}</div>
      </div>
    </div>
  );
}

function Installment({ total, term, setTerm, S }) {
  const cur = term ? calcInstallment(total, term, S.installment_rate) : null;
  return (
    <div className="inst">
      <div className="inst-h"><h3><I.Calendar size={18} /> Muddatli to‘lov</h3><span className="docs"><I.Pass size={14} /> {S.docs}</span></div>
      <div className="terms">
        <button className={'cash' + (!term ? ' on' : '')} onClick={() => { haptic(); setTerm(null); }}>Naqd</button>
        {S.terms.map((m) => <button key={m} className={term === m ? 'on' : ''} onClick={() => { haptic(); setTerm(m); }}>{m} oy</button>)}
      </div>
      {cur ? (
        <div className="calc">
          <div><span>Oyiga</span><b key={cur.monthly}>{usd(cur.monthly)}</b></div>
          <div><span>Jami · {cur.months} oy</span><b key={cur.total}>{usd(cur.total)}</b></div>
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
      {keys.length > 0 && <div className="keys">{keys.map(([k, ic]) => <div className="key" key={k}><i>{ic}</i><small>{k === 'Asosiy kamera' ? 'Kamera' : k}</small><b>{s[k].split(',')[0]}</b></div>)}</div>}
      {p.description && <><h3 className="sh">Tavsif</h3><p className="descr">{p.description}</p></>}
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
  const disc = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  return (
    <article className="card" style={{ '--i': Math.min(i, 8) }} onClick={() => { haptic(); onOpen(p); }}>
      <div className="stage" style={{ '--glow': p.glow || '#c9d1e4', '--i': i }}>
        <div className="badges">
          {disc > 0 && <span className="badge sale">-{disc}%</span>}
          {p.hit && <span className="badge hit">Hit</span>}
          {p.is_new && <span className="badge new">Yangi</span>}
        </div>
        {p.images[0] ? <img src={imgUrl(p.images[0])} alt={p.name} loading="lazy" /> : <span className="noimg">📱</span>}
      </div>
      <div className="info">
        <h3 className="name">{p.name}</h3>
        <div className="size">{[p.mem, p.color].filter(Boolean).join(' · ') || ' '}</div>
        <div className="hl">{(p.hl || []).slice(0, 3).map((h) => <span key={h}>{h}</span>)}</div>
        <div className="buy">
          <div className="pr">
            <b className="price">{usd(p.price)}</b>
            {p.old_price && <s>{usd(p.old_price)}</s>}
            <span className="mo">oyiga {usd(monthly(p, Math.max(...S.terms), S))} dan</span>
          </div>
          <button className={'addc' + (qty ? ' in' : '')} onClick={(e) => { e.stopPropagation(); haptic(); onAdd(p.id, 1, p.name); }} aria-label="Savatga">
            {qty ? <><I.Check size={18} /><small>{qty}</small></> : <I.Plus size={20} />}
          </button>
        </div>
      </div>
    </article>
  );
}

function Skeletons() {
  return <div className="grid">{[0, 1, 2, 3].map((k) => <div className="card sk" key={k}><div className="stage" /><div className="info"><i /><i className="s" /><i className="b" /></div></div>)}</div>;
}

function Featured({ items, S, onOpen }) {
  const ref = useRef(); const [i, setI] = useState(0); const hold = useRef(false);
  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => { if (hold.current || !ref.current) return; const n = (Math.round(ref.current.scrollLeft / ref.current.clientWidth) + 1) % items.length; ref.current.scrollTo({ left: n * ref.current.clientWidth, behavior: 'smooth' }); }, 5200);
    return () => clearInterval(t);
  }, [items.length]);
  return (
    <section className="feat" onTouchStart={() => (hold.current = true)} onTouchEnd={() => setTimeout(() => (hold.current = false), 4000)}>
      <div className="feat-track" ref={ref} onScroll={(e) => setI(Math.round(e.target.scrollLeft / e.target.clientWidth))}>
        {items.map((p) => (
          <div className="slide" key={p.id} style={{ '--glow': p.glow || '#c9d1e4' }} onClick={() => { haptic(); onOpen(p); }}>
            <div className="sl-txt">
              <span className="eyebrow"><I.Sparkle size={13} /> {p.hit ? 'Eng ommabop' : 'Yangi'}</span>
              <h2>{p.name}</h2>
              <p>{[p.mem, p.color].filter(Boolean).join(' · ') || (p.hl || []).slice(0, 2).join(' · ')}</p>
              <div className="sl-pr"><b>{usd(p.price)}</b><span>oyiga {usd(monthly(p, Math.max(...S.terms), S))} dan</span></div>
              <span className="sl-cta">Batafsil <I.Arrow size={16} /></span>
            </div>
            <div className="sl-img">{p.images[0] ? <img src={imgUrl(p.images[0])} alt={p.name} /> : <span className="noimg">📱</span>}</div>
          </div>
        ))}
      </div>
      {items.length > 1 && <div className="dots">{items.map((_, k) => <i key={k} className={k === i ? 'on' : ''} onClick={() => ref.current.scrollTo({ left: k * ref.current.clientWidth, behavior: 'smooth' })} />)}</div>}
    </section>
  );
}

function Budget({ S, b, setB, count }) {
  const terms = S.terms.filter((t) => t >= 6);
  return (
    <section className="budget">
      <div className="bh"><div className="bic"><I.Sliders size={20} /></div><div><h3>Oyiga qancha to‘lay olasiz?</h3><small>Byudjetingizga mos telefonlarni topamiz</small></div></div>
      <div className="bval"><b>{usd(b.monthly)}</b><span>/ oy</span></div>
      <input type="range" min="10" max="300" step="5" value={b.monthly} onChange={(e) => setB({ ...b, monthly: Number(e.target.value) })} style={{ '--p': ((b.monthly - 10) / 290) * 100 + '%' }} aria-label="Oylik to‘lov" />
      <div className="terms t4">{terms.map((m) => <button key={m} className={b.term === m ? 'on' : ''} onClick={() => { haptic(); setB({ ...b, term: m }); }}>{m} oy</button>)}</div>
      <button className="btn gold wide" onClick={() => { haptic('medium'); setB({ ...b, on: true }); document.getElementById('list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
        {count ? `${count} ta telefon mos — ko‘rsatish` : 'Mos telefon topilmadi'}
      </button>
    </section>
  );
}

function Home({ cat, S, setOpen, cart, add, name }) {
  const [brand, setBrand] = useState('all'); const [query, setQuery] = useState('');
  const [b, setB] = useState({ on: false, monthly: 60, term: 12 });
  const fits = (p) => monthly(p, b.term, S) <= b.monthly;
  const list = useMemo(() => cat.products.filter((p) => (brand === 'all' || p.category_id === brand) && p.name.toLowerCase().includes(query.trim().toLowerCase()) && (!b.on || fits(p))), [cat, brand, query, b]);
  const count = cat.products.filter(fits).length;
  const feat = useMemo(() => { const h = cat.products.filter((p) => p.hit); return (h.length >= 2 ? h : cat.products).slice(0, 5); }, [cat]);
  return (
    <>
      <div className="greet"><small>{name ? `Salom, ${name}!` : 'Xush kelibsiz!'}</small><h1>Qaysi telefonni <em>tanlaymiz?</em></h1></div>
      {feat.length > 0 && <Featured items={feat} S={S} onOpen={setOpen} />}
      <div className="trust">
        <div><I.Pass size={20} /><b>1 ta pasport</b><small>boshqa hujjat shart emas</small></div>
        <div><I.Calendar size={20} /><b>{Math.min(...S.terms)}–{Math.max(...S.terms)} oy</b><small>qulay muddat</small></div>
        <div><I.Sparkle size={20} /><b>Yangi</b><small>original telefonlar</small></div>
      </div>
      <Budget S={S} b={b} setB={setB} count={count} />
      <div className="bar" id="list">
        <label className="search"><I.Search size={18} /><input placeholder="Telefon qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="cats">
          <button className={brand === 'all' ? 'on' : ''} onClick={() => { haptic(); setBrand('all'); }}>Hammasi</button>
          {cat.categories.map((c) => <button key={c.id} className={brand === c.id ? 'on' : ''} onClick={() => { haptic(); setBrand(c.id); }}>{c.icon} {c.name}</button>)}
        </div>
        {b.on && <button className="chipx" onClick={() => setB({ ...b, on: false })}>Oyiga ≤ {usd(b.monthly)} · {b.term} oy <I.Close size={14} /></button>}
      </div>
      <div className="sect"><h2>Telefonlar</h2><span>{list.length} ta model</span></div>
      {list.length === 0 ? <p className="empty">Hech narsa topilmadi 😕</p> : <div className="grid" key={brand + query + b.on}>{list.map((p, i) => <Card key={p.id} p={p} i={i} S={S} qty={cart[p.id]} onOpen={setOpen} onAdd={add} />)}</div>}
    </>
  );
}

function Detail({ p, S, qty, onAdd, onClose, goCart, related, onSwitch }) {
  const [term, setTerm] = useState(null);
  const body = useRef();
  useEffect(() => { setTerm(null); body.current?.closest('.sheet')?.scrollTo({ top: 0 }); }, [p.id]);
  const cta = (
    <div className="cta">
      {qty ? <button className="btn gold" onClick={() => { onClose(); goCart(); }}><I.Cart size={19} /> Savatga o‘tish · {qty}</button> : <button className="btn gold" onClick={() => onAdd(p.id, 1, p.name)}><I.Cart size={19} /> Savatga qo‘shish</button>}
      <a className="btn ghost sq" href={`tel:${S.phone}`} aria-label="Qo'ng'iroq"><I.Phone size={20} /></a>
    </div>
  );
  return (
    <Sheet onClose={onClose} footer={cta}>
      <div ref={body} />
      <Gallery images={p.images} name={p.name} glow={p.glow} />
      <div className="title"><h2>{p.name}</h2><div className="bigprice">{usd(p.price)}{p.old_price && <s>{usd(p.old_price)}</s>}</div></div>
      <div className="tags">{[p.mem, p.color, p.cond, p.tag].filter(Boolean).map((t) => <span key={t}>{t}</span>)}</div>
      <Installment total={p.price} term={term} setTerm={setTerm} S={S} />
      <Specs p={p} S={S} />
      {related.length > 0 && (
        <>
          <h3 className="sh">Sizga yoqishi mumkin</h3>
          <div className="rel">{related.map((r) => (
            <button key={r.id} onClick={() => onSwitch(r)} style={{ '--glow': r.glow || '#c9d1e4' }}>
              <div className="rimg">{r.images[0] ? <img src={imgUrl(r.images[0])} alt="" loading="lazy" /> : '📱'}</div>
              <b>{r.name}</b><span>{usd(r.price)}</span>
            </button>))}</div>
        </>
      )}
    </Sheet>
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
  if (!items.length) return <div className="emptybox"><div className="eic"><I.Cart size={34} /></div><h2>Savat bo‘sh</h2><p>Katalogdan o‘zingizga yoqqan telefonni tanlang</p><button className="btn gold" onClick={goHome}>Katalogga o‘tish</button></div>;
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
      <h2 className="ptitle">Savat <small>{items.length} ta</small></h2>
      {items.map((i) => (
        <div className="crow" key={i.id}>
          <div className="th" style={{ '--glow': i.glow || '#c9d1e4' }}>{i.images[0] ? <img src={imgUrl(i.images[0])} alt="" /> : '📱'}</div>
          <div className="cinfo"><div className="name">{i.name}</div><div className="size">{[i.mem, i.color].filter(Boolean).join(' · ') || ' '}</div><Qty q={i.q} onChange={(d) => add(i.id, d)} /></div>
          <b className="csum">{usd(i.price * i.q)}</b>
        </div>
      ))}
      <div className="sumrow"><span>Mahsulotlar</span><b>{usd(total)}</b></div>
      <Installment total={total} term={term} setTerm={setTerm} S={S} />
      <div className="sumcard"><span>{calc ? `Oyiga · ${calc.months} oy` : 'To‘lash kerak'}</span><b>{usd(calc ? calc.monthly : total)}</b>{calc && <small>Jami {usd(calc.total)}</small>}</div>
      <h3 className="sh">Ma‘lumotlaringiz</h3>
      <label>Ismingiz<input value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} placeholder="Ism familiya" autoComplete="name" /></label>
      <label>Telefon<input type="tel" inputMode="tel" value={f.phone} onChange={(x) => setF({ ...f, phone: x.target.value })} placeholder="+998 90 123 45 67" autoComplete="tel" /></label>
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
  if (!tg?.initData) return <div className="emptybox"><div className="eic"><I.Receipt size={34} /></div><h2>Buyurtmalarim</h2><p>Buyurtmalar tarixini ko‘rish uchun do‘konni Telegram ichidan oching.</p></div>;
  if (!list) return <p className="empty">Yuklanmoqda…</p>;
  if (!list.length) return <div className="emptybox"><div className="eic"><I.Receipt size={34} /></div><h2>Hali buyurtma yo‘q</h2><p>Birinchi buyurtmangizni bering — u shu yerda ko‘rinadi.</p></div>;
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
      <a className="btn ghost wide" href={`tel:${S.phone}`}><I.Phone size={18} /> Sotuvchiga qo‘ng‘iroq</a>
    </div>
  );
}

/* ---------- ma'lumot ---------- */
function Info({ S }) {
  const open = (u) => (tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'));
  const steps = [['Telefon tanlang', 'Katalogdan kerakli modelni savatga qo‘shing.'], ['Muddatni belgilang', `${Math.min(...S.terms)} oydan ${Math.max(...S.terms)} oygacha.`], ['Buyurtma bering', 'Sotuvchi siz bilan bog‘lanadi.'], ['Do‘konga keling', `${S.docs} bilan rasmiylashtiring.`]];
  return (
    <div className="page">
      <h2 className="ptitle">Ma‘lumot</h2>
      <div className="infocard"><div className="mark big">{(S.shop_name || 'P')[0]}</div><div><b>{S.shop_name}</b><small>Premium smartfonlar</small></div></div>
      <div className="rows">
        <div><I.Pass size={18} /><span>Sotuvchi</span><b>{S.seller}</b></div>
        <div><I.Phone size={18} /><span>Telefon</span><b>{S.phone_view}</b></div>
        <div><I.Clock size={18} /><span>Ish vaqti</span><b>{S.hours}</b></div>
        <div><I.Map size={18} /><span>Manzil</span><b>{S.address}</b></div>
      </div>
      <div className="btns" style={{ marginTop: 12 }}><a className="btn ghost" href={`tel:${S.phone}`}><I.Phone size={18} /> Qo‘ng‘iroq</a><button className="btn gold" onClick={() => open(S.map_url)}><I.Map size={18} /> Xarita</button></div>
      <h3 className="sh">Muddatli to‘lov qanday ishlaydi?</h3>
      <div className="steps">{steps.map(([t, d], n) => <div className="step" key={t}><i>{n + 1}</i><div><b>{t}</b><small>{d}</small></div></div>)}</div>
      <p className="hint center">Narxlar dollarda ($). Rasmlar — namuna.</p>
    </div>
  );
}

/* ---------- ilova ---------- */
const TABS = [['home', I.Home, 'Katalog'], ['cart', I.Cart, 'Savat'], ['orders', I.Receipt, 'Buyurtmalar'], ['info', I.Info, 'Ma‘lumot']];

export default function App() {
  const [cat, setCat] = useState(null); const [fail, setFail] = useState(false);
  const [tab, setTab] = useState('home'); const [open, setOpen] = useState(null); const [done, setDone] = useState(null);
  const [toast, setToast] = useState(null); const [scrolled, setScrolled] = useState(false); const tt = useRef();
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('cart2') || '{}'); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem('cart2', JSON.stringify(cart)); } catch {} }, [cart]);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 8); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  const load = () => { setFail(false); api('/catalog').then(setCat).catch(() => setFail(true)); };
  useEffect(load, []);
  useEffect(() => {
    if (cat) setCart((c) => { const ids = new Set(cat.products.map((p) => p.id)); const n = Object.fromEntries(Object.entries(c).filter(([k]) => ids.has(Number(k)))); return Object.keys(n).length === Object.keys(c).length ? c : n; });
  }, [cat]);
  const add = (id, d, name) => {
    setCart((c) => { const q = (c[id] || 0) + d; const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = Math.min(q, 20); return n; });
    if (d > 0 && name) { clearTimeout(tt.current); setToast(name); tt.current = setTimeout(() => setToast(null), 2600); }
  };
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const go = (t) => { haptic(); setTab(t); setToast(null); window.scrollTo({ top: 0 }); };
  const user = tg?.initDataUnsafe?.user?.first_name;

  if (fail) return <div className="app"><div className="emptybox" style={{ paddingTop: 120 }}><div className="eic">📡</div><h2>Ulanib bo‘lmadi</h2><p>Internetni tekshirib, qayta urinib ko‘ring</p><button className="btn gold" onClick={load}>Qayta urinish</button></div></div>;
  if (!cat) return <div className="app"><div className="aurora" /><div className="top"><div className="brand"><div className="mark">X</div><div><b>X Mobile</b></div></div></div><div style={{ height: 24 }} /><Skeletons /></div>;
  const S = cat.settings;
  const related = open ? cat.products.filter((p) => p.id !== open.id && p.category_id === open.category_id).slice(0, 6) : [];
  return (
    <div className="app">
      <div className="aurora" />
      <header className={'top' + (scrolled ? ' sc' : '')}>
        <div className="brand"><div className="mark">{(S.shop_name || 'P')[0]}</div><div><b>{S.shop_name}</b><small>Premium smartfonlar</small></div></div>
        <div className="hbtns">
          <a className="ibtn" href={`tel:${S.phone}`} aria-label="Qo'ng'iroq"><I.Phone size={19} /></a>
          <button className="ibtn" onClick={() => go('cart')} aria-label="Savat"><I.Cart size={19} />{count > 0 && <i>{count}</i>}</button>
        </div>
      </header>
      <main key={tab} className="view">
        {tab === 'home' && <Home cat={cat} S={S} setOpen={setOpen} cart={cart} add={add} name={user} />}
        {tab === 'cart' && <Cart cat={cat} S={S} cart={cart} add={add} clear={() => setCart({})} goHome={() => go('home')} onDone={setDone} />}
        {tab === 'orders' && <Orders S={S} />}
        {tab === 'info' && <Info S={S} />}
      </main>

      {toast && <div className="toast" role="status"><I.Check size={18} /><span><b>{toast}</b> savatga qo‘shildi</span><button onClick={() => go('cart')}>Ko‘rish</button></div>}

      <nav className="tabbar" aria-label="Asosiy menyu">
        {TABS.map(([k, Ic, lb]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)} aria-current={tab === k}>
            <span className="ic"><Ic size={22} />{k === 'cart' && count > 0 && <i>{count}</i>}</span><em>{lb}</em>
          </button>
        ))}
      </nav>

      {open && <Detail p={open} S={S} qty={cart[open.id]} onAdd={add} onClose={() => setOpen(null)} goCart={() => go('cart')} related={related} onSwitch={setOpen} />}
      {done && (
        <Sheet onClose={() => { setDone(null); go('orders'); }}>
          <div className="done"><div className="okring"><I.Check size={34} /></div><h2>Buyurtma #{done.id} qabul qilindi!</h2>
            <p>{done.pay === 'installment' ? `Oyiga ${usd(done.monthly)} · ${done.term} oy` : `Jami ${usd(done.total)}`}<br />Sotuvchi tez orada siz bilan bog‘lanadi.</p>
            <button className="btn gold wide" onClick={() => { setDone(null); go('orders'); }}>Buyurtmalarimga o‘tish</button></div>
        </Sheet>
      )}
    </div>
  );
}
