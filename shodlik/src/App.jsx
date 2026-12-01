import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CATEGORIES, PRODUCTS } from './products.js';
import { BOT_USERNAME, CURRENCY, MAP_URL, PHONE, SHOP_NAME } from './config.js';
import ProductArt from './art.jsx';

const tg = window.Telegram?.WebApp;
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + CURRENCY;
const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
const notify = (t = 'success') => { try { tg?.HapticFeedback?.notificationOccurred(t); } catch {} };
const img = (f) => (f.startsWith('/') ? f : `./img/${f}`);
const openLink = (u) => (tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'));
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const STATUS = {
  new: ['🆕', 'Yangi', 1], accepted: ['✅', 'Qabul qilindi', 2], delivering: ['🚚', "Yo'lda / tayyor", 3],
  done: ['🎉', 'Yakunlandi', 4], cancelled: ['❌', 'Bekor qilindi', 0],
};
const PROMO_ERR = { notfound: 'Bunday promokod topilmadi', inactive: 'Promokod faol emas', expired: 'Promokod muddati tugagan', limit: 'Promokod limiti tugagan', used: 'Siz bu promokoddan allaqachon foydalangansiz', noitems: 'Bu promokod savatdagi mahsulotlarga tegishli emas' };
const WHEN = { asap: 'Imkon qadar tez', evening: 'Bugun kechqurun', tomorrow: 'Ertaga' };
const CATS = [...CATEGORIES]; // admin yangi kategoriya qo'shsa shu yerga tushadi
const catOf = (id) => CATS.find((c) => c.id === id);

/* ---- jonli katalog (admin o'zgartirsa shu yerga tushadi) ---- */
const CATALOG = [];
const statImg = (f) => (f.startsWith('/') ? f : '/img/' + f);
const mergeProduct = (p, o = {}, stock) => {
  const x = { ...p };
  if (stock !== undefined) x.stock = stock; else delete x.stock;
  ['name', 'cat', 'size', 'desc'].forEach((k) => { if (o[k]) x[k] = o[k]; });
  if (o.art) x.art = o.art; if (o.price) x.price = o.price;
  x.oldPrice = o.oldPrice || undefined; x.hidden = !!o.hidden;
  const images = Array.isArray(o.images) ? o.images : (p.images || (p.img ? [statImg(p.img)] : []));
  x.images = images; if (images[0]) x.img = images[0]; else delete x.img;
  if (!x.img && !x.art) x.art = ['box', '#c9ad6a', '#8a6f3a', String(x.name || '').slice(0, 10), x.size || ''];
  return x;
};
const DISC = { enabled: true, tiers: [{ min: 0, pct: 3 }] }; // avto-chegirma (server bilan bir xil standart)
let SPENT = 0; // mijozning shu paytgacha jami xaridi (server beradi)
const basisOf = (t, subtotal) => (t.mode === 'total' ? SPENT + subtotal : subtotal);
const calcAuto = (subtotal) => {
  if (!DISC.enabled) return { pct: 0, discount: 0 };
  const t = (DISC.tiers || []).filter((x) => basisOf(x, subtotal) >= x.min).sort((x, y) => y.pct - x.pct)[0];
  return t ? { pct: t.pct, discount: Math.round((subtotal * t.pct) / 100), mode: t.mode === 'total' ? 'total' : 'order' } : { pct: 0, discount: 0 };
};
const discText = () => {
  if (!DISC.enabled || !DISC.tiers?.length) return '';
  return DISC.tiers.slice(0, 3).map((t) => (t.mode === 'total' ? `Jami ${fmt(t.min)} dan ortiq xarid qilsangiz ${t.pct}% doimiy chegirma` : t.min === 0 ? `Har bir buyurtmaga ${t.pct}% chegirma` : `${fmt(t.min)} dan ortiq xaridga ${t.pct}% chegirma`)).join(' · ');
};
const applyOverrides = (o = {}, custom = [], cats, stock = {}, disc) => {
  if (disc) { DISC.enabled = !!disc.enabled; DISC.tiers = disc.tiers || []; }
  CATS.length = 0; (cats && cats.length ? cats : CATEGORIES).forEach((c) => CATS.push(c));
  CATALOG.length = 0;
  [...PRODUCTS, ...custom].forEach((p) => { const x = mergeProduct(p, o[p.id], stock[p.id]); if (!x.hidden) CATALOG.push(x); });
};
applyOverrides();

const Icon = ({ n }) => {
  const d = {
    home: <path d="M3.5 10.8 12 3.5l8.5 7.3V20a1 1 0 0 1-1 1H15v-6h-6v6H4.5a1 1 0 0 1-1-1z" />,
    bag: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V7a3 3 0 0 1 6 0v1" /></>,
    box: <><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="m3.5 7.5 8.5 4.5 8.5-4.5M12 12v9" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.6v.1" /></>,
    search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
    trash: <path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" />,
    share: <><path d="M12 15V4M8 8l4-4 4 4" /><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" /></>,
    pin: <><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  }[n];
  return <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
};
const Heart = ({ on }) => <svg viewBox="0 0 24 24" className="hic" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z" /></svg>;

function useScrolled(th = 44) {
  const [s, setS] = useState(false);
  useEffect(() => { const f = () => setS(window.scrollY > th); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, [th]);
  return s;
}
function usePersist(key, init) {
  const [v, setV] = useState(() => store.get(key, init));
  useEffect(() => store.set(key, v), [key, v]);
  return [v, setV];
}
function useCount(v) {
  const [n, setN] = useState(v); const from = useRef(v);
  useEffect(() => {
    const a = from.current, b = v; if (a === b) return; const t0 = performance.now(); let raf;
    const tick = (t) => { const k = Math.min(1, (t - t0) / 450), e = 1 - Math.pow(1 - k, 3); setN(Math.round(a + (b - a) * e)); if (k < 1) raf = requestAnimationFrame(tick); else from.current = b; };
    raf = requestAnimationFrame(tick); return () => { cancelAnimationFrame(raf); from.current = b; };
  }, [v]);
  return n;
}
const Money = ({ v }) => fmt(useCount(v));
function useReveal() {
  const ref = useRef(null); const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || !('IntersectionObserver' in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.1, rootMargin: '0px 0px -20px 0px' });
    io.observe(el); return () => io.disconnect();
  }, []);
  return [ref, on];
}

