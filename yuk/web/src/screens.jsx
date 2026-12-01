import { useEffect, useRef, useState } from 'react';
import { api, notice } from './api.js';
import { Back, Brand, COUNTRIES, DOW, Empty, Field, PAYMENT, ROLES, Select, Tabs, TRUCKS, SIDES, ago, money, useLoad } from './ui.jsx';

const guard = async (fn) => { try { return await fn(); } catch (e) { notice(e.message); } };

export default function Shell({ user, setUser, onLogout }) {
  const [tab, setTab] = useState('home');
  const [view, setView] = useState(null); // { name, ...props } — ichki sahifa
  const [kind, setKind] = useState('cargo');
  const go = (name, props = {}) => setView({ name, ...props });
  const back = () => setView(null);
  const canCargo = user.role !== 'carrier', canTransport = user.role !== 'shipper';
  const defaultKind = canCargo ? 'cargo' : 'transport';
  const nav = (t) => { setView(null); setTab(t); };

  let body;
  if (view && view.name !== 'pick') {
    const P = { user, go, back };
    body = {
      detail: <Detail {...P} id={view.id} />,
      new: <NewListing {...P} kind={view.kind || defaultKind} done={() => { back(); nav('mine'); }} />,
      chats: <Chats {...P} />, chat: <Chat {...P} userId={view.userId} listingId={view.listingId} />,
      favorites: <Favorites {...P} />, filters: <Filters {...P} onApply={(k, f) => { setKind(k); setView(null); setTab('search'); sessionStorage.setItem('yuk_filter', JSON.stringify(f)); }} />,
      subs: <Subs {...P} />, vehicles: <Vehicles {...P} />, settings: <Settings {...P} setUser={setUser} onLogout={onLogout} />,
    }[view.name];
  } else if (tab === 'home') body = <Home user={user} go={go} goSearch={(k) => { setKind(k); setTab('search'); }} />;
  else if (tab === 'search') body = <Search kind={kind} setKind={setKind} go={go} />;
  else if (tab === 'mine') body = <Mine kind={kind} setKind={setKind} go={go} user={user} />;
  else body = <Menu user={user} go={go} />;

  return (
    <div className="shell">
      <div className="content">{body}</div>
      <nav className="bar">
        <button className={!view && tab === 'home' ? 'on' : ''} onClick={() => nav('home')}><i>⌂</i>Asosiy</button>
        <button className={!view && tab === 'search' ? 'on' : ''} onClick={() => nav('search')}><i>⌕</i>Izlash</button>
        <button className="plus" onClick={() => (canCargo && canTransport ? go('pick') : go('new', { kind: defaultKind }))} aria-label="E'lon qo'shish">＋</button>
        <button className={!view && tab === 'mine' ? 'on' : ''} onClick={() => nav('mine')}><i>📣</i>E'lonlarim</button>
        <button className={!view && tab === 'menu' ? 'on' : ''} onClick={() => nav('menu')}><i>▦</i>Menyu</button>
      </nav>
      {view?.name === 'pick' && (
        <div className="sheet" onClick={back}><div className="card" onClick={(e) => e.stopPropagation()}>
          <h3>Nimani e'lon qilasiz?</h3>
          <button className="btn" onClick={() => go('new', { kind: 'cargo' })}>📦 Yuk</button>
          <button className="btn" onClick={() => go('new', { kind: 'transport' })}>🚚 Transport</button>
        </div></div>)}
    </div>
  );
}

