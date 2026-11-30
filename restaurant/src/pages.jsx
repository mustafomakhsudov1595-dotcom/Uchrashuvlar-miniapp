import { CURRENCY, MAP_URL, NAME, PHONE, PHONE_VIEW, TAGLINE } from './config.js';
import { Icon, Logo } from './lib/icons.jsx';
import { MODES, STATUS } from './lib/modes.js';
import { callPhone, haptic, openLink } from './lib/tg.js';
import { money } from './ui.jsx';

const TABS = [
  { id: 'menu', name: 'Menyu' }, { id: 'cart', name: 'Savat' }, { id: 'orders', name: 'Buyurtmalar' }, { id: 'info', name: 'Info' },
];

export function TabBar({ tab, setTab, count }) {
  return (
    <div className="tabbar">
      {TABS.map((t) => (
        <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => { haptic(); setTab(t.id); }}>
          <span className="tb-ic" {...(t.id === 'cart' ? { 'data-cart-icon': true } : {})}>
            <Icon n={t.id} size={23} sw={1.5} />
            {t.id === 'cart' && count > 0 && <i key={count}>{count}</i>}
          </span>
          <em>{t.name}</em>
        </button>
      ))}
    </div>
  );
}

export function PageHead({ small, title, em }) {
  return <div className="page-head rv"><small>{small}</small><h1>{title} <em>{em}</em></h1></div>;
}

export function Empty({ icon, title, text, cta, onCta }) {
  return (
    <div className="empty rv">
      <div className="empty-ic"><Icon n={icon} size={34} sw={1.3} /></div>
      <h3>{title}</h3><p>{text}</p>
      {cta && <button className="cta" onClick={onCta}>{cta}</button>}
    </div>
  );
}

const fmtDate = (ts) => {
  const d = new Date(ts); const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}  ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function OrdersPage({ orders, statuses, onReorder, onMenu }) {
  return (
    <div className="page">
      <PageHead small="Tarix" title="Mening" em="buyurtmalarim" />
      {!orders.length ? (
        <Empty icon="receipt" title="Hali buyurtma yo‘q" text="Birinchi buyurtmangizni bering — u shu yerda saqlanadi." cta="Menyuga o‘tish" onCta={onMenu} />
      ) : (
        <div className="orders">
          {orders.map((o, k) => {
            const m = MODES.find((x) => x.id === o.order.mode) || MODES[0];
            const st = statuses[o.id] || 'new';
            return (
              <article className="order rv" key={o.id + o.ts} style={{ '--d': `${Math.min(k, 5) * 60}ms` }}>
                <div className="order-top">
                  <div><b>№ {o.id}</b><small>{fmtDate(o.ts)}</small></div>
                  <span className={`st st-${st}`}><i />{STATUS[st]}</span>
                </div>
                <div className="kind"><Icon n={m.icon} size={16} sw={1.5} />{m.name}</div>
                <ul>
                  {o.order.items.map((i, n) => <li key={n}><span>{i.name} <em>× {i.qty}</em></span><b>{money(i.price * i.qty)}</b></li>)}
                </ul>
                <div className="order-foot">
                  <div><small>Jami</small><b>{money(o.order.total)}</b></div>
                  <button className="ghost small" onClick={() => onReorder(o)}><Icon n="repeat" size={16} />Qayta buyurtma</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function InfoPage({ onMenu, settings }) {
  const steps = [
    { t: 'Menyudan tanlang', d: 'Taomlarni savatga qo‘shing.' },
    { t: 'Usulni tanlang', d: 'Dastavka, olib ketish yoki zalda yeyish.' },
    { t: 'Tasdiqlang', d: 'Buyurtmangiz tasdiqlanishi bilan Telegram orqali xabar beramiz.' },
  ];
  return (
    <div className="page">
      <PageHead small="Restoran" title="Biz" em="haqimizda" />
      <section className="about rv">
        <Logo size={72} />
        <div><h2>{NAME}</h2><p>{TAGLINE}</p>
          <span className={'open ' + (settings.acceptOrders ? 'on' : '')}><i />{settings.acceptOrders ? 'Buyurtmalar qabul qilinmoqda' : 'Hozir buyurtma qabul qilinmaydi'}</span>
        </div>
      </section>
      <div className="info-actions rv">
        <button className="cta" onClick={() => callPhone(PHONE)}><Icon n="phone" size={18} />{PHONE_VIEW}</button>
        <button className="ghost" onClick={() => openLink(MAP_URL)}><Icon n="pin" size={18} />Xaritada ochish</button>
      </div>

      <h3 className="blk rv">Qanday buyurtma beriladi</h3>
      <div className="steps">
        {steps.map((s, i) => (
          <div className="step-card rv" key={i} style={{ '--d': `${i * 80}ms` }}>
            <span className="sn">0{i + 1}</span>
            <div><b>{s.t}</b><p>{s.d}</p></div>
          </div>
        ))}
      </div>

      <h3 className="blk rv">Buyurtma turlari</h3>
      <div className="kinds rv">
        {MODES.map((m) => <div key={m.id}><Icon n={m.icon} size={26} sw={1.3} /><b>{m.name}</b></div>)}
      </div>
      <h3 className="blk rv">To‘lov</h3>
      <div className="kinds two rv">
        <div><Icon n="cash" size={26} sw={1.3} /><b>Naqd</b></div>
        <div><Icon n="card" size={26} sw={1.3} /><b>Karta</b></div>
      </div>
      <p className="legal rv">Narxlar {CURRENCY}da.</p>
    </div>
  );
}
