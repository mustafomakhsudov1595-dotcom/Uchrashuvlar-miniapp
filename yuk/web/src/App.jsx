import { useEffect, useState, useCallback } from 'react';
import { api, toast } from './api.js';

const ROLE = {
  dispatcher: ['Dispatcher', "Yuk e'lon qiladi va haydovchilarni boshqaradi"],
  driver: ['Haydovchi', 'Yuk qidiradi, taklif beradi, reysni yuritadi'],
  broker: ['Broker', "Vositachi: yuk e'lon qiladi, komissiya belgilaydi"],
};
const STATUS = { open: 'Ochiq', assigned: 'Tayinlangan', in_transit: "Yo'lda", delivered: 'Yetkazildi', cancelled: 'Bekor qilindi' };
const NEXT = { assigned: ['in_transit', "Yo'lga chiqdim"], in_transit: ['delivered', 'Yetkazdim'] };
const money = (v) => (v == null ? 'Kelishiladi' : `${Number(v).toLocaleString('ru')} so'm`);
const isOwner = (u) => u.role === 'dispatcher' || u.role === 'broker';

export default function App() {
  const [user, setUser] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.get('/me').then(setUser).catch((e) => setErr(e.message)); }, []);
  if (err) return <div className="center"><p>{err}</p><p className="muted">Ilovani Telegram ichidan oching.</p></div>;
  if (!user) return <div className="center muted">Yuklanmoqda…</div>;
  if (!user.role) return <Onboarding user={user} onDone={setUser} />;
  return <Main user={user} />;
}