/* ---------- Asosiy ---------- */
function Home({ user, go, goSearch }) {
  const [st] = useLoad(() => api.get('/stats'), []);
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Xayrli tun' : hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Hayirli kun' : 'Xayrli kech';
  const Chart = ({ k, title, icon }) => {
    const s = st?.[k]; if (!s) return null;
    const max = Math.max(1, ...s.days.map((d) => d.count));
    return (
      <div className="card">
        <div className="row"><span className="ico sm">{icon}</span><b className="grow">{title}</b>
          {s.trend != null && <span className={`trend ${s.trend >= 0 ? 'up' : 'down'}`}>{s.trend >= 0 ? '↗ +' : '↘ '}{s.trend}%</span>}</div>
        <div className="chart">{s.days.map((d) => (
          <div key={d.day}><em>{d.count}</em><i style={{ height: 8 + (d.count / max) * 70 }} /><span>{DOW[d.dow]}</span></div>))}</div>
      </div>);
  };
  return (
    <>
      <div className="hero"><button className="round ghost" onClick={() => go('settings')} aria-label="Sozlamalar">☰</button>
        <div className="grow"><small>{hello}</small><div className="name">{user.name || 'Foydalanuvchi'}</div></div>
        <button className="round ghost" onClick={() => go('chats')} aria-label="Xabarlar">🔔</button></div>
      <div className="sheetup">
        <div className="two"><button className="btn" onClick={() => goSearch('cargo')}>📦 Yuklar</button><button className="btn" onClick={() => goSearch('transport')}>🚚 Transport</button></div>
        <h2>Analitika</h2>
        {st && <div className="card two stat">
          <div><small className="muted">Yuklar</small><b>{st.cargo.total.toLocaleString('ru')}</b></div>
          <div><small className="muted">Transportlar</small><b>{st.transport.total.toLocaleString('ru')}</b></div></div>}
        <Chart k="cargo" title="Yuk e'lonlari" icon="📦" />
        <Chart k="transport" title="Transport e'lonlari" icon="🚚" />
      </div>
    </>
  );
}

/* ---------- E'lon kartasi ---------- */
function Card({ l, onOpen, onFav }) {
  return (
    <div className="card listing" onClick={() => onOpen(l.id)}>
      <div className="row"><span className="muted">🕒 {ago(l.created_at)}</span><span className="grow" />
        {l.payment && <span className={`chip ${l.payment}`}>🛡 {PAYMENT[l.payment]}</span>}
        {onFav && <button className="round sm" onClick={(e) => { e.stopPropagation(); onFav(l); }} aria-label="Saqlash">{l.favorite ? '🔖' : '🏷'}</button>}
        {l.status === 'closed' && <span className="chip">Yopilgan</span>}</div>
      <div className="route">
        <div><b>{l.from_city}</b><span>{l.from_country}</span></div><i>›</i>
        <div className="r"><b>{l.to_city}</b><span>{l.to_country}</span></div>
      </div>
      <hr /><div>{[l.title, l.weight && `${l.weight} t`, l.truck_type].filter(Boolean).join(' · ') || '—'}</div>
    </div>
  );
}

