import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CATEGORIES } from '../products.js';
import ProductArt from '../art.jsx';
import * as IQ from './imgqueue.js';
import { dlog, markPick, clearPick, reloadedDuringPick, bootInfo } from './diag.js';

const tg = window.Telegram?.WebApp;
const fmt = (n) => String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' so\'m';
const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t); } catch {} };
const notify = (t = 'success') => { try { tg?.HapticFeedback?.notificationOccurred(t); } catch {} };
let CATS = [...CATEGORIES]; // serverdagi (tahrirlangan) kategoriyalar
const setCats = (l) => { if (Array.isArray(l) && l.length) CATS = l; };
const catOf = (id) => CATS.find((c) => c.id === id);
const tint = (p) => { const c = catOf(p.cat)?.c || ['#ddd', '#ccc']; return `linear-gradient(160deg,${c[0]}40,${c[1]}26)`; };
const imgSrc = (f) => (f.startsWith('/') ? f : `./../img/${f}`);

async function api(path, body) {
  try {
    const r = await fetch('/api/admin/' + path, { method: body ? 'POST' : 'GET', headers: { 'x-init-data': tg?.initData || '', 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, ...j };
  } catch { return { ok: false, status: 0 }; }
}

IQ.configure((path, body) => api(path, body));
function useQueue() { const [, setV] = useState(0); useEffect(() => IQ.subscribe((v) => setV(v)), []); }

const STATUS = { new: ['🆕', 'Yangi'], accepted: ['✅', 'Qabul'], delivering: ['🚚', "Yo'lda"], done: ['🎉', 'Yakun'], cancelled: ['❌', 'Bekor'] };
const NEXT = { new: [['accepted', '✅ Qabul qilish'], ['cancelled', '❌ Bekor']], accepted: [['delivering', "🚚 Yo'lda / tayyor"], ['cancelled', '❌ Bekor']], delivering: [['done', '🎉 Yakunlash']], done: [], cancelled: [['new', '↩️ Qaytarish']] };
const WHEN = { asap: 'Imkon qadar tez', evening: 'Bugun kechqurun', tomorrow: 'Ertaga' };
const ART_TYPES = [['bottle', 'Shisha'], ['carton', 'Karton (sharbat/sut)'], ['bag', 'Qop (un, yorma)'], ['box', 'Quti'], ['can', 'Banka'], ['tin', 'Past banka'], ['jar', 'Idish (banka)'], ['cup', 'Stakan'], ['bar', 'Shokolad'], ['tea', 'Choy qutisi'], ['pump', 'Dozatorli shisha'], ['loaf', 'Non'], ['eggs', 'Tuxum']];
const darken = (hex, k = 0.72) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.round(v * k)); return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join(''); };

const Thumb = ({ p }) => (
  <div className="athumb" style={{ background: tint(p) }}>
    {p.img ? <img src={imgSrc(p.img)} alt="" /> : p.art ? <ProductArt a={p.art} /> : null}
    {p.images?.length > 1 && <span className="pcnt2">{p.images.length}</span>}
  </div>
);

function Seg({ value, options, onChange }) {
  const i = Math.max(0, options.findIndex((o) => o[0] === value));
  return (
    <div className="seg" style={{ '--n': options.length, '--i': i }}>
      <span className="thumbseg" />
      {options.map(([v, label]) => <button key={v} className={v === value ? 'on' : ''} onClick={() => { haptic(); onChange(v); }}>{label}</button>)}
    </div>
  );
}
function Sheet({ onClose, children }) {
  useEffect(() => { const b = document.body; const prev = b.style.overflow; b.style.overflow = 'hidden'; return () => { b.style.overflow = prev; }; }, []);
  // Portal: oyna pastki menyu ustida turadi va to'liq aylanadi
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}><i className="grip" /><button className="close" onClick={onClose}>✕</button>{children}<div className="sheetpad" /></div>
    </div>, document.body);
}
const Switch = ({ on, onChange }) => <button className={'switch' + (on ? ' on' : '')} onClick={() => { haptic(); onChange(!on); }} role="switch" aria-checked={on}><i /></button>;

/* ---------- Kirish (parol faqat bir marta) ---------- */
function Login({ onDone }) {
  const [pin, setPin] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); setErr('');
    const r = await api('login', { pin });
    if (r.ok) { notify(); onDone(); } else { notify('error'); setErr(r.status === 429 ? "Juda ko'p urinish. 1 soatdan keyin qayta urinib ko'ring." : r.status === 0 ? 'Internet xatosi' : "Parol noto'g'ri yoki allaqachon ishlatilgan."); }
    setBusy(false);
  };
  return (
    <div className="login">
      <div className="lock">🔐</div>
      <h1>Admin kirish</h1>
      <p className="muted">Parolni <b>bir marta</b> kiriting. Keyin Telegram akkauntingiz admin sifatida eslab qolinadi va parol boshqa so'ralmaydi.</p>
      <input type="password" autoFocus value={pin} onChange={(e) => setPin(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && pin && go()} placeholder="Parol yoki taklif kodi" autoComplete="off" />
      {err && <div className="err">{err}</div>}
      <button className="cta" disabled={!pin || busy} onClick={go}>{busy ? 'Tekshirilmoqda…' : 'Kirish'}</button>
    </div>
  );
}

/* ---------- Buyurtmalar ---------- */
const ago = (ts) => { const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'hozir' : m < 60 ? m + ' daq oldin' : m < 1440 ? Math.round(m / 60) + ' soat oldin' : new Date(ts).toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' }); };
function Orders() {
  const [orders, setOrders] = useState(null); const [f, setF] = useState('active'); const [busy, setBusy] = useState('');
  const load = useCallback(async () => { const r = await api('orders'); if (r.ok) setOrders(r.orders); }, []);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);
  const set = async (id, status) => { setBusy(id); const r = await api('status', { id, status }); if (r.ok) { notify(); await load(); } else notify('error'); setBusy(''); };
  const FILTERS = [['active', 'Faol'], ['new', '🆕 Yangi'], ['done', '🎉 Yakun'], ['cancelled', '❌ Bekor'], ['all', 'Hammasi']];
  const list = (orders || []).filter((o) => f === 'all' || (f === 'active' ? ['new', 'accepted', 'delivering'].includes(o.status) : o.status === f));
  const cnt = (orders || []).filter((o) => o.status === 'new').length;
  return (
    <div className="page">
      <div className="large inpage"><h1>Buyurtmalar</h1>{cnt > 0 && <span className="newbadge">{cnt} yangi</span>}</div>
      <div className="chips nopad">{FILTERS.map(([id, l]) => <button key={id} className={f === id ? 'on' : ''} onClick={() => setF(id)}>{l}</button>)}</div>
      {orders === null ? [0, 1].map((k) => <div key={k} className="panel order-card skel"><i /><i /><i /></div>)
        : list.length === 0 ? <div className="empty"><div className="bounce">📭</div><b>Buyurtma yo'q</b><span>Yangi buyurtmalar shu yerda paydo bo'ladi</span></div>
          : list.map((o) => (
            <div className={'panel order-card a' + (o.status === 'new' ? ' hot' : '')} key={o.id}>
              <div className="ohead"><b>#{o.id}</b><span className={'st ' + o.status}>{STATUS[o.status][0]} {STATUS[o.status][1]}</span></div>
              <div className="odate">{ago(o.ts)} · {o.type === 'pickup' ? '🏪 Olib ketish' : '🚚 ' + WHEN[o.when || 'asap']} · {o.pay === 'card' ? '💳 Karta' : '💵 Naqd'}</div>
              <div className="cust"><b>{o.name}</b>{o.username && <span>@{o.username}</span>}
                <a href={'tel:' + o.phone}>📞 {o.phone}</a>
                {o.type === 'delivery' && <div className="addr">📍 {o.address || 'Manzil yo\'q'}{o.geo && <a href={`https://maps.google.com/?q=${o.geo.lat},${o.geo.lon}`} target="_blank" rel="noreferrer"> · 🗺 Xarita</a>}</div>}
                {o.note && <div className="addr">💬 {o.note}</div>}</div>
              <ul>{o.items.map((i) => <li key={i.id}><span>{i.name} × {i.q}</span><b>{fmt(i.price * i.q)}</b></li>)}{o.discount > 0 && <li className="dsc"><span>🎟 {o.promo} (−{o.pct}%)</span><b>−{fmt(o.discount)}</b></li>}</ul>
              <div className="ofoot"><b>{fmt(o.total)}</b></div>
              {NEXT[o.status].length > 0 && <div className="acts">{NEXT[o.status].map(([s, l]) => <button key={s} disabled={busy === o.id} className={'abtn' + (s === 'cancelled' ? ' dng' : '')} onClick={() => set(o.id, s)}>{l}</button>)}</div>}
            </div>))}
    </div>
  );
}