function Onboarding({ user, onDone }) {
  const [role, setRole] = useState(null);
  const [f, setF] = useState({ name: user.name || '', phone: '', inn: '', org: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    try { onDone(await api.post('/profile', { ...f, role })); } catch (e) { toast(e.message); }
  };
  if (!role) return (
    <div className="page">
      <h1>Rolingizni tanlang</h1>
      {Object.entries(ROLE).map(([k, [t, d]]) => (
        <button key={k} className="card role" onClick={() => setRole(k)}><b>{t}</b><span className="muted">{d}</span></button>
      ))}
    </div>
  );
  return (
    <div className="page">
      <h1>Tashkilot ma'lumotlari</h1>
      <p className="muted">Ixtiyoriy — agar kompaniya orqali ishlasangiz, uni qo'shing. Keyinroq o'zgartirish mumkin.</p>
      <div className="card">
        <label>Ism<input value={f.name} onChange={set('name')} /></label>
        <label>Telefon<input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="+998" /></label>
        <label>INN (STIR)<input value={f.inn} onChange={set('inn')} inputMode="numeric" maxLength={9} placeholder="9 xonali INN" /></label>
        <label>Tashkilot nomi<input value={f.org} onChange={set('org')} /></label>
        <button className="btn" onClick={submit}>Sozlashni yakunlash</button>
        <button className="link" onClick={() => setRole(null)}>Orqaga</button>
      </div>
    </div>
  );
}

function Main({ user }) {
  const owner = isOwner(user);
  const tabs = owner ? [['loads', 'Yuklarim'], ['new', "E'lon"]] : [['loads', 'Yuklar'], ['mine', 'Reyslarim'], ['cars', 'Mashinam']];
  const [tab, setTab] = useState('loads');
  const [open, setOpen] = useState(null);
  return (
    <div className="page">
      <header><b>Yuk Logistika</b><span className="pill">{ROLE[user.role][0]}</span></header>
      {open ? <LoadDetail id={open} user={user} onBack={() => setOpen(null)} /> : <>
        {tab === 'loads' && <Loads user={user} onOpen={setOpen} />}
        {tab === 'mine' && <Loads user={user} mine onOpen={setOpen} />}
        {tab === 'new' && <NewLoad user={user} onDone={() => setTab('loads')} />}
        {tab === 'cars' && <Cars />}
      </>}
      <nav>{tabs.map(([k, t]) => <button key={k} className={tab === k && !open ? 'on' : ''} onClick={() => { setOpen(null); setTab(k); }}>{t}</button>)}</nav>
    </div>
  );
}

function LoadCard({ l, onOpen }) {
  return (
    <button className="card load" onClick={() => onOpen(l.id)}>
      <div className="row"><b>{l.from_city} → {l.to_city}</b><span className={`st ${l.status}`}>{STATUS[l.status]}</span></div>
      <div className="muted">{[l.weight && `${l.weight} t`, l.truck_type].filter(Boolean).join(' · ') || '—'}</div>
      <div className="row"><b>{money(l.price)}</b>{l.offers_count > 0 && <span className="muted">{l.offers_count} taklif</span>}</div>
    </button>
  );
}

function Loads({ user, mine, onOpen }) {
  const [list, setList] = useState(null);
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const load = useCallback(() => {
    const q = new URLSearchParams({ from, to, ...(mine ? { mine: 1 } : {}) });
    api.get('/loads?' + q).then(setList).catch((e) => toast(e.message));
  }, [from, to, mine]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  return (
    <>
      {user.role === 'driver' && !mine && (
        <div className="filters"><input placeholder="Qayerdan" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input placeholder="Qayerga" value={to} onChange={(e) => setTo(e.target.value)} /></div>)}
      {!list ? <p className="muted">Yuklanmoqda…</p> : list.length === 0 ? <p className="muted center">Hozircha yuk yo'q</p>
        : list.map((l) => <LoadCard key={l.id} l={l} onOpen={onOpen} />)}
    </>
  );
}

function NewLoad({ user, onDone }) {
  const [f, setF] = useState({ from_city: '', to_city: '', weight: '', truck_type: '', price: '', commission: '', description: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => { try { await api.post('/loads', f); onDone(); } catch (e) { toast(e.message); } };
  return (
    <div className="card">
      <h2>Yangi yuk</h2>
      <label>Qayerdan<input value={f.from_city} onChange={set('from_city')} /></label>
      <label>Qayerga<input value={f.to_city} onChange={set('to_city')} /></label>
      <label>Og'irlik (tonna)<input value={f.weight} onChange={set('weight')} inputMode="decimal" /></label>
      <label>Mashina turi<input value={f.truck_type} onChange={set('truck_type')} placeholder="Tent, Ref, Isuzu…" /></label>
      <label>Narx (so'm)<input value={f.price} onChange={set('price')} inputMode="numeric" /></label>
      {user.role === 'broker' && <label>Komissiya (so'm)<input value={f.commission} onChange={set('commission')} inputMode="numeric" /></label>}
      <label>Izoh<textarea value={f.description} onChange={set('description')} rows={3} /></label>
      <button className="btn" onClick={submit}>E'lon qilish</button>
    </div>
  );
}

function LoadDetail({ id, user, onBack }) {
  const [l, setL] = useState(null);
  const [price, setPrice] = useState(''); const [comment, setComment] = useState('');
  const load = useCallback(() => api.get('/loads/' + id).then(setL).catch((e) => toast(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  const act = (fn) => async () => { try { await fn(); await load(); } catch (e) { toast(e.message); } };
  if (!l) return <p className="muted">Yuklanmoqda…</p>;
  const owner = l.owner_id === user.id, mineDriver = l.driver_id === user.id;
  const my = !owner && l.offers[0];
  return (
    <div className="card">
      <button className="link" onClick={onBack}>← Orqaga</button>
      <h2>{l.from_city} → {l.to_city}</h2>
      <span className={`st ${l.status}`}>{STATUS[l.status]}</span>
      <p>{[l.weight && `${l.weight} t`, l.truck_type].filter(Boolean).join(' · ')}</p>
      <p><b>{money(l.price)}</b>{l.commission != null && <span className="muted"> · komissiya {money(l.commission)}</span>}</p>
      {l.description && <p>{l.description}</p>}
      <p className="muted">E'lon egasi: {l.owner_org || l.owner_name}{l.owner_phone && ` · ${l.owner_phone}`}</p>
      {l.driver_name && <p className="muted">Haydovchi: {l.driver_name}{l.driver_phone && ` · ${l.driver_phone}`}</p>}

      {owner && l.status === 'open' && <>
        <h3>Takliflar</h3>
        {l.offers.length === 0 && <p className="muted">Hali taklif yo'q</p>}
        {l.offers.map((o) => (
          <div key={o.id} className="offer"><div><b>{money(o.price)}</b><div className="muted">{o.driver_name} {o.driver_phone}</div>{o.comment && <div>{o.comment}</div>}</div>
            <button className="btn sm" onClick={act(() => api.post(`/offers/${o.id}/accept`))}>Qabul</button></div>))}
      </>}

      {!owner && user.role === 'driver' && l.status === 'open' && <>
        <h3>{my ? `Taklifingiz: ${money(my.price)} (${my.status})` : 'Taklif bering'}</h3>
        <label>Narx (so'm)<input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="numeric" /></label>
        <label>Izoh<input value={comment} onChange={(e) => setComment(e.target.value)} /></label>
        <button className="btn" onClick={act(async () => { await api.post(`/loads/${id}/offers`, { price, comment }); toast('Taklif yuborildi'); })}>Yuborish</button>
      </>}

      {mineDriver && NEXT[l.status] && <button className="btn" onClick={act(() => api.post(`/loads/${id}/status`, { status: NEXT[l.status][0] }))}>{NEXT[l.status][1]}</button>}
      {owner && ['open', 'assigned'].includes(l.status) && <button className="btn danger" onClick={act(() => api.post(`/loads/${id}/status`, { status: 'cancelled' }))}>Bekor qilish</button>}
    </div>
  );
}

function Cars() {
  const [list, setList] = useState([]);
  const [f, setF] = useState({ type: '', plate: '', capacity: '', tech_passport: '', insurance_until: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const load = () => api.get('/vehicles').then(setList);
  useEffect(() => { load(); }, []);
  const add = async () => { try { await api.post('/vehicles', f); setF({ type: '', plate: '', capacity: '', tech_passport: '', insurance_until: '' }); load(); } catch (e) { toast(e.message); } };
  return (
    <>
      {list.map((v) => (
        <div key={v.id} className="card"><div className="row"><b>{v.type} · {v.plate}</b>
          <button className="link" onClick={() => api.del('/vehicles/' + v.id).then(load)}>O'chirish</button></div>
          <div className="muted">{[v.capacity && `${v.capacity} t`, v.tech_passport && `Tex.pasport ${v.tech_passport}`, v.insurance_until && `Sug'urta ${v.insurance_until}`].filter(Boolean).join(' · ')}</div></div>))}
      <div className="card"><h2>Mashina qo'shish</h2>
        <label>Turi<input value={f.type} onChange={set('type')} /></label>
        <label>Davlat raqami<input value={f.plate} onChange={set('plate')} /></label>
        <label>Yuk sig'imi (t)<input value={f.capacity} onChange={set('capacity')} inputMode="decimal" /></label>
        <label>Texnik pasport<input value={f.tech_passport} onChange={set('tech_passport')} /></label>
        <label>Sug'urta muddati<input type="date" value={f.insurance_until} onChange={set('insurance_until')} /></label>
        <button className="btn" onClick={add}>Qo'shish</button></div>
    </>
  );
}
