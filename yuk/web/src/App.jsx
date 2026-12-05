import { useEffect, useState } from 'react';
import { api, inTelegram, getToken, setToken, notice } from './api.js';
import { Brand, Field, Select, ROLES, TRUCKS, SIDES, TRAILERS } from './ui.jsx';
import Shell from './screens.jsx';

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = yuklanmoqda, null = kirmagan
  const refresh = () => api.get('/me').then(setUser).catch(() => setUser(null));
  useEffect(() => { if (inTelegram || getToken() || new URLSearchParams(location.search).get('dev')) refresh(); else setUser(null); }, []);
  const logout = async () => { try { await api.post('/logout'); } catch { /* ignore */ } setToken(null); setUser(null); };

  if (user === undefined) return <div className="center muted">Yuklanmoqda…</div>;
  if (!user) return <Auth onDone={refresh} />;
  if (user.must_join) return <JoinScreen user={user} onCheck={refresh} />;
  if (!user.onboarded && !user.is_admin) return <Onboarding user={user} onDone={setUser} onLogout={logout} />;
  return <Shell user={user} setUser={setUser} onLogout={logout} />;
}

function Header({ onLogout }) {
  return (
    <div className="head card"><Brand /><span className="spacer" /><span className="lang">🇺🇿 UZ</span>
      {onLogout && <button className="round" onClick={onLogout} aria-label="Chiqish">⇥</button>}</div>
  );
}

