import { useState } from 'react';
import { api, notice, openLink } from './api.js';
import { Back, Empty, Field, ROLES, Select, VEHICLE_GUIDE, useLoad, LANGS, money } from './ui.jsx';

const guard = async (fn) => { try { return await fn(); } catch (e) { notice(e.message); } };
const initial = (u) => (u.name || u.phone || '?').trim().charAt(0).toUpperCase();
const fullName = (u) => [u.name, u.surname].filter(Boolean).join(' ') || 'Foydalanuvchi';

/* ---------- Yon menyu ---------- */
export function Drawer({ user, go, onClose, onHelp }) {
  const pick = (fn) => () => { onClose(); fn(); };
  const items = [
    ['⚙', 'Sozlamalar', () => go('settings')],
    ['🚚', 'Transport turlari', () => go('guide')],
    ['👥', 'Guruhlar', () => go('groups')],
    ['🎁', "Do'stlarni taklif qilish", () => go('referral')],
    ['❔', 'Yordam', onHelp],
    ['🛡', 'Maxfiylik', () => go('privacy')],
    ...(user.is_admin ? [['🛠', 'Admin panel', () => go('admin')]] : []),
  ];
  return (
    <div className="drawer-wrap" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="d-head">
          <span className="avatar">{initial(user)}</span>
          <div className="grow"><b>{fullName(user)} <button className="pen" onClick={pick(() => go('profile'))} aria-label="Profil">✎</button></b>
            <div className="d-sub">{[user.phone, `ID ${user.id}`].filter(Boolean).join(' · ')}</div></div>
          <button className="x" onClick={onClose} aria-label="Yopish">✕</button>
        </div>
        {items.map(([ic, t, fn]) => (
          <button key={t} className="d-item" onClick={pick(fn)}><i>{ic}</i><span className="grow">{t}</span>{t !== 'Yordam' && <em>›</em>}</button>))}
      </aside>
    </div>
  );
}

/* ---------- Yordam (pastdan chiqadigan oyna) ---------- */
export function HelpSheet({ onClose, go }) {
  const [sup] = useLoad(() => api.get('/support'), []);
  return (
    <div className="sheet" onClick={onClose}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <div className="row"><h3 className="grow">Yordam kerakmi?</h3><button className="link" onClick={onClose} aria-label="Yopish">✕</button></div>
        <p className="muted">Qo'llab-quvvatlash xizmati bilan bog'laning yoki yordam markazidan foydalaning</p>
        <button className="btn" disabled={!sup?.url} onClick={() => openLink(sup.url)}>✈ Telegram orqali yozish</button>
        {sup?.phone && <a className="btn ghost" href={`tel:${sup.phone}`}>📞 {sup.phone}</a>}
        <button className="btn ghost" onClick={() => { onClose(); go('faq'); }}>❔ Yordam markazi</button>
      </div>
    </div>
  );
}

const FAQ = [
  ["Qanday qilib yuk e'lon qilaman?", "Pastdagi ＋ tugmasini bosing, yo'nalish va yuk ma'lumotlarini kiriting. E'lon Izlash bo'limida hammaga ko'rinadi."],
  ["Nega telefon raqam ko'rinmayapti?", "Boshqa foydalanuvchilarning telefon raqamlari faqat faol obunachilarga ko'rinadi. Menyu → Obunalar bo'limidan obuna bo'ling."],
  ['Obunani qanday olaman?', "Menyu → Obunalar bo'limida tarifni tanlang. To'lov tasdiqlangach obuna faollashadi. Do'stlaringizni taklif qilib ham 3 kunlik obuna olishingiz mumkin."],
  ["Rolni qanday o'zgartiraman?", "Sozlamalar → Profil ma'lumotlari bo'limida boshqa rolni tanlab so'rov yuboring. Rol so'rovingiz ko'rib chiqilgandan keyin o'zgaradi."],
  ["Akkauntni qanday o'chiraman?", "Sozlamalar → Akkaunt sozlamalari bo'limidan o'chirish mumkin. Barcha e'lonlar va xabarlar o'chadi."],
];
export function Faq({ back }) {
  return (
    <div className="pad"><Back onBack={back} title="Yordam markazi" />
      {FAQ.map(([q, a]) => <details key={q} className="card"><summary><b>{q}</b></summary><p className="muted">{a}</p></details>)}
    </div>
  );
}

