import { useEffect, useRef, useState } from 'react';
import { api, notice } from './api.js';
import { Pay, Admin } from './admin.jsx';
import { Groups, Drawer, HelpSheet, Faq, Privacy, SettingsHub, Location, Profile, Account, Referral, Guide, Work } from './more.jsx';
import { Icon, Skeleton, Back, Brand, COUNTRIES, Lists, TRAILERS, trailerText, DOW, Empty, Field, PAYMENT, Select, Tabs, TRUCKS, SIDES, ago, money, useLoad, clock } from './ui.jsx';

const guard = async (fn) => { try { return await fn(); } catch (e) { notice(e.message); } };

export default function Shell({ user, setUser, onLogout }) {
  const qp = useState(() => new URLSearchParams(location.search))[0];
  const startGo = qp.get('go');
  useState(() => { // botdagi qidiruv havolasi: ?go=search&from=Buxoro&to=Eron&kind=cargo&truck=Tent
    if (startGo === 'search' && (qp.get('from') || qp.get('to') || qp.get('truck'))) {
      try { sessionStorage.setItem('yuk_filter', JSON.stringify({ from: qp.get('from') || '', to: qp.get('to') || '', truck_type: qp.get('truck') || '' })); } catch { /* ignore */ }
    }
    return 0;
  });
  const dKind = user.role === 'carrier' ? 'transport' : 'cargo';
  const [tab, setTab] = useState(startGo === 'search' ? 'search' : startGo === 'mine' ? 'mine' : 'home');
  const [stack, setStack] = useState(() => ({ new: [{ name: 'new', kind: dKind }], settings: [{ name: 'settings' }], faq: [{ name: 'faq' }], referral: [{ name: 'referral' }], subs: [{ name: 'subs' }], ...(Number(qp.get('id')) ? { listing: [{ name: 'detail', id: Number(qp.get('id')) }] } : {}), ...(user.is_admin ? { admin: [{ name: 'admin' }] } : {}) }[startGo] || [])); // ichki sahifalar tarixi
  const view = stack[stack.length - 1] || null;
  const [drawer, setDrawer] = useState(false);
  const [help, setHelp] = useState(false);
  const [kind, setKind] = useState(() => (startGo === 'search' && ['cargo', 'transport', 'trailer'].includes(qp.get('kind')) ? qp.get('kind') : user.role === 'shipper' ? 'transport' : 'cargo')); // Izlash: haydovchi yuk, yuk egasi transport qidiradi
  const [mineKind, setMineKind] = useState(dKind); // E'lonlarim: o'zi qo'ygan tur
  const go = (name, props = {}) => setStack((st) => [...(st[st.length - 1]?.name === 'pick' ? st.slice(0, -1) : st), { name, ...props }]);
  const back = () => setStack((st) => st.slice(0, -1));
  const canCargo = user.role !== 'carrier', canTransport = user.role !== 'shipper';
  const defaultKind = canCargo ? 'cargo' : 'transport';
  const nav = (t) => { setStack([]); setTab(t); };

  let body;
  if (view && view.name !== 'pick') {
    const P = { user, go, back };
    body = {
      detail: <Detail {...P} id={view.id} />,
      new: <NewListing {...P} kind={view.kind || defaultKind} done={() => { back(); nav('mine'); }} />,
      chats: <Chats {...P} />, chat: <Chat {...P} userId={view.userId} listingId={view.listingId} />,
      favorites: <Favorites {...P} />, filters: <Filters {...P} onApply={(k, f) => { setKind(k); setStack([]); setTab('search'); sessionStorage.setItem('yuk_filter', JSON.stringify(f)); }} />,
      subs: <Subs {...P} />, vehicles: <Vehicles {...P} />,
      settings: <SettingsHub {...P} setUser={setUser} />, profile: <Profile {...P} setUser={setUser} />, location: <Location {...P} setUser={setUser} />,
      account: <Account {...P} onLogout={onLogout} />, groups: <Groups {...P} />, pay: <Pay {...P} id={view.id} />, admin: <Admin {...P} />, referral: <Referral {...P} />, faq: <Faq {...P} />, privacy: <Privacy {...P} />, work: <Work {...P} />,
      adminlogin: <AdminLogin {...P} setUser={setUser} />,
      guide: <Guide {...P} onSearch={(k, truck) => { setKind(k); setStack([]); setTab('search'); sessionStorage.setItem('yuk_filter', JSON.stringify({ from: '', to: '', truck_type: truck })); }} />,
    }[view.name];
  } else if (tab === 'home') body = <Home user={user} go={go} onMenu={() => setDrawer(true)} goSearch={(k) => { setKind(k); setTab('search'); }} />;
  else if (tab === 'search') body = <Search kind={kind} setKind={setKind} go={go} />;
  else if (tab === 'mine') body = <Mine kind={mineKind} setKind={setMineKind} go={go} user={user} />;
  else body = <Menu user={user} go={go} />;

  return (
    <div className="shell">
      <Lists />
      <div className="content">{body}</div>
      <nav className="bar">
        <button className={!view && tab === 'home' ? 'on' : ''} onClick={() => nav('home')}><Icon name="home" />Asosiy</button>
        <button className={!view && tab === 'search' ? 'on' : ''} onClick={() => nav('search')}><Icon name="search" />Izlash</button>
        <button className="plus" onClick={() => (canCargo && canTransport ? go('pick') : go('new', { kind: defaultKind }))} aria-label="E'lon qo'shish"><Icon name="plus" size={30} /></button>
        <button className={!view && tab === 'mine' ? 'on' : ''} onClick={() => nav('mine')}><Icon name="megaphone" />E'lonlarim</button>
        <button className={!view && tab === 'menu' ? 'on' : ''} onClick={() => nav('menu')}><Icon name="grid" />Menyu</button>
      </nav>
      {drawer && <Drawer user={user} go={go} onClose={() => setDrawer(false)} onHelp={() => setHelp(true)} />}
      {help && <HelpSheet onClose={() => setHelp(false)} go={go} />}
      {view?.name === 'pick' && (
        <div className="sheet" onClick={back}><div className="card" onClick={(e) => e.stopPropagation()}>
          <h3>Nimani e'lon qilasiz?</h3>
          <button className="btn" onClick={() => go('new', { kind: 'cargo' })}>📦 Yuk</button>
          <button className="btn" onClick={() => go('new', { kind: 'transport' })}>🚚 Transport</button>
          <button className="btn" onClick={() => go('new', { kind: 'trailer' })}>🚛 Prisep</button>
        </div></div>)}
    </div>
  );
}

