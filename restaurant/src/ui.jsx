import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CURRENCY, MAP_URL, NAME, PHONE, PHONE_VIEW, TAGLINE } from './config.js';
import { fmt } from './lib/cart.js';
import { callPhone, haptic, openLink } from './lib/tg.js';

export const money = (n) => fmt(n, CURRENCY);
export const imgs = (it) => (Array.isArray(it.img) ? it.img : it.img ? [it.img] : []);
export const src = (f) => `./img/${f}`;

export const MODES = [
  { id: 'delivery', icon: '🛵', name: 'Yetkazib berish', short: 'Dastavka' },
  { id: 'pickup', icon: '🥡', name: 'Olib ketish', short: 'Olib ketish' },
  { id: 'dinein', icon: '🍽️', name: 'Zalda yeyish', short: 'Zalda' },
];

/* Skroll bilan paydo bo'lish animatsiyasi */
export function useReveal(dep) {
  useEffect(() => {
    const els = [...document.querySelectorAll('.rv:not(.in)')];
    if (!('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('in'));
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [dep]);
}

export function Splash() {
  const [gone, setGone] = useState(false);
  useEffect(() => { const t = setTimeout(() => setGone(true), 1500); return () => clearTimeout(t); }, []);
  if (gone) return null;
  return (
    <div className="splash" aria-hidden>
      <div className="splash-in">
        <svg viewBox="0 0 64 64" width="54" height="54"><path d="M8 34c8-12 20-18 34-14 4 1 8 4 10 8l8-8v28l-8-8c-2 4-6 7-10 8-14 4-26-2-34-14z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" /><circle cx="42" cy="30" r="2.2" fill="currentColor" /></svg>
        <b>{NAME}</b>
        <i />
      </div>
    </div>
  );
}

export function Hero({ slides, onScrollDown }) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % slides.length), 4200); return () => clearInterval(t); }, [slides.length]);
  const [first, ...rest] = NAME.split(' ');
  return (
    <header className="hero">
      {slides.map((s, k) => <div key={s} className={'hero-slide' + (k === i ? ' on' : '')} style={{ backgroundImage: `url(${src(s)})` }} />)}
      <div className="hero-shade" />
      <div className="hero-in">
        <span className="eyebrow"><i />Milliy oshxona<i /></span>
        <h1><span>{first}</span>{rest.length > 0 && <em>{rest.join(' ')}</em>}</h1>
        <p>{TAGLINE}</p>
        <div className="hero-actions">
          <button onClick={() => callPhone(PHONE)}><span>📞</span>{PHONE_VIEW}</button>
          <button onClick={() => openLink(MAP_URL)}><span>📍</span>Manzil</button>
        </div>
        <div className="dots">{slides.map((s, k) => <i key={s} className={k === i ? 'on' : ''} />)}</div>
        <button className="scrollcue" onClick={onScrollDown} aria-label="Menyuga o'tish"><span>Menyu</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M6 9l6 6 6-6" /></svg></button>
      </div>
    </header>
  );
}

export function ModeSwitch({ mode, setMode, compact }) {
  const idx = MODES.findIndex((m) => m.id === mode);
  return (
    <div className={'modes' + (compact ? ' compact' : '')} role="tablist">
      <div className="thumb" style={{ transform: `translateX(${idx * 100}%)` }} />
      {MODES.map((m) => (
        <button key={m.id} role="tab" aria-selected={mode === m.id} className={mode === m.id ? 'on' : ''} onClick={() => { haptic(); setMode(m.id); }}>
          <span>{m.icon}</span><em>{compact ? m.short : m.name}</em>
        </button>
      ))}
    </div>
  );
}

