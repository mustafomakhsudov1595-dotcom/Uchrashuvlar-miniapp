import { useEffect, useMemo, useState, useCallback } from 'react';
import { api, money } from '../shared/api.js';
import { openExternal, haptic, notify, onBack, tg, confirmDialog } from '../shared/tg.js';
import { Icon } from '../shared/Icons.jsx';

const loadCache = () => { try { return JSON.parse(localStorage.getItem('coco-shop-cache')); } catch { return null; } };
const loadCart = () => {
  try {
    const raw = JSON.parse(localStorage.getItem('coco-cart')) || {};
    return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.includes(':') ? k : k + ':0', v])); // eski formatni o'tkazish
  } catch { return {}; }
};
const loadFavs = () => { try { return JSON.parse(localStorage.getItem('coco-favs')) || []; } catch { return []; } };
const key = (p, opt = 0) => `${p.id}:${opt}`;
const unit = (p, opt = 0) => (p.options?.length ? (p.options[opt] || p.options[0]).price : p.price);
const fromPrice = (p) => (p.options?.length ? Math.min(...p.options.map((o) => o.price)) : p.price);

export default function App() {
  const [data, setData] = useState(loadCache);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('menu');
  const [cat, setCat] = useState(0);
  const [open, setOpen] = useState(null); // product
  const [checkout, setCheckout] = useState(false);
  const [done, setDone] = useState(null);
  const [cart, setCart] = useState(loadCart); // {'id:opt': qty}
  const [favs, setFavs] = useState(loadFavs);
  const [toast, setToast] = useState('');

  useEffect(() => {
    api('/shop').then((d) => { setData(d); try { localStorage.setItem('coco-shop-cache', JSON.stringify(d)); } catch {} })
      .catch((e) => { if (!loadCache()) setError(e.message); });
  }, []);
  useEffect(() => { try { localStorage.setItem('coco-favs', JSON.stringify(favs)); } catch {} }, [favs]);
  useEffect(() => { try { localStorage.setItem('coco-cart', JSON.stringify(cart)); } catch {} }, [cart]);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 1800); return () => clearTimeout(t); } }, [toast]);

  // Telegram "orqaga" tugmasi
  useEffect(() => {
    const h = open ? () => setOpen(null) : checkout ? () => setCheckout(false) : done ? () => setDone(null) : tab !== 'menu' ? () => setTab('menu') : null;
    return onBack(h);
  }, [open, checkout, done, tab]);

  const products = data?.products || [];
  const lines = useMemo(
    () => Object.entries(cart).map(([k, qty]) => {
      const [id, opt] = k.split(':').map(Number);
      const p = products.find((x) => x.id === id);
      return p && { k, p, opt: p.options?.[opt] ? opt : 0, qty };
    }).filter(Boolean),
    [cart, products],
  );
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * unit(l.p, l.opt), 0);
  const inCart = (p) => lines.filter((l) => l.p.id === p.id).reduce((s, l) => s + l.qty, 0);

  const add = useCallback((p, d = 1, opt = 0) => {
    haptic();
    setCart((c) => {
      const k = key(p, opt);
      const q = (c[k] || 0) + d;
      const n = { ...c };
      if (q <= 0) delete n[k]; else n[k] = Math.min(q, 50);
      return n;
    });
  }, []);
  const toggleFav = (p) => { haptic(); setFavs((f) => (f.includes(p.id) ? f.filter((x) => x !== p.id) : [...f, p.id])); };

  if (error) return <div className="empty"><div className="big"><Icon n="info" size={36} /></div><p>{error}</p></div>;
  if (!data) return (
    <div className="page">
      <div className="hero sk" style={{ height: 190, borderRadius: '0 0 34px 34px' }} />
      <div className="grid">{[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ aspectRatio: '1/1.3' }} />)}</div>
    </div>
  );

  const shop = data.shop;
  const st = data.settings || { open: true, banner: '', deliveryFee: 0, minLeadHours: 3, hours: '' };
  const term = q.trim().toLowerCase();
  const shown = products.filter((p) => (cat === -1 ? favs.includes(p.id) : !cat || p.categoryId === cat) && (!term || (p.name + ' ' + p.description).toLowerCase().includes(term)));

  return (
    <>
      <div className="page">
        {tab === 'menu' && (
          <>
            <header className="hero">
              <div className="brand">
                <img className="logo" src="/img/logo.jpg" alt="COCO" />
                <div><h1>COCO</h1><p className="tag">Made with love</p></div>
              </div>
              <div className="quick">
                <a href={'tel:' + shop.phone}><Icon n="phone" size={16} />Qo'ng'iroq</a>
                <button onClick={() => openExternal(shop.location)}><Icon n="pin" size={16} />Lokatsiya</button>
                <button onClick={() => openExternal(shop.instagram)}><Icon n="insta" size={16} />Instagram</button>
              </div>
            </header>
            {!st.open && <div className="notice closed"><Icon n="clock" size={18} /><span>Hozir buyurtmalar qabul qilinmayapti.{st.hours ? ' Ish vaqti: ' + st.hours : ''}</span></div>}
            {st.open && st.banner && <div className="notice"><Icon n="megaphone" size={18} /><span>{st.banner}</span></div>}
            <div className="searchbar">
              <Icon n="search" size={18} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tort qidirish…" enterKeyHint="search" />
              {q && <button onClick={() => setQ('')} aria-label="Tozalash"><Icon n="x" size={16} sw={2.6} /></button>}
            </div>
            <div className="chips">
              <button className={!cat ? 'on' : ''} onClick={() => setCat(0)}>Hammasi</button>
              {favs.length > 0 && <button className={cat === -1 ? 'on' : ''} onClick={() => setCat(-1)}><Icon n="heart" size={14} sw={2.4} /> Saralangan</button>}
              {data.categories.map((c) => (
                <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.name}</button>
              ))}
            </div>
            {!shown.length && <div className="empty"><div className="big"><Icon n="box" size={36} /></div><p>{term ? 'Hech narsa topilmadi' : "Bu kategoriyada hozircha mahsulot yo'q"}</p></div>}
            <div className="grid">
              {shown.map((p, i) => (
                <article key={p.id} className={'card prod' + (p.badge === 'Tugagan' ? ' soldout' : '')} style={{ animationDelay: i * 60 + 'ms' }} onClick={() => setOpen(p)}>
                  <div className="ph">
                    <img src={p.images[0]} alt={p.name} loading="lazy" />
                    {p.badge && <span className={'badge b-' + p.badge}>{p.badge}</span>}
                    <button className={'heart' + (favs.includes(p.id) ? ' on' : '')} aria-label="Saralangan" onClick={(e) => { e.stopPropagation(); toggleFav(p); }}><Icon n="heart" size={18} sw={2.2} /></button>
                    {p.badge === 'Tugagan' ? null : !p.options?.length && cart[key(p)] ? (
                      <div className="qty float" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => add(p, -1)}><Icon n="minus" size={16} sw={2.6} /></button><b>{cart[key(p)]}</b><button onClick={() => add(p, 1)}><Icon n="plus" size={16} sw={2.6} /></button>
                      </div>
                    ) : (
                      <button className="addfab" aria-label="Savatga" onClick={(e) => { e.stopPropagation(); if (p.options?.length) return setOpen(p); add(p); setToast("Savatga qo'shildi"); }}>
                        <Icon n="plus" size={22} sw={2.6} />{inCart(p) > 0 && <i>{inCart(p)}</i>}
                      </button>
                    )}
                  </div>
                  <div className="prod-body">
                    <h3>{p.name}</h3>
                    <span className="muted small">{data.categories.find((c) => c.id === p.categoryId)?.name}</span>
                    <div className="price">{p.options?.length ? <small>dan </small> : null}{money(fromPrice(p))}</div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {tab === 'cart' && (
          <>
            <h2 className="title">Savat</h2>
            {!lines.length ? (
              <div className="empty"><div className="big"><Icon n="bag" size={36} /></div><p>Savat bo'sh</p><button className="btn" onClick={() => setTab('menu')}>Menyuga o'tish</button></div>
            ) : (
              <>
                {lines.map(({ k, p, opt, qty }) => (
                  <div key={k} className="card line">
                    <img src={p.images[0]} alt="" />
                    <div className="grow">
                      <h3>{p.name}</h3>
                      <div className="muted small">{p.options?.length ? p.options[opt].label + ' · ' : ''}{money(unit(p, opt))}</div>
                      <div className="qty"><button onClick={() => add(p, -1, opt)}><Icon n="minus" size={16} sw={2.6} /></button><b>{qty}</b><button onClick={() => add(p, 1, opt)}><Icon n="plus" size={16} sw={2.6} /></button></div>
                    </div>
                    <b className="lt">{money(unit(p, opt) * qty)}</b>
                  </div>
                ))}
                <div className="card sum"><span>Jami</span><b>{money(total)}</b></div>
                {!st.open && <div className="notice closed"><Icon n="clock" size={18} /><span>Hozir buyurtmalar qabul qilinmayapti</span></div>}
                <button className="btn block" disabled={!st.open} onClick={() => setCheckout(true)}>Buyurtma berish <Icon n="right" size={18} sw={2.6} /></button>
              </>
            )}
          </>
        )}

        {tab === 'info' && <Info shop={shop} hours={st.hours} />}
        {tab === 'orders' && <Orders products={products} onRepeat={(items) => { items.forEach((i) => { const p = products.find((x) => x.id === i.id); const o = Math.max(0, (p?.options || []).findIndex((x) => x.label === i.option)); setCart((c) => ({ ...c, [`${i.id}:${o}`]: Math.min(50, (c[`${i.id}:${o}`] || 0) + i.qty) })); }); setTab('cart'); setToast('Savatga qo\'shildi'); }} />}
      </div>

      {toast && <div className="toast"><Icon n="check" size={16} sw={3} />{toast}</div>}

      {tab === 'menu' && count > 0 && (
        <button className="cartbar" onClick={() => setTab('cart')}>
          <span className="cb-ico"><Icon n="bag" size={20} /><i>{count}</i></span>
          <span className="grow">Savatni ko'rish</span>
          <b>{money(total)}</b>
        </button>
      )}
      <nav className="tabbar">
        <Tab id="menu" tab={tab} set={setTab} icon="grid" label="Menyu" />
        <Tab id="cart" tab={tab} set={setTab} icon="bag" label="Savat" badge={count} />
        <Tab id="orders" tab={tab} set={setTab} icon="list" label="Buyurtma" />
        <Tab id="info" tab={tab} set={setTab} icon="info" label="Ma'lumot" />
      </nav>

      {open && (
        <Product p={open} cart={cart} add={add} fav={favs.includes(open.id)} toggleFav={() => toggleFav(open)} close={() => setOpen(null)}
          category={data.categories.find((c) => c.id === open.categoryId)?.name} />
      )}
      {checkout && (
        <Checkout lines={lines} total={total} settings={st} close={() => setCheckout(false)}
          onDone={(id) => { notify(); setCart({}); setCheckout(false); setTab('menu'); setDone(id); }} />
      )}
      {done && (
        <div className="sheet-bg" onClick={() => setDone(null)}>
          <div className="sheet done" onClick={(e) => e.stopPropagation()}>
            <div className="okmark"><Icon n="check" size={38} sw={3} /></div>
            <h2 className="serif">Buyurtma qabul qilindi!</h2>
            <p className="muted">Buyurtma raqami: <b>#{done}</b>. Tez orada siz bilan bog'lanamiz.</p>
            <button className="btn block" onClick={() => setDone(null)}>Yaxshi</button>
          </div>
        </div>
      )}
    </>
  );
}

function Tab({ id, tab, set, icon, label, badge }) {
  return (
    <button className={tab === id ? 'on' : ''} onClick={() => { haptic(); set(id); }}>
      <span className="ico"><Icon n={icon} size={21} />{badge > 0 && <i>{badge}</i>}</span>
      <small>{label}</small>
    </button>
  );
}

function Product({ p, cart, add, close, category, fav, toggleFav }) {
  const [i, setI] = useState(0);
  const [opt, setOpt] = useState(0);
  const [x0, setX0] = useState(null);
  const swipe = (e) => {
    if (x0 === null || p.images.length < 2) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) setI((k) => (dx < 0 ? Math.min(k + 1, p.images.length - 1) : Math.max(k - 1, 0)));
    setX0(null);
  };
  const qty = cart[key(p, opt)] || 0;
  const price = unit(p, opt);
  return (
    <div className="sheet-bg" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="gallery" onTouchStart={(e) => setX0(e.touches[0].clientX)} onTouchEnd={swipe}>
          <img src={p.images[i]} alt={p.name} />
          {p.images.length > 1 && (
            <div className="dots">{p.images.map((_, k) => <button key={k} className={k === i ? 'on' : ''} onClick={() => setI(k)} />)}</div>
          )}
          <button className="x" onClick={close} aria-label="Yopish"><Icon n="x" size={18} sw={2.4} /></button>
          <button className={'x l' + (fav ? ' fav' : '')} onClick={toggleFav} aria-label="Saralangan"><Icon n="heart" size={18} sw={2.2} /></button>
        </div>
        {p.images.length > 1 && (
          <div className="thumbs-row">
            {p.images.map((u, k) => <button key={u} className={k === i ? 'on' : ''} onClick={() => setI(k)}><img src={u} alt="" /></button>)}
          </div>
        )}
        <div className="pad">
          <div className="row wrap" style={{ gap: 8 }}>
            {category && <div className="tagc">{category}</div>}
            {p.badge && <div className={'tagc b-' + p.badge}>{p.badge}</div>}
          </div>
          <h2 className="serif pname">{p.name}</h2>
          <div className="price big">{money(price)}</div>
          {p.options?.length > 0 && (
            <>
              <div className="lbl">O'lchamni tanlang</div>
              <div className="opts">
                {p.options.map((o, k) => (
                  <button key={o.label} className={k === opt ? 'on' : ''} onClick={() => { haptic(); setOpt(k); }}>
                    <b>{o.label}</b><span>{money(o.price)}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {p.description && <p className="muted pdesc">{p.description}</p>}
        </div>
        <div className="buybar">
          {p.badge === 'Tugagan' ? (
            <button className="btn block" disabled>Hozircha tugagan</button>
          ) : qty ? (
            <>
              <div className="qty lg"><button onClick={() => add(p, -1, opt)}><Icon n="minus" size={18} sw={2.6} /></button><b>{qty}</b><button onClick={() => add(p, 1, opt)}><Icon n="plus" size={18} sw={2.6} /></button></div>
              <button className="btn grow" onClick={close}>Tayyor · {money(price * qty)}</button>
            </>
          ) : (
            <button className="btn block" onClick={() => add(p, 1, opt)}><Icon n="bag" size={19} />Savatga qo'shish · {money(price)}</button>
          )}
        </div>
      </div>
    </div>
  );
}

const pad2 = (n) => String(n).padStart(2, '0');
const toLocal = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const minDate = (h = 3) => toLocal(new Date(Date.now() + h * 3600e3));
const dayAt = (plus, cur, h = 3) => {
  const d = new Date(); d.setDate(d.getDate() + plus);
  const t = cur ? new Date(cur) : null;
  d.setHours(t && !isNaN(t) ? t.getHours() : 18, t && !isNaN(t) ? t.getMinutes() : 0, 0, 0);
  const min = new Date(Date.now() + h * 3600e3);
  return toLocal(d < min ? min : d);
};

function Checkout({ lines, total, settings, close, onDone }) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem('coco-contact')) || {}; } catch { return {}; } })();
  const [f, setF] = useState({
    name: saved.name || tg?.initDataUnsafe?.user?.first_name || '', phone: saved.phone || '+998',
    delivery: saved.address ? 'delivery' : 'pickup', address: saved.address || '', date: '', inscription: '', comment: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promo, setPromo] = useState(null); // {code, discount, label}
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const fee = f.delivery === 'delivery' ? settings.deliveryFee || 0 : 0;
  const discount = promo?.discount || 0;
  async function applyPromo() {
    setErr('');
    try { setPromo(await api('/promo', { method: 'POST', body: { code: promoCode, items: lines.map((l) => ({ id: l.p.id, opt: l.opt, qty: l.qty })) } })); notify(); }
    catch (e) { setPromo(null); setErr(e.message); notify('error'); }
  }

  async function submit() {
    if (!f.name.trim()) return setErr('Ismingizni kiriting');
    if (f.phone.replace(/\D/g, '').length < 9) return setErr("Telefon raqamini to'liq kiriting");
    if (f.delivery === 'delivery' && !f.address.trim()) return setErr('Manzilni kiriting');
    if (!f.date) return setErr('Qachonga kerakligini tanlang');
    setBusy(true); setErr('');
    try {
      const r = await api('/orders', { method: 'POST', body: { ...f, date: new Date(f.date).toISOString(), promo: promo?.code || '', items: lines.map((l) => ({ id: l.p.id, opt: l.opt, qty: l.qty })) } });
      try { localStorage.setItem('coco-contact', JSON.stringify({ name: f.name, phone: f.phone, address: f.delivery === 'delivery' ? f.address : saved.address || '' })); } catch {}
      onDone(r.id);
    } catch (e) { setErr(e.message); notify('error'); setBusy(false); }
  }

  return (
    <div className="sheet-bg" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="pad">
        <h2 className="title">Buyurtmani rasmiylashtirish</h2>
        <label className="field"><span>Ismingiz</span><input className="input" value={f.name} onChange={set('name')} /></label>
        <label className="field"><span>Telefon</span><input className="input" type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} /></label>
        <div className="seg">
          <button className={f.delivery === 'pickup' ? 'on' : ''} onClick={() => setF({ ...f, delivery: 'pickup' })}><Icon n="store" size={18} /> Olib ketaman</button>
          <button className={f.delivery === 'delivery' ? 'on' : ''} onClick={() => setF({ ...f, delivery: 'delivery' })}><Icon n="truck" size={18} /> Yetkazib bering{settings.deliveryFee > 0 && <small> +{money(settings.deliveryFee)}</small>}</button>
        </div>
        {f.delivery === 'delivery' && <label className="field"><span>Manzil</span><textarea className="input" value={f.address} onChange={set('address')} placeholder="Ko'cha, uy, mo'ljal" /></label>}
        <label className="field"><span>Qachonga kerak? <em className="hint">(kamida {settings.minLeadHours} soat oldin)</em></span>
          <input className="input" type="datetime-local" min={minDate(settings.minLeadHours)} value={f.date} onChange={set('date')} />
        </label>
        <div className="quickdates">
          {[['Bugun', 0], ['Ertaga', 1], ['Indinga', 2]].map(([l, d]) => (
            <button key={l} type="button" onClick={() => setF({ ...f, date: dayAt(d, f.date, settings.minLeadHours) })}>{l}</button>
          ))}
        </div>
        <label className="field"><span>Tort ustidagi yozuv (ixtiyoriy)</span><input className="input" maxLength={120} value={f.inscription} onChange={set('inscription')} placeholder="Masalan: Xadicha, 5 yosh" /></label>
        <label className="field"><span>Izoh (ixtiyoriy)</span><textarea className="input" value={f.comment} onChange={set('comment')} placeholder="Tortdagi yozuv, ism va hokazo" /></label>
        <div className="promo">
          {promo ? (
            <div className="promo-ok"><Icon n="check" size={16} sw={3} /> <b>{promo.code}</b> {promo.label}<button onClick={() => { setPromo(null); setPromoCode(''); }}>Olib tashlash</button></div>
          ) : (
            <>
              <input className="input" value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="Promokod" />
              <button className="btn dark sm" disabled={!promoCode.trim()} onClick={applyPromo}>Qo'llash</button>
            </>
          )}
        </div>
        <div className="card sum two">
          <div className="rowb"><span>Mahsulotlar</span><span>{money(total)}</span></div>
          {discount > 0 && <div className="rowb ok"><span>Chegirma</span><span>−{money(discount)}</span></div>}
          {fee > 0 && <div className="rowb"><span>Yetkazish</span><span>{money(fee)}</span></div>}
          <div className="rowb tot"><span>Jami</span><b>{money(total - discount + fee)}</b></div>
        </div>
        {err && <p className="err">{err}</p>}
        <button className="btn block" disabled={busy} onClick={submit}>{busy ? 'Yuborilmoqda…' : 'Buyurtmani yuborish'}</button>
        </div>
      </div>
    </div>
  );
}

function Info({ shop, hours }) {
  const rows = [
    ['phone', 'Telefon', shop.phone, () => { location.href = 'tel:' + shop.phone; }],
    ['pin', 'Lokatsiya', 'Xaritada ochish', () => openExternal(shop.location)],
    ['send', 'Telegram', '@coco_sweethome', () => openExternal(shop.telegram)],
    ['insta', 'Instagram', '@coco_sweeth0me', () => openExternal(shop.instagram)],
    ...(hours ? [['clock', 'Ish vaqti', hours, () => {}]] : []),
  ];
  return (
    <>
      <div className="hero center">
        <img className="logo xl" src="/img/logo.jpg" alt="COCO" />
        <h1>COCO</h1><p className="tag">Made with love</p>
      </div>
      <div className="card list">
        {rows.map(([i, t, v, fn]) => (
          <button key={t} onClick={fn}>
            <span className="ib"><Icon n={i} size={20} /></span>
            <span className="grow"><small>{t}</small><b>{v}</b></span>
            <span className="muted"><Icon n="right" size={18} /></span>
          </button>
        ))}
      </div>
      <button className="btn block dark" style={{ marginTop: 16 }} onClick={() => openExternal('https://t.me/share/url?url=' + encodeURIComponent('https://t.me/cocosweets_bot') + '&text=' + encodeURIComponent('COCO — mazali tortlar buyurtmasi 🎂'))}><Icon n="send" size={18} />Do'stlarga yuborish</button>
      <a className="btn block" style={{ marginTop: 12 }} href={'tel:' + shop.phone}><Icon n="phone" size={19} />Qo'ng'iroq qilish</a>
    </>
  );
}

const ST = { new: 'Yangi', confirmed: 'Tasdiqlangan', ready: 'Tayyor', delivered: 'Topshirildi', cancelled: 'Bekor qilingan' };
const STEPS = ['new', 'confirmed', 'ready', 'delivered'];
const fmtWhen = (d) => { const t = new Date(d); return isNaN(t) ? d : t.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }); };