function JoinScreen({ user, onCheck }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="page">
      <div className="card auth">
        <div className="ico big">👥</div>
        <h1>Guruhga qo'shiling</h1>
        <p className="muted">Ilovadan foydalanish uchun avval guruhimizga qo'shiling, so'ng «Tekshirish» ni bosing.</p>
        {(user.join_links?.length ? user.join_links : [user.join_link]).map((l, i, a) => (
          <button key={l} className="btn" onClick={() => (window.Telegram?.WebApp?.openTelegramLink ? window.Telegram.WebApp.openTelegramLink(l) : window.open(l, '_blank'))}>👥 Guruhga qo'shilish{a.length > 1 ? ` ${i + 1}` : ''}</button>))}
        <button className="btn ghost" disabled={busy} onClick={async () => { setBusy(true); try { await onCheck(); } finally { setBusy(false); } }}>✅ Tekshirish</button>
      </div>
    </div>
  );
}

function AdminAuth({ onDone, onBack }) {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { const { token } = await api.post('/auth/admin', { password: pw }); setToken(token); await onDone(); }
    catch (e) { notice(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="page">
      <div className="card auth">
        <div className="ico big">🛠</div>
        <h1>Admin panel</h1>
        <p className="muted">Admin parolini kiriting</p>
        <Field label="Parol"><input value={pw} onChange={(e) => setPw(e.target.value)} type="password" placeholder="Parol" autoComplete="off" autoFocus onKeyDown={(e) => e.key === 'Enter' && pw && submit()} /></Field>
        <button className="btn" disabled={busy || !pw} onClick={submit}>Kirish</button>
        {onBack && <p className="muted center-t"><button className="link" onClick={onBack}>← Oddiy kirish</button></p>}
      </div>
    </div>
  );
}

function Auth({ onDone }) {
  const [adminMode, setAdminMode] = useState(() => new URLSearchParams(location.search).get('go') === 'admin');
  const [mode, setMode] = useState('login');
  const [via, setVia] = useState('phone');
  const [f, setF] = useState({ phone: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    setBusy(true);
    try {
      const body = { password: f.password, ...(via === 'phone' ? { phone: f.phone } : { email: f.email }) };
      const { token } = await api.post(mode === 'login' ? '/auth/login' : '/auth/register', body);
      setToken(token); await onDone();
    } catch (e) { notice(e.message); } finally { setBusy(false); }
  };
  if (adminMode) return <AdminAuth onDone={onDone} onBack={new URLSearchParams(location.search).get('go') === 'admin' ? null : () => setAdminMode(false)} />;
  return (
    <div className="page">
      <div className="card auth">
        <div className="ico big">➜</div>
        <h1>{mode === 'login' ? 'Xush kelibsiz' : "Ro'yxatdan o'tish"}</h1>
        <p className="muted">{mode === 'login' ? "Hisobingizga kirish uchun ma'lumotlarni kiriting" : "Yangi hisob yaratish uchun ma'lumotlarni kiriting"}</p>
        <div className="seg">
          <button className={via === 'phone' ? 'on' : ''} onClick={() => setVia('phone')}>📞 Telefon raqam</button>
          <button className={via === 'email' ? 'on' : ''} onClick={() => setVia('email')}>✉ Email</button>
        </div>
        {via === 'phone'
          ? <Field label="Telefon raqam"><div className="phone"><span>🇺🇿 +998</span><input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="(97) 777-77-77" /></div></Field>
          : <Field label="Email"><input value={f.email} onChange={set('email')} type="email" placeholder="Email" autoComplete="email" /></Field>}
        <Field label="Parol"><input value={f.password} onChange={set('password')} type="password" placeholder="Parol" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></Field>
        <button className="btn" disabled={busy} onClick={submit}>{mode === 'login' ? 'Kirish' : "Ro'yxatdan o'tish"}</button>
        {inTelegram === false && <p className="muted center-t">Telegram orqali kirish uchun botni oching va menyu tugmasini bosing.</p>}
        <p className="muted center-t">
          {mode === 'login' ? "Akkauntingiz yo'qmi? " : 'Akkauntingiz bormi? '}
          <button className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? "Ro'yxatdan o'tish" : 'Kirish'}</button>
        </p>
        <p className="muted center-t"><button className="link" onClick={() => setAdminMode(true)}>🛠 Admin sifatida kirish</button></p>
      </div>
    </div>
  );
}

function Onboarding({ user, onDone, onLogout }) {
  const [f, setF] = useState({ role: user.role || '', name: user.name || '', phone: user.phone || '', inn: user.inn || '', org: user.org || '' });
  const [pw, setPw] = useState({ password: '', confirm: '' });
  const [car, setCar] = useState({ brand: '', year: '', type: '', load_side: 'Orqa', trailer_type: '', trailer_capacity: '' });
  const steps = [!user.has_password && 'password', 'about', f.role === 'carrier' && 'vehicle', 'org'].filter(Boolean);
  const [i, setI] = useState(0);
  const step = steps[i];
  const offset = user.has_password ? 1 : 0; // parol qadami allaqachon bajarilgan
  const num = i + 1 + offset, total = steps.length + offset;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const years = Array.from({ length: new Date().getFullYear() - 1989 }, (_, k) => String(new Date().getFullYear() - k));
  const guard = (fn) => async () => { try { await fn(); } catch (e) { notice(e.message); } };

  const next = guard(async () => {
    if (step === 'password') {
      if (pw.password !== pw.confirm) throw new Error('Parollar mos kelmadi');
      await api.post('/me/password', pw);
    } else if (step === 'about') {
      if (!f.role) throw new Error('Rolni tanlang');
      if (!f.name.trim()) throw new Error('Ismingizni kiriting');
      await api.put('/me', { role: f.role, name: f.name, phone: f.phone || undefined });
    } else if (step === 'vehicle') {
      if (!car.brand.trim() || !car.year || !car.type) throw new Error("Brend, yil va transport turini kiriting");
      await api.post('/vehicles', car);
    } else {
      await api.put('/me', { inn: f.inn, org: f.org });
      return onDone(await api.post('/me/complete'));
    }
    setI(i + 1);
  });
  const skipVehicle = () => setI(i + 1);

  return (
    <div className="page">
      <Header onLogout={onLogout} />
      <div className="card">
        {step === 'password' && <><h1>Parol yarating</h1><p className="muted">Keyinchalik telefon raqamingiz orqali kirish uchun parol o'rnating.</p></>}
        {step === 'about' && <><h1>O'zingiz haqingizda ayting</h1><p className="muted">Rolingizni tanlang va asosiy ma'lumotlarni kiriting.</p></>}
        {step === 'vehicle' && <><h1>Transport ma'lumotlari</h1><p className="muted">Yuk takliflarini olish uchun transport ma'lumotlarini kiriting.</p></>}
        {step === 'org' && <div className="titlerow"><span className="ico">🏢</span><div><h1>Tashkilot ma'lumotlari</h1><span className="pillx">Ixtiyoriy</span><p className="muted">Ixtiyoriy — agar kompaniya orqali ishlasangiz, uni qo'shing. Keyinroq Sozlamalarda qo'shishingiz yoki o'zgartirishingiz mumkin.</p></div></div>}
        <p className="muted">{total} dan {num}-qadam</p>
        <div className="bars">{Array.from({ length: total }, (_, n) => <i key={n} className={n < num ? 'on' : ''} />)}</div>

        {step === 'password' && <>
          <Field label="Parol" required><input type="password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} autoComplete="new-password" /></Field>
          <Field label="Parolni tasdiqlang" required><input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" /></Field>
        </>}
        {step === 'about' && <>
          <b>Foydalanuvchi turi</b>
          {Object.entries(ROLES).map(([k, [t]]) => (
            <button key={k} className={`opt ${f.role === k ? 'on' : ''}`} disabled={!!user.role && user.role !== k} onClick={() => setF({ ...f, role: k })}>{t}</button>))}
          <Field label="Ism" required><input value={f.name} onChange={set('name')} /></Field>
          {!user.phone && <Field label="Telefon raqam"><input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="+998 97 777 77 77" /></Field>}
        </>}
        {step === 'vehicle' && <>
          <b>Transport haqida</b>
          <Field label="Brend" required><input value={car.brand} onChange={(e) => setCar({ ...car, brand: e.target.value })} placeholder="Mercedes Sprinter 316" /></Field>
          <Field label="Ishlab chiqarilgan yil" required><Select value={car.year} onChange={(v) => setCar({ ...car, year: v })} options={years} placeholder="Yilni tanlang" /></Field>
          <Field label="Moshina turi" required><Select value={car.type} onChange={(v) => setCar({ ...car, type: v })} options={TRUCKS} placeholder="Transport turini tanlang" /></Field>
          <Field label="Yuklash tomoni"><Select value={car.load_side} onChange={(v) => setCar({ ...car, load_side: v })} options={SIDES} /></Field>
          <Field label="Tirkama (trailer)"><Select value={car.trailer_type} onChange={(v) => setCar({ ...car, trailer_type: v })} options={TRAILERS} placeholder="Tirkamasiz" /></Field>
          {car.trailer_type && car.trailer_type !== 'Tirkamasiz' && <Field label="Tirkama sig'imi (tonna)"><input value={car.trailer_capacity} onChange={(e) => setCar({ ...car, trailer_capacity: e.target.value })} inputMode="decimal" /></Field>}
          <hr /><button className="link wide" onClick={skipVehicle}>Transportni keyin qo'shish</button>
        </>}
        {step === 'org' && <>
          <Field label="INN (STIR)" hint="Tashkilot ma'lumotlarini avtomatik to'ldirish uchun 9 xonali INN kiriting."><div className="inp"><span>#</span><input value={f.inn} onChange={set('inn')} inputMode="numeric" maxLength={9} placeholder="INN raqamini kiriting" /></div></Field>
          <Field label={<>Tashkilot nomi <small className="opt-tag">Ixtiyoriy</small></>}><div className="inp"><span>🏢</span><input value={f.org} onChange={set('org')} placeholder="Tashkilot nomini kiriting" /></div></Field>
          <hr />
        </>}
        <button className="btn" onClick={next}>{step === 'org' ? '💾 Sozlashni yakunlash' : 'Davom etish'}</button>
        {i > 0 && <button className="link wide" onClick={() => setI(i - 1)}>Orqaga</button>}
      </div>
    </div>
  );
}
