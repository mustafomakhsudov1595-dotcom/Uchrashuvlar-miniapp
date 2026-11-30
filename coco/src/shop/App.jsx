import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { api, money } from '../shared/api.js';
import { openExternal, haptic, notify, onBack, initData } from '../shared/tg.js';
import { Icon } from '../shared/Icons.jsx';
import { Checkout, Orders } from './flows.jsx';
import { thumbOf } from '../shared/img.js';

const IN_TG = !!initData;
const loadCache = () => { try { return JSON.parse(localStorage.getItem('coco-shop-cache')); } catch { return null; } };
const loadCart = () => {
  try {
    const raw = JSON.parse(localStorage.getItem('coco-cart')) || {};
    return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.includes(':') ? k : k + ':0', v]));
  } catch { return {}; }
};
const loadFavs = () => { try { return JSON.parse(localStorage.getItem('coco-favs')) || []; } catch { return []; } };
const key = (p, opt = 0) => `${p.id}:${opt}`;
const unit = (p, opt = 0) => (p.options?.length ? (p.options[opt] || p.options[0]).price : p.price);
// Set tarkibidagi mahsulotlar alohida sotib olinsa qancha bo'lishi (hammasi mavjud mahsulotga bog'langan bo'lsa)
const contentPrice = (c, all) => {
  const p = all.find((x) => x.id === c.productId);
  if (!p) return 0;
  return p.options?.length ? (p.options.find((o) => o.label === c.option) || p.options[0]).price : p.price;
};
const setSaving = (set, all) => {
  const c = set.contents || [];
  if (!c.length) return 0;
  const sep = c.reduce((t, x) => t + contentPrice(x, all) * x.qty, 0);
  const price = fromPrice(set);
  return sep > price ? sep - price : 0;
};
const fromPrice = (p) => (p.options?.length ? Math.min(...p.options.map((o) => o.price)) : p.price);