/* ---------- Mahsulotlar (kategoriyalar bo'yicha) ---------- */
const MAXIMG = 10;
// Rasm bo'lmasa kategoriyaga mos qadoq avtomatik tanlanadi (qo'lda tanlash shart emas)
const DEFART = { oil: ['bottle', '#ffd84d'], drink: ['bottle', '#ff9a3c'], sweet: ['bar', '#7a4a2a'], bread: ['loaf'], grocery: ['bag', '#e2c36b'], dairy: ['carton', '#cfe3ff'], meat: ['meat'], fruit: ['fruit', '#ff7a5a', null, 'apple'], tea: ['tea', '#3b6b3a'], home: ['box', '#3a8fe8'] };
const defArt = (cat, name, size) => { const [t, c1 = catOf(cat)?.c?.[0] || '#c9ad6a', , l] = DEFART[cat] || ['box']; return [t, c1, darken(c1), l || name.slice(0, 10), size || '']; };
const lastCat = () => { try { return localStorage.getItem('adm-cat') || ''; } catch { return ''; } };

const camMsg = (e) => ({ NotAllowedError: 'Kameraga ruxsat berilmadi. Telefon sozlamalari → Ilovalar → Telegram → Ruxsatlar → Kamera.', SecurityError: 'Kameraga ruxsat berilmadi. Telefon sozlamalari → Ilovalar → Telegram → Ruxsatlar → Kamera.', NotFoundError: 'Kamera topilmadi.', NotReadableError: 'Kamera band — boshqa ilova ishlatyapti. Uni yopib qayta urinib ko‘ring.', OverconstrainedError: 'Kamera sozlamalari mos kelmadi.', Unsupported: 'Telegram ilovangiz ilova ichidagi kamerani qo‘llamaydi.' }[e?.name] || `Kamerani ochib bo'lmadi (${String(e?.name || e).slice(0, 30)}).`);
function CameraSheet({ room, onShot, onClose, onBot }) {
  const vref = useRef(null); const sref = useRef(null); const [err, setErr] = useState(''); const [ready, setReady] = useState(false); const [n, setN] = useState(0); const [flash, setFlash] = useState(false);
  useEffect(() => {
    document.body.style.overflow = 'hidden'; let dead = false;
    (async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { const u = new Error('qo‘llab-quvvatlanmaydi'); u.name = 'Unsupported'; throw u; }
        let s; try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); } catch (e1) { if (e1 && e1.name === 'OverconstrainedError') s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); else throw e1; }
        if (dead) { s.getTracks().forEach((t) => t.stop()); return; }
        sref.current = s; const v = vref.current; v.srcObject = s; v.muted = true; v.setAttribute('playsinline', ''); await v.play().catch(() => {}); setReady(true); dlog('cam', `tayyor ${v.videoWidth || 0}x${v.videoHeight || 0}`);
      } catch (e) { dlog('camfail', `${e?.name}: ${e?.message}`, true); if (!dead) setErr(camMsg(e)); }
    })();
    return () => { dead = true; document.body.style.overflow = ''; try { sref.current?.getTracks().forEach((t) => t.stop()); } catch { /* */ } };
  }, []);
  const shoot = () => {
    const v = vref.current; if (!v || !v.videoWidth) return;
    const s = Math.min(1, 1000 / Math.max(v.videoWidth, v.videoHeight)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(v.videoWidth * s)); c.height = Math.max(1, Math.round(v.videoHeight * s));
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); const d = c.toDataURL('image/jpeg', 0.85); if (d.length < 500) return;
    onShot(d); setN((x) => x + 1); setFlash(true); setTimeout(() => setFlash(false), 140); haptic('medium'); dlog('shot', `${c.width}x${c.height}`);
    if (room - 1 <= 0) setTimeout(onClose, 350);
  };
  return createPortal(
    <div className="camov">
      <video ref={vref} className="camvid" autoPlay playsInline muted />
      {flash && <div className="camflash" />}
      {err ? <div className="camerr"><div className="lockic">📷</div><b>{err}</b><button className="cta" onClick={onBot}>📨 Telegram orqali yuborish</button><button className="cta ghost" onClick={onClose}>Yopish</button></div>
        : <>
          <div className="camtop"><button onClick={onClose} aria-label="Yopish">✕</button><span>{ready ? (n ? `${n} ta olindi` : 'Mahsulotni ramkaga oling') : 'Kamera ochilmoqda…'}</span></div>
          <div className="cambot"><span className="camcnt">{room} ta joy qoldi</span><button className="shutter" disabled={!ready} onClick={shoot} aria-label="Suratga olish"><i /></button><button className="camdone" onClick={onClose}>{n ? 'Tayyor ✓' : 'Yopish'}</button></div></>}
    </div>, document.body);
}

const DRAFT_KEY = 'adm-draft';
const loadDraft = () => { try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); if (d && Date.now() - d.t < 2 * 3600e3 && d.f) return d.f; } catch { /* */ } return null; };
const saveDraft = (f) => { try { if (f.name || f.price) localStorage.setItem(DRAFT_KEY, JSON.stringify({ t: Date.now(), f })); } catch { /* */ } };
const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY); } catch { /* */ } };