/* ---------- Izlash ---------- */
function Search({ kind, setKind, go }) {
  const saved = (() => { try { const f = JSON.parse(sessionStorage.getItem('yuk_filter') || 'null'); sessionStorage.removeItem('yuk_filter'); return f; } catch { return null; } })();
  const [q, setQ] = useState('');
  const [f, setF] = useState(saved || { from: '', to: '', truck_type: '' });
  const [showF, setShowF] = useState(false);
  const qs = () => new URLSearchParams({ kind, ...(q && { q }), ...(f.from && { from: f.from }), ...(f.to && { to: f.to }), ...(f.truck_type && { truck_type: f.truck_type }) });
  const [data, reload, err] = useLoad(() => api.get('/listings?' + qs()), [kind, f]);
  const fav = (l) => guard(async () => { await api.post(`/favorites/${l.id}`); reload(); });
  const saveFilter = () => guard(async () => {
    if (!f.from && !f.to && !f.truck_type) return notice("Avval filtrni belgilang (filtr tugmasi)");
    await api.post('/filters', { kind, ...f }); notice('Filtr saqlandi');
  });
  return (
    <div className="pad">
      <Tabs value={kind} onChange={setKind} items={[['cargo', '📦 Yuk'], ['transport', '🚚 Transport']]} />
      <form className="card searchbox" onSubmit={(e) => { e.preventDefault(); reload(); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Misol: Toshkentdan Samarqandga" /><button aria-label="Izlash">⌕</button></form>
      <div className="card row"><b className="grow">{data ? `${data.total} ta e'lon` : '…'}</b>
        <button className="round soft" onClick={saveFilter} aria-label="Filtrni saqlash">🔔</button>
        <button className="round dark" onClick={() => setShowF(!showF)} aria-label="Filtr">⏷</button></div>
      {showF && <div className="card">
        <Field label="Qayerdan"><input value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
        <Field label="Qayerga"><input value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        <Field label="Transport turi"><Select value={f.truck_type} onChange={(v) => setF({ ...f, truck_type: v })} options={TRUCKS} placeholder="Barchasi" /></Field>
        <button className="link" onClick={() => setF({ from: '', to: '', truck_type: '' })}>Tozalash</button></div>}
      {err && <p className="muted">{err}</p>}
      {data?.items.length === 0 && <Empty title="E'lon topilmadi" text="Boshqa so'rov bilan urinib ko'ring." />}
      {data?.items.map((l) => <Card key={l.id} l={l} onOpen={(id) => go('detail', { id })} onFav={fav} />)}
    </div>
  );
}

/* ---------- E'lon sahifasi ---------- */
function Detail({ id, user, go, back }) {
  const [l, reload] = useLoad(() => api.get('/listings/' + id), [id]);
  if (!l) return <div className="pad"><Back onBack={back} title="E'lon" /></div>;
  const own = l.owner_id === user.id;
  return (
    <div className="pad"><Back onBack={back} title={l.kind === 'cargo' ? "Yuk e'loni" : "Transport e'loni"} />
      <div className="card">
        <div className="route big"><div><b>{l.from_city}</b><span>{l.from_country}</span></div><i>›</i><div className="r"><b>{l.to_city}</b><span>{l.to_country}</span></div></div>
        <hr />
        <p>{[l.title, l.weight && `${l.weight} t`, l.truck_type].filter(Boolean).join(' · ')}</p>
        <p><b>{money(l.price)}</b> {l.payment && <span className={`chip ${l.payment}`}>🛡 {PAYMENT[l.payment]}</span>}</p>
        {l.description && <p>{l.description}</p>}
        <p className="muted">{l.owner_org || l.owner_name} · {ago(l.created_at)}</p>
      </div>
      {!own && (l.contact_locked
        ? <div className="card"><b>Aloqa ma'lumotlari yopiq</b><p className="muted">Telefon raqamni ko'rish uchun obuna bo'ling.</p>
            <button className="btn" onClick={() => go('subs')}>Obuna bo'lish</button></div>
        : <div className="card"><b>Aloqa</b><p>{l.owner_phone ? <a href={`tel:${l.owner_phone}`}>{l.owner_phone}</a> : "Telefon ko'rsatilmagan"}</p></div>)}
      {!own && <button className="btn" onClick={() => go('chat', { userId: l.owner_id, listingId: l.id })}>💬 Xabar yozish</button>}
      {own && l.status === 'active' && <button className="btn" onClick={() => guard(async () => { await api.post(`/listings/${id}/close`); reload(); })}>Yopish</button>}
      {own && <button className="btn danger" onClick={() => guard(async () => { await api.del('/listings/' + id); back(); })}>O'chirish</button>}
    </div>
  );
}

/* ---------- Yangi e'lon ---------- */
function NewListing({ kind, back, done }) {
  const [f, setF] = useState({ from_city: '', from_country: COUNTRIES[0], to_city: '', to_country: COUNTRIES[0], title: '', weight: '', truck_type: '', payment: 'full', price: '', description: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const cargo = kind === 'cargo';
  return (
    <div className="pad"><Back onBack={back} title={cargo ? "Yangi yuk e'loni" : "Yangi transport e'loni"} />
      <div className="card">
        <Field label="Qayerdan" required><input value={f.from_city} onChange={set('from_city')} /></Field>
        <Select value={f.from_country} onChange={(v) => setF({ ...f, from_country: v })} options={COUNTRIES} />
        <Field label="Qayerga" required><input value={f.to_city} onChange={set('to_city')} /></Field>
        <Select value={f.to_country} onChange={(v) => setF({ ...f, to_country: v })} options={COUNTRIES} />
        <Field label={cargo ? 'Yuk nomi' : 'Transport nomi'}><input value={f.title} onChange={set('title')} /></Field>
        <Field label={cargo ? "Og'irlik (tonna)" : "Yuk sig'imi (tonna)"}><input value={f.weight} onChange={set('weight')} inputMode="decimal" /></Field>
        <Field label="Transport turi"><Select value={f.truck_type} onChange={(v) => setF({ ...f, truck_type: v })} options={TRUCKS} placeholder="Tanlang" /></Field>
        <Field label="To'lov turi"><Select value={f.payment} onChange={(v) => setF({ ...f, payment: v })} options={Object.entries(PAYMENT)} /></Field>
        <Field label="Narx (so'm)"><input value={f.price} onChange={set('price')} inputMode="numeric" /></Field>
        <Field label="Izoh"><textarea rows={3} value={f.description} onChange={set('description')} /></Field>
        <button className="btn" onClick={() => guard(async () => { await api.post('/listings', { kind, ...f }); done(); })}>E'lon qilish</button>
      </div></div>
  );
}

/* ---------- E'lonlarim ---------- */
function Mine({ kind, setKind, go, user }) {
  const [data] = useLoad(() => api.get(`/listings?kind=${kind}&mine=1`), [kind]);
  const allowed = kind === 'cargo' ? user.role !== 'carrier' : user.role !== 'shipper';
  return (
    <div className="pad"><Tabs value={kind} onChange={setKind} items={[['cargo', '📦 Yuk'], ['transport', '🚚 Transport']]} />
      {data?.items.length === 0 && (kind === 'cargo'
        ? <Empty title="Sizda hali yuk e'lonlari yo'q." text="Takliflarni qabul qilish uchun birinchi yuk e'loningizni joylashtiring." action={allowed ? 'Yangi yuk qo\'shish' : null} onAction={() => go('new', { kind })} />
        : <Empty title="Sizda hali transport e'lonlari yo'q." text="Yuk takliflarini olish uchun transport e'lonini joylashtiring." action={allowed ? "Yangi transport qo'shish" : null} onAction={() => go('new', { kind })} />)}
      {data?.items.map((l) => <Card key={l.id} l={l} onOpen={(id) => go('detail', { id })} />)}
    </div>
  );
}

/* ---------- Menyu ---------- */
function Menu({ user, go }) {
  const [subs] = useLoad(() => api.get('/subscriptions'), []);
  const active = subs?.active?.[0];
  const days = active && Math.max(0, Math.ceil((new Date(active.ends_at) - Date.now()) / 86400000));
  const items = [['🚚', 'Transport', 'vehicles'], ['💬', 'Xabarlar', 'chats'], ['🔖', "Saralangan e'lonlarim", 'favorites'], ['⏷', 'Saqlangan filtr', 'filters'], ['💳', 'Obunalar', 'subs'], ['⚙', 'Sozlamalar', 'settings']];
  return (
    <div className="pad">
      <div className="card row">{subs && (active
        ? <><b className="grow">Obuna faol: {days} kun qoldi</b></>
        : <><b className="grow bad">Faol obuna yo'q</b><button className="btn auto sm" onClick={() => go('subs')}>Obuna bo'lish</button></>)}</div>
      {items.map(([ic, t, v]) => <button key={v} className="card row item" onClick={() => go(v)}><span className="ico sm">{ic}</span><b className="grow">{t}</b><span className="chev">›</span></button>)}
    </div>
  );
}

/* ---------- Obunalar ---------- */
function Subs({ back }) {
  const [tab, setTab] = useState('active');
  const [plans] = useLoad(() => api.get('/plans'), []);
  const [subs, reload] = useLoad(() => api.get('/subscriptions'), []);
  const buy = (p) => guard(async () => {
    const o = await api.post('/subscriptions', { plan_id: p.id });
    notice(`Buyurtma #${o.id} yaratildi: ${money(o.amount)}. To'lov tasdiqlangach obuna avtomatik faollashadi.`); reload();
  });
  return (
    <div className="pad"><Back onBack={back} title="Obunalar" />
      <Tabs value={tab} onChange={setTab} items={[['active', '📦 Faol'], ['expired', "🚚 Muddati o'tgan"]]} />
      {tab === 'active' && <>
        {subs?.active.map((s) => <div key={s.id} className="card"><b>{s.title}</b><p className="muted">{new Date(s.ends_at).toLocaleDateString('ru')} gacha faol</p></div>)}
        {subs?.pending.map((s) => <div key={s.id} className="card"><b>{s.title}</b> <span className="chip">To'lov kutilmoqda</span><p className="muted">Buyurtma #{s.id} · {money(s.amount)}</p></div>)}
        {plans?.map((p) => (
          <div key={p.id} className={`card plan ${p.best ? 'best' : ''}`}>
            <h3>{p.title} {p.best && <span className="pillx on">Eng tejamli</span>}</h3>
            <div className="price"><b>{money(p.price)}</b><small>Kuniga {Math.round(p.price / p.days / 100) / 10} ming so'm</small></div>
            <p className="muted">📅 {p.days} kun uchun</p><p className="muted">{p.desc}</p>
            <button className="btn" onClick={() => buy(p)}>Obuna bo'lish</button></div>))}
      </>}
      {tab === 'expired' && (subs?.expired.length
        ? subs.expired.map((s) => <div key={s.id} className="card"><b>{s.title}</b><p className="muted">{new Date(s.ends_at).toLocaleDateString('ru')} da tugagan</p></div>)
        : <Empty title="Muddati o'tgan obunalar yo'q" />)}
    </div>
  );
}

/* ---------- Xabarlar ---------- */
function Chats({ back, go }) {
  const [list] = useLoad(() => api.get('/chats'), []);
  return (
    <div className="pad"><Back onBack={back} title="Xabarlar" />
      {list?.length === 0 && <Empty title="Xabarlar yo'q" text="E'lon sahifasidan egasiga xabar yozing." />}
      {list?.map((c) => <button key={c.user_id} className="card row item" onClick={() => go('chat', { userId: c.user_id })}>
        <div className="grow"><b>{c.org || c.name || 'Foydalanuvchi'}</b><div className="muted clip">{c.body}</div></div>
        {c.unread > 0 && <span className="chip on">{c.unread}</span>}</button>)}
    </div>
  );
}
function Chat({ userId, listingId, back }) {
  const [data, reload] = useLoad(() => api.get('/chats/' + userId), [userId]);
  const [text, setText] = useState('');
  const end = useRef(null);
  useEffect(() => { const t = setInterval(reload, 5000); return () => clearInterval(t); }); // eslint-disable-line
  useEffect(() => { end.current?.scrollIntoView(); }, [data?.messages?.length]);
  const send = () => guard(async () => { if (!text.trim()) return; await api.post('/chats/' + userId, { body: text, listing_id: listingId }); setText(''); reload(); });
  return (
    <div className="pad chat"><Back onBack={back} title={data?.user?.org || data?.user?.name || 'Chat'} />
      <div className="msgs">{data?.messages.map((m) => <div key={m.id} className={`msg ${m.from_id === Number(userId) ? 'in' : 'out'}`}>{m.body}</div>)}<div ref={end} /></div>
      <form className="card searchbox" onSubmit={(e) => { e.preventDefault(); send(); }}><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Xabar yozing…" /><button>➤</button></form>
    </div>
  );
}

/* ---------- Saralangan / filtr / transport / sozlamalar ---------- */
function Favorites({ back, go }) {
  const [c, , , ] = useLoad(() => api.get('/listings?kind=cargo&favorites=1'), []);
  const [t] = useLoad(() => api.get('/listings?kind=transport&favorites=1'), []);
  const items = [...(c?.items || []), ...(t?.items || [])];
  return (
    <div className="pad"><Back onBack={back} title="Saralangan e'lonlarim" />
      {c && t && items.length === 0 && <Empty title="Saralangan e'lonlar yo'q" text="Izlash sahifasida 🏷 belgisini bosing." />}
      {items.map((l) => <Card key={l.id} l={l} onOpen={(id) => go('detail', { id })} />)}</div>
  );
}
function Filters({ back, onApply }) {
  const [list, reload] = useLoad(() => api.get('/filters'), []);
  return (
    <div className="pad"><Back onBack={back} title="Saqlangan filtr" />
      {list?.length === 0 && <Empty title="Saqlangan filtrlar yo'q" text="Izlash sahifasida filtr belgilab 🔔 tugmasini bosing." />}
      {list?.map((f) => <div key={f.id} className="card row"><button className="link grow left" onClick={() => onApply(f.kind, { from: f.from_city || '', to: f.to_city || '', truck_type: f.truck_type || '' })}>
        {f.kind === 'cargo' ? '📦' : '🚚'} {[f.from_city, f.to_city].filter(Boolean).join(' → ') || 'Barcha yo\'nalishlar'} {f.truck_type && `· ${f.truck_type}`}</button>
        <button className="link" onClick={() => guard(async () => { await api.del('/filters/' + f.id); reload(); })}>O'chirish</button></div>)}
    </div>
  );
}
function Vehicles({ back }) {
  const [list, reload] = useLoad(() => api.get('/vehicles'), []);
  const [f, setF] = useState({ brand: '', year: '', type: '', load_side: 'Orqa', plate: '' });
  const years = Array.from({ length: new Date().getFullYear() - 1989 }, (_, k) => String(new Date().getFullYear() - k));
  return (
    <div className="pad"><Back onBack={back} title="Transport" />
      {list?.map((v) => <div key={v.id} className="card row"><div className="grow"><b>{v.brand}</b><div className="muted">{[v.year, v.type, v.load_side && `${v.load_side} yuklash`, v.plate].filter(Boolean).join(' · ')}</div></div>
        <button className="link" onClick={() => guard(async () => { await api.del('/vehicles/' + v.id); reload(); })}>O'chirish</button></div>)}
      <div className="card"><h3>Transport qo'shish</h3>
        <Field label="Brend" required><input value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value })} /></Field>
        <Field label="Yil"><Select value={f.year} onChange={(v) => setF({ ...f, year: v })} options={years} placeholder="Yilni tanlang" /></Field>
        <Field label="Turi"><Select value={f.type} onChange={(v) => setF({ ...f, type: v })} options={TRUCKS} placeholder="Tanlang" /></Field>
        <Field label="Yuklash tomoni"><Select value={f.load_side} onChange={(v) => setF({ ...f, load_side: v })} options={SIDES} /></Field>
        <Field label="Davlat raqami"><input value={f.plate} onChange={(e) => setF({ ...f, plate: e.target.value })} /></Field>
        <button className="btn" onClick={() => guard(async () => { await api.post('/vehicles', f); setF({ ...f, brand: '', plate: '' }); reload(); })}>Qo'shish</button></div>
    </div>
  );
}
function Settings({ user, back, setUser, onLogout }) {
  const [f, setF] = useState({ name: user.name || '', phone: user.phone || '', inn: user.inn || '', org: user.org || '', lang: user.lang || 'uz' });
  const [pw, setPw] = useState({ current: '', password: '' });
  return (
    <div className="pad"><Back onBack={back} title="Sozlamalar" />
      <div className="card"><p className="muted">Rol: {ROLES[user.role]?.[0]}</p>
        <Field label="Ism"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Telefon"><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" /></Field>
        <Field label="INN (STIR)"><input value={f.inn} maxLength={9} onChange={(e) => setF({ ...f, inn: e.target.value })} inputMode="numeric" /></Field>
        <Field label="Tashkilot nomi"><input value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} /></Field>
        <Field label="Til" hint="Ilova hozircha faqat o'zbek tilida; til botda ham saqlanadi."><Select value={f.lang} onChange={(v) => setF({ ...f, lang: v })} options={[['uz', "O'zbekcha"], ['uz_cyr', 'Ўзбекча'], ['ru', 'Русский'], ['en', 'English'], ['fa', 'فارسی'], ['tr', 'Türkçe']]} /></Field>
        <button className="btn" onClick={() => guard(async () => { setUser(await api.put('/me', f)); notice("Ma'lumotlaringiz muvaffaqiyatli yangilandi."); })}>Saqlash</button></div>
      <div className="card"><h3>Parolni almashtirish</h3>
        {user.has_password && <Field label="Joriy parol"><input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>}
        <Field label="Yangi parol"><input type="password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} /></Field>
        <button className="btn" onClick={() => guard(async () => { await api.post('/me/password', pw); setPw({ current: '', password: '' }); notice('Parol muvaffaqiyatli almashtirildi!'); })}>Almashtirish</button></div>
      <button className="btn danger" onClick={onLogout}>Chiqish</button>
    </div>
  );
}