export function Privacy({ back }) {
  return (
    <div className="pad"><Back onBack={back} title="Maxfiylik" />
      <div className="card">
        <h3>Qanday ma'lumotlar saqlanadi</h3>
        <p className="muted">Ism, telefon raqam, email, tashkilot ma'lumotlari, e'lonlaringiz va xabarlaringiz. Parol faqat shifrlangan ko'rinishda saqlanadi.</p>
        <h3>Kimga ko'rinadi</h3>
        <p className="muted">Telefon raqamingiz faqat faol obunachilarga va siz bilan yozishgan foydalanuvchilarga ko'rinadi. Ma'lumotlar uchinchi shaxslarga sotilmaydi.</p>
        <h3>Ma'lumotlarni o'chirish</h3>
        <p className="muted">Sozlamalar → Akkaunt sozlamalari orqali akkauntingizni va barcha ma'lumotlaringizni o'chirishingiz mumkin.</p>
      </div></div>
  );
}

/* ---------- Sozlamalar ---------- */
function Row({ icon, title, sub, onClick }) {
  return <button className="card row item set" onClick={onClick}><span className="ico sm">{icon}</span>
    <div className="grow"><b>{title}</b>{sub && <div className="muted">{sub}</div>}</div><span className="chev">›</span></button>;
}

export function SettingsHub({ user, setUser, back, go }) {
  const [open, setOpen] = useState(false);
  const cur = LANGS.find(([k]) => k === (user.lang || 'uz')) || LANGS[0];
  const pickLang = (k) => guard(async () => { setUser(await api.put('/me', { lang: k })); setOpen(false); notice('Til saqlandi. Ilova hozircha faqat o‘zbek tilida, bot tanlangan tilda yozadi.'); });
  return (
    <div className="pad"><Back onBack={back} title="Sozlamalar" />
      <h4 className="sec">Tizim sozlamalari</h4>
      <Row icon={cur[2]} title="Til" sub={cur[0].split('_')[0].toUpperCase()} onClick={() => setOpen(!open)} />
      {open && <div className="card langs">{LANGS.map(([k, label, flag]) => (
        <button key={k} className={k === cur[0] ? 'on' : ''} onClick={() => pickLang(k)}><span>{flag}</span>{label}</button>))}</div>}
      <h4 className="sec">Telefon sozlamalari</h4>
      <Row icon="◎" title="Joylashuv" sub={user.location || 'Belgilanmagan'} onClick={() => go('location')} />
      <h4 className="sec">Akkaunt boshqaruvi</h4>
      <Row icon="👤" title="Profil ma'lumotlari" onClick={() => go('profile')} />
      <Row icon="📱" title="Akkaunt sozlamalari" onClick={() => go('account')} />
    </div>
  );
}

export function Location({ user, setUser, back }) {
  const [v, setV] = useState(user.location || '');
  return (
    <div className="pad"><Back onBack={back} title="Joylashuv" />
      <div className="card"><p className="muted">Shahringizni kiriting. Bu yaqin atrofdagi e'lonlarni topishga yordam beradi.</p>
        <Field label="Shahar"><input value={v} onChange={(e) => setV(e.target.value)} placeholder="Masalan: Toshkent" /></Field>
        <button className="btn" onClick={() => guard(async () => { setUser(await api.put('/me', { location: v })); notice('Joylashuv saqlandi'); back(); })}>Saqlash</button></div></div>
  );
}

