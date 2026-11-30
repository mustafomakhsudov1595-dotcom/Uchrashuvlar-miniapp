import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { API_URL, MANAGER_USERNAME, MAP_URL, NAME, PHONE, PHONE_VIEW, TAGLINE } from './config.js';
import { base, imgSrc, imgsOf, useMenuData } from './lib/api.js';
import { useCart } from './lib/cart.js';
import { flyToCart } from './lib/fly.js';
import { Icon, Logo } from './lib/icons.jsx';
import { callPhone, haptic, initTelegram, notify, openLink, tg } from './lib/tg.js';
import { InfoPage, OrdersPage, Empty, PageHead, TabBar } from './pages.jsx';
import { Detail, Dish, Hero, MODES, ModeSwitch, Num, Qty, Sheet, Signature, Splash, Tabs, Img, money, useReveal } from './ui.jsx';

const WHEN = [
  { id: 'asap', label: 'Imkon qadar tez' }, { id: '30', label: '30 daqiqada' }, { id: '60', label: '1 soatda' }, { id: '90', label: '1,5 soatda' },
];

function orderText(o, id) {
  const m = MODES.find((x) => x.id === o.mode);
  const L = [`Buyurtma #${id} — ${NAME}`, m.name, '', ...o.items.map((i) => `• ${i.name} × ${i.qty} = ${money(i.price * i.qty)}`), '', `Jami: ${money(o.total)}`, `Ism: ${o.name}`, `Tel: ${o.phone}`];
  if (o.address) L.push(`Manzil: ${o.address}`);
  if (o.location) L.push(`Lokatsiya: https://maps.google.com/?q=${o.location.lat},${o.location.lng}`);
  if (o.guests) L.push(`Mehmonlar: ${o.guests}`);
  L.push(`Vaqt: ${o.when === 'asap' ? 'imkon qadar tez' : /^\d+$/.test(o.when) ? o.when + ' daqiqada' : o.when}`, `To‘lov: ${o.pay === 'cash' ? 'naqd' : 'karta'}`);
  if (o.comment) L.push(`Izoh: ${o.comment}`);
  return L.join('\n');
}