/* ---------- Asosiy ---------- */
function Home({ user, go, goSearch, onMenu }) {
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
      <div className="hero"><button className="round ghost" onClick={onMenu} aria-label="Menyu">☰</button>
        <div className="grow"><small>{hello}</small><div className="name">{user.name || 'Foydalanuvchi'}</div></div>
        <button className="round ghost" onClick={() => go('chats')} aria-label="Xabarlar">🔔</button></div>
      <div className="sheetup">
        <div className="two"><button className="btn" onClick={() => goSearch('cargo')}>📦 Yuklar</button><button className="btn" onClick={() => goSearch('transport')}>🚚 Transport</button></div>
        <button className="btn ghost" onClick={() => goSearch('trailer')}>🚛 Prisep</button>
        {user.role === 'dispatcher' && (
          <>
            <div className="row"><div className="grow"><h2>Boshqaruvdagi yuklarim</h2><p className="muted">Ilova ichida davom ettirishingiz mumkin bo'lgan yuklaringiz.</p></div>
              <button className="btn auto ghost sm" onClick={() => go('work')}>Ish maydonini ochish →</button></div>
            <div className="card empty"><div className="ico">💼</div><b>Faol dispetcherlik ishlari yo'q</b><p className="muted">Yukni boshqarishni boshlash uchun ish maydonini oching.</p></div>
          </>)}
        <h2>Analitika</h2>
        {st && <div className="card two stat">
          <div><small className="muted">Yuklar</small><b>{st.cargo.total.toLocaleString('ru')}</b></div>
          <div><small className="muted">Transportlar</small><b>{st.transport.total.toLocaleString('ru')}</b></div>
          {st.trailer && <div><small className="muted">Prisep</small><b>{st.trailer.total.toLocaleString('ru')}</b></div>}</div>}
        <Chart k="cargo" title="Yuk e'lonlari" icon="📦" />
        <Chart k="transport" title="Transport e'lonlari" icon="🚚" />
        <Chart k="trailer" title="Prisep e'lonlari" icon="🚛" />
      </div>
    </>
  );
}

