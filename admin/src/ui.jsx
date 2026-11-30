import { useEffect } from 'react';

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

const P = {
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  bag: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  box: <path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>,
  out: <path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  pin: <><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  img: <><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></>,
  refresh: <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />,
};
export const Icon = ({ n, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
);

export const Toast = ({ m, kind }) => <div className={'toast ' + kind}>{m}</div>;

export function Drawer({ title, onClose, children, footer }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="dov" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="dhead"><h2>{title}</h2><button className="iconbtn" onClick={onClose} aria-label="Yopish"><Icon n="close" /></button></div>
        <div className="dbody">{children}</div>
        {footer && <div className="dfoot">{footer}</div>}
      </div>
    </div>
  );
}

export const Empty = ({ emoji, text }) => <div className="empty"><div>{emoji}</div><p>{text}</p></div>;
export const Spinner = () => <div className="spin"><i /></div>;
