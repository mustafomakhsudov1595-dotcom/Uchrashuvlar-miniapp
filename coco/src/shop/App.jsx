import { useEffect, useMemo, useState, useCallback } from 'react';
import { api, money } from '../shared/api.js';
import { openExternal, haptic, notify, onBack, tg } from '../shared/tg.js';
import { Icon } from '../shared/Icons.jsx';

const loadCart = () => { try { return JSON.parse(localStorage.getItem('coco-cart')) || {}; } catch { return {}; } };

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('menu');
  const [cat, setCat] = useState(0);
  const [open, setOpen] = useState(null); // product
  const [checkout, setCheckout] = useState(false);
  const [done, setDone] = useState(null);
  const [cart, setCart] = useState(loadCart); // {productId: qty}
  const [toast, setToast] = useState('');

  useEffect(() => { api('/shop').then(setData).catch((e) => setError(e.message)); }, []);
  useEffect(() => { try { localStorage.setItem('coco-cart', JSON.stringify(cart)); } catch {} }, [cart]);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 1800); return () => clearTimeout(t); } }, [toast]);

  // Telegram "orqaga" tugmasi
  useEffect(() => {
    const h = open ? () => setOpen(null) : checkout ? () => setCheckout(false) : done ? () => setDone(null) : tab !== 'menu' ? () => setTab('menu') : null;
    return onBack(h);
  }, [open, checkout, done, tab]);

  const products = data?.products || [];
  const lines = useMemo(
    () => Object.entries(cart).map(([id, qty]) => ({ p: products.find((x) => x.id === +id), qty })).filter((l) => l.p),
    [cart, products],
  );
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * l.p.price, 0);

  const add = useCallback((p, d = 1) => {
    haptic();
    setCart((c) => {
      const q = (c[p.id] || 0) + d;
      const n = { ...c };
      if (q <= 0) delete n[p.id]; else n[p.id] = Math.min(q, 50);
      return n;
    });
  }, []);

  if (error) return <div className="empty"><div className="big"><Icon n="info" size={36} /></div><p>{error}</p></div>;
  if (!data) return (
    <div className="page">
      <div className="hero sk" style={{ height: 190, borderRadius: '0 0 34px 34px' }} />
      <div className="grid">{[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ aspectRatio: '1/1.3' }} />)}</div>
    </div>
  );

  const shop = data.shop;
  const shown = cat ? products.filter((p) => p.categoryId === cat) : products;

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
            <div className="chips">
              <button className={!cat ? 'on' : ''} onClick={() => setCat(0)}>Hammasi</button>
              {data.categories.map((c) => (
                <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.name}</button>
              ))}
            </div>
            {!shown.length && <div className="empty"><div className="big"><Icon n="box" size={36} /></div><p>Bu kategoriyada hozircha mahsulot yo'q</p></div>}
            <div className="grid">
              {shown.map((p, i) => (
                <article key={p.id} className="card prod" style={{ animationDelay: i * 60 + 'ms' }} onClick={() => setOpen(p)}>
                  <div className="ph">
                    <img src={p.images[0]} alt={p.name} loading="lazy" />
                    <span className="pill">{money(p.price)}</span>
                    {cart[p.id] ? (
                      <div className="qty float" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => add(p, -1)}><Icon n="minus" size={16} sw={2.6} /></button><b>{cart[p.id]}</b><button onClick={() => add(p, 1)}><Icon n="plus" size={16} sw={2.6} /></button>
                      </div>
                    ) : (
                      <button className="addfab" aria-label="Savatga" onClick={(e) => { e.stopPropagation(); add(p); setToast("Savatga qo'shildi"); }}><Icon n="plus" size={22} sw={2.6} /></button>
                    )}
                  </div>
                  <div className="prod-body">
                    <h3>{p.name}</h3>
                    <span className="muted small">{data.categories.find((c) => c.id === p.categoryId)?.name}</span>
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
                {lines.map(({ p, qty }) => (
                  <div key={p.id} className="card line">
                    <img src={p.images[0]} alt="" />
                    <div className="grow">
                      <h3>{p.name}</h3>
                      <div className="muted">{money(p.price)}</div>
                      <div className="qty"><button onClick={() => add(p, -1)}><Icon n="minus" size={16} sw={2.6} /></button><b>{qty}</b><button onClick={() => add(p, 1)}><Icon n="plus" size={16} sw={2.6} /></button></div>
                    </div>
                    <b className="lt">{money(p.price * qty)}</b>
                  </div>
                ))}
                <div className="card sum"><span>Jami</span><b>{money(total)}</b></div>
                <button className="btn block" onClick={() => setCheckout(true)}>Buyurtma berish <Icon n="right" size={18} sw={2.6} /></button>
              </>
            )}
          </>
        )}

        {tab === 'info' && <Info shop={shop} />}
        {tab === 'orders' && <Orders />}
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
        <Product p={open} qty={cart[open.id] || 0} add={add} close={() => setOpen(null)}
          category={data.categories.find((c) => c.id === open.categoryId)?.name} />
      )}
      {checkout && (
        <Checkout lines={lines} total={total} close={() => setCheckout(false)}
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

function Product({ p, qty, add, close, category }) {
  const [i, setI] = useState(0);
  return (
    <div className="sheet-bg" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="gallery">
          <img src={p.images[i]} alt={p.name} />
          {p.images.length > 1 && (
            <div className="dots">{p.images.map((_, k) => <button key={k} className={k === i ? 'on' : ''} onClick={() => setI(k)} />)}</div>
          )}
          <button className="x" onClick={close} aria-label="Yopish"><Icon n="x" size={18} sw={2.4} /></button>
        </div>
        {p.images.length > 1 && (
          <div className="thumbs-row">
            {p.images.map((u, k) => <button key={u} className={k === i ? 'on' : ''} onClick={() => setI(k)}><img src={u} alt="" /></button>)}
          </div>
        )}
        <div className="pad">
          {category && <div className="tagc">{category}</div>}
          <h2 className="serif pname">{p.name}</h2>
          <div className="price big">{money(p.price)}</div>
          {p.description && <p className="muted pdesc">{p.description}</p>}
        </div>
        <div className="buybar">
          {qty ? (
            <>
              <div className="qty lg"><button onClick={() => add(p, -1)}><Icon n="minus" size={18} sw={2.6} /></button><b>{qty}</b><button onClick={() => add(p, 1)}><Icon n="plus" size={18} sw={2.6} /></button></div>
              <button className="btn grow" onClick={close}>Tayyor · {money(p.price * qty)}</button>
            </>
          ) : (
            <button className="btn block" onClick={() => add(p)}><Icon n="bag" size={19} />Savatga qo'shish</button>
          )}
        </div>
      </div>
    </div>
  );
}

function Checkout({ lines, total, close, onDone }) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem('coco-contact')) || {}; } catch { return {}; } })();
  const [f, setF] = useState({
    name: saved.name || tg?.initDataUnsafe?.user?.first_name || '', phone: saved.phone || '+998',
    delivery: 'pickup', address: '', date: '', comment: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit() {
    setBusy(true); setErr('');
    try {
      const r = await api('/orders', { method: 'POST', body: { ...f, items: lines.map((l) => ({ id: l.p.id, qty: l.qty })) } });
      try { localStorage.setItem('coco-contact', JSON.stringify({ name: f.name, phone: f.phone })); } catch {}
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
          <button className={f.delivery === 'delivery' ? 'on' : ''} onClick={() => setF({ ...f, delivery: 'delivery' })}><Icon n="truck" size={18} /> Yetkazib bering</button>
        </div>
        {f.delivery === 'delivery' && <label className="field"><span>Manzil</span><textarea className="input" value={f.address} onChange={set('address')} placeholder="Ko'cha, uy, mo'ljal" /></label>}
        <label className="field"><span>Qachonga kerak? (sana va vaqt)</span><input className="input" value={f.date} onChange={set('date')} placeholder="Masalan: ertaga 18:00" /></label>
        <label className="field"><span>Izoh (ixtiyoriy)</span><textarea className="input" value={f.comment} onChange={set('comment')} placeholder="Tortdagi yozuv, ism va hokazo" /></label>
        <div className="card sum"><span>Jami</span><b>{money(total)}</b></div>
        {err && <p className="err">{err}</p>}
        <button className="btn block" disabled={busy} onClick={submit}>{busy ? 'Yuborilmoqda…' : 'Buyurtmani yuborish'}</button>
        </div>
      </div>
    </div>
  );
}

function Info({ shop }) {
  const rows = [
    ['phone', 'Telefon', shop.phone, () => { location.href = 'tel:' + shop.phone; }],
    ['pin', 'Lokatsiya', 'Xaritada ochish', () => openExternal(shop.location)],
    ['send', 'Telegram', '@coco_sweethome', () => openExternal(shop.telegram)],
    ['insta', 'Instagram', '@coco_sweeth0me', () => openExternal(shop.instagram)],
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
      <a className="btn block" style={{ marginTop: 16 }} href={'tel:' + shop.phone}><Icon n="phone" size={19} />Qo'ng'iroq qilish</a>
    </>
  );
}

const ST = { new: 'Yangi', confirmed: 'Tasdiqlangan', ready: 'Tayyor', delivered: 'Topshirildi', cancelled: 'Bekor qilingan' };
function Orders() {
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/my-orders').then(setList).catch((e) => setErr(e.message)); }, []);
  if (err) return <div className="empty"><p>{err}</p></div>;
  if (!list) return <div className="sk" style={{ height: 120, marginTop: 20 }} />;
  if (!list.length) return <div className="empty"><div className="big"><Icon n="list" size={36} /></div><p>Hali buyurtmalar yo'q</p></div>;
  return (
    <>
      <h2 className="title">Buyurtmalarim</h2>
      {list.map((o) => (
        <div key={o.id} className="card order">
          <div className="row between"><b className="serif">Buyurtma #{o.id}</b><span className={'st ' + o.status}>{ST[o.status]}</span></div>
          <div className="muted">{new Date(o.createdAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</div>
          {o.items.map((i) => <div key={i.id}>{i.name} × {i.qty}</div>)}
          <b className="price">{money(o.total)}</b>
        </div>
      ))}
    </>
  );
}