/* ---------- E'lon kartasi ---------- */
function Card({ l, onOpen, onFav }) {
  return (
    <div className="card listing" onClick={() => onOpen(l.id)}>
      <div className="row"><span className="muted">🕒 {ago(l.posted_at || l.created_at)} · {clock(l.posted_at || l.created_at)}</span><span className="grow" />
        {l.payment && <span className={`chip ${l.payment}`}>🛡 {PAYMENT[l.payment]}</span>}
        {onFav && <button className="round sm" onClick={(e) => { e.stopPropagation(); onFav(l); }} aria-label="Saqlash">{l.favorite ? '🔖' : '🏷'}</button>}
        {l.status === 'closed' && <span className="chip">Yopilgan</span>}</div>
      {noRoute(l)
        ? <div className="noroute"><span className="chip">Yo'nalish aniqlanmadi</span><p>{(l.description || '').slice(0, 160)}</p></div>
        : <div className="route">
            <div><b>{l.from_city}</b><span>{l.from_country}</span></div><i>›</i>
            <div className="r"><b>{l.to_city}</b><span>{l.to_country}</span></div>
          </div>}
      <hr /><div>{kindOf(l) === 'trailer' && '🚛 '}{[l.title, l.weight && `${l.weight} t`, l.truck_type].filter(Boolean).join(' · ') || '—'}</div>
      {trailerText(l) && <div className="muted">🚛 {trailerText(l)}</div>}
      {l.distance_km != null && <div className="muted">📏 {km(l)}</div>}
      {l.source === 'group' && <div className="srcbadge">👥 {l.source_title || 'Guruh'}{l.author ? ` · ${l.author}` : ''}</div>}
    </div>
  );
}