// Ekranga kirganda yumshoq paydo bo'lish
function useReveal(dep) {
  useEffect(() => {
    const els = [...document.querySelectorAll('.rv:not(.in)')];
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [dep]);
}

export default function App({ introOpen }) {
  const [data, setData] = useState(loadCache);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('menu');
  const [cat, setCat] = useState(0);
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(null);
  const [checkout, setCheckout] = useState(false);
  const [done, setDone] = useState(null);
  const [cart, setCart] = useState(loadCart);
  const [favs, setFavs] = useState(loadFavs);
  const [toast, setToast] = useState('');
  const menuRef = useRef(null);
  const heroRef = useRef(null);
  const progRef = useRef(null);
  const [bar, setBar] = useState(false);
  const [origin, setOrigin] = useState({ x: 200, y: 400 });

  useEffect(() => {
    api('/shop').then((d) => { setData(d); try { localStorage.setItem('coco-shop-cache', JSON.stringify(d)); } catch {} })
      .catch((e) => { if (!loadCache()) setError(e.message); });
  }, []);
  useEffect(() => { try { localStorage.setItem('coco-favs', JSON.stringify(favs)); } catch {} }, [favs]);
  useEffect(() => { try { localStorage.setItem('coco-cart', JSON.stringify(cart)); } catch {} }, [cart]);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 1800); return () => clearTimeout(t); } }, [toast]);
  useEffect(() => {
    const h = open ? () => setOpen(null) : checkout ? () => setCheckout(false) : done ? () => setDone(null) : tab !== 'menu' ? () => setTab('menu') : null;
    return onBack(h);
  }, [open, checkout, done, tab]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; }, [open]);
  useReveal((data?.products?.length || 0) + tab + cat + q);
  useEffect(() => {
    if (tab !== 'menu') { setBar(false); return; }
    let raf = 0, on = false;
    const tick = () => {
      raf = 0;
      const y = window.scrollY;
      const h = heroRef.current?.offsetHeight || 600;
      heroRef.current?.style.setProperty('--py', Math.min(y, h));
      const should = y > h - 140;
      if (should !== on) { on = should; setBar(should); }
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progRef.current) progRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [tab, !!data]); // eslint-disable-line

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
      const nq = (c[k] || 0) + d;
      const n = { ...c };
      if (nq <= 0) delete n[k]; else n[k] = Math.min(nq, 50);
      return n;
    });
  }, []);
  const toggleFav = (p) => { haptic(); setFavs((f) => (f.includes(p.id) ? f.filter((x) => x !== p.id) : [...f, p.id])); };

  if (error) return <div className="empty"><div className="big"><Icon n="info" size={36} /></div><p>{error}</p></div>;
  if (!data) return <div className="splash"><img src="/img/logo.jpg" alt="COCO" /><span>COCO</span></div>;

  const shop = data.shop;
  const st = data.settings || { open: true, banner: '', deliveryFee: 0, minLeadHours: 3, hours: '' };
  const term = q.trim().toLowerCase();
  const sets = products.filter((p) => p.kind === 'set');
  const goods = products.filter((p) => p.kind !== 'set');
  const showSets = sets.length > 0 && cat === 0 && !term;
  const shown = goods.filter((p) => (cat === -1 ? favs.includes(p.id) : !cat || p.categoryId === cat) && (!term || (p.name + ' ' + p.description).toLowerCase().includes(term)));
  const catName = (p) => data.categories.find((c) => c.id === p.categoryId)?.name;
  const openProduct = (p, e) => { if (e) { const r = e.currentTarget.getBoundingClientRect?.(); const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2; setOrigin({ x: Math.max(0, Math.min(window.innerWidth, x)), y: Math.max(0, Math.min(window.innerHeight, y)) }); } setOpen(p); };
  const goMenu = () => menuRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      {tab === 'menu' && (
        <>
          <TopBar show={bar} progRef={progRef} count={count} shop={shop} goCart={() => setTab('cart')} />
          <Hero heroRef={heroRef} go={!introOpen} shop={shop} products={products} st={st} goMenu={goMenu} />
          <Marquee />
          <main className="shell" ref={menuRef}>
            {!st.open && <div className="notice closed rv"><Icon n="clock" size={18} /><span>Hozir buyurtmalar qabul qilinmayapti.{st.hours ? ' Ish vaqti: ' + st.hours : ''}</span></div>}
            {st.open && st.banner && <div className="notice rv"><Icon n="megaphone" size={18} /><span>{st.banner}</span></div>}

            {showSets && (
              <section className="sets-sec">
                <div className="sec-head rv">
                  <span className="kicker">01 — Maxsus takliflar</span>
                  <h2>Mazali <em>setlar</em></h2>
                </div>
                <div className="sets">
                  {sets.map((p) => <SetCard key={p.id} p={p} saving={setSaving(p, products)} open={(e) => openProduct(p, e)} add={() => { if (p.options?.length) return openProduct(p); add(p); setToast("Savatga qo'shildi"); }} inCart={inCart(p)} />)}
                </div>
              </section>
            )}

            <div className="sec-head rv">
              <span className="kicker">{showSets ? '02' : '01'} — Menyu</span>
              <h2>Bizning <em>tortlar</em></h2>
            </div>

            <div className="cats">
              <div className="cats-row">
                <button className={!cat ? 'on' : ''} onClick={() => setCat(0)}>Hammasi</button>
                {favs.length > 0 && <button className={cat === -1 ? 'on' : ''} onClick={() => setCat(-1)}><Icon n="heart" size={13} sw={2.4} /> Saralangan</button>}
                {data.categories.map((c) => <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.name}</button>)}
              </div>
              <button className={'srch' + (searching ? ' on' : '')} aria-label="Qidirish" onClick={() => { setSearching((v) => !v); if (searching) setQ(''); }}><Icon n={searching ? 'x' : 'search'} size={19} /></button>
            </div>
            {searching && (
              <div className="searchbar" style={{ marginBottom: 14 }}>
                <Icon n="search" size={18} />
                <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tort qidirish…" enterKeyHint="search" />
              </div>
            )}

            {!shown.length && <div className="empty"><div className="big"><Icon n="box" size={36} /></div><p>{term ? 'Hech narsa topilmadi' : "Bu bo'limda hozircha mahsulot yo'q"}</p></div>}
            <div className="shelf">
              {shown.map((p) => (
                <article key={p.id} className={'pcard rv' + (p.badge === 'Tugagan' ? ' soldout' : '')} onClick={(e) => openProduct(p, e)}>
                  <div className="arch">
                    <img src={thumbOf(p.images[0])} alt={p.name} loading="lazy" decoding="async" />
                    {p.badge && <span className={'ribbon b-' + p.badge}>{p.badge}</span>}
                    <button className={'heart' + (favs.includes(p.id) ? ' on' : '')} aria-label="Saralangan" onClick={(e) => { e.stopPropagation(); toggleFav(p); }}><Icon n="heart" size={17} sw={2.2} /></button>
                    {p.badge !== 'Tugagan' && (
                      <button className="plus" aria-label="Savatga" onClick={(e) => { e.stopPropagation(); if (p.options?.length) return openProduct(p, e); add(p); setToast("Savatga qo'shildi"); }}>
                        <Icon n="plus" size={20} sw={2.6} />{inCart(p) > 0 && <i>{inCart(p)}</i>}
                      </button>
                    )}
                  </div>
                  <div className="cap">
                    <span className="kicker">{catName(p)}</span>
                    <h3>{p.name}</h3>
                    <div className="pr">{p.options?.length ? <small>dan</small> : null} {money(fromPrice(p))}</div>
                  </div>
                </article>
              ))}
            </div>

            <Reviews data={data.reviews} />

            <section className="bespoke rv">
              <div className="bespoke-txt">
                <span className="kicker">Maxsus buyurtma</span>
                <h2>Orzuingizdagi tort — <em>sizning g'oyangiz</em></h2>
                <p>Rasm yoki g'oyangizni Telegram'da yuboring — tafsilotlarni birgalikda muhokama qilamiz.</p>
                <button className="btn dark" onClick={() => openExternal(shop.telegram)}><Icon n="send" size={17} />Telegram'da yozish</button>
              </div>
              <div className="bespoke-img"><img src="/img/oq-2.jpg" alt="" loading="lazy" /></div>
            </section>

            <section className="story rv">
              <img src="/img/logo.jpg" alt="" className="story-logo" />
              <blockquote>Har bir tort — <em>sevgi bilan</em>, aynan siz uchun.</blockquote>
              <p>Tug'ilgan kun, to'y yoki oddiy bayram — tortingizni tanlang, ismingizni yozib beramiz.</p>
              <div className="steps3">
                <div><b>01</b><span>Tortni tanlang</span></div>
                <div><b>02</b><span>Sana va yozuvni kiriting</span></div>
                <div><b>03</b><span>Biz tayyorlaymiz</span></div>
              </div>
            </section>
            <Contact shop={shop} hours={st.hours} n={showSets ? '03' : '02'} />
          </main>
        </>
      )}

      {tab !== 'menu' && (
        <div className="page inner">
          {tab === 'cart' && (
            <>
              <h2 className="title">Savat</h2>
              {!lines.length ? (
                <div className="empty"><div className="big"><Icon n="bag" size={36} /></div><p>Savat bo'sh</p><button className="btn" onClick={() => setTab('menu')}>Menyuga o'tish</button></div>
              ) : (
                <>
                  {lines.map(({ k, p, opt, qty }) => (
                    <div key={k} className="line">
                      <img src={thumbOf(p.images[0])} alt="" decoding="async" />
                      <div className="grow">
                        <h3>{p.name}</h3>
                        <div className="muted small">{p.options?.length ? p.options[opt].label + ' · ' : ''}{money(unit(p, opt))}</div>
                        <div className="qty"><button onClick={() => add(p, -1, opt)}><Icon n="minus" size={16} sw={2.6} /></button><b>{qty}</b><button onClick={() => add(p, 1, opt)}><Icon n="plus" size={16} sw={2.6} /></button></div>
                      </div>
                      <b className="lt">{money(unit(p, opt) * qty)}</b>
                    </div>
                  ))}
                  {(() => {
                    const sug = products.filter((p) => !lines.some((l) => l.p.id === p.id) && p.badge !== 'Tugagan').slice(0, 8);
                    return sug.length > 0 && (
                      <div className="upsell">
                        <div className="kicker">Yana qo'shing</div>
                        <div className="up-row">
                          {sug.map((p) => (
                            <div key={p.id} className="up-card" onClick={(e) => openProduct(p, e)}>
                              <img src={thumbOf(p.images[0])} alt="" loading="lazy" />
                              <b>{p.name}</b>
                              <span>{money(fromPrice(p))}</span>
                              <button aria-label="Qo'shish" onClick={(e) => { e.stopPropagation(); if (p.options?.length || p.kind === 'set') return openProduct(p, e); add(p); setToast("Savatga qo'shildi"); }}><Icon n="plus" size={16} sw={2.8} /></button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                  <div className="sum"><span>Jami</span><b>{money(total)}</b></div>
                  {!st.open && <div className="notice closed"><Icon n="clock" size={18} /><span>Hozir buyurtmalar qabul qilinmayapti</span></div>}
                  <button className="btn block" disabled={!st.open} onClick={() => setCheckout(true)}>Buyurtma berish <Icon n="right" size={18} sw={2.6} /></button>
                </>
              )}
            </>
          )}
          {tab === 'info' && <Contact shop={shop} hours={st.hours} page />}
          {tab === 'orders' && (
            <Orders products={products} onRepeat={(items) => {
              items.forEach((i) => {
                const p = products.find((x) => x.id === i.id);
                const o = Math.max(0, (p?.options || []).findIndex((x) => x.label === i.option));
                setCart((c) => ({ ...c, [`${i.id}:${o}`]: Math.min(50, (c[`${i.id}:${o}`] || 0) + i.qty) }));
              });
              setTab('cart'); setToast("Savatga qo'shildi");
            }} />
          )}
        </div>
      )}

      {toast && <div className="toast"><Icon n="check" size={16} sw={3} />{toast}</div>}

      {tab === 'menu' && count > 0 && (
        <button className="cartbar" onClick={() => setTab('cart')}>
          <span className="cb-ico"><Icon n="bag" size={19} /><i>{count}</i></span>
          <span className="grow">Savatni ko'rish</span>
          <b>{money(total)}</b>
        </button>
      )}

      <nav className="nav">
        <NavBtn id="menu" tab={tab} set={setTab} icon="grid" label="Menyu" />
        <NavBtn id="cart" tab={tab} set={setTab} icon="bag" label="Savat" badge={count} />
        {IN_TG && <NavBtn id="orders" tab={tab} set={setTab} icon="list" label="Buyurtma" />}
        <NavBtn id="info" tab={tab} set={setTab} icon="pin" label="Aloqa" />
      </nav>

      {open && <Pdp saving={setSaving(open, products)} origin={origin} p={open} cart={cart} add={add} fav={favs.includes(open.id)} toggleFav={() => toggleFav(open)} category={catName(open)} st={st} close={() => setOpen(null)} />}
      {checkout && <Checkout lines={lines} total={total} settings={st} card={shop.card} close={() => setCheckout(false)} onDone={(id, card) => { notify(); setCart({}); setCheckout(false); setTab('menu'); setDone({ id, card }); }} />}
      {done && (
        <div className="sheet-bg" onClick={() => setDone(null)}>
          <Confetti />
          <div className="sheet done" onClick={(e) => e.stopPropagation()}>
            <div className="okmark"><Icon n="check" size={38} sw={3} /></div>
            <h2 className="serif">Buyurtma qabul qilindi!</h2>
            <p className="muted">{done.id ? <>Buyurtma raqami: <b>#{done.id}</b>. </> : null}{done.card ? "To'lovingiz tekshirilmoqda — admin tasdiqlagach buyurtma qabul qilinadi va sizga xabar beramiz." : "Tez orada siz bilan bog'lanamiz."}</p>
            {IN_TG && <button className="btn block" onClick={() => { setDone(null); setTab('orders'); }}>Buyurtmani kuzatish</button>}
            <button className={'btn block' + (IN_TG ? ' ghost' : '')} style={IN_TG ? { marginTop: 10 } : undefined} onClick={() => setDone(null)}>Yaxshi</button>
          </div>
        </div>
      )}
    </>
  );
}

const CONF = ['#d12a3c', '#3b1710', '#dcc08f', '#f08aa0', '#b8935a', '#ef4a5c'];
function Confetti() {
  const bits = useMemo(() => Array.from({ length: 44 }, (_, i) => ({
    c: CONF[i % CONF.length], x: Math.round((Math.random() - 0.5) * 360), y: -(160 + Math.round(Math.random() * 380)), r: Math.round(Math.random() * 720 - 360), d: Math.round(Math.random() * 250), w: 5 + Math.round(Math.random() * 4), h: 14 + Math.round(Math.random() * 10),
  })), []);
  return <div className="confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} style={{ background: b.c, width: b.w, height: b.h, '--x': b.x + 'px', '--y': b.y + 'px', '--r': b.r + 'deg', animationDelay: b.d + 'ms' }} />)}</div>;
}

function Reviews({ data }) {
  if (!data || !data.count) return null;
  return (
    <section className="reviews rv">
      <span className="kicker">Mijozlar fikri</span>
      <div className="rv-top">
        <div className="rv-avg"><b>{data.avg.toFixed(1)}</b><span className="stars ro">{[1, 2, 3, 4, 5].map((n) => <Icon key={n} n="star" size={18} sw={1.6} className={n <= Math.round(data.avg) ? 'on' : ''} />)}</span></div>
        <div className="rv-count">{data.count} ta baho</div>
      </div>
      {data.items.length > 0 && (
        <div className="rv-list">
          {data.items.map((r, k) => (
            <figure key={k} className="rv-card">
              <span className="stars ro">{[1, 2, 3, 4, 5].map((n) => <Icon key={n} n="star" size={15} sw={1.6} className={n <= r.rating ? 'on' : ''} />)}</span>
              <blockquote>«{r.text}»</blockquote>
              <figcaption>{r.name}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

function NavBtn({ id, tab, set, icon, label, badge }) {
  return (
    <button className={tab === id ? 'on' : ''} onClick={() => { haptic(); set(id); window.scrollTo({ top: 0 }); }}>
      <span className="ico"><Icon n={icon} size={20} />{badge > 0 && <i>{badge}</i>}</span>
      <small>{label}</small>
    </button>
  );
}

/* ---------- Set kartasi ---------- */
function SetCard({ p, saving, open, add, inCart }) {
  const list = p.contents || [];
  const sold = p.badge === 'Tugagan';
  return (
    <article className={'setcard rv' + (sold ? ' soldout' : '')} onClick={open}>
      <div className="sc-img">
        <img src={thumbOf(p.images[0])} alt={p.name} loading="lazy" decoding="async" />
        {p.serves > 0 && <span className="sc-serves">{p.serves} kishilik</span>}
        {p.badge && <span className={'ribbon b-' + p.badge}>{p.badge}</span>}
      </div>
      <div className="sc-body">
        <h3>{p.name}</h3>
        {list.length > 0 && (
          <ul className="sc-list">
            {list.slice(0, 5).map((c, k) => <li key={k}><Icon n="check" size={14} sw={3} /><span><b>{c.qty} ta</b> {c.name}</span></li>)}
            {list.length > 5 && <li className="more">+ yana {list.length - 5} ta</li>}
          </ul>
        )}
        <div className="sc-foot">
          <div>
            <div className="sc-price">{p.options?.length ? <small>dan </small> : null}{money(fromPrice(p))}</div>
            {saving > 0 && <span className="save-chip sm">Tejash {money(saving)}</span>}
          </div>
          {!sold && <button className="plus static" aria-label="Savatga" onClick={(e) => { e.stopPropagation(); add(); }}><Icon n="plus" size={20} sw={2.6} />{inCart > 0 && <i>{inCart}</i>}</button>}
        </div>
      </div>
    </article>
  );
}

/* ---------- Hero ---------- */
function Hero({ shop, products, st, goMenu, heroRef, go }) {
  const slides = useMemo(() => {
    const all = products.flatMap((p) => p.images).filter(Boolean);
    return [...new Set(all)].slice(0, 5).length ? [...new Set(all)].slice(0, 5) : ['/img/sofia-1.jpg'];
  }, [products]);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 5200);
    return () => clearInterval(t);
  }, [slides.length]);

  return (
    <header className={'hero2' + (go ? ' go' : '')} ref={heroRef}>
      <div className="hero-media">
        {slides.map((s, k) => <img key={s} src={s} alt="" className={k === i ? 'on' : ''} fetchPriority={k === 0 ? 'high' : 'low'} />)}
      </div>
      <div className="hero-top">
        <div className="mark"><img src="/img/logo.jpg" alt="COCO" /><span>COCO</span></div>
        <div className="hero-actions">
          <a href={'tel:' + shop.phone} aria-label="Qo'ng'iroq"><Icon n="phone" size={18} /></a>
          <button onClick={() => openExternal(shop.instagram)} aria-label="Instagram"><Icon n="insta" size={18} /></button>
        </div>
      </div>
      <svg className="spin" viewBox="0 0 120 120" aria-hidden="true">
        <defs><path id="circ" d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" /></defs>
        <text><textPath href="#circ" textLength="276" lengthAdjust="spacing">MADE WITH LOVE · COCO · MADE WITH LOVE · COCO ·</textPath></text>
      </svg>
      <div className="hero-body">
        <span className="kicker light">COCO · Patisserie</span>
        <h1><span className="ln"><span>Sevgi bilan</span></span><span className="ln"><span><em>pishirilgan</em></span></span><span className="ln"><span>tortlar</span></span></h1>
        <p>Tug'ilgan kun va bayramlar uchun. Onlayn buyurtma qiling, ismingizni tort ustiga yozib beramiz.</p>
        <div className="hero-cta">
          <button className="btn" onClick={goMenu}>Menyuni ko'rish <Icon n="right" size={18} sw={2.6} /></button>
          <button className="btn glass" onClick={() => openExternal(shop.location)}><Icon n="pin" size={17} />Lokatsiya</button>
        </div>
        <div className="hero-facts">
          <span>Ismingiz yoziladi</span><i /><span>Yetkazib berish</span><i /><span>Oldindan buyurtma</span>
        </div>
        {slides.length > 1 && <div className="hero-dots">{slides.map((_, k) => <button key={k} className={k === i ? 'on' : ''} onClick={() => setI(k)} aria-label={'Slayd ' + (k + 1)} />)}</div>}
      </div>
    </header>
  );
}

function TopBar({ show, progRef, count, shop, goCart }) {
  return (
    <div className={'topbar' + (show ? ' on' : '')}>
      <div className="tb-prog"><i ref={progRef} /></div>
      <div className="tb-in">
        <button className="tb-mark" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><img src="/img/logo.jpg" alt="" /><span>COCO</span></button>
        <div className="tb-act">
          <a href={'tel:' + shop.phone} aria-label="Qo'ng'iroq"><Icon n="phone" size={18} /></a>
          <button onClick={goCart} aria-label="Savat"><Icon n="bag" size={18} />{count > 0 && <i>{count}</i>}</button>
        </div>
      </div>
    </div>
  );
}

function Marquee() {
  const words = ["Tug'ilgan kun tortlari", 'Oq tortlar', 'Ismingiz yoziladi', 'Yetkazib berish', 'Made with love'];
  const row = words.map((w) => <span key={w}>{w}<b>✦</b></span>);
  return <div className="marquee" aria-hidden="true"><div className="track">{row}{row}{row}{row}</div></div>;
}

/* ---------- Mahsulot sahifasi ---------- */
function Pdp({ p, cart, add, close: closeNow, category, fav, toggleFav, st, origin, saving = 0 }) {
  const [shown, setShown] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true))); return () => cancelAnimationFrame(r); }, []);
  const close = () => { setShown(false); setTimeout(closeNow, 560); };
  const [i, setI] = useState(0);
  const [opt, setOpt] = useState(0);
  const [x0, setX0] = useState(null);
  const [zoom, setZoom] = useState(false);
  const thumbsRef = useRef(null);
  const go = (d) => setI((k) => Math.max(0, Math.min(p.images.length - 1, k + d)));
  useEffect(() => { thumbsRef.current?.querySelector(`[data-k="${i}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [i]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); if (e.key === 'Escape') setZoom(false); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, []); // eslint-disable-line
  const swipe = (e) => {
    if (x0 === null || p.images.length < 2) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) setI((k) => (dx < 0 ? Math.min(k + 1, p.images.length - 1) : Math.max(k - 1, 0)));
    setX0(null);
  };
  const qty = cart[key(p, opt)] || 0;
  const price = unit(p, opt);
  const sold = p.badge === 'Tugagan';
  return (
    <div className={'pdp' + (shown ? ' in' : '')} style={{ clipPath: `circle(${shown ? '200%' : '0px'} at ${origin.x}px ${origin.y}px)` }}>
      <div className="pdp-img" onTouchStart={(e) => setX0(e.touches[0].clientX)} onTouchEnd={swipe}>
        {p.images.map((u, k) => <img key={u} src={Math.abs(k - i) <= 1 ? u : undefined} alt={p.name} className={k === i ? 'on' : ''} decoding="async" onClick={() => setZoom(true)} />)}
        <div className="pdp-bar">
          <button onClick={close} aria-label="Orqaga"><Icon n="left" size={22} sw={2.4} /></button>
          <button className={fav ? 'on' : ''} onClick={toggleFav} aria-label="Saralangan"><Icon n="heart" size={19} sw={2.2} /></button>
        </div>
        {p.images.length > 1 && (
          <>
            <button className="pdp-nav l" disabled={i === 0} onClick={() => go(-1)} aria-label="Oldingi"><Icon n="left" size={22} sw={2.6} /></button>
            <button className="pdp-nav r" disabled={i === p.images.length - 1} onClick={() => go(1)} aria-label="Keyingi"><Icon n="right" size={22} sw={2.6} /></button>
            <div className="pdp-count">{i + 1} / {p.images.length}</div>
          </>
        )}
        {p.labels?.[i] && <div className="pdp-label">{p.labels[i]}</div>}
        <button className="pdp-zoom" onClick={() => setZoom(true)} aria-label="Kattalashtirish"><Icon n="search" size={18} /></button>
      </div>
      {p.images.length > 1 && (
        <div className="pdp-thumbs" ref={thumbsRef}>
          {p.images.map((u, k) => (
            <button key={u} data-k={k} className={k === i ? 'on' : ''} onClick={() => setI(k)}><img src={thumbOf(u)} alt="" loading="lazy" decoding="async" />{p.labels?.[k] && <span>{p.labels[k]}</span>}</button>
          ))}
        </div>
      )}
      <div className="pdp-body">
        <div className="row wrap" style={{ gap: 8 }}>
          {category && <span className="kicker">{category}</span>}
          {p.badge && <span className={'ribbon static b-' + p.badge}>{p.badge}</span>}
        </div>
        <h2>{p.name}</h2>
        <div className="pdp-price">{money(price)}</div>
        <hr />
        {p.options?.length > 0 && (
          <>
            <div className="kicker">O'lchamni tanlang</div>
            <div className="opts">
              {p.options.map((o, k) => (
                <button key={o.label} className={k === opt ? 'on' : ''} onClick={() => { haptic(); setOpt(k); }}>
                  <b>{o.label}</b><span>{money(o.price)}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {p.kind === 'set' && p.contents?.length > 0 && (
          <div className="setbox">
            <div className="setbox-h"><span className="kicker">Set tarkibida</span>{p.serves > 0 && <b className="serves">{p.serves} kishilik</b>}</div>
            <ul>{p.contents.map((c, k) => <li key={k}><Icon n="check" size={15} sw={3} /><span><b>{c.qty} ta</b> {c.name}</span></li>)}</ul>
            {saving > 0 && <div className="save-chip">Alohida olinsa <s>{money(fromPrice(p) + saving)}</s> — siz <b>{money(saving)}</b> tejaysiz</div>}
          </div>
        )}
        {p.description && <p className="desc">{p.description}</p>}
        <ul className="perks">
          <li><Icon n="check" size={16} sw={2.6} />Ismingiz tort ustiga yoziladi</li>
          <li><Icon n="check" size={16} sw={2.6} />Kamida {st.minLeadHours} soat oldin buyurtma bering</li>
          <li><Icon n="check" size={16} sw={2.6} />Olib ketish yoki yetkazib berish</li>
        </ul>
      </div>
      <div className="pdp-buy">
        {sold ? <button className="btn block" disabled>Hozircha tugagan</button> : qty ? (
          <>
            <div className="qty lg"><button onClick={() => add(p, -1, opt)}><Icon n="minus" size={18} sw={2.6} /></button><b>{qty}</b><button onClick={() => add(p, 1, opt)}><Icon n="plus" size={18} sw={2.6} /></button></div>
            <button className="btn grow" onClick={close}>Tayyor · {money(price * qty)}</button>
          </>
        ) : (
          <button className="btn block" onClick={() => add(p, 1, opt)}><Icon n="bag" size={19} />Savatga qo'shish · {money(price)}</button>
        )}
      </div>
      {zoom && (
        <div className="lightbox" onClick={() => setZoom(false)} onTouchStart={(e) => setX0(e.touches[0].clientX)} onTouchEnd={swipe}>
          <img src={p.images[i]} alt={p.name} />
          {p.labels?.[i] && <div className="pdp-label big">{p.labels[i]}</div>}
          <button className="lb-x" aria-label="Yopish"><Icon n="x" size={22} sw={2.6} /></button>
          {p.images.length > 1 && <>
            <button className="pdp-nav l" disabled={i === 0} onClick={(e) => { e.stopPropagation(); go(-1); }}><Icon n="left" size={24} sw={2.6} /></button>
            <button className="pdp-nav r" disabled={i === p.images.length - 1} onClick={(e) => { e.stopPropagation(); go(1); }}><Icon n="right" size={24} sw={2.6} /></button>
            <div className="pdp-count">{i + 1} / {p.images.length}</div>
          </>}
        </div>
      )}
    </div>
  );
}

/* ---------- Aloqa ---------- */
function Contact({ shop, hours, page, n = '02' }) {
  const rows = [
    ['phone', 'Telefon', shop.phone, () => { location.href = 'tel:' + shop.phone; }],
    ['pin', 'Lokatsiya', 'Xaritada ochish', () => openExternal(shop.location)],
    ['send', 'Telegram', '@coco_sweethome', () => openExternal(shop.telegram)],
    ['insta', 'Instagram', '@coco_sweeth0me', () => openExternal(shop.instagram)],
    ...(hours ? [['clock', 'Ish vaqti', hours, null]] : []),
  ];
  return (
    <section className={'contact' + (page ? ' page-mode' : '') + ' rv'}>
      <span className="kicker">{page ? 'Aloqa' : `${n} — Aloqa`}</span>
      <h2>Biz bilan <em>bog'laning</em></h2>
      <div className="clist">
        {rows.map(([ic, t, v, fn]) => (
          <button key={t} disabled={!fn} onClick={fn || undefined}>
            <span className="ib"><Icon n={ic} size={20} /></span>
            <span className="grow"><small>{t}</small><b>{v}</b></span>
            {fn && <Icon n="right" size={18} />}
          </button>
        ))}
      </div>
      <button className="btn glass block" style={{ marginTop: 16 }} onClick={() => openExternal('https://t.me/share/url?url=' + encodeURIComponent('https://t.me/cocosweets_bot') + '&text=' + encodeURIComponent('COCO — mazali tortlar buyurtmasi 🎂'))}><Icon n="send" size={17} />Do'stlarga yuborish</button>
      <p className="copy">© COCO · Made with love</p>
    </section>
  );
}
