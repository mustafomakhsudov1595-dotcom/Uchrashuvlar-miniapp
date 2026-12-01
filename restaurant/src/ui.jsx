import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CURRENCY, MAP_URL, NAME, PHONE, TAGLINE } from './config.js';
import { imgSrc, imgsOf } from './lib/api.js';
import { fmt } from './lib/cart.js';
import { Icon, Logo } from './lib/icons.jsx';
import { MODES } from './lib/modes.js';
import { callPhone, haptic, openLink } from './lib/tg.js';

export const money = (n) => fmt(n, CURRENCY);
export { MODES };

/* Animatsiyali raqam (narx o'zgarganda silliq sanaydi) */
export function Num({ v }) {
  const [d, setD] = useState(v);
  const cur = useRef(v);
  useEffect(() => {
    const from = cur.current, to = v;
    if (from === to) return;
    const t0 = performance.now();
    let raf;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / 520), e = 1 - Math.pow(1 - k, 4);
      cur.current = from + (to - from) * e; setD(cur.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [v]);
  return money(Math.round(d));
}

/* Rasm: yuklanguncha xira, keyin silliq ochiladi */
export function Img({ src, alt = '', className = '', ...r }) {
  const [ok, setOk] = useState(false);
  const ref = useRef(null);
  useEffect(() => { if (ref.current?.complete && ref.current.naturalWidth) setOk(true); }, [src]);
  return <img ref={ref} src={src} alt={alt} loading="lazy" onLoad={() => setOk(true)} className={`img ${ok ? 'ok' : ''} ${className}`} {...r} />;
}

/* Skroll bilan paydo bo'lish */
export function useReveal(dep) {
  useEffect(() => {
    const els = [...document.querySelectorAll('.rv:not(.in)')];
    if (!('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('in'));
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [dep]);
}

export function Splash() {
  const [gone, setGone] = useState(false);
  useEffect(() => { const t = setTimeout(() => setGone(true), 2700); return () => clearTimeout(t); }, []);
  if (gone) return null;
  return (
    <div className="splash" aria-hidden>
      <i className="cur top" /><i className="cur bot" />
      <div className="splash-in">
        <Logo size={92} draw />
        <b>{NAME}</b>
        <small>{TAGLINE}</small>
      </div>
    </div>
  );
}

export function Hero({ slides, onScrollDown }) {
  const [i, setI] = useState(0);
  const el = useRef(null);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % slides.length), 4800); return () => clearInterval(t); }, [slides.length]);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; el.current?.style.setProperty('--sy', Math.min(window.scrollY, 900)); });
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const [first, ...rest] = NAME.split(' ');
  return (
    <header className="hero" ref={el}>
      <div className="hero-media">
        {slides.map((s, k) => <div key={s} className={'hero-slide' + (k === i ? ' on' : '')} style={{ backgroundImage: `url(${imgSrc(s)})` }} />)}
      </div>
      <div className="hero-shade" />
      <div className="hero-top">
        <div className="brand-mini"><Logo size={34} /><span>{NAME}</span></div>
        <div className="hero-round">
          <button className="round-btn" onClick={() => callPhone(PHONE)} aria-label="Qo'ng'iroq"><Icon n="phone" size={18} /></button>
          <button className="round-btn" onClick={() => openLink(MAP_URL)} aria-label="Manzil"><Icon n="pin" size={18} /></button>
        </div>
      </div>
      <div className="hero-in">
        <span className="eyebrow"><i />Milliy oshxona</span>
        <h1>
          <span className="ln"><span>{first}</span></span>
          {rest.length > 0 && <span className="ln gold"><span>{rest.join(' ')}</span></span>}
        </h1>
        <p>{TAGLINE}</p>
        <div className="hero-cta">
          <button className="cta" onClick={onScrollDown}>Menyuni ko‘rish<Icon n="chevD" size={18} sw={2} /></button>
        </div>
        <div className="prog">{slides.map((s, k) => <i key={s + k} className={k < i ? 'dn' : k === i ? 'on' : ''} />)}</div>
      </div>
    </header>
  );
}

