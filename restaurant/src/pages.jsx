import { CURRENCY, DELIVERY_FEE, MAP_URL, NAME, PHONE, PHONE_VIEW, TAGLINE } from './config.js';
import { callPhone, haptic, openLink } from './lib/tg.js';
import { MODES, money, src } from './ui.jsx';

const I = {
  menu: <path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8a2 2 0 0 1-2 2M15 21V3c-2.5 1.5-3.5 5-3.5 8H15" />,
  cart: <><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  orders: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9.5 8h5M9.5 12h5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5v.01" /></>,
};
const TABS = [
  { id: 'menu', name: 'Menyu' }, { id: 'cart', name: 'Savat' }, { id: 'orders', name: 'Buyurtmalar' }, { id: 'info', name: 'Info' },
];

export function TabBar({ tab, setTab, count }) {
  const idx = TABS.findIndex((t) => t.id === tab);
  return (
    <div className="tabbar">
      <div className="tb-thumb" style={{ transform: `translateX(${idx * 100}%)` }} />
      {TABS.map((t) => (
        <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => { haptic(); setTab(t.id); }}>
          <span className="tb-ic">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{I[t.id]}</svg>
            {t.id === 'cart' && count > 0 && <i key={count}>{count}</i>}
          </span>
          <em>{t.name}</em>
        </button>
      ))}
    </div>
  );
}

export function PageHead({ small, title, em }) {
  return (
    <div className="page-head rv">
      <small>{small}</small>
      <h1>{title} <em>{em}</em></h1>
    </div>
  );
}

export function Empty({ icon, title, text, cta, onCta }) {
  return (
    <div className="empty rv">
      <div className="empty-ic">{icon}</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {cta && <button className="cta" onClick={onCta}>{cta}</button>}
    </div>
  );
}

const fmtDate = (ts) => {
  const d = new Date(ts); const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} · ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function OrdersPage({ orders, onReorder, onMenu }) {
  return (
    <div className="page">
      <PageHead small="Tarix" title="Mening" em="buyurtmalarim" />
      {!orders.length ? (
        <Empty icon="🧾" title="Hali buyurtma yo'q" text="Birinchi buyurtmangizni bering — u shu yerda saqlanadi." cta="Menyuga o‘tish" onCta={onMenu} />
      ) : (
        <div className="orders">
          {orders.map((o, k) => {
            const m = MODES.find((x) => x.id === o.order.mode) || MODES[0];
            return (
              <article className="order rv" key={o.id + o.ts} style={{ '--d': `${Math.min(k, 5) * 60}ms` }}>
                <div className="order-top">
                  <div><b>№ {o.id}</b><small>{fmtDate(o.ts)}</small></div>
                  <span className="pill">{m.icon} {m.name}</span>
                </div>
                <ul>
                  {o.order.items.map((i, n) => <li key={n}><span>{i.name} <em>× {i.qty}</em></span><b>{money(i.price * i.qty)}</b></li>)}
                </ul>
                <div className="order-foot">
                  <div><small>Jami</small><b>{money(o.order.total)}</b></div>
                  <button className="ghost small" onClick={() => onReorder(o)}>↻ Qayta buyurtma</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function InfoPage({ onMenu }) {
  const steps = [
    { icon: '🍽️', t: 'Menyudan tanlang', d: 'Taomlarni savatga qo‘shing.' },
    { icon: '🛵', t: 'Usulni tanlang', d: 'Dastavka, olib ketish yoki zalda yeyish.' },
    { icon: '✅', t: 'Tasdiqlang', d: 'Operator telefon orqali buyurtmani tasdiqlaydi.' },
  ];
  return (
    <div className="page">
      <PageHead small="Restoran" title="Biz" em="haqimizda" />
      <section className="about rv">
        <img src="./logo.svg" alt="" />
        <div><h2>{NAME}</h2><p>{TAGLINE}</p></div>
      </section>
      <div className="info-actions rv">
        <button className="cta" onClick={() => callPhone(PHONE)}>📞 {PHONE_VIEW}</button>
        <button className="ghost" onClick={() => openLink(MAP_URL)}>📍 Xaritada ochish</button>
      </div>

      <h3 className="blk rv">Qanday buyurtma beriladi?</h3>
      <div className="steps">
        {steps.map((s, i) => (
          <div className="step-card rv" key={i} style={{ '--d': `${i * 80}ms` }}>
            <span className="sn">{i + 1}</span><span className="si">{s.icon}</span>
            <div><b>{s.t}</b><p>{s.d}</p></div>
          </div>
        ))}
      </div>

      <h3 className="blk rv">Buyurtma turlari</h3>
      <div className="kinds rv">
        {MODES.map((m) => <div key={m.id}><span>{m.icon}</span><b>{m.name}</b></div>)}
      </div>

      <h3 className="blk rv">To‘lov</h3>
      <div className="kinds two rv">
        <div><span>💵</span><b>Naqd</b></div>
        <div><span>💳</span><b>Karta</b></div>
      </div>

      <button className="ghost wide rv" onClick={onMenu}>Menyuga qaytish</button>
      <p className="legal rv">Narxlar {CURRENCY}da. Buyurtma operator tomonidan telefon orqali tasdiqlanadi.</p>
    </div>
  );
}