export function Tabs({ cats, active, onGo }) {
  const wrap = useRef(null);
  const refs = useRef({});
  const [ind, setInd] = useState({ l: 0, w: 0 });
  useLayoutEffect(() => {
    const el = refs.current[active];
    if (!el || !wrap.current) return;
    setInd({ l: el.offsetLeft, w: el.offsetWidth });
    wrap.current.scrollTo({ left: el.offsetLeft - wrap.current.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
  }, [active, cats.length]);
  return (
    <nav className="tabs">
      <div ref={wrap}>
        {cats.map((c) => (
          <button key={c.id} ref={(el) => (refs.current[c.id] = el)} className={active === c.id ? 'on' : ''} onClick={() => onGo(c.id)}>{c.name}</button>
        ))}
        <span className="ind" style={{ transform: `translateX(${ind.l}px)`, width: ind.w }} />
      </div>
    </nav>
  );
}

export function Qty({ q, onChange, big }) {
  return (
    <div className={'qty' + (big ? ' big' : '')} onClick={(e) => e.stopPropagation()}>
      <button onClick={() => onChange(-1)} aria-label="Kamaytirish">−</button>
      <span key={q}>{q}</span>
      <button onClick={() => onChange(1)} aria-label="Ko'paytirish">+</button>
    </div>
  );
}

export function Signature({ items, cart, change, open }) {
  if (!items.length) return null;
  return (
    <section className="sig rv">
      <div className="sec-title"><small>Tanlov</small><h2>Tavsiya <em>etamiz</em></h2></div>
      <div className="sig-row">
        {items.map((it) => (
          <article key={it.id} className="sig-card" onClick={() => open(it)}>
            <img src={src(imgs(it)[0])} alt={it.name} loading="lazy" />
            <div className="sig-shade" />
            <span className="sig-tag">★ Hit</span>
            <div className="sig-info">
              <h3>{it.name}</h3>
              <div><b>{money(it.price)}</b>
                {cart[it.id] ? <Qty q={cart[it.id]} onChange={(d) => change(it.id, d)} /> :
                  <button className="add" onClick={(e) => { e.stopPropagation(); change(it.id, 1); }} aria-label="Savatga">+</button>}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Dish({ it, q, change, open, n }) {
  const first = imgs(it)[0];
  return (
    <article className="dish rv" style={{ '--d': `${(n % 4) * 70}ms` }} onClick={() => open(it)}>
      <div className="dish-img">
        {first ? <img src={src(first)} alt={it.name} loading="lazy" /> : <span>🍽️</span>}
        {it.isNew && <i className="tag">Yangi</i>}
      </div>
      <div className="dish-body">
        <h3>{it.name}</h3>
        <p>{it.desc}</p>
        <div className="dish-foot">
          <div className="price"><b>{money(it.price)}</b><small>{it.size}</small></div>
          {q ? <Qty q={q} onChange={(d) => change(it.id, d)} /> :
            <button className="add" onClick={(e) => { e.stopPropagation(); change(it.id, 1); }} aria-label="Savatga qo'shish">+</button>}
        </div>
      </div>
    </article>
  );
}

export function Sheet({ onClose, children, tall, flush }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className={'sheet' + (tall ? ' tall' : '') + (flush ? ' flush' : '')} onClick={(e) => e.stopPropagation()}>
        {!flush && <div className="grab" />}
        <button className="close" onClick={onClose} aria-label="Yopish">✕</button>
        {children}
      </div>
    </div>
  );
}

export function Detail({ it, q, change, onClose }) {
  const list = imgs(it);
  return (
    <Sheet onClose={onClose} flush>
      <div className="d-hero">
        <div className="gallery">{list.map((f) => <img key={f} src={src(f)} alt={it.name} />)}</div>
        <div className="d-fade" />
        {list.length > 1 && <span className="d-count">{list.length} ta rasm →</span>}
        <div className="d-title">
          {it.hit && <span className="sig-tag static">★ Hit</span>}
          <h2>{it.name}</h2>
          <span>{it.size}</span>
        </div>
      </div>
      <div className="detail">
        <p>{it.desc}</p>
        <div className="detail-foot">
          <div><small>Narxi</small><b className="big-price">{money(it.price)}</b></div>
          {q ? <Qty big q={q} onChange={(d) => change(it.id, d)} /> : <button className="cta" onClick={() => change(it.id, 1)}>Savatga qo‘shish</button>}
        </div>
      </div>
    </Sheet>
  );
}