function fly(src) {
  try {
    const card = src.closest('.card,.sheet'); const box = card?.querySelector('.thumb,.dimg') || src;
    const from = box.getBoundingClientRect(); const to = document.querySelector('.tcart')?.getBoundingClientRect(); if (!to) return;
    const im = card?.querySelector('.thumb img.main,.dimg img.main'); const el = document.createElement('div'); el.className = 'fly';
    if (im) el.style.backgroundImage = `url("${im.src}")`; else { const art = card?.querySelector('svg.art'); if (art) { el.innerHTML = art.outerHTML; } else el.textContent = '🛒'; }
    const s = 58, cx = from.left + from.width / 2, cy = from.top + from.height / 2;
    el.style.left = cx - s / 2 + 'px'; el.style.top = cy - s / 2 + 'px'; document.body.appendChild(el);
    const dx = to.left + to.width / 2 - cx, dy = to.top + to.height / 2 - cy;
    const an = el.animate([{ transform: 'translate(0,0) scale(1.5)', opacity: 1 }, { transform: `translate(${dx * 0.45}px,${dy * 0.45 - 70}px) scale(1)`, opacity: 1, offset: 0.45 }, { transform: `translate(${dx}px,${dy}px) scale(.25)`, opacity: 0.5 }], { duration: 750, easing: 'cubic-bezier(.45,.05,.55,.95)' });
    an.onfinish = () => el.remove();
  } catch {}
}

/* ---------- Mahsulot tasviri ---------- */
const tint = (p) => { const c = catOf(p.cat)?.c || ['#ddd', '#ccc']; return `linear-gradient(160deg,${c[0]}40,${c[1]}26)`; };
function Visual({ p, eager }) {
  const [ok, setOk] = useState(false);
  if (!p.img && p.art) return <ProductArt a={p.art} />;
  const svg = p.img?.endsWith('.svg');
  return (
    <>
      {!svg && <img className="bgblur" src={img(p.img)} alt="" aria-hidden="true" />}
      <div className={'shimmer' + (ok ? ' gone' : '')} />
      <img ref={(el) => { if (el?.complete && el.naturalWidth) setOk(true); }} className={'main' + (svg ? ' illus' : ' photo') + (ok ? ' ld' : '')} src={img(p.img)} alt={p.name} loading={eager ? 'eager' : 'lazy'} onLoad={() => setOk(true)} onError={() => setOk(true)} />
    </>
  );
}

function Qty({ q, onChange, big, max }) {
  return (
    <div className={'qty' + (big ? ' big' : '')}>
      <button onClick={(e) => { e.stopPropagation(); onChange(-1, e.currentTarget); }} aria-label="Kamaytirish">−</button>
      <span key={q}>{q}</span>
      <button className={max !== undefined && q >= max ? 'lim' : ''} onClick={(e) => { e.stopPropagation(); onChange(1, e.currentTarget); }} aria-label="Ko'paytirish">+</button>
    </div>
  );
}

function Card({ p, q, fav, onFav, onChange, onOpen, i, h }) {
  const disc = p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  const [ref, on] = useReveal(); const out = p.stock === 0; const low = p.stock > 0 && p.stock <= 10;
  return (
    <div ref={ref} className={'card' + (h || on ? ' in' : '') + (h ? ' h' : '') + (out ? ' out' : '')} style={{ transitionDelay: h ? '0s' : `${(i % 2) * 70}ms` }}>
      <div className="thumb" style={{ background: tint(p) }} onClick={() => onOpen(p)}>
        <Visual p={p} />
        {p.images?.length > 1 && <span className="pcnt">📷 {p.images.length}</span>}
        <div className="badges">
          {disc > 0 && <span className="badge red">-{disc}%</span>}
          {p.hit && <span className="badge gold">★ Hit</span>}
          {p.isNew && <span className="badge green">Yangi</span>}
        </div>
        {out && <div className="soldout"><span>Tugadi</span></div>}
        <button className={'heart' + (fav ? ' on' : '')} onClick={(e) => { e.stopPropagation(); onFav(p.id); }} aria-label="Sevimli">{fav && <i className="ring" />}<Heart on={fav} /></button>
        <div className="ctrl" onClick={(e) => e.stopPropagation()}>
          {out ? null : q ? <Qty q={q} max={p.stock} onChange={(d, e) => onChange(p.id, d, e)} /> : <button className="addc" onClick={(e) => onChange(p.id, 1, e.currentTarget)} aria-label="Savatga">+</button>}
        </div>
      </div>
      <div className="info" onClick={() => onOpen(p)}>
        <div className="price"><b>{fmt(p.price)}</b>{disc > 0 && <s>{fmt(p.oldPrice)}</s>}</div>
        <div className="name">{p.name}</div>
        <div className="size">{p.size}</div>
        {out ? <div className="stleft out">Tugadi</div> : low ? <div className="stleft">🔥 Qoldi: {p.stock} ta</div> : null}
      </div>
    </div>
  );
}

function Sheet({ onClose, children }) {
  const ref = useRef(null); const st = useRef(null);
  const down = (e) => { if (ref.current.scrollTop <= 0) st.current = { y: e.touches[0].clientY, dy: 0 }; };
  const move = (e) => {
    const s = st.current; if (!s) return; const dy = e.touches[0].clientY - s.y;
    if (dy > 0) { s.dy = dy; ref.current.style.transition = 'none'; ref.current.style.transform = `translateY(${dy}px)`; }
  };
  const up = () => { const s = st.current; st.current = null; if (!s) return; ref.current.style.transition = ''; if (s.dy > 110) onClose(); else ref.current.style.transform = ''; };
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div className="sheet" ref={ref} onClick={(e) => e.stopPropagation()} onTouchStart={down} onTouchMove={move} onTouchEnd={up}>
        <i className="grip" />
        <button className="close" onClick={onClose} aria-label="Yopish">✕</button>
        {children}
      </div>
    </div>, document.body);
}

function Gallery({ p }) {
  const imgs = p.images?.length > 1 ? p.images : null; const box = useRef(null); const [i, setI] = useState(0);
  if (!imgs) return <div className="dimg" style={{ background: tint(p) }}><Visual p={p} eager /></div>;
  return (
    <div className="gwrap">
      <div className="gal" ref={box} onScroll={() => { const el = box.current; setI(Math.round(el.scrollLeft / el.clientWidth)); }}>
        {imgs.map((u) => <div className="gs" key={u} style={{ background: tint(p) }}><Visual p={{ ...p, img: u }} eager /></div>)}
      </div>
      <span className="gcount">{i + 1} / {imgs.length}</span>
      <div className="gdots">{imgs.map((u, k) => <i key={u} className={k === i ? 'on' : ''} />)}</div>
    </div>
  );
}