/* ---------- Izlash ---------- */
function Search({ kind, setKind, go }) {
  const saved = (() => { try { const f = JSON.parse(sessionStorage.getItem('yuk_filter') || 'null'); sessionStorage.removeItem('yuk_filter'); return f; } catch { return null; } })();
  const [q, setQ] = useState('');
  const EMPTY = { from: '', to: '', fc: '', tc: '', truck_type: '' };
  const [f, setF] = useState({ ...EMPTY, ...(saved || {}) });
  const [scope, setScope] = useState('all'); // all | uz (O'zbekiston ichida) | intl (xalqaro)
  const [showF, setShowF] = useState(false);
  const qs = () => new URLSearchParams({ kind, ...(q && { q }), ...(f.from && { from: f.from }), ...(f.to && { to: f.to }), ...(f.truck_type && { truck_type: f.truck_type }), ...(scope !== 'all' && { scope }), ...(scope === 'intl' && f.fc && { fc: f.fc }), ...(scope === 'intl' && f.tc && { tc: f.tc }) });
  const [data, reload, err] = useLoad(() => api.get('/listings?' + qs()), [kind, f, scope]);
  const fav = (l) => guard(async () => { await api.post(`/favorites/${l.id}`); reload(); });
  const saveFilter = () => guard(async () => {
    if (!f.from && !f.to && !f.truck_type) return notice("Avval filtrni belgilang (filtr tugmasi)");
    await api.post('/filters', { kind, from: f.from, to: f.to, truck_type: f.truck_type }); notice('Filtr saqlandi');
  });
  return (
    <div className="pad">
      <div className="scopes big">{[['uz', "🇺🇿 O'zbekiston"], ['intl', '🌍 Xalqaro'], ['all', 'Hammasi']].map(([k, label]) => (
        <button key={k} className={scope === k ? 'on' : ''} onClick={() => setScope(k)}>{label}</button>))}</div>
      <form className="card searchbox" onSubmit={(e) => { e.preventDefault(); reload(); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Misol: Toshkentdan Samarqandga" /><button aria-label="Izlash">⌕</button></form>
      <div className="row bar2">
        <div className="kindpills">{KINDS.map(([k, label]) => (
          <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{label}</button>))}</div>
        <span className="grow" />
        <button className="round soft" onClick={saveFilter} aria-label="Filtrni saqlash">🔔</button>
        <button className="round dark" onClick={() => setShowF(!showF)} aria-label="Filtr">⏷</button></div>
      <p className="muted count">{data ? `${data.total} ta e'lon` : '…'}</p>
      {showF && <div className="card">
        <Field label="Qayerdan (shahar)"><input list="cities" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
        <Field label="Qayerga (shahar)"><input list="cities" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        {scope === 'intl' && <>
          <Field label="Qaysi davlatdan"><input list="countries" value={f.fc} onChange={(e) => setF({ ...f, fc: e.target.value })} placeholder="Masalan: Rossiya" /></Field>
          <Field label="Qaysi davlatga"><input list="countries" value={f.tc} onChange={(e) => setF({ ...f, tc: e.target.value })} placeholder="Masalan: Germaniya" /></Field></>}
        <Field label="Transport turi"><Select value={f.truck_type} onChange={(v) => setF({ ...f, truck_type: v })} options={TRUCKS} placeholder="Barchasi" /></Field>
        <button className="link" onClick={() => setF(EMPTY)}>Tozalash</button></div>}
      {err && <p className="muted">{err}</p>}
      {!data && !err && <Skeleton />}
      {data?.items.length === 0 && <Empty title="E'lon topilmadi" text="Boshqa so'rov bilan urinib ko'ring." />}
      {data?.items.map((l) => <Card key={l.id} l={l} onOpen={(id) => go('detail', { id })} onFav={fav} />)}
    </div>
  );
}

/* ---------- E'lon sahifasi ---------- */
const KINDS = [['cargo', '📦 Yuk'], ['transport', '🚚 Transport'], ['trailer', '🚛 Prisep']];
const kindOf = (l) => (l.kind === 'cargo' ? 'cargo' : l.is_trailer ? 'trailer' : 'transport');
const noRoute = (l) => l.from_city === '—' && l.to_city === '—';
const km = (l) => `${l.distance_src === 'estimate' ? '≈ ' : ''}${Number(l.distance_km).toLocaleString('ru')} km`;

function Contact({ value }) {
  if (!value) return <span className="muted">Aloqa ko'rsatilmagan</span>;
  const href = value.startsWith('@') ? `https://t.me/${value.slice(1)}` : `tel:${value}`;
  return <a href={href} target={value.startsWith('@') ? '_blank' : undefined} rel="noreferrer">{value}</a>;
}

function Detail({ id, user, go, back }) {
  const [l, reload] = useLoad(() => api.get('/listings/' + id), [id]);
  if (!l) return <div className="pad"><Back onBack={back} title="E'lon" /></div>;
  const own = l.owner_id === user.id;
  return (
    <div className="pad"><Back onBack={back} title={{ cargo: "Yuk e'loni", transport: "Transport e'loni", trailer: "Prisep e'loni" }[kindOf(l)]} />
      <div className="card">
        {noRoute(l)
          ? <div className="noroute"><span className="chip">Yo'nalish aniqlanmadi</span></div>
          : <div className="route big"><div><b>{l.from_city}</b><span>{l.from_country}</span></div><i>›</i><div className="r"><b>{l.to_city}</b><span>{l.to_country}</span></div></div>}
        <hr />
        <p>{[l.title, l.weight && `${l.weight} t`, l.truck_type].filter(Boolean).join(' · ')}</p>
        {trailerText(l) && <p>🚛 {trailerText(l)}</p>}
        {l.distance_km != null && <p>📏 Masofa: <b>{km(l)}</b></p>}
        <p><b>{money(l.price, l.currency)}</b> {l.payment && <span className={`chip ${l.payment}`}>🛡 {PAYMENT[l.payment]}</span>}</p>
        {l.description && <p>{l.description}</p>}
        <p className="muted">{l.source === 'group' ? `👥 ${l.source_title || 'Guruh'} · ${l.author || ''}` : (l.owner_org || l.owner_name)}</p>
        {l.source === 'group' && l.posted_at && <p className="muted">📅 Guruhga yozilgan: <b>{clock(l.posted_at)}</b> · {ago(l.posted_at)}</p>}
        <p className="muted">{l.source === 'group' ? '📥 Botga tushgan' : "📅 E'lon qilingan"}: <b>{clock(l.created_at)}</b> · {ago(l.created_at)}</p>
      </div>
      {!own && (l.contact_locked
        ? <div className="card"><b>Aloqa ma'lumotlari yopiq</b><p className="muted">Telefon raqam yoki @username ni ko'rish uchun obuna bo'ling.</p>
            <button className="btn" onClick={() => go('subs')}>Obuna bo'lish</button></div>
        : <div className="card"><b>Aloqa</b><p><Contact value={l.source === 'group' ? l.contact_text : l.owner_phone} /></p></div>)}
      {!own && l.source !== 'group' && <button className="btn" onClick={() => go('chat', { userId: l.owner_id, listingId: l.id })}>💬 Xabar yozish</button>}
      {!own && user.role === 'dispatcher' && l.kind === 'cargo' && (l.dispatcher_id === user.id
        ? <button className="btn ghost" onClick={() => guard(async () => { await api.post(`/listings/${id}/release`); reload(); })}>Boshqaruvdan qaytarish</button>
        : !l.dispatcher_id && <button className="btn ghost" onClick={() => guard(async () => { await api.post(`/listings/${id}/take`); reload(); notice('Yuk ish maydoningizga qo‘shildi'); })}>💼 Boshqaruvga olish</button>)}
      {own && l.status === 'active' && <button className="btn" onClick={() => guard(async () => { await api.post(`/listings/${id}/close`); reload(); })}>Yopish</button>}
      {own && <button className="btn danger" onClick={() => guard(async () => { await api.del('/listings/' + id); back(); })}>O'chirish</button>}
    </div>
  );
}

/* ---------- Yangi e'lon ---------- */
function NewListing({ kind, back, done }) {
  const [f, setF] = useState({ from_city: '', from_country: COUNTRIES[0], to_city: '', to_country: COUNTRIES[0], title: '', weight: '', truck_type: '', trailer_type: '', trailer_capacity: '', payment: 'full', currency: 'UZS', price: '', description: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const cargo = kind === 'cargo', trailer = kind === 'trailer';
  return (
    <div className="pad"><Back onBack={back} title={cargo ? "Yangi yuk e'loni" : trailer ? "Yangi prisep e'loni" : "Yangi transport e'loni"} />
      <div className="card">
        <p className="muted">Shahar va davlatni o'zingiz yozing: dunyoning istalgan joyiga e'lon berishingiz mumkin. Ro'yxatdagi takliflardan ham tanlash mumkin.</p>
        {trailer && <p className="muted">🚛 Prisep: yuk mashinasi o'zi borib prisepni yuk joyiga olib boradi. Prisep turgan joyni kiriting; borishi mumkin bo'lgan manzil ixtiyoriy.</p>}
        <Field label={trailer ? 'Prisep turgan joy (shahar)' : 'Qayerdan (shahar)'} required><input list="cities" value={f.from_city} onChange={set('from_city')} placeholder="Masalan: Toshkent" /></Field>
        <Field label="Qayerdan (davlat)"><input list="countries" value={f.from_country} onChange={set('from_country')} /></Field>
        <Field label={trailer ? 'Qayerga (ixtiyoriy)' : 'Qayerga (shahar)'} required={!trailer}><input list="cities" value={f.to_city} onChange={set('to_city')} placeholder="Masalan: Hamburg" /></Field>
        <Field label="Qayerga (davlat)"><input list="countries" value={f.to_country} onChange={set('to_country')} /></Field>
        <Field label={cargo ? 'Yuk nomi' : trailer ? 'Prisep nomi' : 'Transport nomi'}><input value={f.title} onChange={set('title')} /></Field>
        <Field label={cargo ? "Og'irlik (tonna)" : trailer ? "Prisep sig'imi (tonna)" : "Yuk sig'imi (tonna)"}><input value={f.weight} onChange={set('weight')} inputMode="decimal" /></Field>
        {!trailer && <Field label="Transport turi"><Select value={f.truck_type} onChange={(v) => setF({ ...f, truck_type: v })} options={TRUCKS} placeholder="Tanlang" /></Field>}
        <Field label={trailer ? 'Prisep turi' : cargo ? 'Kerakli tirkama (trailer)' : 'Tirkamangiz (trailer)'}><Select value={f.trailer_type} onChange={(v) => setF({ ...f, trailer_type: v })} options={TRAILERS} placeholder="Tanlang" /></Field>
        {f.trailer_type && f.trailer_type !== 'Tirkamasiz' && <Field label="Tirkama sig'imi (tonna)"><input value={f.trailer_capacity} onChange={set('trailer_capacity')} inputMode="decimal" /></Field>}
        <Field label="To'lov turi"><Select value={f.payment} onChange={(v) => setF({ ...f, payment: v })} options={Object.entries(PAYMENT)} /></Field>
        <Field label="Valyuta"><Select value={f.currency} onChange={(v) => setF({ ...f, currency: v })} options={[['UZS', "so'm"], ['USD', 'USD ($)'], ['RUB', 'RUB (₽)']]} /></Field>
        <Field label="Narx"><input value={f.price} onChange={set('price')} inputMode="numeric" /></Field>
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
    <div className="pad"><Tabs value={kind} onChange={setKind} items={KINDS} />
      {!data && <Skeleton n={2} />}
      {data?.items.length === 0 && (kind === 'trailer'
        ? <Empty title="Sizda hali prisep e'lonlari yo'q." text="Prisepingizni e'lon qiling: yuk egalari uni topadi." action={allowed ? "Yangi prisep qo'shish" : null} onAction={() => go('new', { kind })} />
        : kind === 'cargo'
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
  const items = [['🚚', 'Transport', 'vehicles'], ['💬', 'Xabarlar', 'chats'], ['👥', 'Guruhlar', 'groups'], ['🔖', "Saralangan e'lonlarim", 'favorites'], ['⏷', 'Saqlangan filtr', 'filters'], ['💳', 'Obunalar', 'subs'], ['⚙', 'Sozlamalar', 'settings'], ...(user.is_admin ? [['🛠', 'Admin panel', 'admin']] : [['🛠', 'Admin panel (parol bilan)', 'adminlogin']])];
  return (
    <div className="pad">
      <div className="card row">{subs?.free ? <b className="grow">🎁 Hozircha hamma narsa bepul</b> : subs && (active
        ? <><b className="grow">Obuna faol: {days} kun qoldi</b></>
        : <><b className="grow bad">Faol obuna yo'q</b><button className="btn auto sm" onClick={() => go('subs')}>Obuna bo'lish</button></>)}</div>
      {items.map(([ic, t, v]) => <button key={v} className="card row item" onClick={() => go(v)}><span className="ico sm">{ic}</span><b className="grow">{t}</b><span className="chev">›</span></button>)}
    </div>
  );
}

/* ---------- Admin panelga parol bilan kirish ---------- */
function AdminLogin({ back, go, setUser }) {
  const [pw, setPw] = useState('');
  return (
    <div className="pad"><Back onBack={back} title="Admin panel" />
      <div className="card">
        <p className="muted">Admin parolini kiriting. To'g'ri parol yozgan odam administrator bo'ladi.</p>
        <Field label="Parol"><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" /></Field>
        <button className="btn" onClick={() => guard(async () => { const u = await api.post('/admin-login', { password: pw }); setUser(u); back(); go('admin'); })}>Kirish</button>
      </div></div>
  );
}

/* ---------- Obunalar ---------- */
function Subs({ back, go }) {
  const [tab, setTab] = useState('active');
  const [plans] = useLoad(() => api.get('/plans'), []);
  const [subs, reload] = useLoad(() => api.get('/subscriptions'), []);
  const buy = (p) => guard(async () => {
    const o = await api.post('/subscriptions', { plan_id: p.id });
    go('pay', { id: o.id }); // karta ma'lumotlari va chek yuklash ekrani
  });
  const STATE = { created: "To'lov kutilmoqda", submitted: 'Tasdiqlanmoqda', rejected: 'Rad etilgan' };
  return (
    <div className="pad"><Back onBack={back} title="Obunalar" />
      <Tabs value={tab} onChange={setTab} items={[['active', '📦 Faol'], ['expired', "🚚 Muddati o'tgan"]]} />
      {tab === 'active' && <>
        {subs?.active.map((s) => <div key={s.id} className="card"><b>{s.title}</b><p className="muted">{new Date(s.ends_at).toLocaleDateString('ru')} gacha faol</p></div>)}
        {subs?.pending.map((s) => <button key={s.id} className="card row item" onClick={() => go('pay', { id: s.id })}><div className="grow"><b>{s.title}</b> <span className={`chip ${s.pay_state === 'rejected' ? '' : 'on'}`}>{STATE[s.pay_state] || s.pay_state}</span><p className="muted">Buyurtma #{s.id} · {money(s.amount)}</p></div><span className="chev">›</span></button>)}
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
  const [tr] = useLoad(() => api.get('/listings?kind=trailer&favorites=1'), []);
  const items = [...(c?.items || []), ...(t?.items || []), ...(tr?.items || [])];
  return (
    <div className="pad"><Back onBack={back} title="Saralangan e'lonlarim" />
      {c && t && tr && items.length === 0 && <Empty title="Saralangan e'lonlar yo'q" text="Izlash sahifasida 🏷 belgisini bosing." />}
      {items.map((l) => <Card key={l.id} l={l} onOpen={(id) => go('detail', { id })} />)}</div>
  );
}
function Filters({ back, onApply }) {
  const [list, reload] = useLoad(() => api.get('/filters'), []);
  return (
    <div className="pad"><Back onBack={back} title="Saqlangan filtr" />
      {list?.length === 0 && <Empty title="Saqlangan filtrlar yo'q" text="Izlash sahifasida filtr belgilab 🔔 tugmasini bosing." />}
      {list?.map((f) => <div key={f.id} className="card row"><button className="link grow left" onClick={() => onApply(f.kind, { from: f.from_city || '', to: f.to_city || '', truck_type: f.truck_type || '' })}>
        {f.kind === 'cargo' ? '📦' : f.kind === 'trailer' ? '🚛' : '🚚'} {[f.from_city, f.to_city].filter(Boolean).join(' → ') || 'Barcha yo\'nalishlar'} {f.truck_type && `· ${f.truck_type}`}</button>
        <button className="link" onClick={() => guard(async () => { await api.del('/filters/' + f.id); reload(); })}>O'chirish</button></div>)}
    </div>
  );
}
function Vehicles({ back }) {
  const [list, reload] = useLoad(() => api.get('/vehicles'), []);
  const [f, setF] = useState({ brand: '', year: '', type: '', load_side: 'Orqa', plate: '', trailer_type: '', trailer_capacity: '' });
  const years = Array.from({ length: new Date().getFullYear() - 1989 }, (_, k) => String(new Date().getFullYear() - k));
  return (
    <div className="pad"><Back onBack={back} title="Transport" />
      {list?.map((v) => <div key={v.id} className="card row"><div className="grow"><b>{v.brand}</b><div className="muted">{[v.year, v.type, v.load_side && `${v.load_side} yuklash`, v.plate].filter(Boolean).join(' · ')}</div>{trailerText(v) && <div className="muted">🚛 {trailerText(v)}</div>}</div>
        <button className="link" onClick={() => guard(async () => { await api.del('/vehicles/' + v.id); reload(); })}>O'chirish</button></div>)}
      <div className="card"><h3>Transport qo'shish</h3>
        <Field label="Brend" required><input value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value })} /></Field>
        <Field label="Yil"><Select value={f.year} onChange={(v) => setF({ ...f, year: v })} options={years} placeholder="Yilni tanlang" /></Field>
        <Field label="Turi"><Select value={f.type} onChange={(v) => setF({ ...f, type: v })} options={TRUCKS} placeholder="Tanlang" /></Field>
        <Field label="Yuklash tomoni"><Select value={f.load_side} onChange={(v) => setF({ ...f, load_side: v })} options={SIDES} /></Field>
        <Field label="Davlat raqami"><input value={f.plate} onChange={(e) => setF({ ...f, plate: e.target.value })} /></Field>
        <Field label="Tirkama (trailer)"><Select value={f.trailer_type} onChange={(v) => setF({ ...f, trailer_type: v })} options={TRAILERS} placeholder="Tanlang" /></Field>
        {f.trailer_type && f.trailer_type !== 'Tirkamasiz' && <Field label="Tirkama sig'imi (tonna)"><input value={f.trailer_capacity} onChange={(e) => setF({ ...f, trailer_capacity: e.target.value })} inputMode="decimal" /></Field>}
        <button className="btn" onClick={() => guard(async () => { await api.post('/vehicles', f); setF({ ...f, brand: '', plate: '', trailer_type: '', trailer_capacity: '' }); reload(); })}>Qo'shish</button></div>
    </div>
  );
}