export function ModeSwitch({ mode, setMode, compact }) {
  const idx = MODES.findIndex((m) => m.id === mode);
  return (
    <div className={'modes' + (compact ? ' compact' : '')} role="tablist" style={{ '--n': MODES.length }}>
      <div className="thumb" style={{ transform: `translateX(${idx * 100}%)` }} />
      {MODES.map((m) => (
        <button key={m.id} role="tab" aria-selected={mode === m.id} className={mode === m.id ? 'on' : ''} onClick={() => { haptic(); setMode(m.id); }}>
          <Icon n={m.icon} size={compact ? 18 : 24} sw={1.5} /><em>{compact ? m.short : m.name}</em>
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
    setInd({ l: el.offsetLeft + 12, w: el.offsetWidth - 24 });
    wrap.current.scrollTo({ left: el.offsetLeft - wrap.current.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
  }, [active, cats.length]);
  return (
    <nav className="tabs">
      <div ref={wrap}>
        {cats.map((c) => <button key={c.id} ref={(el) => (refs.current[c.id] = el)} className={active === c.id ? 'on' : ''} onClick={() => onGo(c.id)}>{c.name}</button>)}
        <span className="ind" style={{ transform: `translateX(${ind.l}px)`, width: ind.w }} />
      </div>
    </nav>
  );
}

export function Qty({ q, onChange, big }) {
  return (
    <div className={'qty' + (big ? ' big' : '')} onClick={(e) => e.stopPropagation()}>
      <button onClick={(e) => onChange(-1, e.currentTarget)} aria-label="Kamaytirish"><Icon n="minus" size={big ? 20 : 16} sw={2} /></button>
      <span key={q}>{q}</span>
      <button onClick={(e) => onChange(1, e.currentTarget)} aria-label="Ko'paytirish"><Icon n="plus" size={big ? 20 : 16} sw={2} /></button>
    </div>
  );
}

const flyEl = (btn) => btn?.closest?.('[data-fly]')?.querySelector('img');
export const AddBtn = ({ onAdd, label = "Savatga qo'shish" }) => (
  <button className="add" onClick={(e) => { e.stopPropagation(); onAdd(e.currentTarget); }} aria-label={label}><Icon n="plus" size={18} sw={1.8} /></button>
);
export { flyEl };

export function Signature({ items, cart, change, open }) {
  const row = useRef(null);
  useEffect(() => {
    const r = row.current; if (!r) return;
    let raf = 0;
    const upd = () => {
      raf = 0;
      const rc = r.getBoundingClientRect(), mid = rc.left + rc.width / 2;
      r.querySelectorAll('.sig-card').forEach((c) => {
        const b = c.getBoundingClientRect();
        c.style.setProperty('--p', ((b.left + b.width / 2 - mid) / rc.width).toFixed(3));
      });
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(upd); };
    r.addEventListener('scroll', on, { passive: true });
    upd();
    return () => r.removeEventListener('scroll', on);
  }, [items.length]);
  if (!items.length) return null;
  return (
    <section className="sig rv">
      <div className="sec-title"><small>Signature</small><h2>Tavsiya <em>etamiz</em></h2></div>
      <div className="sig-row" ref={row}>
        {items.map((it) => (
          <article key={it.id} className="sig-card" data-fly onClick={(e) => open(it, e.currentTarget)}>
            <div className="sig-img"><Img src={imgSrc(imgsOf(it)[0])} alt={it.name} /></div>
            <div className="sig-shade" />
            <div className="sig-info">
              <small>{it.size}</small>
              <h3>{it.name}</h3>
              <div><b>{money(it.price)}</b>
                {cart[it.id] ? <Qty q={cart[it.id]} onChange={(d, b) => change(it.id, d, flyEl(b))} /> : <AddBtn onAdd={(b) => change(it.id, 1, flyEl(b))} />}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Dish({ it, q, change, open, n }) {
  const first = imgsOf(it)[0];
  return (
    <article className="dish rv" data-fly style={{ '--d': `${(n % 3) * 60}ms` }} onClick={(e) => open(it, e.currentTarget)}>
      <div className="dish-img">
        {first ? <Img src={imgSrc(first)} alt={it.name} /> : <span className="noimg"><Icon n="image" size={28} /></span>}
        {it.isNew && <i className="tag">Yangi</i>}
      </div>
      <div className="dish-body">
        <div className="d-line"><h3>{it.name}</h3><i className="leader" /><b>{money(it.price)}</b></div>
        <p>{it.desc}</p>
        <div className="dish-foot">
          <small>{it.size}</small>
          {q ? <Qty q={q} onChange={(d, b) => change(it.id, d, flyEl(b))} /> : <AddBtn onAdd={(b) => change(it.id, 1, flyEl(b))} />}
        </div>
      </div>
    </article>
  );
}

export function Sheet({ onClose, children, tall, flush, origin }) {
  const ref = useRef(null);
  const ov = useRef(null);
  const st = useRef({ x: 0, y: 0, dy: 0, on: false, locked: false });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!origin || !el || !el.animate) return;
    const r = el.getBoundingClientRect();
    const t = Math.max(0, origin.top - r.top), l = Math.max(0, origin.left - r.left);
    const rr = Math.max(0, r.right - origin.right), b = Math.max(0, r.bottom - origin.bottom);
    el.animate([
      { clipPath: `inset(${t}px ${rr}px ${b}px ${l}px round 18px)`, transform: 'translateY(0)' },
      { clipPath: 'inset(0px 0px 0px 0px round 30px 30px 0 0)', transform: 'translateY(0)' },
    ], { duration: 640, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards' });
    el.querySelectorAll('.d-hero img').forEach((im) => im.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 900, easing: 'cubic-bezier(.32,.72,0,1)' }));
  }, []);
  const close = () => {
    const el = ref.current;
    if (!el) return onClose();
    el.style.animation = 'none';
    el.style.transition = 'transform .36s cubic-bezier(.32,.72,0,1)';
    el.style.transform = 'translateY(105%)';
    if (ov.current) { ov.current.style.transition = 'opacity .32s'; ov.current.style.opacity = 0; }
    setTimeout(onClose, 320);
  };
  const start = (e) => { st.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, dy: 0, on: ref.current.scrollTop <= 0, locked: false }; };
  const move = (e) => {
    const t = st.current; if (!t.on) return;
    const dx = e.touches[0].clientX - t.x, dy = e.touches[0].clientY - t.y;
    if (!t.locked) { if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 6) { t.on = false; return; } if (Math.abs(dy) > 6) t.locked = true; }
    if (dy <= 0) { t.dy = 0; ref.current.style.transform = ''; return; }
    t.dy = dy;
    ref.current.style.animation = 'none';
    ref.current.style.transition = 'none';
    ref.current.style.transform = `translateY(${dy * 0.92}px)`;
    if (ov.current) ov.current.style.opacity = Math.max(0.25, 1 - dy / 520);
  };
  const end = () => {
    const t = st.current; if (!t.on) return; t.on = false;
    if (t.dy > 110) { haptic(); return close(); }
    const el = ref.current;
    el.style.transition = 'transform .5s cubic-bezier(.32,1.3,.5,1)';
    el.style.transform = '';
    if (ov.current) { ov.current.style.transition = 'opacity .3s'; ov.current.style.opacity = 1; }
  };
  return (
    <div className="overlay" ref={ov} onClick={close}>
      <div ref={ref} className={'sheet' + (tall ? ' tall' : '') + (flush ? ' flush' : '') + (origin ? ' zoom' : '')} onClick={(e) => e.stopPropagation()}
        onTouchStart={start} onTouchMove={move} onTouchEnd={end} onTouchCancel={end}>
        {!flush && <div className="grab" />}
        <button className="close" onClick={close} aria-label="Yopish"><Icon n="close" size={16} sw={2} /></button>
        {children}
      </div>
    </div>
  );
}

export function Detail({ it, q, change, onClose, origin }) {
  const list = imgsOf(it);
  const [pg, setPg] = useState(0);
  return (
    <Sheet onClose={onClose} flush origin={origin}>
      <div className="d-hero" data-fly>
        <div className="gallery" onScroll={(e) => setPg(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {list.length ? list.map((f) => <Img key={f} src={imgSrc(f)} alt={it.name} loading="eager" />) : <div className="noimg big"><Icon n="image" size={44} /></div>}
        </div>
        <div className="d-fade" />
        {list.length > 1 && <div className="d-pager">{list.map((_, k) => <i key={k} className={k === pg ? 'on' : ''} />)}</div>}
        <div className="d-title">
          {it.hit && <span className="sig-tag">Signature</span>}
          <h2>{it.name}</h2>
          <span>{it.size}</span>
        </div>
      </div>
      <div className="detail">
        {it.desc && <p>{it.desc}</p>}
        <div className="detail-foot">
          <div><small>Narxi</small><b className="big-price">{money(it.price)}</b></div>
          {q ? <Qty big q={q} onChange={(d, b) => change(it.id, d, document.querySelector('.d-hero img'))} /> : <button className="cta" onClick={(e) => change(it.id, 1, document.querySelector('.d-hero img'))}>Savatga qo‘shish</button>}
        </div>
      </div>
    </Sheet>
  );
}
