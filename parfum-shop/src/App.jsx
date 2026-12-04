import { useEffect, useMemo, useRef, useState } from 'react';
import { api, haptic, imgUrl, tg, money } from './api.js';
import { Logo } from './Logo.jsx';
import * as I from './Icons.jsx';

try { tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#06231a'); tg?.setBackgroundColor?.('#06231a'); } catch {}

const STATUS = { new: ['🆕', 'Yangi', 'st-new'], confirmed: ['✅', 'Tasdiqlandi', 'st-ok'], done: ['📦', 'Topshirildi', 'st-done'], cancelled: ['❌', 'Bekor qilindi', 'st-bad'] };
const FOR = ['Hammasi', 'Erkaklar', 'Ayollar', 'Unisex'];
const NOTES = [['Yuqori nota', '🍋'], ['Yurak nota', '🌹'], ['Baza nota', '🪵']];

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

function Gallery({ images, name, glow }) {
  const [i, setI] = useState(0); const ref = useRef();
  const imgs = images.length ? images : [''];
  return (
    <div className="gal" style={{ '--glow': glow || '#e6bb55' }}>
      <div className="gal-track" ref={ref} onScroll={(e) => setI(Math.round(e.target.scrollLeft / e.target.clientWidth))}>
        {imgs.map((u, k) => <div className="gal-slide" key={k}>{u ? <img src={imgUrl(u)} alt={name} loading={k ? 'lazy' : 'eager'} /> : <span className="noimg"><I.Flask size={64} /></span>}</div>)}
      </div>
      {imgs.length > 1 && <div className="dots">{imgs.map((_, k) => <i key={k} className={k === i ? 'on' : ''} onClick={() => ref.current.scrollTo({ left: k * ref.current.clientWidth, behavior: 'smooth' })} />)}</div>}
      {imgs.length > 1 && <span className="counter">{i + 1}/{imgs.length}</span>}
    </div>
  );
}

function Specs({ p, S }) {
  const s = p.specs || {};
  const notes = NOTES.filter(([k]) => s[k]);
  const rest = Object.entries(s).filter(([k]) => !NOTES.some(([n]) => n === k));
  const rows = [p.mem && ['Hajmi', p.mem], p.color && ['Aromat oilasi', p.color], p.cond && ['Kimlar uchun', p.cond], p.tag && ['Turi', p.tag], ...rest].filter(Boolean);
  return (
    <>
      {p.description && <><h3 className="sh">Aromat haqida</h3><p className="descr">{p.description}</p></>}
      {notes.length > 0 && <><h3 className="sh">Aromat piramidasi</h3>
        <div className="pyr">{notes.map(([k, ic], n) => <div className="tier" key={k} style={{ '--n': n }}><div className="tl"><i>{ic}</i><small>{k.replace(' nota', '')}</small></div><div className="tn">{s[k].split(',').map((x) => <span key={x}>{x.trim()}</span>)}</div></div>)}</div></>}
      {rows.length > 0 && <><h3 className="sh">Xususiyatlari</h3><div className="specs">{rows.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</div></>}
      {!p.description && !rows.length && <p className="hint">Batafsil ma‘lumot uchun qo‘ng‘iroq qiling: {S.phone_view}</p>}
    </>
  );
}

function Orn() { return <div className="orn" aria-hidden><i /><b /><i /></div>; }

function Qty({ q, onChange }) {
  return <div className="qty"><button onClick={() => onChange(-1)} aria-label="Kamaytirish">−</button><b>{q}</b><button onClick={() => onChange(1)} aria-label="Ko'paytirish">+</button></div>;
}

/* ---------- katalog ---------- */
function Card({ p, i, onOpen, qty, onAdd, brands }) {
  const disc = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  return (
    <article className="card" style={{ '--i': Math.min(i, 8) }} onClick={() => { haptic(); onOpen(p); }}>
      <div className="stage" style={{ '--glow': p.glow || '#e6bb55', '--i': i }}>
        <div className="badges">
          {disc > 0 && <span className="badge sale">-{disc}%</span>}
          {p.hit && <span className="badge hit">Hit</span>}
          {p.is_new && <span className="badge new">Yangi</span>}
        </div>
        {p.images[0] ? <img src={imgUrl(p.images[0])} alt={p.name} loading="lazy" /> : <span className="noimg"><I.Flask size={46} /></span>}
      </div>
      <div className="info">
        <small className="brandline">{brands[p.category_id] || ' '}</small>
        <h3 className="name">{p.name}</h3>
        <div className="size">{[p.mem, p.cond].filter(Boolean).join(' · ') || ' '}</div>
        <div className="hl">{(p.hl || []).slice(0, 3).map((h) => <span key={h}>{h}</span>)}</div>
        <div className="buy">
          <div className="pr"><b className="price">{money(p.price)}</b>{p.old_price && <s>{money(p.old_price)}</s>}</div>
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

function Featured({ items, onOpen }) {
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
          <div className="slide" key={p.id} style={{ '--glow': p.glow || '#e6bb55' }} onClick={() => { haptic(); onOpen(p); }}>
            <div className="sl-txt">
              <span className="eyebrow"><I.Sparkle size={13} /> {p.hit ? 'Eng ommabop' : 'Yangi aromat'}</span>
              <h2>{p.name}</h2>
              <p>{[p.mem, p.cond].filter(Boolean).join(' · ') || (p.hl || []).slice(0, 2).join(' · ')}</p>
              <div className="sl-pr"><b>{money(p.price)}</b></div>
              <span className="sl-cta">Batafsil <I.Arrow size={16} /></span>
            </div>
            <div className="sl-img">{p.images[0] ? <img src={imgUrl(p.images[0])} alt={p.name} /> : <span className="noimg"><I.Flask size={56} /></span>}</div>
          </div>
        ))}
      </div>
      {items.length > 1 && <div className="dots">{items.map((_, k) => <i key={k} className={k === i ? 'on' : ''} onClick={() => ref.current.scrollTo({ left: k * ref.current.clientWidth, behavior: 'smooth' })} />)}</div>}
    </section>
  );
}

