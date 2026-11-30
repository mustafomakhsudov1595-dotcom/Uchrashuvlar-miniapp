import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, VISIBLE } from './menu.js';
import { API_URL, CURRENCY, DELIVERY_FEE, MANAGER_USERNAME, MAP_URL, MIN_DELIVERY, NAME, PHONE, PHONE_VIEW, TAGLINE } from './config.js';
import { fmt, useCart } from './lib/cart.js';
import { callPhone, haptic, initTelegram, notify, openLink, tg } from './lib/tg.js';
import { InfoPage, OrdersPage, Empty, PageHead, TabBar } from './pages.jsx';
import { Detail, Dish, Hero, MODES, ModeSwitch, Qty, Sheet, Signature, Splash, Tabs, imgs, money, src, useReveal } from './ui.jsx';

const WHEN = [
  { id: 'asap', label: 'Imkon qadar tez' },
  { id: '30', label: '30 daqiqada' },
  { id: '60', label: '1 soatda' },
  { id: '90', label: '1,5 soatda' },
];

function Checkout({ lines, sub, mode, setMode, onBack, onDone, user }) {
  const saved = useMemo(() => { try { return JSON.parse(localStorage.getItem('lenzor-profile') || '{}'); } catch { return {}; } }, []);
  const [name, setName] = useState(saved.name || [user?.first_name, user?.last_name].filter(Boolean).join(' '));
  const [phone, setPhone] = useState(saved.phone || '');
  const [address, setAddress] = useState(saved.address || '');
  const [loc, setLoc] = useState(null);
  const [locBusy, setLocBusy] = useState(false);
  const [when, setWhen] = useState('asap');
  const [clock, setClock] = useState('');
  const [guests, setGuests] = useState(2);
  const [pay, setPay] = useState('cash');
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const fee = mode === 'delivery' ? DELIVERY_FEE : 0;
  const total = sub + fee;

  const getLoc = () => {
    if (!navigator.geolocation) return setErr('Qurilmangiz lokatsiyani qo‘llamaydi');
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }); setLocBusy(false); setErr(''); },
      () => { setLocBusy(false); setErr('Lokatsiyaga ruxsat berilmadi. Manzilni yozib qoldiring.'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const submit = async () => {
    const digits = phone.replace(/\D/g, '');
    if (!name.trim()) return setErr('Ismingizni kiriting');
    if (digits.length < 9) return setErr('Telefon raqamni to‘liq kiriting');
    if (mode === 'delivery' && !address.trim() && !loc) return setErr('Manzilni yozing yoki lokatsiyani yuboring');
    if (mode === 'delivery' && MIN_DELIVERY && sub < MIN_DELIVERY) return setErr(`Yetkazib berish uchun minimal buyurtma ${money(MIN_DELIVERY)}`);
    setErr(''); setBusy(true);
    try { localStorage.setItem('lenzor-profile', JSON.stringify({ name, phone, address })); } catch {}
    const order = {
      mode, name: name.trim(), phone: phone.trim(), address: address.trim(), location: loc,
      when: clock || when, guests: mode === 'dinein' ? guests : undefined, pay, comment: comment.trim(),
      items: lines.map((l) => ({ id: l.it.id, name: l.it.name, qty: l.q, price: l.it.price })),
      sub, fee, total,
    };
    try {
      let id = String(Math.floor(1000 + Math.random() * 9000));
      if (API_URL) {
        const r = await fetch(API_URL.replace(/\/$/, '') + '/order', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...order, initData: tg?.initData || '' }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) throw new Error(j.error || 'Server xatosi');
        id = j.id || id;
      } else if (MANAGER_USERNAME) {
        openLink(`https://t.me/${MANAGER_USERNAME}?text=${encodeURIComponent(orderText(order, id))}`);
      }
      notify('success');
      onDone({ id, order });
    } catch (e) {
      notify('error');
      setErr('Buyurtma yuborilmadi: ' + (e.message || 'internet xatosi') + '. Qayta urinib ko‘ring yoki qo‘ng‘iroq qiling.');
    } finally { setBusy(false); }
  };

  return (
    <div className="checkout">
      <div className="sheet-head">
        <button className="back" onClick={onBack} aria-label="Orqaga">‹</button>
        <h2>Buyurtmani rasmiylashtirish</h2>
      </div>
      <ModeSwitch mode={mode} setMode={setMode} compact />

      <label className="field"><span>Ismingiz</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ism" autoComplete="name" /></label>
      <label className="field"><span>Telefon raqam</span>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998 90 123 45 67" inputMode="tel" autoComplete="tel" /></label>

      {mode === 'delivery' && (
        <>
          <label className="field"><span>Yetkazib berish manzili</span>
            <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Ko‘cha, uy, mo‘ljal" /></label>
          <button className={'locbtn' + (loc ? ' ok' : '')} onClick={getLoc} disabled={locBusy}>
            {loc ? '✓ Lokatsiya olindi' : locBusy ? 'Aniqlanmoqda…' : '📍 Lokatsiyamni yuborish'}
          </button>
        </>
      )}

      {mode === 'dinein' && (
        <div className="field"><span>Necha kishi?</span>
          <div className="stepper">
            <button onClick={() => setGuests((g) => Math.max(1, g - 1))}>−</button>
            <b>{guests}</b>
            <button onClick={() => setGuests((g) => Math.min(30, g + 1))}>+</button>
          </div>
        </div>
      )}

      <div className="field"><span>{mode === 'dinein' ? 'Qachon kelasiz?' : mode === 'pickup' ? 'Qachon olib ketasiz?' : 'Qachonga yetkazilsin?'}</span>
        <div className="chips">
          {WHEN.filter((w) => mode !== 'dinein' || w.id !== 'asap').map((w) => (
            <button key={w.id} className={!clock && when === w.id ? 'on' : ''} onClick={() => { setWhen(w.id); setClock(''); }}>{w.label}</button>
          ))}
          <input type="time" className={clock ? 'on' : ''} value={clock} onChange={(e) => setClock(e.target.value)} aria-label="Aniq vaqt" />
        </div>
      </div>

      <div className="field"><span>To‘lov usuli</span>
        <div className="chips">
          <button className={pay === 'cash' ? 'on' : ''} onClick={() => setPay('cash')}>💵 Naqd</button>
          <button className={pay === 'card' ? 'on' : ''} onClick={() => setPay('card')}>💳 Karta</button>
        </div>
      </div>

      <label className="field"><span>Izoh (ixtiyoriy)</span>
        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Masalan: achchiq bo‘lmasin" /></label>

      <div className="sum">
        <div><span>Taomlar</span><b>{money(sub)}</b></div>
        {mode === 'delivery' && <div><span>Yetkazib berish</span><b>{fee ? money(fee) : 'Bepul'}</b></div>}
        <div className="total"><span>Jami</span><b>{money(total)}</b></div>
      </div>
      {err && <div className="err">{err}</div>}
      <button className="cta wide" onClick={submit} disabled={busy}>{busy ? 'Yuborilmoqda…' : 'Buyurtma berish'}</button>
    </div>
  );
}

