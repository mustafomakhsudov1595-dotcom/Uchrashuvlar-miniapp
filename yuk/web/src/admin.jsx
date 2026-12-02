import { useRef, useState } from 'react';
import { api, notice, compressImage } from './api.js';
import { Back, Empty, Field, Select, Tabs, money, ago, useLoad, ROLES } from './ui.jsx';

const guard = async (fn) => { try { return await fn(); } catch (e) { notice(e.message); } };
const fmt = (n) => Number(n || 0).toLocaleString('ru');
const who = (u) => [u.name, u.surname].filter(Boolean).join(' ') || 'Foydalanuvchi';
const copy = (text) => guard(async () => { await navigator.clipboard?.writeText(text); notice('Nusxalandi'); });

/* =============== Foydalanuvchi: to'lov ekrani =============== */
export function Pay({ id, back, go }) {
  const [info] = useLoad(() => api.get('/pay-info'), []);
  const [subs, reload] = useLoad(() => api.get('/subscriptions'), []);
  const [card4, setCard4] = useState('');
  const [receipt, setReceipt] = useState(null); // { url, name }
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const order = subs?.pending.find((s) => s.id === id);

  const pick = (e) => guard(async () => {
    const f = e.target.files?.[0]; if (!f) return;
    setReceipt({ url: await compressImage(f), name: f.name });
  });
  const submit = () => guard(async () => {
    setBusy(true);
    try { await api.post(`/subscriptions/${id}/paid`, { card4, receipt: receipt?.url }); await reload(); }
    finally { setBusy(false); }
  });

  if (!subs || !info) return <div className="pad"><Back onBack={back} title="To'lov" /><p className="muted">Yuklanmoqda…</p></div>;
  if (!order) return <div className="pad"><Back onBack={back} title="To'lov" /><Empty title="Buyurtma topilmadi" text="U tasdiqlangan yoki bekor qilingan bo'lishi mumkin." /></div>;

  return (
    <div className="pad"><Back onBack={back} title={`Buyurtma #${order.id}`} />
      <div className="card"><b>{order.title}</b>
        <div className="price"><b>{money(order.amount)}</b></div></div>

      {order.pay_state === 'submitted' ? (
        <div className="card center-t"><div className="ico big">⏳</div><h3>Tasdiqlanish kutilmoqda</h3>
          <p className="muted">To'lovingiz administratorga yuborildi. Tasdiqlangach obuna avtomatik yoqiladi va sizga Telegramdan xabar keladi.</p>
          <button className="btn ghost" onClick={back}>Yopish</button></div>
      ) : !info.ready ? (
        <div className="card"><b>To'lov usuli hali sozlanmagan</b><p className="muted">Iltimos, keyinroq urinib ko'ring yoki Menyu → Yordam orqali administratorga yozing.</p></div>
      ) : (
        <>
          {order.pay_state === 'rejected' && <div className="card warn"><b>❌ To'lov tasdiqlanmadi</b><p>{order.reject_reason}</p><p className="muted">Ma'lumotlarni tekshirib, qayta yuboring.</p></div>}
          <div className="card cardbox">
            <small>1. Quyidagi kartaga <b>{fmt(order.amount)} so'm</b> o'tkazing</small>
            <div className="cardnum" onClick={() => copy(info.card_number.replace(/\s/g, ''))}>{info.card_number}</div>
            <div className="row"><div className="grow"><div>{info.card_holder}</div><div className="muted">{info.card_bank}</div></div>
              <button className="btn auto sm" onClick={() => copy(info.card_number.replace(/\s/g, ''))}>Nusxalash</button></div>
            {info.note && <p className="muted">{info.note}</p>}
          </div>
          <div className="card">
            <small className="muted">2. To'lovni tasdiqlang</small>
            <Field label="Chek rasmi (skrinshot)" hint="Bank ilovasidagi chek skrinshoti: to'lovni tezroq tasdiqlash uchun.">
              <input ref={fileRef} type="file" accept="image/*" onChange={pick} /></Field>
            {receipt && <img className="receipt" src={receipt.url} alt="Chek" />}
            <Field label="Karta raqamingizning oxirgi 4 ta raqami" hint="Chek yuklamasangiz, bu majburiy.">
              <input value={card4} onChange={(e) => setCard4(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" placeholder="1234" /></Field>
            <button className="btn" disabled={busy || (!receipt && card4.length !== 4)} onClick={submit}>{busy ? 'Yuborilmoqda…' : "✅ To'lov qildim"}</button>
          </div>
        </>
      )}
      {order.pay_state !== 'submitted' && <button className="link wide" onClick={() => guard(async () => { await api.post(`/subscriptions/${id}/cancel`); back(); })}>Buyurtmani bekor qilish</button>}
    </div>
  );
}

/* =============== Admin panel =============== */
export function Admin({ back }) {
  const [tab, setTab] = useState('stats');
  const [stats] = useLoad(() => api.get('/admin/stats'), []);
  const queue = stats?.subs.queue || 0;
  return (
    <div className="pad"><Back onBack={back} title="Admin panel" />
      <Tabs wrap value={tab} onChange={setTab} items={[['stats', '📊 Statistika'], ['pay', `💳 To'lovlar${queue ? ` (${queue})` : ''}`], ['users', '👤 Odamlar'], ['lst', "📦 E'lonlar"], ['log', '📋 Jurnal'], ['set', '⚙ Karta']]} />
      {tab === 'stats' && <Stats s={stats} />}
      {tab === 'pay' && <Payments />}
      {tab === 'users' && <Users />}
      {tab === 'lst' && <AdminListings />}
      {tab === 'log' && <GroupLog />}
      {tab === 'set' && <CardSettings />}
    </div>
  );
}

const Kpi = ({ label, value, sub }) => <div className="kpi"><small>{label}</small><b>{value}</b>{sub && <em>{sub}</em>}</div>;
function Bars({ data, keys, labels }) {
  const max = Math.max(1, ...data.map((d) => keys.reduce((a, k) => a + d[k], 0)));
  return <div className="chart sm">{data.map((d) => { const total = keys.reduce((a, k) => a + d[k], 0);
    return <div key={d.day}><em>{total}</em><i style={{ height: 6 + (total / max) * 60 }} /><span>{d.day.slice(8)}</span></div>; })}</div>;
}

function Stats({ s }) {
  const exp = (kind) => guard(async () => { const r = await api.post('/admin/export', { kind }); notice(`${r.file} Telegramga yuborildi`); });
  if (!s) return <p className="muted">Yuklanmoqda…</p>;
  const { users: u, listings: l, subs, groups } = s;
  return (
    <>
      <h4 className="sec">Foydalanuvchilar</h4>
      <div className="kpis"><Kpi label="Jami" value={fmt(u.total)} sub={`+${u.new7} (7 kun) · +${u.new30} (30 kun)`} /><Kpi label="Ro'yxatdan o'tgan" value={fmt(u.onboarded)} sub={`${u.with_phone} telefon bilan`} />
        <Kpi label="Telegramdan" value={fmt(u.telegram)} /><Kpi label="Bloklangan" value={fmt(u.blocked)} /></div>
      <div className="card"><b>Rollar</b>{u.by_role.map((r) => <div key={r.role} className="row"><span className="grow">{ROLES[r.role]?.[0] || r.role}</span><b>{fmt(r.n)}</b></div>)}</div>
      <div className="card"><b>Ro'yxatdan o'tganlar (14 kun)</b><Bars data={u.daily} keys={['n']} /></div>

      <h4 className="sec">E'lonlar</h4>
      <div className="kpis"><Kpi label="Jami" value={fmt(l.total)} sub={`${l.active} faol · bugun +${l.today}`} /><Kpi label="Yuk / Transport" value={`${fmt(l.cargo)} / ${fmt(l.transport)}`} />
        <Kpi label="Guruhlardan" value={fmt(l.from_groups)} sub={`ilovadan ${l.from_app}`} /><Kpi label="Xalqaro / Ichki" value={`${fmt(l.international)} / ${fmt(l.domestic)}`} />
        <Kpi label="Yo'nalishsiz" value={fmt(l.no_route)} /><Kpi label="O'rtacha masofa" value={`${fmt(l.avg_km)} km`} /></div>
      <div className="card"><b>E'lonlar (14 kun)</b><Bars data={l.daily.map((d) => ({ day: d.day, n: d.cargo + d.transport }))} keys={['n']} /></div>
      {l.top_routes.length > 0 && <div className="card"><b>Mashhur yo'nalishlar</b>{l.top_routes.map((r) => <div key={r.from_city + r.to_city} className="row"><span className="grow">{r.from_city} → {r.to_city}</span><b>{r.n}</b></div>)}</div>}

      <h4 className="sec">Obuna va daromad</h4>
      <div className="kpis"><Kpi label="Faol obunachilar" value={fmt(subs.active_users)} /><Kpi label="Daromad (jami)" value={`${fmt(subs.revenue_total)} so'm`} sub={`${subs.paid_orders} ta to'lov`} />
        <Kpi label="Daromad (30 kun)" value={`${fmt(subs.revenue_30)} so'm`} /><Kpi label="Tasdiq kutmoqda" value={fmt(subs.queue)} /></div>
      <div className="card"><div className="row"><span className="grow">Ulangan guruhlar</span><b>{groups.connected}</b></div><div className="row"><span className="grow">Guruhdan saqlangan e'lonlar</span><b>{fmt(groups.imported)}</b></div>
        <div className="row"><span className="grow">Xabarlar (chat)</span><b>{fmt(s.chats.messages)}</b></div></div>

      <h4 className="sec">Eksport (Telegramga CSV yuboriladi)</h4>
      <div className="two"><button className="btn ghost" onClick={() => exp('users')}>👤 Foydalanuvchilar</button><button className="btn ghost" onClick={() => exp('listings')}>📦 E'lonlar</button></div>
      <button className="btn ghost" onClick={() => exp('payments')}>💳 To'lovlar</button>
    </>
  );
}

function Payments() {
  const [state, setState] = useState('queue');
  const [list, reload] = useLoad(() => api.get(`/admin/payments?state=${state}`), [state]);
  return (
    <>
      <div className="scopes">{[['queue', 'Tasdiq kutmoqda'], ['open', 'Ochiq'], ['history', 'Tarix']].map(([k, t]) => <button key={k} className={state === k ? 'on' : ''} onClick={() => setState(k)}>{t}</button>)}</div>
      {list?.length === 0 && <Empty title="Bu yerda hech narsa yo'q" text={state === 'queue' ? "Yangi to'lov so'rovlari shu yerda paydo bo'ladi." : ''} />}
      {list?.map((p) => <PaymentCard key={p.id} p={p} state={state} reload={reload} />)}
    </>
  );
}

function PaymentCard({ p, state, reload }) {
  const [img, setImg] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const showReceipt = () => guard(async () => { const r = await api.get(`/admin/payments/${p.id}/receipt`); setImg(`data:${r.mime};base64,${r.data}`); });
  const label = p.status === 'active' ? '✅ Tasdiqlangan' : p.pay_state === 'rejected' ? '❌ Rad etilgan' : p.pay_state === 'submitted' ? '⏳ Kutmoqda' : 'Ochiq';
  return (
    <div className="card">
      <div className="row"><b className="grow">#{p.id} · {p.title}</b><span className="chip">{label}</span></div>
      <div className="price"><b>{fmt(p.amount)} so'm</b></div>
      <div>{who(p)} · {p.phone || 'telefon yo\'q'}</div>
      <div className="muted">{p.paid_at ? `To'lov yuborildi: ${ago(p.paid_at)}` : `Yaratildi: ${ago(p.created_at)}`}{p.payer_card4 && ` · karta ••••${p.payer_card4}`}</div>
      {p.reject_reason && <div className="muted">Sabab: {p.reject_reason}</div>}
      {p.has_receipt ? (img ? <img className="receipt" src={img} alt="Chek" /> : <button className="link" onClick={showReceipt}>🧾 Chekni ko'rish</button>) : <div className="muted">Chek yuklanmagan</div>}
      {(state === 'queue' || state === 'open') && (rejecting
        ? <><Field label="Rad etish sababi"><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Masalan: summa mos kelmadi" /></Field>
            <div className="two"><button className="btn danger" onClick={() => guard(async () => { await api.post(`/admin/payments/${p.id}/reject`, { reason }); reload(); })}>Rad etish</button>
              <button className="btn ghost" onClick={() => setRejecting(false)}>Bekor</button></div></>
        : <div className="two"><button className="btn" onClick={() => guard(async () => { await api.post(`/admin/payments/${p.id}/approve`); notice('Obuna faollashtirildi'); reload(); })}>✅ Tasdiqlash</button>
            <button className="btn ghost" onClick={() => setRejecting(true)}>❌ Rad etish</button></div>)}
    </div>
  );
}

function Users() {
  const [q, setQ] = useState(''); const [role, setRole] = useState('');
  const [offset, setOffset] = useState(0);
  const [data, reload] = useLoad(() => api.get(`/admin/users?${new URLSearchParams({ q, role, offset })}`), [q, role, offset]);
  const [open, setOpen] = useState(null);
  const [daysTxt, setDaysTxt] = useState('30');
  return (
    <>
      <div className="card searchbox"><input value={q} onChange={(e) => { setOffset(0); setQ(e.target.value); }} placeholder="Ism, telefon, email, tashkilot yoki ID" /><button aria-label="Izlash">⌕</button></div>
      <Select value={role} onChange={(v) => { setOffset(0); setRole(v); }} options={Object.entries(ROLES).map(([k, [t]]) => [k, t])} placeholder="Barcha rollar" />
      <p className="muted">{data ? `${fmt(data.total)} ta foydalanuvchi` : '…'}</p>
      {data?.items.map((u) => (
        <div key={u.id} className="card">
          <button className="plain" onClick={() => setOpen(open === u.id ? null : u.id)}>
            <div className="row"><b className="grow">{who(u)} <span className="muted">#{u.id}</span></b>{!!u.is_admin && <span className="chip on">admin</span>}{!!u.blocked && <span className="chip">bloklangan</span>}</div>
            <div className="muted">{[ROLES[u.role]?.[0] || "ro'yxatdan o'tmagan", u.phone, u.email].filter(Boolean).join(' · ')}</div>
            <div className="muted">{u.listings} ta e'lon · {u.sub_until && new Date(u.sub_until) > new Date() ? `obuna ${new Date(u.sub_until).toLocaleDateString('ru')} gacha` : 'obunasiz'} · {ago(u.created_at)}{!u.tg && ' · Telegramsiz'}</div>
          </button>
          {open === u.id && <div className="actions">
            {(u.org || u.inn) && <div className="muted">{u.org} {u.inn && `· INN ${u.inn}`}</div>}
            <div className="row"><input value={daysTxt} onChange={(e) => setDaysTxt(e.target.value)} inputMode="numeric" style={{ width: 80 }} /><button className="link" onClick={() => guard(async () => { await api.post(`/admin/users/${u.id}/grant`, { days: Number(daysTxt) }); notice('Obuna berildi'); reload(); })}>🎁 kun obuna berish</button></div>
            <div className="row"><button className="link" onClick={() => guard(async () => { await api.post(`/admin/users/${u.id}/block`, { on: !u.blocked }); reload(); })}>{u.blocked ? 'Blokdan chiqarish' : '🚫 Bloklash'}</button>
              <button className="link" onClick={() => guard(async () => { await api.post(`/admin/users/${u.id}/admin`, { on: !u.is_admin }); reload(); })}>{u.is_admin ? 'Adminlikni olish' : '🛠 Admin qilish'}</button></div>
          </div>}
        </div>))}
      <div className="row">{offset > 0 && <button className="link" onClick={() => setOffset(Math.max(0, offset - 30))}>← Oldingi</button>}<span className="grow" />
        {data && offset + 30 < data.total && <button className="link" onClick={() => setOffset(offset + 30)}>Keyingi →</button>}</div>
    </>
  );
}

function AdminListings() {
  const [q, setQ] = useState(''); const [source, setSource] = useState('');
  const [offset, setOffset] = useState(0);
  const [data, reload] = useLoad(() => api.get(`/admin/listings?${new URLSearchParams({ q, source, offset })}`), [q, source, offset]);
  return (
    <>
      <div className="card searchbox"><input value={q} onChange={(e) => { setOffset(0); setQ(e.target.value); }} placeholder="Shahar, matn yoki muallif" /><button aria-label="Izlash">⌕</button></div>
      <Select value={source} onChange={(v) => { setOffset(0); setSource(v); }} options={[['group', 'Guruhlardan'], ['app', 'Ilovadan']]} placeholder="Barcha manbalar" />
      <p className="muted">{data ? `${fmt(data.total)} ta e'lon` : '…'}</p>
      {data?.items.map((l) => (
        <div key={l.id} className="card">
          <div className="row"><b className="grow">#{l.id} · {l.kind === 'cargo' ? '📦' : l.is_trailer ? '🚛' : '🚚'} {l.from_city === '—' ? 'Yo\'nalishsiz' : `${l.from_city} → ${l.to_city}`}</b>{l.status === 'closed' && <span className="chip">yopiq</span>}</div>
          <div className="muted">{[l.weight && `${l.weight} t`, l.truck_type, l.distance_km && `${fmt(l.distance_km)} km`].filter(Boolean).join(' · ')}</div>
          <div className="muted">{l.source === 'group' ? `👥 ${l.source_title || 'guruh'} · ${l.author || ''}` : `Ilova · ${l.owner_name || ''}`} · {ago(l.created_at)}{l.contact && ` · ${l.contact}`}</div>
          {l.description && <div className="clip2">{l.description}</div>}
          <button className="link" onClick={() => guard(async () => { await api.del(`/admin/listings/${l.id}`); reload(); })}>🗑 O'chirish</button>
        </div>))}
      <div className="row">{offset > 0 && <button className="link" onClick={() => setOffset(Math.max(0, offset - 30))}>← Oldingi</button>}<span className="grow" />
        {data && offset + 30 < data.total && <button className="link" onClick={() => setOffset(offset + 30)}>Keyingi →</button>}</div>
    </>
  );
}

function CardSettings() {
  const [s, , , setS] = useLoad(() => api.get('/admin/settings'), []);
  if (!s) return <p className="muted">Yuklanmoqda…</p>;
  const set = (k) => (e) => setS({ ...s, [k]: e.target.value });
  return (
    <div className="card"><h3>To'lov kartasi</h3>
      <p className="muted">Obuna sotib olayotganlar shu kartaga pul o'tkazadi. Karta ma'lumotlari faqat shu yerda saqlanadi (kodda emas).</p>
      <Field label="Karta raqami"><input value={s.card_number || ''} onChange={set('card_number')} inputMode="numeric" placeholder="8600 0000 0000 0000" /></Field>
      <Field label="Karta egasi"><input value={s.card_holder || ''} onChange={set('card_holder')} placeholder="ISM FAMILIYA" /></Field>
      <Field label="Bank"><input value={s.card_bank || ''} onChange={set('card_bank')} placeholder="Uzcard / Humo / bank nomi" /></Field>
      <Field label="Izoh (to'lovchiga ko'rsatiladi)"><input value={s.pay_note || ''} onChange={set('pay_note')} placeholder="Masalan: izohga telefon raqamingizni yozing" /></Field>
      <button className="btn" onClick={() => guard(async () => { setS(await api.put('/admin/settings', s)); notice('Saqlandi'); })}>Saqlash</button>
    </div>
  );
}

/* ---- Guruh jurnali: bot guruh xabarlari bilan nima qildi ---- */
const REASON = (r) => (r.startsWith('saved-manual') ? ['✅ Qo\'lda saqlandi', 'ok'] : r.startsWith('saved') ? [`✅ Saqlandi${/rule\+ai/.test(r) ? ' (qoida+AI)' : /-ai/.test(r) ? ' (AI)' : ''}${/-x(\d+)/.test(r) ? ` · ${r.match(/-x(\d+)/)[1]} ta` : ''}`, 'ok']
  : r === 'duplicate' ? ['♻️ Takror (allaqachon bor)', ''] : r === 'not-listing' ? ["Yuk e'loni emas", ''] : r === 'ai-rejected' ? ["AI e'lon deb topmadi", 'warn'] : r === 'ai-limit' ? ['AI limiti tugagan', 'warn']
  : r === 'no-hashtag' ? ["# belgisi yo'q", ''] : [r, '']);
function GroupLog() {
  const [filter, setFilter] = useState('skipped');
  const [data, reload] = useLoad(() => api.get(`/admin/ingest-log?filter=${filter}`), [filter]);
  return (
    <>
      <p className="muted">Bot faqat e'longa o'xshagan xabarlarni yozib boradi (oddiy suhbat yozilmaydi), so'nggi 300 tasi saqlanadi.</p>
      <div className="scopes">{[['skipped', "O'tkazilgan"], ['saved', 'Saqlangan'], ['all', 'Hammasi']].map(([k, t]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{t}</button>)}</div>
      {data?.stats?.length > 0 && <div className="chips">{data.stats.map((x) => <span key={x.reason} className="chip">{REASON(x.reason)[0]}: {x.n}</span>)}</div>}
      {data?.items.length === 0 && <Empty title="Jurnal bo'sh" text="Guruhga yuk xabari tushganda shu yerda ko'rinadi." />}
      {data?.items.map((l) => {
        const [label, tone] = REASON(l.reason);
        return (
          <div key={l.id} className="card">
            <div className="row"><b className="grow clip">{l.title || 'Guruh'}</b><span className={`chip ${tone === 'ok' ? 'full' : ''}`}>{label}</span></div>
            <div className="muted">{[l.author, l.username && `@${l.username}`, ago(l.at)].filter(Boolean).join(' · ')}</div>
            <div className="logtext">{l.text}</div>
            {!l.saved && l.reason !== 'duplicate' && <button className="link" onClick={() => guard(async () => { const r = await api.post(`/admin/ingest-log/${l.id}/import`); notice(r.saved ? "E'lon saqlandi" : "Saqlanmadi"); reload(); })}>➕ E'lon sifatida saqlash</button>}
          </div>);
      })}
    </>
  );
}