export function Profile({ user, setUser, back }) {
  const [f, setF] = useState({ name: user.name || '', surname: user.surname || '', inn: user.inn || '', org: user.org || '' });
  const [pw, setPw] = useState({ current: '', password: '', confirm: '' });
  const [role, setRole] = useState(Object.keys(ROLES).find((r) => r !== user.role));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="pad"><Back onBack={back} title="Mening Profilim" />
      <div className="card"><h3>Mening Profilim</h3>
        <Field label="Ism" required><input value={f.name} onChange={set('name')} /></Field>
        <Field label="Familiya" required><input value={f.surname} onChange={set('surname')} /></Field>
        <Field label="INN (STIR)"><input value={f.inn} maxLength={9} inputMode="numeric" onChange={set('inn')} /></Field>
        <Field label="Tashkilot nomi"><input value={f.org} onChange={set('org')} /></Field>
        <button className="btn" onClick={() => guard(async () => {
          if (!f.name.trim() || !f.surname.trim()) throw new Error('Ism va familiyani kiriting');
          setUser(await api.put('/me', f)); notice("Ma'lumotlaringiz muvaffaqiyatli yangilandi.");
        })}>Saqlash</button></div>

      <div className="card"><h3>Akkaunt roli</h3>
        <p>Joriy rol <b>{ROLES[user.role]?.[0]}</b></p>
        {user.role_request && <p className="muted">So'rov yuborilgan: <b>{ROLES[user.role_request]?.[0]}</b>. Ko'rib chiqilmoqda.</p>}
        <Field label="Boshqa rolni so'rash"><Select value={role} onChange={setRole} options={Object.entries(ROLES).filter(([k]) => k !== user.role).map(([k, [t]]) => [k, t])} /></Field>
        <button className="btn" onClick={() => guard(async () => { await api.post('/me/role-request', { role }); setUser(await api.get('/me')); notice("So'rov yuborildi."); })}>➤ So'rov yuborish</button>
        <p className="muted">Rol faqat so'rovingizni ko'rib chiqqandan keyin o'zgaradi.</p></div>

      <div className="card"><h3>Parol o'zgartirish</h3>
        {user.has_password && <Field label="Joriy parol" required><input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" /></Field>}
        <Field label="Yangi parol" required><input type="password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} autoComplete="new-password" /></Field>
        <Field label="Yangi parolni tasdiqlang" required><input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" /></Field>
        <button className="btn" onClick={() => guard(async () => { await api.post('/me/password', pw); setPw({ current: '', password: '', confirm: '' }); notice("Parol muvaffaqiyatli almashtirildi!"); })}>Parol o'zgartirish</button></div>
    </div>
  );
}

export function Account({ back, onLogout }) {
  const [confirm, setConfirm] = useState(false);
  const [text, setText] = useState('');
  return (
    <div className="pad"><Back onBack={back} title="Akkaunt boshqaruvi" />
      <div className="card"><div className="titlerow"><span className="ico sm">↗</span><div><h3>Akkaunt boshqaruvi</h3>
        <p className="muted">Akkauntni o'chirish yoki ma'lumotlarni boshqarish.</p></div></div>
        {!confirm
          ? <button className="btn danger" onClick={() => setConfirm(true)}>🛡 Akkauntni o'chirish</button>
          : <>
            <p className="bad"><b>Diqqat:</b> akkaunt, e'lonlar, xabarlar va obuna ma'lumotlari butunlay o'chadi. Buni qaytarib bo'lmaydi.</p>
            <Field label="Tasdiqlash uchun O'CHIRISH deb yozing"><input value={text} onChange={(e) => setText(e.target.value)} /></Field>
            <button className="btn danger" disabled={text.trim().toUpperCase() !== "O'CHIRISH"} onClick={() => guard(async () => { await api.post('/me/delete', { confirm: 'DELETE' }); onLogout(); })}>Butunlay o'chirish</button>
            <button className="link wide" onClick={() => setConfirm(false)}>Bekor qilish</button></>}
      </div></div>
  );
}

