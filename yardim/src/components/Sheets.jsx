import { useState } from 'react';
import { apiCall, fmt, haptic, img, notify, openLink, tg } from '../lib/store.js';
import { deliveryCost, useShop } from '../lib/shop.jsx';
import { Card, Icon, Price, Qty, Sheet } from './ui.jsx';

export function Detail({ p, q, fav, onFav, onChange, onClose, onOpen, cardProps }) {
  const { products: PRODUCTS } = useShop();
  const similar = PRODUCTS.filter((x) => x.cat === p.cat && x.id !== p.id).slice(0, 6);
  return (
    <Sheet onClose={onClose}>
      <div className="dimg"><img src={img(p.img)} alt={p.name} /></div>
      <div className="dtitle"><h2>{p.name}</h2>
        <button className={'favbtn flat' + (fav ? ' on' : '')} onClick={() => onFav(p.id)} aria-label="Sevimli"><Icon n="heart" size={20} /></button></div>
      <div className="size">Model: {p.model}</div>
      <p className="desc">{p.desc}</p>
      <ul className="ul small">
        <li>Sifatli, teriga qulay material</li>
        <li>Shifokor maslahati bilan foydalaning</li>
        <li>Almashtirish kafolati</li>
      </ul>
      <div className="drow">
        <Price p={p} big />
        {q ? <Qty big q={q} onChange={(d) => onChange(p.id, d)} /> : <button className="add big" onClick={() => onChange(p.id, 1)}>Savatga qo‘shish</button>}
      </div>
      {similar.length > 0 && (<>
        <div className="sechead"><h3>O‘xshash mahsulotlar</h3></div>
        <div className="hscroll flush">{similar.map((s) => <div className="hitem" key={s.id}><Card p={s} {...cardProps(s)} onOpen={onOpen} /></div>)}</div>
      </>)}
    </Sheet>
  );
}

export function Checkout({ items, onClose, onPlace }) {
  const { settings: S } = useShop();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const u = tg?.initDataUnsafe?.user;
  const sub = items.reduce((s, i) => s + i.q * i.price, 0);
  const [f, setF] = useState({ name: [u?.first_name, u?.last_name].filter(Boolean).join(' '), phone: '', address: '', note: '', mode: 'delivery', pay: 'cash' });
  const [done, setDone] = useState(null);
  const del = f.mode === 'pickup' ? 0 : deliveryCost(sub, S);
  const total = sub + del;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = f.name.trim() && f.phone.replace(/\D/g, '').length >= 9 && (f.mode === 'pickup' || f.address.trim());

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const r = await apiCall('/orders', { items: items.map((i) => ({ id: i.id, q: i.q })), name: f.name, phone: f.phone, address: f.address, note: f.note, mode: f.mode, pay: f.pay, initData: tg?.initData || '' });
      const order = onPlace({ id: r.id, items, sub, delivery: del, total: r.total, ...f });
      notify('success');
      if (S.manager && !tg?.initData) openLink(`https://t.me/${S.manager}?text=${encodeURIComponent('Yangi buyurtma ' + r.id)}`);
      setDone(order);
    } catch (e) { setError(e.message || 'Xatolik. Qayta urinib ko‘ring.'); notify('error'); }
    finally { setBusy(false); }
  };

  if (done) return (
    <Sheet onClose={onClose}>
      <div className="done">
        <div className="okring"><Icon n="check" size={38} /></div>
        <h2>Buyurtma qabul qilindi!</h2>
        <p className="orderno">№ {done.id}</p>
        <p className="desc">Tez orada siz bilan bog‘lanamiz. Buyurtmangiz “Buyurtmalar” bo‘limida saqlanadi. Rahmat! ❤️</p>
        <button className="add big wide" onClick={onClose}>Yopish</button>
      </div>
    </Sheet>
  );

  const Seg = ({ k, opts }) => (
    <div className="seg">{opts.map(([v, t]) => <button key={v} className={f[k] === v ? 'on' : ''} onClick={() => { haptic(); setF({ ...f, [k]: v }); }}>{t}</button>)}</div>
  );
  return (
    <Sheet onClose={onClose}>
      <h2>Buyurtmani rasmiylashtirish</h2>
      <label>Qabul qilish usuli</label>
      <Seg k="mode" opts={[['delivery', '🚚 Yetkazib berish'], ['pickup', '🏬 Olib ketish']]} />
      <label>To‘lov turi</label>
      <Seg k="pay" opts={[['cash', '💵 Naqd'], ['card', '💳 Karta']]} />
      <label>Ismingiz<input value={f.name} onChange={set('name')} placeholder="Ism familiya" /></label>
      <label>Telefon<input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="+998 90 123 45 67" /></label>
      {f.mode === 'delivery' && <label>Manzil<input value={f.address} onChange={set('address')} placeholder="Shahar, ko‘cha, uy" /></label>}
      <label>Izoh (ixtiyoriy)<input value={f.note} onChange={set('note')} /></label>
      <div className="summary">
        <div><span>Mahsulotlar</span><b>{fmt(sub)}</b></div>
        <div><span>Yetkazib berish</span><b>{del ? fmt(del) : 'Bepul'}</b></div>
        <div className="grand"><span>Jami</span><b>{fmt(total)}</b></div>
      </div>
      {error && <p className="errmsg">{error}</p>}
      <button className="add big wide" disabled={!ok || busy} onClick={submit}>{busy ? 'Yuborilmoqda…' : 'Tasdiqlash'}</button>
    </Sheet>
  );
}