function Checkout({ lines, sub, mode, setMode, onBack, onDone, user, settings }) {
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
  const fee = mode === 'delivery' ? settings.deliveryFee : 0;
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
    if (!settings.acceptOrders) return setErr(settings.notice || 'Hozir buyurtma qabul qilinmaydi');
    if (!name.trim()) return setErr('Ismingizni kiriting');
    if (digits.length < 9) return setErr('Telefon raqamni to‘liq kiriting');
    if (mode === 'delivery' && !address.trim() && !loc) return setErr('Manzilni yozing yoki lokatsiyani yuboring');
    if (mode === 'delivery' && settings.minDelivery && sub < settings.minDelivery) return setErr(`Yetkazib berish uchun minimal buyurtma ${money(settings.minDelivery)}`);
    setErr(''); setBusy(true);
    try { localStorage.setItem('lenzor-profile', JSON.stringify({ name, phone, address })); } catch {}
    const order = {
      mode, name: name.trim(), phone: phone.trim(), address: address.trim(), location: loc,
      when: clock || when, guests: mode === 'dinein' ? guests : undefined, pay, comment: comment.trim(),
      items: lines.map((l) => ({ id: l.it.id, name: l.it.name, qty: l.q, price: l.it.price })), sub, fee, total,
    };
    try {
      let id = String(Math.floor(1000 + Math.random() * 9000));
      if (API_URL) {
        const r = await fetch(base() + '/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...order, initData: tg?.initData || '' }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) throw new Error(j.error || 'Server xatosi');
        id = j.id || id;
      } else if (MANAGER_USERNAME) openLink(`https://t.me/${MANAGER_USERNAME}?text=${encodeURIComponent(orderText(order, id))}`);
      notify('success');
      onDone({ id, order });
    } catch (e) {
      notify('error');
      setErr('Buyurtma yuborilmadi: ' + (e.message || 'internet xatosi'));
    } finally { setBusy(false); }
  };

  return (
    <div className="checkout">
      <div className="sheet-head">
        <button className="back" onClick={onBack} aria-label="Orqaga"><Icon n="back" size={18} sw={2} /></button>
        <h2>Buyurtma</h2>
      </div>
      <ModeSwitch mode={mode} setMode={setMode} compact />
      <label className="field"><span>Ismingiz</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ism" autoComplete="name" /></label>
      <label className="field"><span>Telefon raqam</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998 90 123 45 67" inputMode="tel" autoComplete="tel" /></label>
      {mode === 'delivery' && (<>
        <label className="field"><span>Manzil</span><textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Ko‘cha, uy, mo‘ljal" /></label>
        <button className={'locbtn' + (loc ? ' ok' : '')} onClick={getLoc} disabled={locBusy}>
          <Icon n={loc ? 'check' : 'pin'} size={18} sw={1.8} />{loc ? 'Lokatsiya olindi' : locBusy ? 'Aniqlanmoqda…' : 'Lokatsiyamni yuborish'}
        </button>
      </>)}
      {mode === 'dinein' && (
        <div className="field"><span>Necha kishi</span>
          <div className="stepper">
            <button onClick={() => setGuests((g) => Math.max(1, g - 1))}><Icon n="minus" size={18} sw={2} /></button>
            <b>{guests}</b>
            <button onClick={() => setGuests((g) => Math.min(30, g + 1))}><Icon n="plus" size={18} sw={2} /></button>
          </div>
        </div>
      )}
      <div className="field"><span>{mode === 'dinein' ? 'Qachon kelasiz' : mode === 'pickup' ? 'Qachon olib ketasiz' : 'Qachonga yetkazilsin'}</span>
        <div className="chips">
          {WHEN.filter((w) => mode !== 'dinein' || w.id !== 'asap').map((w) => (
            <button key={w.id} className={!clock && when === w.id ? 'on' : ''} onClick={() => { setWhen(w.id); setClock(''); }}>{w.label}</button>
          ))}
          <input type="time" className={clock ? 'on' : ''} value={clock} onChange={(e) => setClock(e.target.value)} aria-label="Aniq vaqt" />
        </div>
      </div>
      <div className="field"><span>To‘lov usuli</span>
        <div className="chips">
          <button className={pay === 'cash' ? 'on' : ''} onClick={() => setPay('cash')}><Icon n="cash" size={17} />Naqd</button>
          <button className={pay === 'card' ? 'on' : ''} onClick={() => setPay('card')}><Icon n="card" size={17} />Karta</button>
        </div>
      </div>
      <label className="field"><span>Izoh</span><input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Masalan: achchiq bo‘lmasin" /></label>
      <div className="sum">
        <div><span>Taomlar</span><b><Num v={sub} /></b></div>
        {mode === 'delivery' && <div><span>Yetkazib berish</span><b>{fee ? money(fee) : 'Bepul'}</b></div>}
        <div className="total"><span>Jami</span><b><Num v={total} /></b></div>
      </div>
      {!settings.acceptOrders && <div className="err">{settings.notice || 'Hozir buyurtma qabul qilinmaydi'}</div>}
      {err && <div className="err">{err}</div>}
      <button className="cta wide" onClick={submit} disabled={busy || !settings.acceptOrders}>{busy ? 'Yuborilmoqda…' : 'Buyurtma berish'}</button>
    </div>
  );
}

