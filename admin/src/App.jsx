import { useCallback, useEffect, useRef, useState } from 'react';
import { call, hasToken, setToken } from './api.js';
import { Dashboard } from './pages/Dashboard.jsx';
import { Orders } from './pages/Orders.jsx';
import { Products } from './pages/Products.jsx';
import { Categories, Settings } from './pages/More.jsx';
import { Icon, Logo, Spinner, Toast } from './ui.jsx';

function Login({ onOk }) {
  const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const d = await call('/admin/login', 'POST', { password: pw }); setToken(d.token); onOk(); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="login">
      <form onSubmit={go} className="logincard">
        <div className="loginlogo"><Logo size={46} /></div>
        <h1>Yardim</h1><p>Admin panel</p>
        <label>Parol<input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" autoComplete="current-password" /></label>
        {err && <div className="err">{err}</div>}
        <button className="btn primary wide" disabled={!pw || busy}>{busy ? 'Tekshirilmoqda…' : 'Kirish'}</button>
      </form>
    </div>
  );
}

const NAV = [['dash', 'chart', 'Statistika'], ['orders', 'bag', 'Buyurtmalar'], ['products', 'box', 'Mahsulotlar'], ['cats', 'grid', 'Kategoriyalar'], ['settings', 'gear', 'Sozlamalar']];

export default function App() {
  const [auth, setAuth] = useState(hasToken());
  const [tgTry, setTgTry] = useState(!hasToken() && !!window.Telegram?.WebApp?.initData);
  const [page, setPage] = useState(() => location.hash.slice(1) || 'dash');
  const [toast, setToast] = useState(null);
  const [newCount, setNewCount] = useState(0);
  const prev = useRef(null);
  const say = useCallback((m, kind = 'ok') => { setToast({ m, kind, k: Date.now() }); setTimeout(() => setToast(null), 2600); }, []);

  // Telegram ichida: ulangan admin bo'lsa, parolsiz kirish
  useEffect(() => {
    if (!tgTry) return;
    call('/admin/login-tg', 'POST', { initData: window.Telegram.WebApp.initData })
      .then((d) => { setToken(d.token); setAuth(true); }).catch(() => {}).finally(() => setTgTry(false));
  }, [tgTry]);
  useEffect(() => { const f = () => setAuth(false); window.addEventListener('ya-logout', f); return () => window.removeEventListener('ya-logout', f); }, []);
  useEffect(() => { const f = () => setPage(location.hash.slice(1) || 'dash'); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const go = (p) => { location.hash = p; setPage(p); window.scrollTo({ top: 0 }); };

  // yangi buyurtmalarni kuzatish (20 soniyada bir)
  useEffect(() => {
    if (!auth) return;
    let stop = false;
    const tick = async () => {
      try {
        const { newCount: n } = await call('/admin/orders?status=new&q=zzzz-none');
        if (stop) return;
        setNewCount(n);
        if (prev.current !== null && n > prev.current) { say(`🔔 Yangi buyurtma! (${n})`); beep(); window.dispatchEvent(new Event('ya-refresh')); }
        prev.current = n;
        document.title = (n ? `(${n}) ` : '') + 'Yardim — Admin panel';
      } catch {}
    };
    tick(); const t = setInterval(tick, 20000);
    return () => { stop = true; clearInterval(t); };
  }, [auth, say]);

  if (tgTry) return <div className="login"><div className="logincard"><Spinner /></div></div>;
  if (!auth) return <Login onOk={() => setAuth(true)} />;
  const logout = () => { setToken(''); setAuth(false); };
  const P = { say, go };
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><Logo light size={30} /><b>Yardim</b><span>Admin</span></div>
        <nav>{NAV.map(([id, ic, t]) => (
          <button key={id} className={page === id ? 'on' : ''} onClick={() => go(id)}><Icon n={ic} /><span>{t}</span>{id === 'orders' && newCount > 0 && <i>{newCount}</i>}</button>
        ))}</nav>
        <button className="logout" onClick={logout}><Icon n="out" /><span>Chiqish</span></button>
      </aside>
      <main className="main">
        <header className="mtop"><Logo light size={24} /><b>Yardim Admin</b><button onClick={logout} aria-label="Chiqish"><Icon n="out" size={20} /></button></header>
        {page === 'dash' && <Dashboard {...P} />}
        {page === 'orders' && <Orders {...P} />}
        {page === 'products' && <Products {...P} />}
        {page === 'cats' && <Categories {...P} />}
        {page === 'settings' && <Settings {...P} />}
      </main>
      <nav className="mnav">{NAV.map(([id, ic, t]) => (
        <button key={id} className={page === id ? 'on' : ''} onClick={() => go(id)}><span className="ico"><Icon n={ic} size={21} />{id === 'orders' && newCount > 0 && <i>{newCount}</i>}</span><span>{t.length > 9 ? t.slice(0, 8) + '.' : t}</span></button>
      ))}</nav>
      {toast && <Toast {...toast} />}
    </div>
  );
}

function beep() {
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(), g = a.createGain();
    o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.15, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.5); o.start(); o.stop(a.currentTime + 0.5);
  } catch {}
}