function ProductEditor({ p, initCat, onClose, onSaved, onAdded }) {
  const isNew = !p; const builtin = p && !p.custom;
  const blank = (cat) => ({ name: '', cat, size: '', price: '', oldPrice: '', desc: '', hidden: false, stock: '' });
  const [restored] = useState(() => (isNew ? loadDraft() : null));
  const [f, setF] = useState(() => (isNew ? { ...blank([initCat, lastCat()].find((x) => x && catOf(x)) || CATS[0].id), ...(restored || {}) } : { name: p.name || '', cat: p.cat || 'grocery', size: p.size || '', price: p.price || '', oldPrice: p.oldPrice || '', desc: p.desc || '', hidden: !!p.hidden, stock: p.stock ?? '' }));
  const [imgs, setImgs] = useState(() => (p?.images || []).map((u) => ({ url: u, src: imgSrc(u) })));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [flash, setFlash] = useState(''); const nameRef = useRef(null);
  const [silent, setSilent] = useState(false); const [cam, setCam] = useState(false); const gotRef = useRef(false);
  useQueue(); const [pend, setPend] = useState([]); // shu muharrir yaratgan rasm vazifalari (fon navbati)
  useEffect(() => { if (isNew) saveDraft(f); }, [f]); // eslint-disable-line
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const jobs = pend.map(IQ.getJob).filter(Boolean);
  const working = jobs.filter((j) => ['pending', 'working'].includes(j.state)); const bad = jobs.filter((j) => j.state === 'bad');
  const room = MAXIMG - imgs.length - jobs.filter((j) => j.state !== 'bad').length;
  useEffect(() => { // tayyor bo'lgan rasmlar katakchaga o'tadi
    const rdy = pend.map(IQ.getJob).filter((j) => j && j.state === 'ready' && !j.target); if (!rdy.length) return;
    const items = rdy.map((j) => ({ url: j.data, src: j.data })); setImgs((l) => [...l, ...items].slice(0, MAXIMG)); rdy.forEach((j) => IQ.consume(j.id)); setPend((ids) => ids.filter((id) => !rdy.some((j) => j.id === id))); haptic();
  });
  const addFiles = (e) => {
    gotRef.current = true; setSilent(false); clearPick(); const fl = [...(e.target.files || [])].slice(0, Math.max(0, room)); dlog('picked', fl.map((x) => `${x.type || '?'}/${x.size}B`).join(', ') || 'bo‘sh'); e.target.value = ''; if (!fl.length) return;
    setErr(''); setPend((ids) => [...ids, ...IQ.addFiles(fl)]);
  };
  const pickTap = () => { // tanlash oynasi ochilmasa (ba'zi Telegram versiyalarida) 6 soniyadan keyin boshqa yo'llar taklif qilinadi
    markPick(); gotRef.current = false; let alive = false; const mark = () => { alive = true; };
    window.addEventListener('blur', mark, { once: true }); document.addEventListener('visibilitychange', mark, { once: true });
    setTimeout(() => { window.removeEventListener('blur', mark); document.removeEventListener('visibilitychange', mark); if (!alive && !gotRef.current) { setSilent(true); dlog('silent', 'fayl oynasi 6s ichida ochilmadi', true); } }, 6000 * ((window.__imgDebug && window.__imgDebug.timeScale) || 1));
  };
  const dropJob = (j) => { IQ.cancel(j.id); setPend((ids) => ids.filter((id) => id !== j.id)); };
  const closeIt = () => { pend.forEach((id) => IQ.cancel(id)); clearDraft(); onClose(); };
  const remove = (i) => { haptic(); setImgs((l) => l.filter((_, k) => k !== i)); };
  const main = (i) => { haptic(); setImgs((l) => [l[i], ...l.filter((_, k) => k !== i)]); };
  const toBot = async (id) => {
    const r = await api('imgtarget', { id });
    if (!r.ok) { setErr("Botga ulab bo'lmadi, qayta urinib ko'ring"); return; }
    const msg = 'Endi rasmlarni shu bot chatiga yuboring (10 tagacha, oddiy rasm sifatida). Tugagach /tayyor deb yozing.';
    tg?.showPopup ? tg.showPopup({ title: 'Rasm yuborish', message: msg, buttons: [{ type: 'ok' }] }, () => tg.close()) : window.alert(msg);
  };
  const save = async (again, bot) => {
    setBusy(true); setErr('');
    const body = { id: p?.id || 0, name: f.name.trim(), cat: f.cat, size: f.size, desc: f.desc, price: Number(f.price), oldPrice: Number(f.oldPrice) || 0, hidden: f.hidden, stock: f.stock === '' ? null : Number(f.stock), images: imgs.map((i) => i.url) };
    if (isNew && !imgs.length) body.art = defArt(f.cat, f.name.trim(), f.size);
    const r = await api('product', body);
    if (r.ok) {
      notify(); clearDraft(); const pid = r.product?.id || p?.id; if (working.length && pid) IQ.setTarget(working.map((j) => j.id), { id: pid, name: body.name }); setPend([]);
      if (isNew) { try { localStorage.setItem('adm-cat', f.cat); } catch {} }
      if (bot) { await toBot(r.product?.id || p?.id); onSaved(); }
      else if (again) { onAdded(); setFlash(`✓ «${body.name}» qo'shildi`); setF(blank(f.cat)); setImgs([]); setTimeout(() => setFlash(''), 2200); setTimeout(() => nameRef.current?.focus(), 50); }
      else onSaved();
    } else { dlog('savefail', `${r.status} ${r.error || ''}`); setErr(r.error === 'invalid' ? "Nom va narxni to'ldiring" : `Saqlanmadi (${r.status || 'internet yo\'q'}${r.error ? ': ' + r.error : ''}). Qayta urinib ko'ring.`); notify('error'); }
    setBusy(false);
  };
  const ask = (t, go) => (tg?.showConfirm ? tg.showConfirm(t, (ok) => ok && go()) : window.confirm(t) && go());
  const del = () => ask("Mahsulot o'chirilsinmi?", async () => { const r = await api('delete', { id: p.id }); if (r.ok) { notify('warning'); onSaved(); } });
  const reset = () => ask("Barcha o'zgarishlar bekor qilinib, asl holatga qaytarilsinmi?", async () => { const r = await api('reset', { id: p.id }); if (r.ok) { notify('warning'); onSaved(); } });
  const ok = f.price && f.name.trim() && !busy;

  const viaBot = async () => { // eng ishonchli yo'l: rasmni bot chatiga yuborasiz (fayl tanlash oynasi kerak emas)
    if (isNew) { if (!(f.price && f.name.trim())) { setErr('Avval mahsulot nomi va narxini yozing, keyin «📨 Telegram orqali» ni bosing.'); return; } await save(false, true); } else await toBot(p.id);
  };
  const short = (t) => String(t || '').replace('Rasm ', '').slice(0, 34);
  const Photos = (
    <>
      <div className="igrid">
        {room > 0 && <label className="iadd">🖼<small>Galereya</small>
          <input className="fileover" type="file" accept="image/*,.heic,.heif,.avif,.webp,.bmp,.gif,.tif,.tiff,.jfif,.svg" multiple onClick={pickTap} onChange={addFiles} /></label>}
        {room > 0 && <button type="button" className="iadd cam" onClick={() => { dlog('cam', 'tugma bosildi'); setCam(true); }}>📸<small>Kamera</small></button>}
        <button type="button" className="iadd bot" onClick={viaBot}>📨<small>Telegram orqali</small></button>
        {imgs.map((im, i) => (
          <div className={'islot' + (i === 0 ? ' main' : '')} key={i + im.url.slice(-12)}>
            <img src={im.src} alt="" />
            <button className="ix" onClick={() => remove(i)} aria-label="O'chirish">✕</button>
            {i === 0 ? <em>Asosiy</em> : <button className="ifirst" onClick={() => main(i)} aria-label="Asosiy qilish">★</button>}
          </div>))}
        {jobs.filter((j) => j.state !== 'ready').map((j) => (
          <div className={'islot pend ' + j.state} key={'j' + j.id}>
            {j.state === 'bad' ? <div className="pbad">⚠️<small>O'qilmadi</small></div> : <div className="pspin"><i className="sp" /><small>{j.state === 'pending' ? 'Navbatda' : short(j.stage)}</small></div>}
            <button className="ix" onClick={() => dropJob(j)} aria-label="Bekor qilish">✕</button>
          </div>))}
      </div>
      {silent && <div className="silenthint"><b>⚠️ Fayl tanlash oynasi ochilmadi</b><small>Telegram ilovangiz bu funksiyani qo'llamasligi mumkin. Quyidagi usullar fayl tanlashsiz ishlaydi:</small><div><button onClick={() => setCam(true)}>📸 Ilova kamerasi</button><button onClick={viaBot}>📨 Telegram orqali</button></div></div>}
      {cam && <CameraSheet room={room} onShot={(d) => { setErr(''); setPend((ids) => [...ids, IQ.addReady(d)]); }} onClose={() => setCam(false)} onBot={() => { setCam(false); viaBot(); }} />}
      <p className="muted small left">20 MB gacha · har qanday format (HEIC ham){working.length ? ` · ${working.length} ta rasm fonda tayyorlanmoqda — kutmasdan «Saqlash» ni bosing, rasm o'zi qo'shiladi` : ''}</p>
      {bad.map((j) => <div className="err" key={j.id}>«{j.name}» o'qilmadi: {j.why}. Boshqa rasm yoki «📸 Kamera» ni sinang.</div>)}
    </>
  );

  if (isNew) return (
    <Sheet onClose={closeIt}>
      <h2 className="etitle">Tez qo'shish</h2>
      {flash && <div className="okflash">{flash}</div>}
      {restored && <div className="okflash">↩️ Oldingi yozganlaringiz tiklandi</div>}
      <div className="qcats">{CATS.map((c) => (
        <button key={c.id} className={f.cat === c.id ? 'on' : ''} onClick={() => { set('cat', c.id); haptic(); }}>
          <span style={{ background: `linear-gradient(160deg,${c.c[0]},${c.c[1]})` }}>{c.icon}</span><small>{c.name}</small></button>))}</div>
      <div className="panel list form">
        <label>Nomi<input ref={nameRef} value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Mahsulot nomi" /></label>
        <label>Narx (so'm)<input type="number" inputMode="numeric" value={f.price} onChange={(e) => set('price', e.target.value)} placeholder="0" onKeyDown={(e) => e.key === 'Enter' && ok && save(true)} /></label>
        <label>Hajmi<input value={f.size} onChange={(e) => set('size', e.target.value)} placeholder="Ixtiyoriy: 1 litr, 500 g" /></label>
        <label>Omborda soni<input type="number" inputMode="numeric" value={f.stock} onChange={(e) => set('stock', e.target.value)} placeholder="Bo'sh = cheksiz" /></label>
      </div>
      <h3 className="sub">Rasm <span className="cnt">ixtiyoriy · {imgs.length}/{MAXIMG}</span></h3>
      {Photos}
      {err && <div className="err">{err}</div>}
      <button className="cta" disabled={!ok} onClick={() => save(false)}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      <button className="cta ghost" disabled={!ok} onClick={() => save(true)}>＋ Saqlash va yana qo'shish</button>
      <button className="link" disabled={!ok} onClick={() => save(false, true)}>📨 Saqlash va rasmni bot orqali yuborish</button>
    </Sheet>
  );

  return (
    <Sheet onClose={closeIt}>
      <h2 className="etitle">Tahrirlash</h2>
      {builtin && <p className="muted small left">{p.confirmed ? '✓ Narx tasdiqlangan' : '⚠️ Taxminiy narx — tekshirib to‘g‘rilang'}</p>}
      <div className="panel list form">
        <label>Nomi<input value={f.name} onChange={(e) => set('name', e.target.value)} /></label>
        <label>Kategoriya<select value={f.cat} onChange={(e) => set('cat', e.target.value)}>{CATS.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select></label>
        <label>Hajmi<input value={f.size} onChange={(e) => set('size', e.target.value)} placeholder="1 litr, 500 g…" /></label>
        <label>Narx (so'm)<input type="number" inputMode="numeric" value={f.price} onChange={(e) => set('price', e.target.value)} /></label>
        <label>Omborda soni<input type="number" inputMode="numeric" value={f.stock} onChange={(e) => set('stock', e.target.value)} placeholder="Bo'sh = cheksiz" /></label>
        <label>Eski narx (aksiya)<input type="number" inputMode="numeric" value={f.oldPrice} onChange={(e) => set('oldPrice', e.target.value)} placeholder="Bo'sh = aksiya yo'q" /></label>
        <label>Tavsif<input value={f.desc} onChange={(e) => set('desc', e.target.value)} placeholder="Qisqa ta'rif" /></label>
        <label>Ilovada ko'rinsin<Switch on={!f.hidden} onChange={(v) => set('hidden', !v)} /></label>
      </div>
      <h3 className="sub">Rasmlar <span className="cnt">{imgs.length}/{MAXIMG}</span></h3>
      {Photos}
      <p className="muted small left">Birinchi rasm — asosiy. ★ bosib boshqasini asosiy qilishingiz mumkin.</p>
      {err && <div className="err">{err}</div>}
      <button className="cta" disabled={!ok} onClick={() => save(false)}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      <button className="link" disabled={busy} onClick={() => toBot(p.id)}>📨 Rasmni bot orqali yuborish</button>
      {p?.custom && <button className="link dngt" onClick={del}>Mahsulotni o'chirish</button>}
      {builtin && <button className="link dngt" onClick={reset}>Asl holatiga qaytarish</button>}
    </Sheet>
  );
}

const PALETTE = [['#f6c453', '#e08a1e'], ['#ff9a8b', '#e5484d'], ['#b07a5b', '#6b3f2a'], ['#9be08a', '#3f9b3a'], ['#bcd7f5', '#6a9bd8'], ['#8fd3f4', '#3a8fd1'], ['#c9a7ff', '#7a4fd6'], ['#ffb3d1', '#e0457f'], ['#7de0d0', '#1f9e8c'], ['#c9c9d1', '#6b6b78']];
const EMOJIS = '🛒 🛢️ 🧃 🍫 🥐 🌾 🥛 🥩 🍎 ☕ 🧴 🍞 🧀 🥚 🍗 🐟 🥕 🍅 🍌 🍇 🍬 🍪 🍦 🥤 🧂 🍚 🍝 🥫 🧼 🧻 🧽 🔋 🥜 🍯 🍋 🥔 🧅 🥒 🍉 🍓 🌶️ 👶 🐾 🧸 🎒 💊 🕯️'.split(' ');

function CategoryEditor({ c, count, onClose, onSaved }) {
  const isNew = !c;
  const [f, setF] = useState(() => ({ name: c?.name || '', icon: c?.icon || '🛒', c: c?.c || PALETTE[0] }));
  const [moveTo, setMoveTo] = useState(() => CATS.find((x) => x.id !== c?.id)?.id || ''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const ask = (t, go) => (tg?.showConfirm ? tg.showConfirm(t, (ok) => ok && go()) : window.confirm(t) && go());
  const save = async () => { setBusy(true); setErr(''); const r = await api('cat', { id: c?.id, name: f.name, icon: f.icon, c: f.c }); if (r.ok) { notify(); setCats(r.cats); onSaved(); } else { setErr("Nomini yozing"); notify('error'); } setBusy(false); };
  const shift = async (d) => { const ids = CATS.map((x) => x.id); const i = ids.indexOf(c.id), k = i + d; if (k < 0 || k >= ids.length) return; [ids[i], ids[k]] = [ids[k], ids[i]]; const r = await api('catorder', { order: ids }); if (r.ok) { haptic(); setCats(r.cats); onSaved(true); } };
  const del = () => ask(count ? `«${c.name}» o'chirilsin? ${count} ta mahsulot «${catOf(moveTo)?.name}» ga ko'chiriladi.` : `«${c.name}» o'chirilsinmi?`, async () => { const r = await api('catdel', { id: c.id, moveTo }); if (r.ok) { notify('warning'); setCats(r.cats); onSaved(); } else setErr(r.error === 'last' ? "Oxirgi kategoriyani o'chirib bo'lmaydi" : "O'chirilmadi"); });
  const idx = CATS.findIndex((x) => x.id === c?.id);
  return (
    <Sheet onClose={onClose}>
      <h2 className="etitle">{isNew ? 'Yangi kategoriya' : 'Kategoriyani tahrirlash'}</h2>
      <div className="catprev"><span className="ci" style={{ background: `linear-gradient(160deg,${f.c[0]},${f.c[1]})` }}>{f.icon}</span><b>{f.name || 'Kategoriya nomi'}</b></div>
      <div className="panel list form"><label>Nomi<input autoFocus={isNew} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Masalan: Konservalar" /></label></div>
      <h3 className="sub">Ikonka</h3>
      <div className="emogrid">{EMOJIS.map((e) => <button key={e} className={f.icon === e ? 'on' : ''} onClick={() => { setF({ ...f, icon: e }); haptic(); }}>{e}</button>)}</div>
      <div className="panel list form"><label>Boshqa emoji<input value={EMOJIS.includes(f.icon) ? '' : f.icon} onChange={(e) => setF({ ...f, icon: e.target.value || '🛒' })} placeholder="Klaviaturadan emoji" /></label></div>
      <h3 className="sub">Rang</h3>
      <div className="swatches">{PALETTE.map((pp) => <button key={pp[0]} className={f.c[0] === pp[0] ? 'on' : ''} style={{ background: `linear-gradient(160deg,${pp[0]},${pp[1]})` }} onClick={() => { setF({ ...f, c: pp }); haptic(); }} />)}</div>
      {err && <div className="err">{err}</div>}
      <button className="cta" disabled={busy || !f.name.trim()} onClick={save}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      {!isNew && <>
        <div className="shiftrow"><button className="abtn" disabled={idx <= 0} onClick={() => shift(-1)}>↑ Yuqoriga</button><button className="abtn" disabled={idx >= CATS.length - 1} onClick={() => shift(1)}>↓ Pastga</button></div>
        {count > 0 && CATS.length > 1 && <div className="panel list form"><label>O'chirsangiz, mahsulotlar ko'chadi<select value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>{CATS.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>{x.icon} {x.name}</option>)}</select></label></div>}
        <button className="link dngt" onClick={del}>Kategoriyani o'chirish</button></>}
    </Sheet>
  );
}

function MovePicker({ count, from, onClose, onPick }) {
  return (
    <Sheet onClose={onClose}>
      <h2 className="etitle">{count} ta mahsulotni ko'chirish</h2>
      <p className="muted small left">Qaysi kategoriyaga ko'chiramiz?</p>
      <div className="panel list">{CATS.filter((c) => c.id !== from).map((c) => (
        <button key={c.id} className="mvrow" onClick={() => onPick(c.id)}><span className="ci" style={{ background: `linear-gradient(160deg,${c.c[0]},${c.c[1]})` }}>{c.icon}</span><b>{c.name}</b><i>›</i></button>))}</div>
    </Sheet>
  );
}

function Products({ autoNew }) {
  const [list, setList] = useState(null); const [cat, setCat] = useState(null); const [q, setQ] = useState(''); const [edit, setEdit] = useState(autoNew && loadDraft() ? null : undefined);
  const [, setVer] = useState(0); const [catEdit, setCatEdit] = useState(undefined); const [sel, setSel] = useState(null); const [moving, setMoving] = useState(false);
  const load = useCallback(async () => { const [r, cr] = await Promise.all([api('catalog'), api('cats')]); if (cr.ok) setCats(cr.cats); if (r.ok) setList(r.products); setVer((v) => v + 1); }, []);
  useEffect(() => { load(); }, [load]);
  const toggle = async (p, show) => { setList((l) => l.map((x) => (x.id === p.id ? { ...x, hidden: !show } : x))); const r = await api('product', { id: p.id, hidden: !show }); if (!r.ok) load(); };
  if (!list) return <div className="page"><div className="large inpage"><h1>Mahsulotlar</h1></div>{[0, 1, 2].map((k) => <div key={k} className="panel order-card skel"><i /><i /></div>)}</div>;
  const outN = list.filter((p) => p.stock === 0).length;
  const total = list.length, hidden = list.filter((p) => p.hidden).length, est = list.filter((p) => !p.custom && !p.confirmed).length;
  const ql = q.trim().toLowerCase();
  const shown = list.filter((p) => (ql ? p.name.toLowerCase().includes(ql) : p.cat === cat));
  const showList = ql || cat; const cur = catOf(cat);
  const toggleSel = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const doMove = async (to) => { const r = await api('move', { ids: [...sel], cat: to }); setMoving(false); if (r.ok) { notify(); setSel(null); load(); } else notify('error'); };
  return (
    <div className="page">
      <div className="large inpage"><h1>{cat && !ql ? cur?.name : 'Mahsulotlar'}</h1>
        {cat && !ql ? <span className="hbtns">{sel ? <button className="link sm" onClick={() => setSel(null)}>Bekor</button> : <><button className="link sm" onClick={() => setSel(new Set())}>Tanlash</button><button className="link sm" onClick={() => setCat(null)}>‹ Orqaga</button></>}</span>
          : <span className="hbtns"><button className="gbtn small" onClick={() => setCatEdit(null)}>＋ Kategoriya</button></span>}</div>
      <div className="search"><span>🔍</span><input placeholder="Mahsulot qidirish…" value={q} onChange={(e) => setQ(e.target.value)} />{q && <button onClick={() => setQ('')}>✕</button>}</div>
      {!showList && <>
        <div className="sumrow"><div><b>{total}</b><span>mahsulot</span></div><div><b>{CATS.length}</b><span>kategoriya</span></div><div className={outN ? 'bad' : ''}><b>{outN}</b><span>tugagan</span></div><div className={est ? 'warn' : ''}><b>{est}</b><span>taxminiy narx</span></div></div>
        <div className="tiles">
          {CATS.map((c) => { const items = list.filter((p) => p.cat === c.id); const h = items.filter((p) => p.hidden).length; return (
            <div key={c.id} className="tile" role="button" tabIndex={0} onClick={() => { setCat(c.id); haptic(); }}>
              <span className="ci" style={{ background: `linear-gradient(160deg,${c.c[0]},${c.c[1]})` }}>{c.icon}</span>
              <b>{c.name}</b><small>{items.length} ta{h ? ` · ${h} yashirin` : ''}</small>
              <button className="tedit" onClick={(e) => { e.stopPropagation(); setCatEdit(c); }} aria-label="Kategoriyani tahrirlash">✎</button>
            </div>); })}
          <button className="tile addtile" onClick={() => setCatEdit(null)}><span>＋</span><b>Yangi kategoriya</b></button>
        </div></>}
      {showList && sel && <div className="selbar"><span>{sel.size} ta tanlandi</span><button className="link sm" onClick={() => setSel(new Set(shown.map((p) => p.id)))}>Hammasi</button></div>}
      {showList && (shown.length === 0 ? <div className="empty"><div>{ql ? '🔎' : '📭'}</div><b>{ql ? 'Topilmadi' : "Bu kategoriyada mahsulot yo'q"}</b>{!ql && <span>＋ tugmasi bilan qo'shing yoki boshqa kategoriyadan ko'chiring</span>}</div> :
        <div className="panel list">{shown.map((p) => (
          <div className={'arow' + (p.hidden ? ' off' : '')} key={p.id}>
            <button className="aleft" onClick={() => (sel ? toggleSel(p.id) : setEdit(p))}>
              {sel && <span className={'chk' + (sel.has(p.id) ? ' on' : '')}>{sel.has(p.id) ? '✓' : ''}</span>}<Thumb p={p} />
              <div className="ameta"><div className="aname">{p.name}{p.custom && <em>yangi</em>}</div><div className="asub">{ql && catOf(p.cat) ? catOf(p.cat).icon + ' ' : ''}{p.size} · <b>{fmt(p.price)}</b>{p.oldPrice ? <s> {fmt(p.oldPrice)}</s> : null}{!p.custom && !p.confirmed ? ' ⚠️' : ''}{p.stock === 0 ? <span className="stb out">Tugadi</span> : p.stock !== undefined ? <span className={'stb' + (p.stock <= 5 ? ' low' : '')}>📦 {p.stock} ta</span> : null}</div></div></button>
            {!sel && <Switch on={!p.hidden} onChange={(v) => toggle(p, v)} />}
          </div>))}</div>)}
      {sel && sel.size > 0 ? <button className="fab move" onClick={() => setMoving(true)}>↪<span>{sel.size} ta ko'chirish</span></button>
        : !sel && <button className="fab" onClick={() => { setEdit(null); haptic(); }} aria-label="Yangi mahsulot">＋<span>Mahsulot</span></button>}
      {edit !== undefined && <ProductEditor p={edit} initCat={cat} onClose={() => setEdit(undefined)} onSaved={() => { setEdit(undefined); load(); }} onAdded={load} />}
      {catEdit !== undefined && <CategoryEditor c={catEdit} count={catEdit ? list.filter((p) => p.cat === catEdit.id).length : 0} onClose={() => setCatEdit(undefined)} onSaved={(keep) => { if (!keep) setCatEdit(undefined); setCat((x) => (x && !catOf(x) ? null : x)); load(); }} />}
      {moving && <MovePicker count={sel.size} from={cat} onClose={() => setMoving(false)} onPick={doMove} />}
    </div>
  );
}

/* ---------- Promokodlar ---------- */
const randCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
const dateStr = (ts) => (ts ? new Date(ts + 5 * 3600000).toISOString().slice(0, 10) : '');
const dateTs = (s) => (s ? new Date(s + 'T23:59:59+05:00').getTime() : 0);
const PCTS = [5, 10, 15, 20, 25, 30, 50];

function PromoEditor({ p, catalog, onClose, onSaved }) {
  const isNew = !p;
  const [f, setF] = useState(() => ({ code: p?.code || '', pct: p?.pct || 10, scope: p?.pids?.length || p?.cats?.length ? 'prods' : 'all',
    pids: p?.pids?.length ? p.pids : p?.cats?.length ? catalog.filter((x) => p.cats.includes(x.cat)).map((x) => x.id) : [],
    max: p?.max || '', exp: dateStr(p?.exp), once: p ? p.once !== false : true, active: p ? p.active !== false : true }));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [pq, setPq] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const togP = (id) => { haptic(); setF((x) => ({ ...x, pids: x.pids.includes(id) ? x.pids.filter((c) => c !== id) : [...x.pids, id] })); };
  const togCat = (ids, allOn) => { haptic(); setF((x) => ({ ...x, pids: allOn ? x.pids.filter((i) => !ids.includes(i)) : [...new Set([...x.pids, ...ids])] })); };
  const code = f.code.trim().toUpperCase().replace(/\s+/g, '');
  const ok = code.length >= 3 && f.pct >= 1 && f.pct <= 100 && (f.scope === 'all' || f.pids.length) && !busy;
  const save = async () => {
    setBusy(true); setErr('');
    const r = await api('promo', { code, pct: Number(f.pct), pids: f.scope === 'prods' ? f.pids : [], cats: [], max: Number(f.max) || 0, exp: dateTs(f.exp), once: f.once, active: f.active, new: isNew });
    if (r.ok) { notify(); onSaved(); } else { setErr(r.error === 'exists' ? 'Bunday promokod allaqachon bor' : r.error === 'code' ? 'Nom 3–20 belgi: harf, raqam, - yoki _' : r.error === 'pct' ? 'Foiz 1 dan 100 gacha' : "Saqlanmadi, qayta urinib ko'ring"); notify('error'); }
    setBusy(false);
  };
  const del = () => { const go = async () => { const r = await api('promodel', { code: p.code }); if (r.ok) { notify('warning'); onSaved(); } }; const t = `«${p.code}» o'chirilsinmi?`; tg?.showConfirm ? tg.showConfirm(t, (ok) => ok && go()) : window.confirm(t) && go(); };
  const share = () => { const u = `https://t.me/share/url?url=${encodeURIComponent('https://t.me/Shodlikmarket_bot')}&text=${encodeURIComponent(`🎟 Promokod: ${p.code}\nShodlik marketda ${p.pct}% chegirma!`)}`; tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u, '_blank'); };
  const ql = pq.trim().toLowerCase();
  return (
    <Sheet onClose={onClose}>
      <h2 className="etitle">{isNew ? 'Yangi promokod' : 'Promokod'}</h2>
      <div className="promoprev"><code>{code || 'KOD'}</code><b>−{f.pct || 0}%</b><small>Masalan: 100 000 so'm → {fmt(Math.round(100000 * (1 - (Number(f.pct) || 0) / 100)))}</small></div>
      <div className="panel list form">
        <label>Kod nomi<input value={f.code} onChange={(e) => set('code', e.target.value.toUpperCase())} placeholder="Masalan: YOZ2026" readOnly={!isNew} autoCapitalize="characters" autoComplete="off" /></label>
        {isNew && <button className="rndbtn" onClick={() => { set('code', randCode()); haptic(); }}>🎲 Tasodifiy kod</button>}
      </div>
      <h3 className="sub">Chegirma foizi</h3>
      <div className="panel list form"><label>Foiz (%)<input type="number" inputMode="numeric" min="1" max="100" value={f.pct} onChange={(e) => set('pct', e.target.value)} /></label></div>
      <div className="pctchips">{PCTS.map((x) => <button key={x} className={Number(f.pct) === x ? 'on' : ''} onClick={() => { set('pct', x); haptic(); }}>{x}%</button>)}</div>
      <h3 className="sub">Qaysi mahsulotlarga?</h3>
      <Seg value={f.scope} onChange={(v) => set('scope', v)} options={[['all', 'Hamma mahsulot'], ['prods', 'Tanlangan mahsulotlar']]} />
      {f.scope === 'prods' && <div className="prodpick">
        <div className="pk-top"><div className="search"><span>🔍</span><input placeholder="Mahsulot qidirish…" value={pq} onChange={(e) => setPq(e.target.value)} />{pq && <button onClick={() => setPq('')}>✕</button>}</div><span className="pk-count">{f.pids.length} ta tanlandi</span></div>
        <div className="pk-list">{CATS.map((c) => { const items = catalog.filter((x) => x.cat === c.id && (!ql || x.name.toLowerCase().includes(ql))); if (!items.length) return null; const ids = items.map((x) => x.id); const allOn = ids.every((id) => f.pids.includes(id)); return (
          <div key={c.id}><div className="pk-cat"><span>{c.icon} {c.name}</span><button onClick={() => togCat(ids, allOn)}>{allOn ? 'Bekor' : 'Hammasi'}</button></div>
            {items.map((x) => <button key={x.id} className={'pk-row' + (f.pids.includes(x.id) ? ' on' : '')} onClick={() => togP(x.id)}><span className={'chk' + (f.pids.includes(x.id) ? ' on' : '')}>{f.pids.includes(x.id) ? '✓' : ''}</span><Thumb p={x} /><div className="ameta"><div className="aname">{x.name}</div><div className="asub">{x.size} · <b>{fmt(x.price)}</b></div></div></button>)}</div>); })}</div>
      </div>}
      <h3 className="sub">Shartlar</h3>
      <div className="panel list form">
        <label>Necha marta ishlatilsin<input type="number" inputMode="numeric" value={f.max} onChange={(e) => set('max', e.target.value)} placeholder="Bo'sh = cheksiz" /></label>
        <label>Amal qilish muddati<input type="date" value={f.exp} onChange={(e) => set('exp', e.target.value)} /></label>
        <label>Har kim faqat bir marta<Switch on={f.once} onChange={(v) => set('once', v)} /></label>
        <label>Faol<Switch on={f.active} onChange={(v) => set('active', v)} /></label>
      </div>
      {err && <div className="err">{err}</div>}
      <button className="cta" disabled={!ok} onClick={save}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      {!isNew && <button className="cta ghost" onClick={share}>📤 Ulashish</button>}
      {!isNew && <button className="link dngt" onClick={del}>Promokodni o'chirish</button>}
    </Sheet>
  );
}

function Promos() {
  const [list, setList] = useState(null); const [edit, setEdit] = useState(undefined); const [, setV] = useState(0); const [catalog, setCatalog] = useState([]); const [view, setView] = useState('codes');
  const load = useCallback(async () => { const [r, c, k] = await Promise.all([api('promos'), api('cats'), api('catalog')]); if (c.ok) setCats(c.cats); if (k.ok) setCatalog(k.products); if (r.ok) setList(r.promos); setV((v) => v + 1); }, []);
  useEffect(() => { load(); }, [load]);
  const toggle = async (p, on) => { setList((l) => l.map((x) => (x.code === p.code ? { ...x, active: on } : x))); const r = await api('promo', { code: p.code, pct: p.pct, pids: p.pids, cats: p.cats, max: p.max, exp: p.exp, once: p.once, active: on }); if (!r.ok) load(); };
  const status = (p) => (!p.active ? ['O‘chirilgan', 'off'] : p.exp && Date.now() > p.exp ? ['Muddati tugagan', 'off'] : p.max && p.used >= p.max ? ['Limit tugadi', 'off'] : ['Faol', 'on']);
  return (
    <div className="page">
      <div className="large inpage"><h1>Chegirmalar</h1>{view === 'codes' && list && <span className="cnt">{list.length} ta</span>}</div>
      <div className="vseg"><Seg value={view} onChange={setView} options={[['codes', '🎟 Promokodlar'], ['rules', '🏆 Summa bo\'yicha']]} /></div>
      {view === 'rules' ? <AutoDisc /> : list === null ? [0, 1].map((k) => <div key={k} className="panel order-card skel"><i /><i /></div>)
        : list.length === 0 ? <div className="empty"><div className="bounce">🎟</div><b>Promokod yo'q</b><span>＋ tugmasi bilan yarating: istalgan nom va foiz. Mijoz savatda kodni yozsa, chegirma avtomatik hisoblanadi.</span></div>
          : list.map((p) => { const [st, cls] = status(p); return (
            <div className={'panel promo-card ' + cls} key={p.code} onClick={() => setEdit(p)}>
              <div className="pc-top"><code>{p.code}</code><b className="pct">−{p.pct}%</b></div>
              <div className="pc-meta"><span className={'st2 ' + cls}>{st}</span>
                <span>{p.pids?.length ? `${p.pids.length} ta tanlangan mahsulot` : p.cats?.length ? p.cats.map((id) => catOf(id)?.icon).filter(Boolean).join(' ') + ' kategoriya' : 'Hamma mahsulot'}</span></div>
              <div className="pc-foot"><span>Ishlatilgan: <b>{p.used}{p.max ? ' / ' + p.max : ''}</b>{p.exp ? ` · ${dateStr(p.exp)} gacha` : ''}{p.once ? ' · 1 kishiga 1 marta' : ''}</span>
                <span onClick={(e) => e.stopPropagation()}><Switch on={p.active} onChange={(v) => toggle(p, v)} /></span></div>
            </div>); })}
      {view === 'codes' && <button className="fab" onClick={() => { setEdit(null); haptic(); }}>＋<span>Promokod</span></button>}
      {edit !== undefined && <PromoEditor p={edit} catalog={catalog} onClose={() => setEdit(undefined)} onSaved={() => { setEdit(undefined); load(); }} />}
    </div>
  );
}

/* ---------- Statistika ---------- */
function Stats() {
  const [s, setS] = useState(null);
  useEffect(() => { api('stats').then((r) => r.ok && setS(r)); }, []);
  if (!s) return <div className="page"><div className="large inpage"><h1>Statistika</h1></div><div className="panel order-card skel"><i /><i /><i /></div></div>;
  const t = s.per[0]; const max = Math.max(1, ...s.per.map((d) => d.sum)); const wk = s.per.reduce((a, d) => ({ n: a.n + d.ok, sum: a.sum + d.sum }), { n: 0, sum: 0 });
  const day = (d) => new Date(d).toLocaleDateString('uz-UZ', { weekday: 'short' });
  return (
    <div className="page">
      <div className="large inpage"><h1>Statistika</h1></div>
      <div className="kpis">
        <div className="kpi big"><span>Bugun tushum</span><b>{fmt(t.sum)}</b><small>{t.ok} ta buyurtma{t.cancelled ? ` · ${t.cancelled} bekor` : ''}</small></div>
        <div className="kpi"><span>7 kun</span><b>{fmt(wk.sum)}</b><small>{wk.n} ta</small></div>
        <div className="kpi"><span>O'rtacha chek</span><b>{fmt(wk.n ? Math.round(wk.sum / wk.n) : 0)}</b><small>7 kun</small></div>
      </div>
      <h3 className="sub">Oxirgi 7 kun</h3>
      <div className="panel bars">{[...s.per].reverse().map((d) => <div key={d.d} className="bar"><i style={{ height: Math.max(4, (d.sum / max) * 100) + '%' }} title={fmt(d.sum)} /><small>{day(d.d)}</small><em>{d.ok}</em></div>)}</div>
      <h3 className="sub">Bugungi holat</h3>
      <div className="panel"><div className="chips2">{Object.entries(STATUS).map(([k, [e, l]]) => <span key={k} className={'st ' + k}>{e} {l}: <b>{s.by[k] || 0}</b></span>)}</div></div>
      <h3 className="sub">Eng ko'p sotilgan (7 kun)</h3>
      <div className="panel">{s.top.length === 0 ? <p className="muted small">Hali ma'lumot yo'q</p> : s.top.map(([n, q], i) => <div className="toprow" key={n}><i>{i + 1}</i><span>{n}</span><b>{q} ta</b></div>)}</div>
    </div>
  );
}

/* ---------- Sozlamalar ---------- */
function AutoDisc() {
  const [cfg, setCfg] = useState(null); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(false);
  const conv = (c) => ({ enabled: c.enabled, tiers: c.tiers.map((t) => ({ min: String(t.min || ''), pct: String(t.pct), mode: t.mode === 'total' ? 'total' : 'order' })) });
  useEffect(() => { api('autodisc').then((r) => r.ok && setCfg(conv(r.cfg))); }, []);
  if (!cfg) return <div className="panel pad"><p className="muted small">Yuklanmoqda…</p></div>;
  const setT = (i, k, v) => { setSaved(false); setCfg((c) => ({ ...c, tiers: c.tiers.map((t, j) => (j === i ? { ...t, [k]: v } : t)) })); };
  const save = async () => { setBusy(true); const r = await api('autodisc', { enabled: cfg.enabled, tiers: cfg.tiers.map((t) => ({ min: Number(t.min) || 0, pct: Number(t.pct), mode: t.mode })) }); if (r.ok) { notify(); setSaved(true); setCfg(conv(r.cfg)); } else notify('error'); setBusy(false); };
  const lines = cfg.tiers.filter((x) => Number(x.pct) > 0).map((x) => (x.mode === 'total' ? `🏆 Jami ${fmt(Number(x.min) || 0)} dan ortiq xarid qilgan mijozga −${x.pct}%` : Number(x.min) ? `🎁 Bir buyurtma ${fmt(Number(x.min))} dan ortiq bo'lsa −${x.pct}%` : `🎁 Har bir buyurtmaga −${x.pct}%`));
  return (
    <div className="panel pad">
      <div className="adrow"><div><b>Summa bo'yicha chegirma</b><small>Mijoz belgilangan summadan ko'p xarid qilsa, promokodsiz o'zi chegirma oladi</small></div><Switch on={cfg.enabled} onChange={(v) => { setSaved(false); setCfg({ ...cfg, enabled: v }); }} /></div>
      {cfg.enabled && <>
        <div className="tiers">{cfg.tiers.map((t, i) => (
          <div className="tiercard" key={i}>
            <div className="tier"><label>Summa kamida<input type="number" inputMode="numeric" value={t.min} onChange={(e) => setT(i, 'min', e.target.value)} placeholder="0" /><em>so'm</em></label>
              <label className="pc">Chegirma<input type="number" inputMode="numeric" value={t.pct} onChange={(e) => setT(i, 'pct', e.target.value)} placeholder="3" /><em>%</em></label>
              <button className="tx" onClick={() => { setSaved(false); setCfg({ ...cfg, tiers: cfg.tiers.filter((_, j) => j !== i) }); }} aria-label="O'chirish">✕</button></div>
            <div className="modeseg"><button className={t.mode === 'order' ? 'on' : ''} onClick={() => setT(i, 'mode', 'order')}>🛒 Bitta buyurtma summasi</button><button className={t.mode === 'total' ? 'on' : ''} onClick={() => setT(i, 'mode', 'total')}>🏆 Mijozning jami xaridi</button></div>
          </div>))}</div>
        {cfg.tiers.length < 6 && <button className="addtier" onClick={() => { setSaved(false); setCfg({ ...cfg, tiers: [...cfg.tiers, { min: '', pct: '', mode: 'order' }] }); }}>＋ Qoida qo'shish</button>}
        {lines.length > 0 && <div className="rulesum"><b>Mijozga shunday ko'rinadi:</b>{lines.map((l) => <div key={l}>{l}</div>)}</div>}
        <p className="muted small left"><b>Bitta buyurtma</b> — savatdagi summa shu qiymatdan oshsa. <b>Jami xarid</b> — mijozning hozirgacha (bekor qilinmagan) barcha buyurtmalari va shu buyurtma yig'indisi shu summadan oshsa: doimiy mijozlarga. «Summa» 0 bo'lsa — hammaga. Bir nechta qoida mos kelsa, eng katta foizi olinadi. Promokod bilan qo'shilmaydi — kattasi olinadi.</p>
      </>}
      <button className="cta" disabled={busy} onClick={save}>{busy ? 'Saqlanmoqda…' : saved ? '✓ Saqlandi' : 'Saqlash'}</button>
    </div>
  );
}

function Settings() {
  const [admins, setAdmins] = useState(null); const [meId, setMeId] = useState(0);
  const loadAdmins = useCallback(async () => { const r = await api('admins'); if (r.ok) { setAdmins(r.admins); setMeId(r.me); } }, []);
  useEffect(() => { loadAdmins(); }, [loadAdmins]);
  const rmAdmin = (x) => { const go = async () => { const r = await api('adminremove', { id: x.id }); if (r.ok) { notify('warning'); loadAdmins(); } }; const t = `${x.name || 'Admin'} adminlikdan olinsinmi?`; tg?.showConfirm ? tg.showConfirm(t, (ok) => ok && go()) : window.confirm(t) && go(); };
  return (
    <div className="page">
      <div className="large inpage"><h1>Sozlamalar</h1></div>
      <h3 className="sub">Adminlar</h3>
      <div className="panel list">{admins === null ? <p className="muted small">Yuklanmoqda…</p> : admins.map((x) => (
        <div className="arow" key={x.id}><div className="ameta" style={{ flex: 1 }}><div className="aname">{x.name || 'Admin'}{x.id === meId && <em>siz</em>}</div><div className="asub">{x.username ? '@' + x.username + ' · ' : ''}ID {x.id}</div></div>
          {x.id !== meId && <button className="abtn dng" style={{ flex: 'none', minWidth: 0 }} onClick={() => rmAdmin(x)}>O'chirish</button>}</div>))}</div>
      <h3 className="sub">Yangi admin qo'shish</h3>
      <div className="panel pad"><p className="muted" style={{ margin: 0 }}>Hodim botga <b>/admin shodlik2026</b> deb yozsa (yoki admin ilovada shu parolni kiritsa), u admin bo'ladi. Parol har bir odamdan <b>faqat bir marta</b> so'raladi.</p></div>
      <h3 className="sub">Havolalar</h3>
      <div className="panel contact">
        <button onClick={() => (location.href = '../')}><span>🛒</span><div><b>Do'kon ilovasi</b><small>Mijozlar ko'radigan ko'rinish</small></div><i>›</i></button>
      </div>
      <p className="muted small center">Shodlik market · Admin</p>
    </div>
  );
}

function BgStatus() {
  useQueue(); const js = IQ.allJobs().filter((j) => j.target && ['pending', 'working', 'ready', 'attaching', 'done', 'failed'].includes(j.state));
  if (!js.length) return null;
  const run = js.filter((j) => ['pending', 'working', 'ready', 'attaching'].includes(j.state)); const fin = js.filter((j) => j.state === 'done'); const fl = js.filter((j) => j.state === 'failed');
  const cur = run.find((j) => j.state === 'working') || run[0];
  return (
    <div className={'bgstat' + (fl.length ? ' bad' : run.length ? '' : ' okk')}>
      {run.length > 0 && <><i className="sp" /><div><b>📷 {run.length} ta rasm tayyorlanmoqda · «{cur.target.name.slice(0, 22)}»</b><small>{cur.state === 'working' ? cur.stage : cur.state === 'attaching' ? 'mahsulotga qo‘shilmoqda' : 'navbatda'} · ilovani yopmang</small></div><button onClick={() => run.forEach((j) => IQ.cancel(j.id))}>✕</button></>}
      {run.length === 0 && fl.length > 0 && <div><b>⚠️ Rasm qo'shilmadi: «{fl[0].target.name.slice(0, 22)}»</b><small>{fl[0].why}</small></div>}
      {run.length === 0 && fl.length === 0 && fin.length > 0 && <div><b>✓ {fin.length} ta rasm qo'shildi</b><small>«{fin[0].target.name.slice(0, 26)}»</small></div>}
    </div>
  );
}

/* ---------- Asosiy ---------- */
export default function Admin() {
  const [reloadWarn, setReloadWarn] = useState(() => reloadedDuringPick());
  const [state, setState] = useState('load'); const [tab, setTab] = useState('orders');
  useEffect(() => { bootInfo(); if (reloadWarn) { dlog('reload', 'rasm tanlash paytida sahifa qayta yuklandi'); setTab('products'); } }, []); // eslint-disable-line
  const check = useCallback(async () => {
    if (!tg?.initData) return setState('notg');
    const r = await api('me'); setState(r.ok ? (r.admin ? 'ok' : 'login') : 'login');
  }, []);
  useEffect(() => { check(); }, [check]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [tab]);
  if (state === 'load') return <div className="center-screen"><div className="spinner" /></div>;
  if (state === 'notg') return <div className="center-screen"><div className="lock">🤖</div><h2>Telegram ichida oching</h2><p className="muted">Admin panel faqat Telegram bot orqali ishlaydi: @Shodlikmarket_bot</p></div>;
  if (state === 'login') return <Login onDone={() => setState('ok')} />;
  const TABS = [['orders', '📦', 'Buyurtma'], ['products', '🏷', 'Mahsulot'], ['promo', '🎟', 'Promokod'], ['stats', '📊', 'Statistika'], ['settings', '⚙️', 'Sozlama']];
  return (
    <div className="app admin">
      {reloadWarn && <div className="reloadwarn"><div><b>⚠️ Rasm tanlash paytida telefon ilovani qayta yukladi</b><small>Bu telefon xotirani tejash uchun qiladi. Yozganlaringiz saqlandi. Rasmni <b>«📨 Telegram orqali»</b> tugmasi bilan qo'shing — u hamma telefonda ishlaydi.</small></div><button onClick={() => setReloadWarn(false)}>OK</button></div>}
      <main key={tab} className="view">
        {tab === 'orders' && <Orders />}{tab === 'products' && <Products autoNew={reloadWarn} />}{tab === 'promo' && <Promos />}{tab === 'stats' && <Stats />}{tab === 'settings' && <Settings />}
      </main>
      <BgStatus />
      <nav className="nav"><div className="navin" style={{ '--i': TABS.findIndex((t) => t[0] === tab), '--n': TABS.length }}><span className="navpill" />
        {TABS.map(([id, ic, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); haptic(); }}><span className="emo">{ic}</span><small>{l}</small></button>)}
      </div></nav>
    </div>
  );
}