const TAGS = { Lattafa: 'Dubai · BAA', 'Johan.b': 'Paris · Fransiya', 'Maison Alhambra': 'Dubai · BAA' };
function Brands({ cat, onPick }) {
  return (
    <section className="brands">
      <div className="bt"><span>Bizning brendlar</span></div>
      <div className="bl">{cat.categories.map((c) => { const n = cat.products.filter((p) => p.category_id === c.id).length; return (
        <button key={c.id} onClick={() => { haptic(); onPick(c.id); }}><b>{c.name}</b><small>{TAGS[c.name] || 'Perfumes'}</small><em>{n} ta aromat</em></button>); })}</div>
    </section>
  );
}

function Splash({ onEnd }) {
  useEffect(() => { const t = setTimeout(onEnd, 2300); return () => clearTimeout(t); }, []);
  return (
    <div className="intro" onClick={onEnd}>
      <div className="sp-ring" /><div className="sp-ring r2" />
      <div className="sp-logo"><Logo size={170} /></div>
      <div className="sp-name">MILLION PARFUMS</div>
      <div className="sp-since"><i />SINCE 1997<i /></div>
    </div>
  );
}

function Finder({ f, setF, count, max }) {
  return (
    <section className="budget">
      <div className="bh"><div className="bic"><I.Sliders size={20} /></div><div><h3>Aromat topuvchi</h3><small>Kimga va qancha byudjetga — biz tanlaymiz</small></div></div>
      <div className="terms t4 fg">{FOR.map((x) => <button key={x} className={f.who === x ? 'on' : ''} onClick={() => { haptic(); setF({ ...f, who: x }); }}>{x}</button>)}</div>
      <div className="bval"><b>{money(f.price)}</b><span>gacha</span></div>
      <input type="range" min="5" max={max} step="1" value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} style={{ '--p': ((f.price - 5) / (max - 5)) * 100 + '%' }} aria-label="Narx" />
      <button className="btn gold wide" onClick={() => { haptic('medium'); setF({ ...f, on: true }); document.getElementById('list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
        {count ? `${count} ta aromat mos — ko‘rsatish` : 'Mos aromat topilmadi'}
      </button>
    </section>
  );
}

function Home({ cat, S, setOpen, cart, add, name }) {
  const [brand, setBrand] = useState('all'); const [query, setQuery] = useState('');
  const max = useMemo(() => Math.max(30, Math.ceil(Math.max(...cat.products.map((p) => p.price), 0) / 5) * 5), [cat]);
  const [f, setF] = useState({ on: false, who: 'Hammasi', price: max });
  const brands = useMemo(() => Object.fromEntries(cat.categories.map((c) => [c.id, c.name])), [cat]);
  const fits = (p) => p.price <= f.price && (f.who === 'Hammasi' || (p.cond || '').toLowerCase().includes(f.who.slice(0, 5).toLowerCase()) || /unisex/i.test(p.cond || ''));
  const list = useMemo(() => cat.products.filter((p) => (brand === 'all' || p.category_id === brand) && `${p.name} ${brands[p.category_id] || ''}`.toLowerCase().includes(query.trim().toLowerCase()) && (!f.on || fits(p))), [cat, brand, query, f]);
  const count = cat.products.filter(fits).length;
  const feat = useMemo(() => { const h = cat.products.filter((p) => p.hit); return (h.length >= 2 ? h : cat.products).slice(0, 5); }, [cat]);
  return (
    <>
      <div className="greet"><small className="kick">{name ? `Xush kelibsiz, ${name}` : 'Xush kelibsiz'}</small><h1>Sizning <em>imzo</em><br />aromatingiz</h1><Orn /><p className="lead">1997-yildan beri — sara aromatlar maskani</p></div>
      {feat.length > 0 && <Featured items={feat} onOpen={setOpen} />}
      <div className="trust">
        <div><I.Shield size={20} /><b>100% original</b><small>kafolatlangan sifat</small></div>
        <div><I.Crown size={20} /><b>1997-yildan</b><small>ishonchli tajriba</small></div>
        <div><I.Gift size={20} /><b>Sovg‘a qadoq</b><small>bepul tayyorlaymiz</small></div>
      </div>
      <Brands cat={cat} onPick={(id) => { setBrand(id); document.getElementById('list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />
      <Finder f={f} setF={setF} count={count} max={max} />
      <div className="bar" id="list">
        <label className="search"><I.Search size={18} /><input placeholder="Aromat yoki brend qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="cats">
          <button className={brand === 'all' ? 'on' : ''} onClick={() => { haptic(); setBrand('all'); }}>Hammasi</button>
          {cat.categories.map((c) => <button key={c.id} className={brand === c.id ? 'on' : ''} onClick={() => { haptic(); setBrand(c.id); }}>{c.icon} {c.name}</button>)}
        </div>
        {f.on && <button className="chipx" onClick={() => setF({ ...f, on: false })}>{f.who} · ≤ {money(f.price)} <I.Close size={14} /></button>}
      </div>
      <div className="sect"><h2>Aromatlar</h2><span>{list.length} ta</span></div>
      {list.length === 0 ? <p className="empty">Hech narsa topilmadi 😕</p> : <div className="grid" key={brand + query + f.on}>{list.map((p, i) => <Card key={p.id} p={p} i={i} brands={brands} qty={cart[p.id]} onOpen={setOpen} onAdd={add} />)}</div>}
    </>
  );
}

function Detail({ p, S, qty, onAdd, onClose, goCart, related, onSwitch, brand }) {
  const body = useRef();
  useEffect(() => { body.current?.closest('.sheet')?.scrollTo({ top: 0 }); }, [p.id]);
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
      {brand && <small className="brandline lg">{brand}</small>}
      <div className="title"><h2>{p.name}</h2><div className="bigprice">{money(p.price)}{p.old_price && <s>{money(p.old_price)}</s>}</div></div>
      <div className="tags">{[p.mem, p.cond, p.tag, p.color].filter(Boolean).map((t) => <span key={t}>{t}</span>)}</div>
      <Specs p={p} S={S} />
      {related.length > 0 && (
        <>
          <h3 className="sh">Sizga yoqishi mumkin</h3>
          <div className="rel">{related.map((r) => (
            <button key={r.id} onClick={() => onSwitch(r)} style={{ '--glow': r.glow || '#e6bb55' }}>
              <div className="rimg">{r.images[0] ? <img src={imgUrl(r.images[0])} alt="" loading="lazy" /> : <I.Flask size={30} />}</div>
              <b>{r.name}</b><span>{money(r.price)}</span>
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
  const [busy, setBusy] = useState(false); const [e, setE] = useState(''); const [gift, setGift] = useState(false);
  const u = tg?.initDataUnsafe?.user;
  const [f, setF] = useState(() => ({ name: [u?.first_name, u?.last_name].filter(Boolean).join(' '), phone: localStorage.getItem('phone') || '', address: localStorage.getItem('addr') || '', note: '' }));
  const ok = f.name.trim() && f.phone.replace(/\D/g, '').length >= 9;
  if (!items.length) return <div className="emptybox"><div className="eic"><I.Cart size={34} /></div><h2>Savat bo‘sh</h2><p>Katalogdan o‘zingizga yoqqan aromatni tanlang</p><button className="btn gold" onClick={goHome}>Katalogga o‘tish</button></div>;
  const submit = async () => {
    setBusy(true); setE(''); haptic('medium');
    try {
      localStorage.setItem('phone', f.phone); localStorage.setItem('addr', f.address);
      const note = [gift && '🎁 Sovg‘a qadoqi', f.address && `📍 ${f.address}`, f.note].filter(Boolean).join(' · ');
      const r = await api('/orders', { method: 'POST', body: { items: items.map((i) => ({ id: i.id, qty: i.q })), name: f.name, phone: f.phone, note } });
      clear(); onDone(r);
    } catch (x) { setE(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="page">
      <h2 className="ptitle">Savat <small>{items.length} ta</small></h2>
      {items.map((i) => (
        <div className="crow" key={i.id}>
          <div className="th" style={{ '--glow': i.glow || '#e6bb55' }}>{i.images[0] ? <img src={imgUrl(i.images[0])} alt="" /> : <I.Flask size={26} />}</div>
          <div className="cinfo"><div className="name">{i.name}</div><div className="size">{[i.mem, i.cond].filter(Boolean).join(' · ') || ' '}</div><Qty q={i.q} onChange={(d) => add(i.id, d)} /></div>
          <b className="csum">{money(i.price * i.q)}</b>
        </div>
      ))}
      <button className={'giftrow' + (gift ? ' on' : '')} onClick={() => { haptic(); setGift(!gift); }}><span className="gic"><I.Gift size={20} /></span><span><b>Sovg‘a qadoqi</b><small>Premium qutida, bepul</small></span><i>{gift && <I.Check size={16} />}</i></button>
      <div className="sumcard"><span>To‘lash kerak</span><b>{money(total)}</b></div>
      <h3 className="sh">Ma‘lumotlaringiz</h3>
      <label>Ismingiz<input value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} placeholder="Ism familiya" autoComplete="name" /></label>
      <label>Telefon<input type="tel" inputMode="tel" value={f.phone} onChange={(x) => setF({ ...f, phone: x.target.value })} placeholder="+998 90 123 45 67" autoComplete="tel" /></label>
      <label>Manzil (yetkazish uchun)<input value={f.address} onChange={(x) => setF({ ...f, address: x.target.value })} placeholder="Shahar, ko‘cha, uy" autoComplete="street-address" /></label>
      <label>Izoh (ixtiyoriy)<input value={f.note} onChange={(x) => setF({ ...f, note: x.target.value })} placeholder="Masalan: kechqurun yetkazing" /></label>
      {e && <p className="errtxt">{e}</p>}
      <button className="btn gold wide" disabled={!ok || busy} onClick={submit}>{busy ? 'Yuborilmoqda…' : 'Buyurtma berish'}</button>
      <p className="hint center">Sotuvchi {S.seller} siz bilan bog‘lanadi. {S.docs}</p>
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
          {o.items.map((i, k) => <div className="oitem" key={k}><span>{i.name} × {i.qty}</span><b>{money(i.price * i.qty)}</b></div>)}
          <div className="otot"><span>💵 To‘lov</span><b>{money(o.total)}</b></div>
        </div>); })}
      <a className="btn ghost wide" href={`tel:${S.phone}`}><I.Phone size={18} /> Sotuvchiga qo‘ng‘iroq</a>
    </div>
  );
}

/* ---------- ma'lumot ---------- */
function Info({ S }) {
  const open = (u) => (tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'));
  const steps = [['Aromat tanlang', 'Katalogdan yoqqan atirni savatga qo‘shing.'], ['Sovg‘a qadoq', 'Xohlasangiz, premium qutida tayyorlaymiz.'], ['Buyurtma bering', 'Sotuvchi siz bilan bog‘lanadi.'], ['Qabul qiling', 'Do‘konda yoki yetkazib berish orqali.']];
  return (
    <div className="page">
      <h2 className="ptitle">Ma‘lumot</h2>
      <div className="infocard"><Logo size={64} /><div><b>{S.shop_name}</b><small>1997-yildan beri · Premium parfyumeriya</small></div></div>
      <div className="rows">
        <div><I.Crown size={18} /><span>Sotuvchi</span><b>{S.seller}</b></div>
        <div><I.Phone size={18} /><span>Telefon</span><b>{S.phone_view}</b></div>
        <div><I.Clock size={18} /><span>Ish vaqti</span><b>{S.hours}</b></div>
        <div><I.Map size={18} /><span>Manzil</span><b>{S.address}</b></div>
      </div>
      <div className="btns" style={{ marginTop: 12 }}><a className="btn ghost" href={`tel:${S.phone}`}><I.Phone size={18} /> Qo‘ng‘iroq</a><button className="btn gold" onClick={() => open(S.map_url)}><I.Map size={18} /> Xarita</button></div>
      <h3 className="sh">Qanday buyurtma beriladi?</h3>
      <div className="steps">{steps.map(([t, d], n) => <div className="step" key={t}><i>{n + 1}</i><div><b>{t}</b><small>{d}</small></div></div>)}</div>
      <p className="hint center">Narxlar AQSH dollarida ($).</p>
    </div>
  );
}

/* ---------- ilova ---------- */
const TABS = [['home', I.Home, 'Katalog'], ['cart', I.Cart, 'Savat'], ['orders', I.Receipt, 'Buyurtmalar'], ['info', I.Info, 'Ma‘lumot']];

export default function App() {
  const [cat, setCat] = useState(null); const [fail, setFail] = useState(false);
  const [splash, setSplash] = useState(() => { try { return !sessionStorage.getItem('mp_splash'); } catch { return true; } });
  const endSplash = () => { setSplash(false); try { sessionStorage.setItem('mp_splash', '1'); } catch {} };
  const [tab, setTab] = useState('home'); const [open, setOpen] = useState(null); const [done, setDone] = useState(null);
  const [toast, setToast] = useState(null); const [scrolled, setScrolled] = useState(false); const tt = useRef();
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('mp_cart') || '{}'); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem('mp_cart', JSON.stringify(cart)); } catch {} }, [cart]);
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

  if (fail) return <>{splash && <Splash onEnd={endSplash} />}<div className="app"><div className="emptybox" style={{ paddingTop: 120 }}><div className="eic">📡</div><h2>Ulanib bo‘lmadi</h2><p>Internetni tekshirib, qayta urinib ko‘ring</p><button className="btn gold" onClick={load}>Qayta urinish</button></div></div></>;
  if (!cat) return <>{splash && <Splash onEnd={endSplash} />}<div className="app"><div className="aurora" /><div className="top"><div className="brand"><Logo size={44} /><div><b>Million Parfums</b></div></div></div><div style={{ height: 24 }} /><Skeletons /></div></>;
  const S = cat.settings;
  const related = open ? cat.products.filter((p) => p.id !== open.id && p.category_id === open.category_id).slice(0, 6) : [];
  const brandOf = (p) => cat.categories.find((c) => c.id === p.category_id)?.name;
  return (
    <>
    {splash && <Splash onEnd={endSplash} />}
    <div className="app">
      <div className="aurora" /><div className="dust" aria-hidden />
      <header className={'top' + (scrolled ? ' sc' : '')}>
        <div className="brand"><Logo size={46} /><div><b>{S.shop_name}</b><small>SINCE 1997</small></div></div>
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
            <span className="ic"><Ic size={25} solid={tab === k} />{k === 'cart' && count > 0 && <i>{count}</i>}</span><em>{lb}</em>
          </button>
        ))}
      </nav>

      {open && <Detail p={open} S={S} brand={brandOf(open)} qty={cart[open.id]} onAdd={add} onClose={() => setOpen(null)} goCart={() => go('cart')} related={related} onSwitch={setOpen} />}
      {done && (
        <Sheet onClose={() => { setDone(null); go('orders'); }}>
          <div className="done"><div className="okring"><I.Check size={34} /></div><h2>Buyurtma #{done.id} qabul qilindi!</h2>
            <p>Jami {money(done.total)}<br />Sotuvchi tez orada siz bilan bog‘lanadi.</p>
            <button className="btn gold wide" onClick={() => { setDone(null); go('orders'); }}>Buyurtmalarimga o‘tish</button></div>
        </Sheet>
      )}
    </div>
    </>
  );
}