function Orders({ products, onRepeat }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => api('/my-orders').then(setList).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);
  async function cancel(o) {
    if (!(await confirmDialog('Buyurtma bekor qilinsinmi?'))) return;
    try { await api(`/orders/${o.id}/cancel`, { method: 'POST' }); notify(); load(); } catch (e) { alert(e.message); }
  }
  if (err) return <div className="empty"><p>{err}</p></div>;
  if (!list) return <div className="sk" style={{ height: 120, marginTop: 20 }} />;
  if (!list.length) return <div className="empty"><div className="big"><Icon n="list" size={36} /></div><p>Hali buyurtmalar yo'q</p></div>;
  return (
    <>
      <h2 className="title">Buyurtmalarim</h2>
      {list.map((o) => {
        const step = STEPS.indexOf(o.status);
        const canRepeat = o.items.some((i) => products.some((p) => p.id === i.id));
        return (
          <div key={o.id} className="card order">
            <div className="row between"><b className="serif">Buyurtma #{o.id}</b><span className={'st ' + o.status}>{ST[o.status]}</span></div>
            {o.status !== 'cancelled' && (
              <div className="steps">{STEPS.map((k, i) => <i key={k} className={i <= step ? 'on' : ''} title={ST[k]} />)}</div>
            )}
            {o.items.map((i) => <div key={i.id + (i.option || '')} className="oi"><span>{i.name}{i.option ? ' (' + i.option + ')' : ''} × {i.qty}</span><span className="muted">{money(i.price * i.qty)}</span></div>)}
            {o.date && <div className="meta muted"><Icon n="clock" size={15} />{fmtWhen(o.date)}</div>}
            {o.inscription && <div className="meta muted">✍️ «{o.inscription}»</div>}
            {o.discount > 0 && <div className="meta muted">Promokod {o.promo}: −{money(o.discount)}</div>}
            <div className="row between"><span className="muted small">{fmtWhen(o.createdAt)}</span><b className="price">{money(o.total)}</b></div>
            <div className="row">
              {canRepeat && <button className="btn sm ghost grow" onClick={() => onRepeat(o.items.filter((i) => products.some((p) => p.id === i.id)))}><Icon n="repeat" size={15} />Qayta buyurtma</button>}
              {o.status === 'new' && <button className="btn sm danger" onClick={() => cancel(o)}>Bekor qilish</button>}
            </div>
          </div>
        );
      })}
    </>
  );
}
