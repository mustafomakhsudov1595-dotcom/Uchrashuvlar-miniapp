import { useCallback, useEffect, useState } from 'react';
import { call, fmtDate, imgUrl, money, STATUS } from '../api.js';
import { Drawer, Empty, Icon, Spinner } from '../ui.jsx';

export function Orders({ say }) {
  const [list, setList] = useState(null); const [status, setStatus] = useState(''); const [q, setQ] = useState('');
  const [open, setOpen] = useState(null); const [counts, setCounts] = useState({});
  const load = useCallback(async () => {
    try {
      const d = await call(`/admin/orders?status=${status}&q=${encodeURIComponent(q)}`); setList(d.orders);
      const all = await call('/admin/orders'); const c = { '': all.orders.length };
      for (const o of all.orders) c[o.status] = (c[o.status] || 0) + 1; setCounts(c);
    } catch (e) { say(e.message, 'err'); }
  }, [status, q, say]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);
  useEffect(() => { window.addEventListener('ya-refresh', load); return () => window.removeEventListener('ya-refresh', load); }, [load]);

  const patch = async (o, f) => {
    try { const n = await call('/admin/orders/' + o.id, 'PATCH', f); setOpen(n); say('Saqlandi'); load(); } catch (e) { say(e.message, 'err'); }
  };
  const del = async (o) => {
    if (!confirm(`${o.id} buyurtmasini o‘chirasizmi?`)) return;
    try { await call('/admin/orders/' + o.id, 'DELETE'); setOpen(null); say('O‘chirildi'); load(); } catch (e) { say(e.message, 'err'); }
  };

  return (
    <div className="page">
      <div className="ptitle"><h1>Buyurtmalar</h1><button className="btn" onClick={load}><Icon n="refresh" size={16} /> Yangilash</button></div>
      <div className="tools">
        <div className="search"><Icon n="search" size={18} /><input placeholder="Raqam, ism yoki telefon…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      <div className="tabs">
        {[['', 'Hammasi'], ...Object.entries(STATUS).map(([k, v]) => [k, v.t])].map(([k, t]) => (
          <button key={k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{t}<i>{counts[k] || 0}</i></button>
        ))}
      </div>
      {!list ? <Spinner /> : list.length === 0 ? <Empty emoji="📭" text="Buyurtmalar topilmadi" /> : (
        <div className="olist">{list.map((o) => (
          <button key={o.id} className={'ocard' + (o.status === 'new' ? ' isnew' : '')} onClick={() => setOpen(o)}>
            <div className="otop"><b>№ {o.id}</b><em style={{ background: STATUS[o.status].c }}>{STATUS[o.status].t}</em></div>
            <div className="ocust">{o.name} · {o.phone}</div>
            <div className="oimgs">{o.items.slice(0, 5).map((i) => <img key={i.id} src={imgUrl(i.img)} alt="" />)}{o.items.length > 5 && <span>+{o.items.length - 5}</span>}</div>
            <div className="obot"><span>{fmtDate(o.created)}</span><b>{money(o.total)} so‘m</b></div>
          </button>
        ))}</div>
      )}
      {open && (
        <Drawer title={`Buyurtma № ${open.id}`} onClose={() => setOpen(null)} footer={<button className="btn danger" onClick={() => del(open)}><Icon n="trash" size={16} /> O‘chirish</button>}>
          <div className="stbtns">{Object.entries(STATUS).map(([k, v]) => (
            <button key={k} className={open.status === k ? 'on' : ''} style={open.status === k ? { background: v.c, borderColor: v.c } : {}} onClick={() => open.status !== k && patch(open, { status: k })}>{v.t}</button>
          ))}</div>
          <div className="box">
            <div className="row"><Icon n="phone" size={16} /><a href={'tel:' + open.phone}>{open.name} · {open.phone}</a></div>
            <div className="row"><Icon n="pin" size={16} /><span>{open.mode === 'pickup' ? 'Olib ketish (do‘kondan)' : open.address}</span></div>
            <div className="row sm">🕒 {fmtDate(open.created)} · {open.pay === 'card' ? '💳 Karta' : '💵 Naqd'}{open.tgUser ? ' · Telegram ✔' : ''}</div>
            {open.note && <div className="row sm">💬 {open.note}</div>}
          </div>
          <div className="items">{open.items.map((i) => (
            <div key={i.id} className="it"><img src={imgUrl(i.img)} alt="" /><div><b>{i.name}</b><span>{i.model} · {money(i.price)} × {i.q}</span></div><strong>{money(i.price * i.q)}</strong></div>
          ))}</div>
          <div className="sum"><div><span>Mahsulotlar</span><b>{money(open.sub)}</b></div><div><span>Yetkazish</span><b>{open.delivery ? money(open.delivery) : 'Bepul'}</b></div><div className="g"><span>Jami</span><b>{money(open.total)} so‘m</b></div></div>
          <label>Admin izohi (mijozga ko‘rinmaydi)</label>
          <textarea rows={3} defaultValue={open.adminNote} onBlur={(e) => e.target.value !== open.adminNote && patch(open, { adminNote: e.target.value })} placeholder="Masalan: kuryer Alisher, soat 15:00 da" />
        </Drawer>
      )}
    </div>
  );
}
