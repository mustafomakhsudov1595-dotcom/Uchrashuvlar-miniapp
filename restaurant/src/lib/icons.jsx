const P = {
  menu: <path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8a2 2 0 0 1-2 2M15 21V3c-2.5 1.5-3.5 5-3.5 8H15" />,
  cart: <><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  orders: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9.5 8h5M9.5 12h5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5v.01" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />,
  pin: <><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />, minus: <path d="M5 12h14" />, close: <path d="M6 6l12 12M18 6L6 18" />,
  chevR: <path d="M9 6l6 6-6 6" />, chevD: <path d="M6 9l6 6 6-6" />, back: <path d="M15 6l-6 6 6 6" />, check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  delivery: <><circle cx="6" cy="17" r="2.6" /><circle cx="18" cy="17" r="2.6" /><path d="M8.6 17H15l-2-7h-3M13 10V6h3M16 11l2 6" /></>,
  pickup: <path d="M4 9h16l-1.5 11h-13L4 9ZM8 9l2-5h4l2 5" />,
  dinein: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4.2" /></>,
  cash: <><rect x="3" y="7" width="18" height="10" rx="2" /><circle cx="12" cy="12" r="2.5" /></>,
  card: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18M7 15h3" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  edit: <path d="M4 20l1-4L16 5l3 3L8 19l-4 1Z" />,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M3 17l5-4 4 3 3-3 6 5" /></>,
  up: <path d="M12 19V5M6 11l6-6 6 6" />, down: <path d="M12 5v14M6 13l6 6 6-6" />,
  left: <path d="M19 12H5M11 6l-6 6 6 6" />, right: <path d="M5 12h14M13 6l6 6-6 6" />,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeoff: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><path d="M4 4l16 16" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z" />,
  users: <path d="M16 20v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1a3 3 0 0 0-2.5-3M16 4.2a3.5 3.5 0 0 1 0 6.6" />,
  bell: <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2ZM10 21h4" />,
  refresh: <path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6" />,
  logout: <path d="M10 5H5v14h5M15 8l4 4-4 4M19 12H9" />,
  sliders: <path d="M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6" />,
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  receipt: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />,
  tag: <><path d="M3 12V4h8l10 10-8 8L3 12Z" /><path d="M7.5 8h.01" /></>,
  repeat: <path d="M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1" />,
};
export function Icon({ n, size = 22, sw = 1.6, ...r }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...r}>{P[n]}</svg>;
}

export function Logo({ size = 64, draw, ...r }) {
  const d = draw ? { pathLength: 1, className: 'draw' } : {};
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...r}>
      <circle cx="50" cy="50" r="46" strokeWidth="1.4" {...d} />
      <g transform="translate(18 22) scale(.82)">
        <path d="M12 50C22 32 46 26 64 36c6 4 10 8 13 14l14-12c-2 8-3 16 0 24L77 50c-2 6-7 10-13 14C46 74 22 68 12 50Z" {...d} />
        <path d="M44 33c6-9 17-9 21 3M38 40c-4 6-4 16 0 22" {...d} />
        <circle cx="27" cy="47" r="2.2" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}
