import { useEffect } from 'react';
import { fmt, img, tg } from '../lib/store.js';

export function Logo({ light, size = 34 }) {
  const c = light ? '#fff' : '#B81904';
  return (
    <svg width={size * 1.1} height={size} viewBox="0 0 40 36" aria-hidden="true">
      <path d="M20 33C6 23 3 15 6 10c3-5.5 10-4.5 14 1 4-5.5 11-6.5 14-1 3 5 0 13-14 23z" fill="none" stroke={c} strokeWidth="3.2" strokeLinejoin="round" />
      <circle cx="20" cy="14.5" r="3" fill={c} />
      <path d="M13.5 23c3.5 1 5-1.5 6.5-4 1.5 2.5 3 5 6.5 4" fill="none" stroke={c} strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export const Icon = ({ n, size = 22 }) => {
  const P = {
    home: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
    grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
    bag: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    list: <><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.01" /></>,
    heart: <path d="M12 21C4 15 2 10.5 4 7c2-3.5 6.5-3 8 0 1.500-3 6-3.500 8 0 2 3.500 0 8-8 14z" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
    pin: <><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.800 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
    phone: <path d="M5 4h4l2 5-2.5 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
    truck: <><path d="M2 6h11v10H2zM13 10h5l3 3v3h-8z" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>,
    shield: <path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z" />,
    chat: <path d="M4 5h16v11H9l-5 4z" />,
    trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
    check: <path d="M5 12.5l4.500 4.500L19 7" />,
    chev: <path d="M9 6l6 6-6 6" />,
    close: <path d="M6 6l12 12M18 6L6 18" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    star: <path d="M12 3l2.600 5.600 6.100.7-4.500 4.200 1.200 6L12 16.600 6.600 19.5l1.200-6L3.300 9.300l6.100-.7z" />,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
  );
};

export function Price({ p, big }) {
  return (
    <div className={'price' + (big ? ' big' : '')}>
      <b>{fmt(p.price)}</b>
      {p.oldPrice && <s>{fmt(p.oldPrice)}</s>}
    </div>
  );
}

export function Qty({ q, onChange, big }) {
  return (
    <div className={'qty' + (big ? ' big' : '')}>
      <button onClick={() => onChange(-1)} aria-label="Kamaytirish">−</button>
      <span>{q}</span>
      <button onClick={() => onChange(1)} aria-label="Ko'paytirish">+</button>
    </div>
  );
}

export function Sheet({ onClose, children }) {
  useEffect(() => {
    const bb = tg?.BackButton;
    if (!bb) return;
    bb.show(); bb.onClick(onClose);
    return () => { bb.offClick(onClose); bb.hide(); };
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <button className="close" onClick={onClose} aria-label="Yopish"><Icon n="close" size={18} /></button>
        {children}
      </div>
    </div>
  );
}

export function Card({ p, q, fav, onFav, onChange, onOpen }) {
  const disc = p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  return (
    <div className="card">
      <div className="thumb" onClick={() => onOpen(p)}>
        <img src={img(p.img)} alt={p.name} loading="lazy" />
        <div className="badges">
          {disc > 0 && <span className="badge red">−{disc}%</span>}
          {p.hit && <span className="badge dark">Hit</span>}
          {p.isNew && <span className="badge blue">Yangi</span>}
        </div>
        <button className={'favbtn' + (fav ? ' on' : '')} onClick={(e) => { e.stopPropagation(); onFav(p.id); }} aria-label="Sevimli">
          <Icon n="heart" size={18} />
        </button>
      </div>
      <div className="info">
        <div className="name" onClick={() => onOpen(p)}>{p.name}</div>
        <div className="size">Model: {p.model}</div>
        <Price p={p} />
        {q ? <Qty q={q} onChange={(d) => onChange(p.id, d)} /> : (
          <button className="add" onClick={() => onChange(p.id, 1)}>Savatga</button>
        )}
      </div>
    </div>
  );
}

export function Empty({ emoji, title, text, action, onAction }) {
  return (
    <div className="emptybox">
      <div className="eico">{emoji}</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && <button className="add big" onClick={onAction}>{action}</button>}
    </div>
  );
}