function Detail({ p, q, fav, onFav, onChange, onClose, onOpen }) {
  const disc = p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  const related = CATALOG.filter((x) => x.cat === p.cat && x.id !== p.id).slice(0, 8);
  const share = () => {
    const u = `https://t.me/share/url?url=${encodeURIComponent('https://t.me/' + BOT_USERNAME)}&text=${encodeURIComponent(p.name + ' — ' + fmt(p.price) + ' · Shodlik market')}`;
    tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u, '_blank');
  };
  return (
    <Sheet onClose={onClose}>
      <Gallery p={p} />
      <div className="dtags"><span className="chip">{catOf(p.cat)?.icon} {catOf(p.cat)?.name}</span><span className="chip">{p.size}</span>{p.hit && <span className="chip gold">★ Hit</span>}{p.isNew && <span className="chip grn">Yangi</span>}{p.stock === 0 ? <span className="chip outc">Tugadi</span> : p.stock > 0 && p.stock <= 10 ? <span className="chip lowc">🔥 Qoldi: {p.stock} ta</span> : null}</div>
      <h2>{p.name}</h2>
      <p className="desc">{p.desc}</p>
      <div className="drow">
        <div className="price"><b>{fmt(p.price)}</b>{disc > 0 && <><s>{fmt(p.oldPrice)}</s><em>-{disc}%</em></>}</div>
        <div className="dact"><button className="rbtn" onClick={share} aria-label="Ulashish"><Icon n="share" /></button><button className={'rbtn' + (fav ? ' on' : '')} onClick={() => onFav(p.id)} aria-label="Sevimli"><Heart on={fav} /></button></div>
      </div>
      {p.stock === 0 ? <button className="cta" disabled>Tugadi</button> : q ? <div className="dbuy"><Qty big q={q} max={p.stock} onChange={(d, e) => onChange(p.id, d, e)} /><b className="dsum"><Money v={q * p.price} /></b></div>
        : <button className="cta" onClick={(e) => onChange(p.id, 1, e.currentTarget)}>Savatga qo'shish · {fmt(p.price)}</button>}
      {related.length > 0 && <><h3 className="sub">Shunga o'xshash</h3><div className="hscroll">
        {related.map((r) => <div key={r.id} className="mini" onClick={() => onOpen(r)}><div className="mthumb" style={{ background: tint(r) }}><Visual p={r} /></div><span>{r.name}</span><b>{fmt(r.price)}</b></div>)}
      </div></>}
    </Sheet>
  );
}

/* ---------- Karusel ---------- */
const SLIDES = [
  { pid: 1, tag: '★ Hit', bg: 'linear-gradient(150deg,#3a1a00,#a85a0c 55%,#f0a21e)' },
  { pid: 3, tag: '★ Hit', bg: 'linear-gradient(150deg,#0d1240,#2b2f9c 55%,#6a63e0)' },
  { pid: 6, tag: 'Yangi', bg: 'linear-gradient(150deg,#3a1708,#8a3d12 55%,#d9822b)' },
  { pid: 2, tag: 'Sharbat', bg: 'linear-gradient(150deg,#4a0a1a,#b3203f 55%,#ff7d6b)' },
];
function Carousel({ setOpen }) {
  const box = useRef(null); const [idx, setIdx] = useState(0); const touched = useRef(0);
  const go = (i) => box.current?.scrollTo({ left: box.current.children[i].offsetLeft - box.current.children[0].offsetLeft, behavior: 'smooth' });
  const onScroll = () => { const el = box.current, w = el.children[0].offsetWidth + 12; setIdx(Math.round(el.scrollLeft / w)); };
  useEffect(() => {
    const t = setInterval(() => { if (Date.now() - touched.current < 9000 || document.hidden) return; go((idx + 1) % (SLIDES.length + 1)); }, 4800);
    return () => clearInterval(t);
  }, [idx]);
  return (
    <div className="carousel">
      <div className="slides" ref={box} onScroll={onScroll} onTouchStart={() => (touched.current = Date.now())} onWheel={() => (touched.current = Date.now())}>
        <section className="slide hero">
          <div className="glow" />
          <img src="./img/sign.jpg" alt="Shodlik" className="herologo" />
          <h2>Kundalik mahsulotlar <em>qulay narxda</em></h2>
          <p>{CATALOG.length} xil mahsulot — buyurtmani bir necha bosishda bering.</p>
          <div className="herobtns">
            <button className="gbtn" onClick={() => document.getElementById('cats')?.scrollIntoView({ behavior: 'smooth' })}>🛍 Xarid qilish</button>
            <button className="gbtn ghost" onClick={() => openLink(MAP_URL)}>📍 Lokatsiya</button>
          </div>
          <div className="floaties"><span>🥐</span><span>🧃</span><span>🍫</span><span>🛢️</span></div>
        </section>
        {SLIDES.map((s) => { const p = CATALOG.find((x) => x.id === s.pid); if (!p || !p.img) return null; return (
          <section key={s.pid} className="slide prod" style={{ background: s.bg }} onClick={() => setOpen(p)}>
            <div className="glow" />
            <div className="stext"><span className="stag">{s.tag}</span><h2>{p.name}</h2><p>{p.size}</p><b className="sprice">{fmt(p.price)}</b><span className="sbtn">Ko'rish ›</span></div>
            <div className="sphoto"><img src={img(p.img)} alt={p.name} /></div>
          </section>
        ); })}
      </div>
      <div className="dots">{[0, ...SLIDES].map((_, i) => <button key={i} className={i === idx ? 'on' : ''} onClick={() => { touched.current = Date.now(); go(i); }} aria-label={'Slayd ' + (i + 1)} />)}</div>
    </div>
  );
}

