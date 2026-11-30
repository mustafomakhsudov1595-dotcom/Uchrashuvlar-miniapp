import { useEffect, useState } from 'react';
import { call, imgUrl, money, STATUS } from '../api.js';
import { Icon, Spinner } from '../ui.jsx';

const DAY = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];

function Kpi({ label, value, sub, accent }) {
  return <div className={'kpi' + (accent ? ' accent' : '')}><span>{label}</span><b>{value}</b>{sub && <em>{sub}</em>}</div>;
}

function Bars({ data }) {
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const W = 560, H = 190, bw = W / data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 30}`} className="chart" role="img" aria-label="Oxirgi 14 kunlik daromad">
      {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1="0" x2={W} y1={H - H * f} y2={H - H * f} stroke="var(--line)" strokeWidth="1" />)}
      {data.map((d, i) => {
        const h = Math.max(d.revenue ? 4 : 0, (d.revenue / max) * (H - 10));
        const dt = new Date(d.d + 'T00:00:00Z');
        return (
          <g key={d.d}>
            <rect x={i * bw + 6} y={H - h} width={bw - 12} height={h} rx="5" fill={i === data.length - 1 ? '#B81904' : '#e9a79d'}><title>{`${d.d}: ${money(d.revenue)} so'm · ${d.orders} ta`}</title></rect>
            {d.orders > 0 && <text x={i * bw + bw / 2} y={H - h - 5} textAnchor="middle" fontSize="10" fill="var(--muted)">{d.orders}</text>}
            <text x={i * bw + bw / 2} y={H + 16} textAnchor="middle" fontSize="10" fill="var(--muted)">{dt.getUTCDate()}</text>
            <text x={i * bw + bw / 2} y={H + 28} textAnchor="middle" fontSize="8.5" fill="var(--muted)">{DAY[dt.getUTCDay()]}</text>
          </g>
        );
      })}
    </svg>
  );
}

const HBar = ({ items, fmt = money, color = '#B81904' }) => {
  const max = Math.max(1, ...items.map((i) => i.v));
  return <div className="hbars">{items.map((i) => (
    <div key={i.k} className="hb"><div className="hbl"><span>{i.img && <img src={imgUrl(i.img)} alt="" />}{i.l}</span><b>{fmt(i.v)}</b></div><i><u style={{ width: (i.v / max) * 100 + '%', background: color }} /></i></div>
  ))}</div>;
};

export function Dashboard({ go }) {
  const [s, setS] = useState(null); const [err, setErr] = useState('');
  const load = () => call('/admin/stats').then(setS).catch((e) => setErr(e.message));
  useEffect(() => { load(); window.addEventListener('ya-refresh', load); return () => window.removeEventListener('ya-refresh', load); }, []);
  if (err) return <div className="page"><div className="err">{err}</div></div>;
  if (!s) return <div className="page"><Spinner /></div>;
  const total = Object.values(s.byStatus).reduce((a, b) => a + b, 0);
  return (
    <div className="page">
      <div className="ptitle"><h1>Statistika</h1><button className="btn" onClick={load}><Icon n="refresh" size={16} /> Yangilash</button></div>

      {s.newCount > 0 && <button className="alert" onClick={() => go('orders')}>🔔 <b>{s.newCount} ta yangi buyurtma</b> javob kutmoqda <span>Ko‘rish →</span></button>}

      <div className="kpis">
        <Kpi accent label="Bugun" value={money(s.today.revenue)} sub={`${s.today.orders} ta buyurtma`} />
        <Kpi label="7 kun" value={money(s.week.revenue)} sub={`${s.week.orders} ta buyurtma`} />
        <Kpi label="30 kun" value={money(s.month.revenue)} sub={`${s.month.orders} ta buyurtma`} />
        <Kpi label="Jami daromad" value={money(s.all.revenue)} sub={`${s.all.orders} ta buyurtma`} />
        <Kpi label="O‘rtacha chek" value={money(s.avg)} sub="so‘m" />
        <Kpi label="Mahsulotlar" value={s.products.c} sub={`${s.products.a || 0} ta faol`} />
      </div>
      <p className="hint">Daromad bekor qilinmagan buyurtmalar bo‘yicha hisoblanadi (so‘mda).</p>

      <div className="card"><h3>Oxirgi 14 kun daromadi</h3><Bars data={s.daily} /></div>

      <div className="two">
        <div className="card"><h3>Buyurtma holatlari</h3>
          {total === 0 ? <p className="hint">Hali buyurtma yo‘q</p> : (<>
            <div className="stack">{Object.entries(s.byStatus).filter(([, v]) => v).map(([k, v]) => <u key={k} style={{ width: (v / total) * 100 + '%', background: STATUS[k].c }} title={STATUS[k].t} />)}</div>
            <ul className="legend">{Object.entries(s.byStatus).map(([k, v]) => <li key={k}><i style={{ background: STATUS[k].c }} />{STATUS[k].t}<b>{v}</b></li>)}</ul>
          </>)}
        </div>
        <div className="card"><h3>Kategoriyalar bo‘yicha</h3>
          {s.categories.length === 0 ? <p className="hint">Ma’lumot yo‘q</p> : <HBar items={s.categories.map((c) => ({ k: c.id, l: c.name, v: c.revenue }))} fmt={(v) => money(v) + " so'm"} color="#7891CC" />}
        </div>
      </div>

      <div className="card"><h3>🔥 Eng ko‘p sotilgan mahsulotlar</h3>
        {s.top.length === 0 ? <p className="hint">Hali sotuv yo‘q</p> : <HBar items={s.top.map((t) => ({ k: t.id, l: t.name, v: t.q, img: t.img }))} fmt={(v) => v + ' ta'} />}
      </div>
    </div>
  );
}