function orderText(o, id) {
  const m = MODES.find((x) => x.id === o.mode);
  const lines = [`🧾 Buyurtma #${id} — ${NAME}`, `${m.icon} ${m.name}`, '', ...o.items.map((i) => `• ${i.name} × ${i.qty} = ${money(i.price * i.qty)}`), '',
    `Jami: ${money(o.total)}`, `Ism: ${o.name}`, `Tel: ${o.phone}`];
  if (o.address) lines.push(`Manzil: ${o.address}`);
  if (o.location) lines.push(`Lokatsiya: https://maps.google.com/?q=${o.location.lat},${o.location.lng}`);
  if (o.guests) lines.push(`Mehmonlar: ${o.guests}`);
  lines.push(`Vaqt: ${o.when === 'asap' ? 'imkon qadar tez' : /^\d+$/.test(o.when) ? o.when + ' daqiqada' : o.when}`);
  lines.push(`To‘lov: ${o.pay === 'cash' ? 'naqd' : 'karta'}`);
  if (o.comment) lines.push(`Izoh: ${o.comment}`);
  return lines.join('\n');
}

function CartView({ lines, sub, change, mode, setMode, onNext, onMenu }) {
  if (!lines.length) return (
    <div className="page"><PageHead small="Savat" title="Savat" em="bo‘sh" />
      <Empty icon="🛒" title="Savatingiz bo‘sh" text="Menyudan mazali taomlarni tanlang." cta="Menyuga o‘tish" onCta={onMenu} /></div>
  );
  return (
    <div className="page">
      <PageHead small="Savat" title="Sizning" em="tanlovingiz" />
      <ModeSwitch mode={mode} setMode={setMode} compact />
      <div className="lines">
        {lines.map(({ it, q }) => (
          <div className="line" key={it.id}>
            {imgs(it)[0] && <img src={src(imgs(it)[0])} alt="" />}
            <div className="line-info"><b>{it.name}</b><small>{money(it.price)}</small></div>
            <Qty q={q} onChange={(d) => change(it.id, d)} />
          </div>
        ))}
      </div>
      <div className="sum"><div className="total"><span>Jami</span><b>{money(sub)}</b></div></div>
      <button className="cta wide" onClick={onNext}>Buyurtmani rasmiylashtirish</button>
    </div>
  );
}