/* ---------- Bosh sahifa ---------- */
const CHIPS = [['all', 'Hammasi'], ['hit', '★ Hit'], ['new', 'Yangi'], ['sale', '🏷 Aksiya'], ['fav', '♥ Sevimli']];
function Home({ cart, change, favs, toggleFav, setOpen, recent }) {
  const [cat, setCat] = useState('all');
  const [chip, setChip] = useState('all');
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState(false);
  const [sort, setSort] = useState('def');
  const [recentQ, setRecentQ] = usePersist('shodlik-q', []);
  const q = query.trim().toLowerCase();
  const filtering = !!q || cat !== 'all' || chip !== 'all' || sort !== 'def';
  const list = useMemo(() => {
    let l = CATALOG.filter((p) => (cat === 'all' || p.cat === cat) && (!q || (p.name + ' ' + (catOf(p.cat)?.name || '')).toLowerCase().includes(q)) &&
      (chip === 'all' || (chip === 'hit' && p.hit) || (chip === 'new' && p.isNew) || (chip === 'sale' && p.oldPrice > p.price) || (chip === 'fav' && favs.includes(p.id))));
    if (sort === 'asc') l = [...l].sort((a, b) => a.price - b.price);
    if (sort === 'desc') l = [...l].sort((a, b) => b.price - a.price);
    return l;
  }, [cat, chip, q, sort, favs]);
  const count = (id) => CATALOG.filter((p) => p.cat === id).length;
  const saveQ = () => { if (q.length > 1) setRecentQ((r) => [q, ...r.filter((x) => x !== q)].slice(0, 6)); };
  const reset = () => { setCat('all'); setChip('all'); setQuery(''); setSort('def'); };
  const recents = recent.map((id) => CATALOG.find((p) => p.id === id)).filter(Boolean);
  const cardProps = (p, i, h) => ({ i, h, p, q: cart[p.id], fav: favs.includes(p.id), onFav: toggleFav, onChange: change, onOpen: setOpen });

  return (
    <>
      <div className="large"><h1>Do'kon</h1><p>{CATALOG.length} ta mahsulot</p></div>
      <div className="search"><Icon n="search" /><input placeholder="Mahsulot qidirish…" value={query} onChange={(e) => setQuery(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => { setTimeout(() => setFocus(false), 150); saveQ(); }} enterKeyHint="search" />{query && <button onClick={() => setQuery('')}>✕</button>}</div>
      {focus && !query && recentQ.length > 0 && <div className="rq"><span>So'nggi:</span>{recentQ.map((x) => <button key={x} onMouseDown={() => setQuery(x)} onTouchStart={() => setQuery(x)}>{x}</button>)}</div>}
      {!filtering && discText() && <div className="discstrip"><span>🎁</span><b>{discText()}</b><small>avtomatik, promokodsiz</small></div>}
      {!filtering && <Carousel setOpen={setOpen} />}

      <h3 className="sec" id="cats">Kategoriyalar</h3>
      <div className="catgrid">
        {CATS.map((c) => (
          <button key={c.id} className={'cat' + (cat === c.id ? ' on' : '')} onClick={() => { setCat(cat === c.id ? 'all' : c.id); haptic(); setTimeout(() => document.getElementById('list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }}>
            <span className="ci" style={{ background: `linear-gradient(160deg,${c.c[0]},${c.c[1]})` }}>{c.icon}</span>
            <b>{c.name}</b>
          </button>
        ))}
      </div>

      <div className="chips" id="list">{CHIPS.map(([id, label]) => <button key={id} className={chip === id ? 'on' : ''} onClick={() => { setChip(id); haptic(); }}>{label}</button>)}
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Saralash"><option value="def">↕ Odatiy</option><option value="asc">Arzonroq</option><option value="desc">Qimmatroq</option></select></div>

      {!filtering && recents.length > 0 && <>
        <div className="sech"><h3 className="sec nopad">Yaqinda ko'rganlaringiz</h3></div>
        <div className="hrow">{recents.map((p, i) => <Card key={p.id} {...cardProps(p, i, true)} />)}</div></>}

      {!filtering ? CATS.map((c) => { const items = CATALOG.filter((p) => p.cat === c.id); if (!items.length) return null; return (
        <section key={c.id} className="csec">
          <div className="sech"><h3 className="sec nopad"><span className="mi" style={{ background: `linear-gradient(160deg,${c.c[0]},${c.c[1]})` }}>{c.icon}</span>{c.name} <small>{items.length}</small></h3><button className="all" onClick={() => { setCat(c.id); window.scrollTo({ top: 0 }); }}>Hammasi ›</button></div>
          <div className="hrow">{items.map((p, i) => <Card key={p.id} {...cardProps(p, i, true)} />)}</div>
        </section>); })
        : (<>
          <div className="listhead"><h3 className="sec nopad">{cat === 'all' ? (q ? `«${query}»` : 'Natija') : catOf(cat)?.name} <small>{list.length}</small></h3>{filtering && <button className="all" onClick={reset}>Tozalash ✕</button>}</div>
          {list.length === 0 ? (
            <div className="empty"><div className="bounce">{chip === 'fav' ? '💔' : '🔎'}</div><b>{chip === 'fav' ? "Sevimlilar hali yo'q" : 'Hech narsa topilmadi'}</b><span>{chip === 'fav' ? 'Mahsulotdagi ♡ belgisini bosing' : `Boshqa so'z yozing yoki ${PHONE} ga qo'ng'iroq qiling`}</span></div>
          ) : <div className="grid" key={cat + chip + q + sort}>{list.map((p, i) => <Card key={p.id} {...cardProps(p, i, false)} />)}</div>}
        </>)}
    </>
  );
}

/* ---------- Segment ---------- */
function Seg({ value, options, onChange }) {
  const i = Math.max(0, options.findIndex((o) => o[0] === value));
  return (
    <div className="seg" style={{ '--n': options.length, '--i': i }}>
      <span className="thumbseg" />
      {options.map(([v, label]) => <button key={v} className={v === value ? 'on' : ''} onClick={() => { haptic(); onChange(v); }}>{label}</button>)}
    </div>
  );
}
function SwipeRow({ onDelete, children }) {
  const [x, setX] = useState(0); const [drag, setDrag] = useState(false); const st = useRef(null);
  const down = (e) => { st.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, base: x, lock: null }; };
  const move = (e) => {
    const s = st.current; if (!s) return; const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
    if (!s.lock) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; s.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
    if (s.lock === 'x') { setDrag(true); setX(Math.max(-96, Math.min(0, s.base + dx))); }
  };
  const up = () => { setDrag(false); setX((v) => (v < -44 ? -88 : 0)); st.current = null; };
  return (
    <div className="swipe">
      <button className="swdel" onClick={onDelete}><Icon n="trash" />O'chirish</button>
      <div className={'swfront' + (drag ? ' drag' : '')} style={{ transform: `translateX(${x}px)` }} onTouchStart={down} onTouchMove={move} onTouchEnd={up}>{children}</div>
    </div>
  );
}

/* ---------- Savat + buyurtma ---------- */
function CartPage({ items, total, change, clear, goHome, onOrdered, refresh }) {
  const [confirm, setConfirm] = useState(false);
  const u = tg?.initDataUnsafe?.user;
  const [f, setF] = usePersist('shodlik-form', { name: '', phone: '', address: '', note: '', type: 'delivery', pay: 'cash', when: 'asap' });
  useEffect(() => { if (!f.name && u) setF((x) => ({ ...x, name: [u.first_name, u.last_name].filter(Boolean).join(' ') })); }, []); // eslint-disable-line
  const [promo, setPromo] = useState(''); const [applied, setApplied] = useState(null); const [pErr, setPErr] = useState(''); const [pBusy, setPBusy] = useState(false);
  const sig = items.map((i) => i.id + ':' + i.q).join();
  const checkPromo = async (code, silent) => {
    if (!tg?.initData) { setPErr('Promokod faqat Telegram ichida ishlaydi'); return; }
    if (!silent) { setPBusy(true); setPErr(''); }
    try {
      const r = await fetch('/api/promo', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': tg.initData }, body: JSON.stringify({ code, items: items.map((i) => ({ id: i.id, q: i.q })) }) });
      const j = await r.json();
      if (j.ok) { setApplied(j); if (!silent) { notify(); setPromo(''); } } else { setApplied(null); setPErr(PROMO_ERR[j.reason] || 'Promokod yaroqsiz'); if (!silent) notify('error'); }
    } catch { if (!silent) setPErr('Internet xatosi'); }
    if (!silent) setPBusy(false);
  };
  useEffect(() => { if (applied) checkPromo(applied.code, true); }, [sig]); // eslint-disable-line
  const [, setSp] = useState(0);
  useEffect(() => { if (tg?.initData) fetch('/api/spent', { headers: { 'x-init-data': tg.initData } }).then((r) => r.json()).then((j) => { SPENT = j.spent || 0; setSp(SPENT); }).catch(() => {}); }, []);
  const auto = calcAuto(total); const promoD = applied?.discount || 0; const usePromo = applied && promoD > auto.discount;
  const discount = usePromo ? promoD : auto.discount; const dpct = usePromo ? applied.pct : auto.pct; const dlabel = usePromo ? `Promokod ${applied.code}` : auto.mode === 'total' ? 'Doimiy mijoz chegirmasi' : 'Chegirma'; const demo = usePromo ? '🎟' : auto.mode === 'total' ? '🏆' : '🎁';
  const final = Math.max(0, total - discount);
  const next = (DISC.enabled ? DISC.tiers : []).filter((t) => t.pct > dpct).map((t) => ({ ...t, need: t.min - basisOf(t, total) })).filter((t) => t.need > 0).sort((x, y) => x.need - y.need)[0];
  const stockBad = items.filter((i) => i.stock !== undefined && i.q > i.stock);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [manual, setManual] = useState(''); const [geo, setGeo] = useState(null); const [geoBusy, setGeoBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = items.length && f.name.trim() && f.phone.replace(/\D/g, '').length >= 9 && (f.type === 'pickup' || f.address.trim() || geo) && !stockBad.length;
  const getGeo = () => {
    if (!navigator.geolocation) return setErr('Qurilmangiz joylashuvni qo‘llab-quvvatlamaydi');
    setGeoBusy(true); setErr('');
    navigator.geolocation.getCurrentPosition((p) => { setGeo({ lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6) }); setGeoBusy(false); notify(); },
      () => { setGeoBusy(false); setErr('Joylashuvga ruxsat berilmadi. Manzilni qo‘lda yozing.'); }, { enableHighAccuracy: true, timeout: 10000 });
  };
  const text = () => `🛒 Yangi buyurtma — ${SHOP_NAME}\n\n` + items.map((i, n) => `${n + 1}. ${i.name} (${i.size}) × ${i.q} = ${fmt(i.price * i.q)}`).join('\n') +
    `\n\n💰 Jami: ${fmt(total)}\n🚚 ${f.type === 'pickup' ? 'Olib ketish' : 'Yetkazib berish (' + WHEN[f.when] + ')'} · 💳 ${f.pay === 'card' ? 'Karta' : 'Naqd'}\n👤 ${f.name}\n📞 ${f.phone}` + (f.type === 'delivery' ? `\n📍 ${f.address}${geo ? ` https://maps.google.com/?q=${geo.lat},${geo.lon}` : ''}` : '') + (f.note ? `\n💬 ${f.note}` : '');
  const submit = async () => {
    setBusy(true); setErr(''); haptic('medium');
    try {
      if (!tg?.initData) throw new Error('no-tg');
      const r = await fetch('/api/order', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': tg.initData }, body: JSON.stringify({ ...f, geo, promo: applied?.code, items: items.map((i) => ({ id: i.id, q: i.q })) }) });
      if (r.status === 400) { const j = await r.json().catch(() => ({}));
        if (j.error === 'stock') { setConfirm(false); setErr('Omborda yetarli emas: ' + (j.short || []).map((s) => `${s.name} — ${s.left ? 'faqat ' + s.left + ' ta qoldi' : 'tugadi'}`).join('; ')); refresh?.(); notify('error'); setBusy(false); return; } if (j.error === 'promo') { setApplied(null); setPErr(PROMO_ERR[j.reason] || 'Promokod yaroqsiz'); setErr('Promokod endi yaroqsiz — jami narx yangilandi. Qayta tasdiqlang.'); notify('error'); setBusy(false); return; } }
      if (!r.ok) throw new Error('fail');
      const { order } = await r.json(); notify(); clear(); onOrdered(order);
    } catch (e) {
      if (e.message === 'no-tg') { try { navigator.clipboard?.writeText(text()); } catch {} setManual(text()); }
      else setErr("Buyurtma yuborilmadi. Internetni tekshirib qayta urinib ko'ring yoki " + PHONE + " ga qo'ng'iroq qiling.");
      notify('error');
    }
    setBusy(false);
  };
  if (manual) return (
    <div className="page"><div className="large inpage"><h1>Buyurtma</h1></div>
      <p className="muted">Bu oyna Telegram tashqarisida ochilgan. Matnni nusxalab, do'konga yuboring yoki qo'ng'iroq qiling.</p>
      <pre className="order">{manual}</pre>
      <button className="cta" onClick={() => { try { navigator.clipboard?.writeText(manual); } catch {} }}>📋 Nusxa olish</button>
      <button className="cta ghost" onClick={() => openLink('tel:' + PHONE)}>📞 Qo'ng'iroq qilish</button>
      <button className="link" onClick={() => setManual('')}>← Orqaga</button></div>
  );
  if (!items.length) return (
    <div className="page center"><div className="bigemoji bounce">🛍️</div><h2>Savat bo'sh</h2><p className="muted">Yoqqan mahsulotlarni savatga qo'shing</p>
      <button className="cta" onClick={goHome}>Katalogga o'tish</button></div>
  );
  return (
    <div className="page">
      <div className="large inpage"><h1>Savat</h1><button className="link sm" onClick={() => { clear(); haptic(); }}>Tozalash</button></div>
      <div className="panel list">
        {items.map((i) => (
          <SwipeRow key={i.id} onDelete={() => { change(i.id, -i.q); notify('warning'); }}>
            <div className="crow">
              <div className="cimg" style={{ background: tint(i) }}><Visual p={i} /></div>
              <div className="cinfo"><div className="name">{i.name}</div><div className="size">{i.size} · {fmt(i.price)}</div>{i.stock !== undefined && i.q > i.stock && <div className="stockwarn">{i.stock ? `Omborda faqat ${i.stock} ta` : 'Tugadi'}</div>}<Qty q={i.q} max={i.stock} onChange={(d) => change(i.id, d)} /></div>
              <b className="csum">{fmt(i.price * i.q)}</b>
            </div>
          </SwipeRow>
        ))}
      </div>
      <h3 className="sub">Qabul qilish usuli</h3>
      <Seg value={f.type} onChange={(v) => setF({ ...f, type: v })} options={[['delivery', '🚚 Yetkazib berish'], ['pickup', '🏪 Olib ketish']]} />
      {f.type === 'delivery' && <><h3 className="sub">Qachon kerak?</h3><Seg value={f.when} onChange={(v) => setF({ ...f, when: v })} options={[['asap', '⚡ Tez'], ['evening', '🌆 Kechqurun'], ['tomorrow', '📅 Ertaga']]} /></>}
      <h3 className="sub">To'lov</h3>
      <Seg value={f.pay} onChange={(v) => setF({ ...f, pay: v })} options={[['cash', '💵 Naqd'], ['card', '💳 Karta']]} />
      <h3 className="sub">Ma'lumotlaringiz</h3>
      <div className="panel list form">
        <label>Ism<input value={f.name} onChange={set('name')} placeholder="Ism familiya" autoComplete="name" /></label>
        <label>Telefon<input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="+998 90 123 45 67" autoComplete="tel" /></label>
        {f.type === 'delivery' && <label>Manzil<input value={f.address} onChange={set('address')} placeholder="Shahar, ko'cha, uy, mo'ljal" autoComplete="street-address" /></label>}
        <label>Izoh<input value={f.note} onChange={set('note')} placeholder="Ixtiyoriy" /></label>
      </div>
      {f.type === 'delivery' && <button className={'geo' + (geo ? ' ok' : '')} onClick={getGeo} disabled={geoBusy}><Icon n="pin" />{geo ? 'Joylashuv biriktirildi ✓' : geoBusy ? 'Aniqlanmoqda…' : 'Joylashuvimni yuborish'}</button>}
      <h3 className="sub">Promokod</h3>
      {applied ? (
        <div className="promoapplied"><span className="pi">🎟</span><div><b>{applied.code} · −{applied.pct}%</b><small>{applied.pids ? 'Faqat: ' + applied.pids.map((id) => CATALOG.find((x) => x.id === id)?.name).filter(Boolean).slice(0, 3).join(', ') + (applied.pids.length > 3 ? ` +${applied.pids.length - 3}` : '') : applied.scope ? 'Faqat: ' + applied.scope.map((id) => catOf(id)?.name).filter(Boolean).join(', ') : 'Barcha mahsulotlarga'} · −{fmt(applied.discount)}</small></div><button onClick={() => { setApplied(null); haptic(); }} aria-label="Olib tashlash">✕</button></div>
      ) : (
        <div className="promobox"><input value={promo} onChange={(e) => { setPromo(e.target.value); setPErr(''); }} onKeyDown={(e) => e.key === 'Enter' && promo.trim() && checkPromo(promo)} placeholder="Promokodni kiriting" autoCapitalize="characters" autoComplete="off" /><button disabled={!promo.trim() || pBusy} onClick={() => checkPromo(promo)}>{pBusy ? '…' : "Qo'llash"}</button></div>
      )}
      {pErr && <div className="perr">{pErr}</div>}
      {err && <div className="err">{err}</div>}
      <div className="paybox">
        <div className="sumline"><span>Mahsulotlar</span><span>{fmt(total)}</span></div>
        {discount > 0 && <div className="sumline disc"><span>{demo} {dlabel} (−{dpct}%)</span><span>−{fmt(discount)}</span></div>}
        {applied && !usePromo && <div className="sumnote">Avto-chegirma promokoddan katta, shuning uchun u qo'llandi</div>}
        <div className="sumbar"><span>{discount > 0 ? `${dpct}% chegirma bilan to'lov` : "Jami to'lov"}</span><b><Money v={final} /></b></div>
        {next && <div className="nudge">💡 {next.mode === 'total' ? <>Jami xaridingiz {fmt(next.min)} ga yetishi uchun yana <b>{fmt(next.need)}</b> qoldi — <b>{next.pct}%</b> doimiy chegirma</> : <>Yana <b>{fmt(next.need)}</b> xarid qiling — <b>{next.pct}%</b> chegirma bo'ladi</>}</div>}
      </div>
      <button className="cta" disabled={!ok || busy} onClick={() => { haptic('medium'); setConfirm(true); }}>{busy ? 'Yuborilmoqda…' : `✅ Buyurtma berish · ${fmt(final)}`}</button>
      {stockBad.length > 0 && <div className="err">Ba'zi mahsulotlar omborda yetarli emas — sonini kamaytiring.</div>}
      {confirm && (
        <Sheet onClose={() => setConfirm(false)}>
          <h2 className="ctitle">Buyurtmani tasdiqlang</h2>
          <div className="panel pad2">
            <div className="sumline"><span>Jami</span><span className={discount > 0 ? 'strike' : ''}>{fmt(total)}</span></div>
            {discount > 0 && <div className="sumline disc"><span>{demo} {dpct}% chegirma</span><span>−{fmt(discount)}</span></div>}
            <div className="payfinal"><span>{discount > 0 ? `${dpct}% chegirma bilan to'lov` : "To'lanadigan summa"}</span><b>= {fmt(final)}</b></div>
          </div>
          <div className="cfsum">{f.type === 'pickup' ? '🏪 Olib ketish' : `🚚 Yetkazib berish · ${WHEN[f.when]}`} · {f.pay === 'card' ? '💳 Karta' : '💵 Naqd'}<br />👤 {f.name} · 📞 {f.phone}{f.type === 'delivery' && f.address ? <><br />📍 {f.address}</> : null}</div>
          <button className="cta" disabled={busy} onClick={async () => { await submit(); setConfirm(false); }}>{busy ? 'Yuborilmoqda…' : 'Tasdiqlash'}</button>
          <button className="link" onClick={() => setConfirm(false)}>Orqaga</button>
        </Sheet>)}
      <p className="muted small">Buyurtmadan so'ng operator siz bilan bog'lanadi. Yetkazib berish narxi manzilga qarab aytiladi.</p>
    </div>
  );
}

/* ---------- Buyurtmalar ---------- */
function Orders({ fresh, reorder, goHome }) {
  const [orders, setOrders] = useState(() => store.get('shodlik-orders', []));
  const [loading, setLoading] = useState(!!tg?.initData);
  const load = () => fetch('/api/orders', { headers: { 'x-init-data': tg.initData } }).then((r) => r.json()).then((d) => { if (d.orders) { setOrders(d.orders); store.set('shodlik-orders', d.orders); } }).catch(() => {}).finally(() => setLoading(false));
  useEffect(() => { if (tg?.initData) load(); }, [fresh]); // eslint-disable-line
  const cancel = async (id) => {
    const go = async () => { try { await fetch('/api/cancel', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': tg.initData }, body: JSON.stringify({ id }) }); notify('warning'); load(); } catch {} };
    tg?.showConfirm ? tg.showConfirm('Buyurtmani bekor qilasizmi?', (ok) => ok && go()) : window.confirm('Buyurtmani bekor qilasizmi?') && go();
  };
  if (loading && !orders.length) return <div className="page"><div className="large inpage"><h1>Buyurtmalar</h1></div>{[0, 1].map((k) => <div key={k} className="panel order-card skel"><i /><i /><i /></div>)}</div>;
  if (!orders.length) return <div className="page center"><div className="bigemoji bounce">📦</div><h2>Buyurtmalar yo'q</h2><p className="muted">Birinchi buyurtmangiz shu yerda ko'rinadi</p><button className="cta" onClick={goHome}>Xarid qilish</button></div>;
  return (
    <div className="page"><div className="large inpage"><h1>Buyurtmalar</h1></div>
      {orders.map((o) => {
        const [em, label, step] = STATUS[o.status] || STATUS.new;
        return (
          <div className="panel order-card" key={o.id}>
            <div className="ohead"><b>#{o.id}</b><span className={'st ' + o.status}>{em} {label}</span></div>
            <div className="odate">{new Date(o.ts).toLocaleString('uz-UZ', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · {o.type === 'pickup' ? '🏪 Olib ketish' : '🚚 Yetkazib berish'}</div>
            {o.status !== 'cancelled' && <div className="steps">{[1, 2, 3, 4].map((s) => <i key={s} className={s <= step ? 'on' : ''} />)}</div>}
            <ul>{o.items.map((i) => <li key={i.id}><span>{i.name} × {i.q}</span><b>{fmt(i.price * i.q)}</b></li>)}{o.discount > 0 && <li className="dsc"><span>{o.promo ? '🎟 ' + o.promo : o.kind === 'total' ? '🏆 Doimiy mijoz chegirmasi' : '🎁 Chegirma'} (−{o.pct}%)</span><b>−{fmt(o.discount)}</b></li>}</ul>
            <div className="ofoot"><b>{fmt(o.total)}</b><span className="oact">{o.status === 'new' && <button className="gbtn small danger" onClick={() => cancel(o.id)}>Bekor</button>}<button className="gbtn small" onClick={() => reorder(o)}>🔁 Qayta</button></span></div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Ma'lumot ---------- */
function Info({ theme, setTheme }) {
  const perks = [['💰', 'Qulay narxlar', 'Hamyonbop va ochiq narxlar'], ['🥐', 'Yangi mahsulotlar', 'Kundalik yangi non va mahsulotlar'], ['📱', 'Oson buyurtma', 'Telegram orqali bir necha bosishda'], ['🚚', 'Yetkazib berish', 'Manzilingizga olib boramiz']];
  const steps = ['Katalogdan mahsulot tanlang', "Savatga qo'shing", "Ism, telefon va manzilni yozing", 'Operator tasdiqlaydi — biz yetkazamiz'];
  return (
    <div className="page">
      <div className="large inpage"><h1>Ma'lumot</h1></div>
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
      <h3 className="sub">Ko'rinish</h3>
      <Seg value={theme} onChange={setTheme} options={[['auto', '🌗 Avto'], ['light', '☀️ Yorug‘'], ['dark', '🌙 Qorong‘i']]} />
      <p className="muted small center">© {SHOP_NAME} market</p>
    </div>
  );
}

/* ---------- Muvaffaqiyat + Splash ---------- */
function Success({ order, onClose }) {
  const bits = useMemo(() => Array.from({ length: 46 }, (_, i) => ({ l: Math.random() * 100, d: Math.random() * 0.6, t: 1.8 + Math.random() * 1.6, r: Math.random() * 360, c: ['#e5202e', '#f0b655', '#ffffff', '#30a14e', '#6a63e0'][i % 5], w: 6 + Math.random() * 6 })), []);
  return (
    <div className="success">
      {bits.map((b, i) => <i key={i} className="conf" style={{ left: b.l + '%', animationDelay: b.d + 's', animationDuration: b.t + 's', background: b.c, width: b.w, height: b.w * 1.6, '--r': b.r + 'deg' }} />)}
      <div className="scard">
        <svg viewBox="0 0 52 52" className="tick"><circle cx="26" cy="26" r="23" /><path d="M15 27l8 8 15-17" /></svg>
        <h2>Rahmat!</h2>
        <p>Buyurtma <b>#{order.id}</b> qabul qilindi.<br />Tez orada operator siz bilan bog'lanadi.</p>
        <b className="stotal">{fmt(order.total)}</b>
        <button className="cta" onClick={onClose}>Buyurtmalarni ko'rish</button>
      </div>
    </div>
  );
}
function Splash() {
  const [show, setShow] = useState(() => { try { return !sessionStorage.getItem('shodlik-s'); } catch { return true; } });
  const [out, setOut] = useState(false);
  useEffect(() => {
    if (!show) return; try { sessionStorage.setItem('shodlik-s', '1'); } catch {}
    const a = setTimeout(() => setOut(true), 1500), b = setTimeout(() => setShow(false), 2000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [show]);
  if (!show) return null;
  return (
    <div className={'splash' + (out ? ' out' : '')}>
      <div className="sring" /><div className="sring r2" />
      <img src="./logo.png" alt="" className="slogo" />
      <div className="sname">SHODLIK</div><div className="ssub">MARKET</div>
      <div className="sbar"><i /></div>
    </div>
  );
}

/* ---------- App ---------- */
export default function App() {
  const [tab, setTab] = useState('home');
  const [open, setOpen] = useState(null);
  const [cart, setCart] = usePersist('shodlik-cart2', {});
  const [favs, setFavs] = usePersist('shodlik-favs', []);
  const [recent, setRecent] = usePersist('shodlik-recent', []);
  const [theme, setThemeS] = usePersist('shodlik-theme', 'auto');
  const [, setVer] = useState(0);
  const [fresh, setFresh] = useState(0);
  const [bump, setBump] = useState(0);
  const [toast, setToast] = useState('');
  const [success, setSuccess] = useState(null);
  const scrolled = useScrolled();
  const first = useRef(true);
  const TITLES = { home: "Do'kon", cart: 'Savat', orders: 'Buyurtmalar', info: "Ma'lumot" };

  useEffect(() => { fetch('/api/catalog').then((r) => r.json()).then((o) => { applyOverrides(o.overrides || {}, o.custom || [], o.cats, o.stock || {}, o.disc); clampCart(); setVer((v) => v + 1); }).catch(() => {}); }, []);
  const setTheme = (t) => {
    setThemeS(t);
    const dark = t === 'auto' ? (tg ? tg.colorScheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches) : t === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  };

  const [warn, setWarn] = useState('');
  const showWarn = (t) => { setWarn(t); notify('error'); clearTimeout(window.__w); window.__w = setTimeout(() => setWarn(''), 2200); };
  function clampCart() { // ombor o'zgargan bo'lsa savatni moslaydi
    setCart((c) => { let ch = false; const n = { ...c }; for (const id of Object.keys(n)) { const p = CATALOG.find((x) => x.id === Number(id)); if (!p) { delete n[id]; ch = true; } else if (p.stock !== undefined && n[id] > p.stock) { if (p.stock <= 0) delete n[id]; else n[id] = p.stock; ch = true; } } return ch ? n : c; });
  }
  const refresh = () => fetch('/api/catalog').then((r) => r.json()).then((o) => { applyOverrides(o.overrides || {}, o.custom || [], o.cats, o.stock || {}, o.disc); setVer((v) => v + 1); }).catch(() => {});
  const change = (id, d, src) => {
    const pp = CATALOG.find((x) => x.id === id);
    if (d > 0 && pp && pp.stock !== undefined && (cart[id] || 0) >= pp.stock) { showWarn(pp.stock ? `Omborda faqat ${pp.stock} ta qoldi` : 'Bu mahsulot tugadi'); return; }
    haptic();
    if (d > 0 && src && src.closest) fly(src);
    setCart((c) => { const q = (c[id] || 0) + d; const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = q; return n; });
    if (d > 0) { setBump((b) => b + 1); const p = CATALOG.find((x) => x.id === id); if (p && !cart[id]) { setToast(p.name); clearTimeout(window.__t); window.__t = setTimeout(() => setToast(''), 1600); } }
  };
  const toggleFav = (id) => { haptic(); setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id])); };
  const openProduct = (p) => { setOpen(p); setRecent((r) => [p.id, ...r.filter((x) => x !== p.id)].slice(0, 8)); };
  const items = CATALOG.filter((p) => cart[p.id]).map((p) => ({ ...p, q: cart[p.id] }));
  const count = items.reduce((s, i) => s + i.q, 0);
  const total = items.reduce((s, i) => s + i.q * i.price, 0);

  useEffect(() => { if (first.current) { first.current = false; return; } window.scrollTo({ top: 0 }); }, [tab]);
  const reorder = (o) => { const c = {}; o.items.forEach((i) => { if (CATALOG.find((p) => p.id === i.id)) c[i.id] = i.q; }); setCart(c); setTab('cart'); notify(); };
  const ordered = (o) => { setFresh((x) => x + 1); setSuccess(o); const l = store.get('shodlik-orders', []); store.set('shodlik-orders', [o, ...l]); };
  const goTab = (t) => { setTab(t); haptic(); };
  const live = open ? CATALOG.find((p) => p.id === open.id) || open : null;

  return (
    <div className="app">
      <header className={'topbar' + (scrolled ? ' scrolled' : '')}>
        <div className="tleft"><img src="./logo.png" alt="" className="tlogo" /></div>
        <div className={'ttitle' + (scrolled ? ' show' : '')}>{TITLES[tab]}</div>
        <button className="tcart" key={bump} onClick={() => goTab('cart')} aria-label="Savat"><Icon n="bag" />{count > 0 && <i>{count}</i>}</button>
      </header>

      <main key={tab} className="view">
        {tab === 'home' && <Home cart={cart} change={change} favs={favs} toggleFav={toggleFav} setOpen={openProduct} recent={recent} />}
        {tab === 'cart' && <CartPage items={items} total={total} change={change} clear={() => setCart({})} goHome={() => setTab('home')} onOrdered={ordered} refresh={refresh} />}
        {tab === 'orders' && <Orders fresh={fresh} reorder={reorder} goHome={() => setTab('home')} />}
        {tab === 'info' && <Info theme={theme} setTheme={setTheme} />}
      </main>

      {tab === 'home' && count > 0 && <button className="floatcart" onClick={() => goTab('cart')}><span><Icon n="bag" />Savat · {count} ta</span><b><Money v={total} /></b></button>}

      <nav className="nav"><div className="navin" style={{ '--i': ['home', 'cart', 'orders', 'info'].indexOf(tab) }}><span className="navpill" />
        {[['home', 'home', 'Katalog'], ['cart', 'bag', 'Savat'], ['orders', 'box', 'Buyurtmalar'], ['info', 'info', "Ma'lumot"]].map(([id, ic, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => goTab(id)}><span><Icon n={ic} />{id === 'cart' && count > 0 && <i>{count}</i>}</span><small>{label}</small></button>
        ))}
      </div></nav>

      <div className={'toast warn' + (warn ? ' show' : '')}>⚠️ {warn}</div>
      <div className={'toast' + (toast ? ' show' : '')}>✓ Savatga qo'shildi<small>{toast}</small></div>
      <Splash />
      {success && <Success order={success} onClose={() => { setSuccess(null); setTab('orders'); }} />}
      {live && <Detail p={live} q={cart[live.id]} fav={favs.includes(live.id)} onFav={toggleFav} onChange={change} onClose={() => setOpen(null)} onOpen={openProduct} />}
    </div>
  );
}