/* ---------- Do'stlarni taklif qilish ---------- */
export function Referral({ back }) {
  const [r] = useLoad(() => api.get('/referral'), []);
  const share = () => guard(async () => {
    const text = `Yuk topish va yuborish uchun ilova. Mening kodim: ${r.code}`;
    if (r.link && navigator.share) { try { await navigator.share({ text, url: r.link }); return; } catch { /* bekor qilindi */ } }
    await navigator.clipboard?.writeText(r.link ? `${text}\n${r.link}` : r.code);
    notice('Havola nusxalandi');
  });
  return (
    <div className="pad"><Back onBack={back} title="Do'stlarni taklif qilish" />
      {r && <>
        <div className="card promo"><div className="row"><span className="ico sm">🎁</span>
          <div className="grow"><small>SIZNING KODINGIZ</small><div className="code">{r.code}</div></div>
          <button className="round" onClick={share} aria-label="Ulashish">⤴</button></div>
          <p>Havolani ulashing. Har {r.goal} ta do'stingiz ro'yxatdan o'tib, sozlashni tugatsa — sizga 3 kunlik obuna sovg'a qilamiz.</p></div>
        <div className="card"><div className="row"><b className="grow">Keyingi sovg'agacha</b><span className="big"><b>{r.progress}</b> / {r.goal}</span></div>
          <div className="meter"><i style={{ width: `${(r.progress / r.goal) * 100}%` }} /></div><hr />
          <div className="two stat center-t"><div><b>{r.invited}</b><small className="muted">Taklif qilingan</small></div><div><b>{r.confirmed}</b><small className="muted">Tasdiqlangan</small></div></div></div>
        <h2>Sovg'alar</h2>
        <div className="card row"><span className="ico sm">🎁</span><div><b>3 kunlik obuna</b><div className="muted">Do'stlaringizni taklif qiling va 3 kunlik obuna yutib oling.{r.rewards > 0 && ` Yutib olingan: ${r.rewards} ta.`}</div></div></div></>}
    </div>
  );
}

/* ---------- Transport turlari qo'llanmasi ---------- */
function TruckArt({ kind, dims }) {
  const box = kind === 'box' || kind === 'van';
  return (
    <svg viewBox="0 0 320 150" className="art" role="img" aria-label="Transport sxemasi">
      <line x1="40" y1="14" x2="215" y2="14" stroke="var(--accent)" markerStart="url(#a)" markerEnd="url(#a)" />
      <text x="128" y="10" textAnchor="middle" fontSize="11" fill="var(--accent)">{dims.len}</text>
      <rect x="40" y={box ? 28 : 78} width="175" height={box ? 62 : 14} rx="4" fill={box ? 'var(--soft)' : 'none'} stroke="var(--text)" strokeWidth="2" />
      {!box && [60, 100, 140].map((x) => <rect key={x} x={x} y="50" width="26" height="28" rx="3" fill="var(--soft)" stroke="var(--accent)" />)}
      <rect x="222" y={kind === 'van' ? 36 : 52} width="58" height={kind === 'van' ? 54 : 38} rx="8" fill="var(--card)" stroke="var(--text)" strokeWidth="2" />
      <rect x="40" y="92" width="240" height="8" rx="3" fill="var(--text)" opacity=".75" />
      {[85, 250].map((x) => <g key={x}><circle cx={x} cy="106" r="15" fill="var(--text)" /><circle cx={x} cy="106" r="6" fill="var(--card)" /></g>)}
      <text x="40" y="142" fontSize="12" fill="var(--text)">⚖ {dims.cap}</text>
      <text x="290" y="142" textAnchor="end" fontSize="11" fill="var(--muted)">{dims.h}</text>
    </svg>
  );
}
export function Guide({ back, onSearch }) {
  return (
    <div className="pad"><Back onBack={back} title="Transport turlari bo'yicha qo'llanma" />
      {VEHICLE_GUIDE.map((v) => (
        <div key={v.name} className="card guide">
          <TruckArt kind={v.kind} dims={v} />
          <h2>{v.name}</h2><p className="muted">{v.fits}</p><hr />
          <p><b>Mos yuklar:</b> {v.fits}</p>
          <p><b>Afzallik:</b> {v.pros}</p>
          <p><b>Cheklov:</b> {v.cons}</p>
          <p><b>Tashuvchi uchun:</b> {v.tip}</p>
          <div className="two"><button className="btn" onClick={() => onSearch('cargo', v.name)}>⌕ Yuk</button><button className="btn ghost" onClick={() => onSearch('transport', v.name)}>⌕ Transport</button></div>
        </div>))}
    </div>
  );
}

/* ---------- Dispatcher ish maydoni ---------- */
export function Work({ back, go }) {
  const [data, reload] = useLoad(() => api.get('/work'), []);
  return (
    <div className="pad"><Back onBack={back} title="Ish maydoni" />
      {data?.items.length === 0 && <Empty title="Faol dispetcherlik ishlari yo'q" text="Yukni boshqarishni boshlash uchun Izlash bo'limidan yukni tanlab, “Boshqaruvga olish” tugmasini bosing." />}
      {data?.items.map((l) => (
        <div key={l.id} className="card">
          <b>{l.from_city} → {l.to_city}</b><div className="muted">{[l.title, l.weight && `${l.weight} t`, l.truck_type].filter(Boolean).join(' · ')}</div>
          <div className="row"><b className="grow">{money(l.price)}</b>
            <button className="link" onClick={() => go('detail', { id: l.id })}>Ochish</button>
            <button className="link" onClick={() => guard(async () => { await api.post(`/listings/${l.id}/release`); reload(); })}>Qaytarish</button></div></div>))}
    </div>
  );
}

/* ---------- Guruhlar: Telegram guruhini ulash ---------- */
export function Groups({ back }) {
  const [list, reload] = useLoad(() => api.get('/groups'), []);
  const [sup] = useLoad(() => api.get('/support'), []);
  const [code, setCode] = useState(null);
  const [tpl] = useLoad(() => api.get('/groups/template'), []);
  const bot = sup?.bot ? `@${sup.bot}` : 'botni';
  const copy = (text) => guard(async () => { await navigator.clipboard?.writeText(text); notice('Nusxalandi'); });
  const toggle = (g, what) => (e) => guard(async () => { await api.post(`/groups/${g.id}/${what}`, { on: e.target.checked }); reload(); });
  return (
    <div className="pad"><Back onBack={back} title="Guruhlar" />
      {list?.length === 0 && <Empty title="Ulangan guruh yo'q" text="Botni guruhingizga administrator qiling: guruhga tashlangan yuklar avtomatik e'lonlarga saqlanadi." />}
      {list?.map((g) => (
        <div key={g.id} className="card">
          <div className="row"><span className="ico sm">👥</span><div className="grow"><b>{g.title || 'Guruh'}</b><div className="muted">{g.imported} ta e'lon saqlangan</div></div>
            <button className="link" onClick={() => guard(async () => { await api.del('/groups/' + g.id); reload(); })}>Uzish</button></div>
          <label className="switch"><input type="checkbox" checked={!!g.ingest} onChange={toggle(g, 'ingest')} /><span>Guruhdagi yuklarni e'lonlarga avtomatik saqlash</span></label>
          {!!g.ingest && <Field label="Qaysi xabarlar olinsin" hint="# rejimi eng aniq: xato qilmaydi va tushunmasa guruhga namuna yuboradi.">
            <Select value={g.mode || 'auto'} onChange={(v) => guard(async () => { await api.post(`/groups/${g.id}/mode`, { mode: v }); reload(); })}
              options={[['auto', 'Hamma xabar (bot o‘zi aniqlaydi)'], ['hashtag', 'Faqat #yuk / #transport belgili xabarlar']]} /></Field>}
          <button className="link" onClick={() => guard(async () => { await api.post(`/groups/${g.id}/template`); notice('Namuna guruhga yuborildi'); })}>📌 Namunani guruhga yuborish</button>
          <label className="switch"><input type="checkbox" checked={!!g.autopost} onChange={toggle(g, 'autopost')} /><span>Mening e'lonlarimni guruhga avtomatik yuborish</span></label>
        </div>))}
      {tpl && <div className="card"><h3>E'lon namunasi (# bilan)</h3>
        <p className="muted">Guruh a'zolari xabarni shu shaklda yozsa, bot uni xatosiz o'qiydi. <b>#yuk</b> — yuk, <b>#transport</b> — bo'sh mashina.</p>
        <pre className="tpl">{tpl.text}</pre>
        <button className="link" onClick={() => guard(async () => { await navigator.clipboard?.writeText(tpl.text); notice('Nusxalandi'); })}>Nusxalash</button></div>}
      <div className="card"><h3>Guruh ulash</h3>
        <ol className="steps">
          <li>{bot} ni guruhingizga qo'shing va <b>administrator</b> qiling (shunda bot guruhdagi xabarlarni o'qiy oladi).</li>
          <li>Bot guruhni o'zi sizning akkauntingizga ulaydi va guruhga xabar yozadi.</li>
          <li>Guruhga tashlangan har bir yuk xabari (yo'nalish, tonna, mashina turi, telefon) <b>Izlash</b> bo'limida e'lon bo'lib chiqadi.</li>
        </ol>
        <p className="muted">Bot o'zi ulanmasa, quyidagi kodni olib guruhda <b>/connect KOD</b> deb yozing (buni faqat guruh admini qila oladi).</p>
        {code && <div className="codebox"><b>/connect {code.code}</b><button className="link" onClick={() => copy(`/connect ${code.code}`)}>Nusxalash</button>
          <small className="muted">Kod 15 daqiqa amal qiladi.</small></div>}
        <button className="btn ghost" onClick={() => guard(async () => { setCode(await api.post('/groups/code')); })}>{code ? 'Yangi kod olish' : 'Kod olish'}</button>
        <button className="link wide" onClick={reload}>Ro'yxatni yangilash</button>
      </div></div>
  );
}