function CartView({ lines, sub, change, mode, setMode, onNext, onMenu, settings }) {
  if (!lines.length) return (
    <div className="page"><PageHead small="Savat" title="Savat" em="bo‘sh" />
      <Empty icon="cart" title="Savatingiz bo‘sh" text="Menyudan mazali taomlarni tanlang." cta="Menyuga o‘tish" onCta={onMenu} /></div>
  );
  return (
    <div className="page">
      <PageHead small="Savat" title="Sizning" em="tanlovingiz" />
      <ModeSwitch mode={mode} setMode={setMode} compact />
      <div className="lines">
        {lines.map(({ it, q }) => (
          <div className="line" key={it.id}>
            {imgsOf(it)[0] ? <Img src={imgSrc(imgsOf(it)[0])} alt="" /> : <span className="noimg"><Icon n="image" size={20} /></span>}
            <div className="line-info"><b>{it.name}</b><small>{money(it.price)}</small></div>
            <Qty q={q} onChange={(d) => change(it.id, d)} />
          </div>
        ))}
      </div>
      <div className="sum"><div className="total"><span>Jami</span><b><Num v={sub} /></b></div></div>
      {!settings.acceptOrders && <div className="err">{settings.notice || 'Hozir buyurtma qabul qilinmaydi'}</div>}
      <button className="cta wide" onClick={onNext} disabled={!settings.acceptOrders}>Buyurtmani rasmiylashtirish</button>
    </div>
  );
}

function Done({ res, onClose }) {
  const m = MODES.find((x) => x.id === res.order.mode);
  return (
    <div className="done">
      <div className="check"><svg viewBox="0 0 52 52" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path className="draw" pathLength="1" d="M14 27l8 8 16-17" /></svg></div>
      <h2>Buyurtma qabul qilindi</h2>
      <p className="muted">№ {res.id} · {m.name}</p>
      <p>Tasdiqlanishi bilan Telegram orqali xabar beramiz.</p>
      <button className="ghost wide" onClick={() => callPhone(PHONE)}><Icon n="phone" size={18} />Restoranga qo‘ng‘iroq</button>
      <button className="cta wide" onClick={onClose}>Buyurtmalarimni ko‘rish</button>
    </div>
  );
}