function Done({ res, onClose }) {
  const m = MODES.find((x) => x.id === res.order.mode);
  return (
    <div className="done">
      <div className="check">✓</div>
      <h2>Buyurtma qabul qilindi!</h2>
      <p className="muted">№ {res.id} · {m.icon} {m.name}</p>
      <p>Tez orada operatorimiz <b>{res.order.phone}</b> raqamiga bog‘lanib tasdiqlaydi.</p>
      <button className="ghost wide" onClick={() => callPhone(PHONE)}>📞 Restoranga qo‘ng‘iroq</button>
      <button className="cta wide" onClick={onClose}>Buyurtmalarimni ko‘rish</button>
    </div>
  );
}

export default function App() {
  const { cart, change: rawChange, clear } = useCart();
  const [mode, setModeState] = useState(() => {
    const ok = (m) => MODES.some((x) => x.id === m);
    const q = new URLSearchParams(location.search).get('mode') || tg?.initDataUnsafe?.start_param;
    if (ok(q)) return q;
    try { const m = localStorage.getItem('lenzor-mode'); return ok(m) ? m : 'delivery'; } catch { return 'delivery'; }
  });
  const setMode = (m) => { setModeState(m); try { localStorage.setItem('lenzor-mode', m); } catch {} };
  const [tab, setTabState] = useState('menu');
  const [orders, setOrders] = useState(() => { try { return JSON.parse(localStorage.getItem('lenzor-orders') || '[]'); } catch { return []; } });
  const setTab = (t) => { setTabState(t); window.scrollTo({ top: 0 }); };
  const [detail, setDetail] = useState(null);
  const [step, setStep] = useState(null); // null | cart | form | done
  const [result, setResult] = useState(null);
  const [active, setActive] = useState(CATEGORIES[0].id);
  const [toast, setToast] = useState(null);
  const secRefs = useRef({});
  const menuRef = useRef(null);

  useEffect(initTelegram, []);

  const change = (id, d) => {
    rawChange(id, d);
    if (d > 0) { const it = VISIBLE.find((i) => i.id === id); setToast({ k: Date.now(), t: it?.name }); }
  };
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 1400); return () => clearTimeout(t); }, [toast]);

  const lines = useMemo(() => VISIBLE.filter((i) => cart[i.id]).map((it) => ({ it, q: cart[it.id] })), [cart]);
  const count = lines.reduce((s, l) => s + l.q, 0);
  const sub = lines.reduce((s, l) => s + l.q * l.it.price, 0);
  const cats = CATEGORIES.filter((c) => VISIBLE.some((i) => i.cat === c.id));
  const hits = VISIBLE.filter((i) => i.hit && imgs(i)[0]);
  const slides = useMemo(() => ['sazan.jpg', 'chuponcha.jpg', 'kofte.jpg', 'qovurma-manti.jpg'], []);
  useReveal(cats.length + tab);

  useEffect(() => {
    const onScroll = () => {
      let cur = cats[0]?.id;
      for (const c of cats) {
        const el = secRefs.current[c.id];
        if (el && el.getBoundingClientRect().top <= 130) cur = c.id;
      }
      setActive(cur);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [cats.length]);

  const goCat = (id) => { haptic(); secRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  const closeAll = useCallback(() => { setDetail(null); setStep(null); }, []);
  const goBack = useCallback(() => {
    if (detail) setDetail(null);
    else closeAll();
  }, [detail, step, closeAll]);
  const open = !!(detail || step);
  useEffect(() => {
    const b = tg?.BackButton;
    if (!b) return;
    if (open) b.show(); else b.hide();
    b.onClick(goBack);
    return () => b.offClick(goBack);
  }, [open, goBack]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; }, [open]);

  let n = 0;
  const reorder = (o) => {
    o.order.items.forEach((i) => { if (i.id && VISIBLE.some((v) => v.id === i.id)) rawChange(i.id, i.qty); });
    setTab('cart');
  };
  return (
    <div className="app">
      <Splash />
      {tab === 'menu' && (<>
      <Hero slides={slides} onScrollDown={() => menuRef.current?.scrollIntoView({ behavior: 'smooth' })} />

      <section className="order-mode rv" ref={menuRef}>
        <div className="sec-title"><small>Buyurtma</small><h2>Qanday <em>xohlaysiz?</em></h2></div>
        <ModeSwitch mode={mode} setMode={setMode} />
      </section>

      <Signature items={hits} cart={cart} change={change} open={setDetail} />

      <Tabs cats={cats} active={active} onGo={goCat} />

      <main>
        {cats.map((c, ci) => (
          <section key={c.id} ref={(el) => (secRefs.current[c.id] = el)} className="cat">
            <div className="cat-head rv">
              <span className="num">{String(ci + 1).padStart(2, '0')}</span>
              <h2>{c.name}</h2>
              <i className="rule" />
            </div>
            <div className="dishes">
              {VISIBLE.filter((i) => i.cat === c.id).map((it) => (
                <Dish key={it.id} it={it} q={cart[it.id]} change={change} open={setDetail} n={n++} />
              ))}
            </div>
          </section>
        ))}
        <footer className="foot rv">
          <img src="./logo.svg" alt="" width="56" height="56" />
          <b>{NAME}</b>
          <span>{TAGLINE}</span>
          <div className="foot-actions">
            <button onClick={() => callPhone(PHONE)}>📞 {PHONE_VIEW}</button>
            <button onClick={() => openLink(MAP_URL)}>📍 Xaritada ochish</button>
          </div>
          <small>Yoqimli ishtaha!</small>
        </footer>
      </main>
      </>)}

      {tab === 'cart' && <CartView lines={lines} sub={sub} change={change} mode={mode} setMode={setMode} onNext={() => setStep('form')} onMenu={() => setTab('menu')} />}
      {tab === 'orders' && <OrdersPage orders={orders} onReorder={reorder} onMenu={() => setTab('menu')} />}
      {tab === 'info' && <InfoPage onMenu={() => setTab('menu')} />}

      {toast && !open && tab === 'menu' && <div className="toast" key={toast.k}>✓ {toast.t} — savatga qo‘shildi</div>}
      {count > 0 && !open && tab === 'menu' && (
        <button className="cartbar" onClick={() => setTab('cart')}>
          <span className="cb-count" key={count}>{count}</span>
          <span className="cb-label">Savatni ko‘rish</span>
          <b>{money(sub)}</b>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      )}
      {!open && <TabBar tab={tab} setTab={setTab} count={count} />}

      {detail && <Detail it={detail} q={cart[detail.id]} change={change} onClose={() => setDetail(null)} />}
      {step && (
        <Sheet onClose={closeAll} tall>
          <div key={step} className="step">
          {step === 'form' && <Checkout lines={lines} sub={sub} mode={mode} setMode={setMode} user={tg?.initDataUnsafe?.user}
            onBack={closeAll} onDone={(r) => {
              const rec = { id: r.id, ts: Date.now(), order: r.order };
              setOrders((o) => { const n2 = [rec, ...o].slice(0, 30); try { localStorage.setItem('lenzor-orders', JSON.stringify(n2)); } catch {} return n2; });
              setResult(r); clear(); setStep('done');
            }} />}
          {step === 'done' && result && <Done res={result} onClose={() => { closeAll(); setTab('orders'); }} />}
          </div>
        </Sheet>
      )}
    </div>
  );
}