export default function App() {
  const { cats: allCats, items, settings } = useMenuData();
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
  const [statuses, setStatuses] = useState({});
  const setTab = (t) => { setTabState(t); window.scrollTo({ top: 0 }); };
  const [detail, setDetail] = useState(null);
  const [step, setStep] = useState(null); // null | form | done
  const [result, setResult] = useState(null);
  const [active, setActive] = useState('');
  const secRefs = useRef({});
  const menuRef = useRef(null);

  useEffect(initTelegram, []);

  const change = (id, d, flyImg) => { rawChange(id, d); if (d > 0 && flyImg) flyToCart(flyImg); };

  const cats = allCats.filter((c) => items.some((i) => i.cat === c.id));
  const lines = useMemo(() => items.filter((i) => cart[i.id]).map((it) => ({ it, q: cart[it.id] })), [cart, items]);
  const count = lines.reduce((s, l) => s + l.q, 0);
  const sub = lines.reduce((s, l) => s + l.q * l.it.price, 0);
  const hits = items.filter((i) => i.hit && imgsOf(i)[0]);
  const slides = useMemo(() => {
    const pick = items.filter((i) => imgsOf(i)[0]).map((i) => imgsOf(i)[0]);
    const pref = ['sazan.jpg', 'chuponcha.jpg', 'kofte.jpg', 'qovurma-manti.jpg'].filter((x) => pick.includes(x));
    return (pref.length >= 2 ? pref : pick).slice(0, 4);
  }, [items]);
  useReveal(cats.length + tab + items.length);

  useEffect(() => {
    if (tab !== 'menu') return;
    const onScroll = () => {
      let cur = cats[0]?.id;
      for (const c of cats) { const el = secRefs.current[c.id]; if (el && el.getBoundingClientRect().top <= 130) cur = c.id; }
      setActive(cur || '');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [cats.length, tab]);

  // buyurtma holatlari serverdan
  useEffect(() => {
    if (tab !== 'orders' || !API_URL || !tg?.initData || !orders.length) return;
    let off = false;
    const load = () => fetch(base() + '/api/orders/status', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Init-Data': tg.initData }, body: JSON.stringify({ ids: orders.map((o) => o.id) }) })
      .then((r) => r.json()).then((j) => { if (!off && j.statuses) setStatuses(j.statuses); }).catch(() => {});
    load(); const t = setInterval(load, 15000);
    return () => { off = true; clearInterval(t); };
  }, [tab, orders.length]);

  const goCat = (id) => { haptic(); secRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const closeAll = useCallback(() => { setDetail(null); setStep(null); }, []);
  const goBack = useCallback(() => { if (detail) setDetail(null); else closeAll(); }, [detail, closeAll]);
  const open = !!(detail || step);
  useEffect(() => {
    const b = tg?.BackButton;
    if (!b) return;
    if (open) b.show(); else b.hide();
    b.onClick(goBack);
    return () => b.offClick(goBack);
  }, [open, goBack]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; }, [open]);

  const reorder = (o) => {
    o.order.items.forEach((i) => { if (i.id && items.some((v) => v.id === i.id)) rawChange(i.id, i.qty); });
    setTab('cart');
  };
  const openDetail = (it, el) => { const r = el?.getBoundingClientRect?.(); setDetail({ it, origin: r ? { top: r.top, left: r.left, right: r.right, bottom: r.bottom } : null }); };

  let n = 0;
  return (
    <div className="app">
      <Splash />
      {tab === 'menu' && (<>
        <Hero slides={slides} onScrollDown={() => menuRef.current?.scrollIntoView({ behavior: 'smooth' })} />
        <section className="order-mode rv" ref={menuRef}>
          {!settings.acceptOrders && <div className="closed"><Icon n="clock" size={18} />{settings.notice || 'Hozir buyurtma qabul qilinmaydi'}</div>}
          <div className="sec-title"><small>Buyurtma</small><h2>Qanday <em>xohlaysiz</em></h2></div>
          <ModeSwitch mode={mode} setMode={setMode} />
        </section>
        <Signature items={hits} cart={cart} change={change} open={openDetail} />
        <Tabs cats={cats} active={active} onGo={goCat} />
        <main>
          {cats.map((c, ci) => (
            <section key={c.id} ref={(el) => (secRefs.current[c.id] = el)} className="cat">
              <div className="cat-head rv"><span className="num">{String(ci + 1).padStart(2, '0')}</span><h2>{c.name}</h2><i className="rule" /></div>
              <div className="dishes">
                {items.filter((i) => i.cat === c.id).map((it) => <Dish key={it.id} it={it} q={cart[it.id]} change={change} open={openDetail} n={n++} />)}
              </div>
            </section>
          ))}
          <footer className="foot rv">
            <Logo size={54} />
            <b>{NAME}</b><span>{TAGLINE}</span>
            <div className="foot-actions">
              <button onClick={() => callPhone(PHONE)}><Icon n="phone" size={16} />{PHONE_VIEW}</button>
              <button onClick={() => openLink(MAP_URL)}><Icon n="pin" size={16} />Xarita</button>
            </div>
          </footer>
        </main>
      </>)}

      <div key={tab} className="tabpage">
        {tab === 'cart' && <CartView lines={lines} sub={sub} change={change} mode={mode} setMode={setMode} settings={settings} onNext={() => setStep('form')} onMenu={() => setTab('menu')} />}
        {tab === 'orders' && <OrdersPage orders={orders} statuses={statuses} onReorder={reorder} onMenu={() => setTab('menu')} />}
        {tab === 'info' && <InfoPage settings={settings} onMenu={() => setTab('menu')} />}
      </div>

      {count > 0 && !open && tab === 'menu' && (
        <button className="cartbar" onClick={() => setTab('cart')}>
          <span className="cb-count" key={count}>{count}</span>
          <span className="cb-label">Savatni ko‘rish</span>
          <b><Num v={sub} /></b>
          <Icon n="chevR" size={18} sw={2} />
        </button>
      )}
      {!open && <TabBar tab={tab} setTab={setTab} count={count} />}

      {detail && <Detail it={detail.it} origin={detail.origin} q={cart[detail.it.id]} change={change} onClose={() => setDetail(null)} />}
      {step && (
        <Sheet onClose={closeAll} tall>
          <div key={step} className="step">
            {step === 'form' && <Checkout lines={lines} sub={sub} mode={mode} setMode={setMode} settings={settings} user={tg?.initDataUnsafe?.user}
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
