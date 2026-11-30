import { useEffect, useMemo, useState } from 'react';
import { FAQ, TIPS } from '../config.js';
import { deliveryCost, useShop } from '../lib/shop.jsx';
import { fmt, fmtDate, img, openLink } from '../lib/store.js';
import { Card, Empty, Icon, Logo, Price, Qty } from './ui.jsx';


/* ---------- BOSH SAHIFA ---------- */
export function Home({ go, setCat, cardProps }) {
  const { products: PRODUCTS, categories: CATS, settings: S } = useShop();
  const tip = useMemo(() => TIPS[new Date().getDate() % TIPS.length], []);
  const hits = PRODUCTS.filter((p) => p.hit);
  const news = PRODUCTS.filter((p) => p.isNew);
  const count = (id) => PRODUCTS.filter((p) => p.cat === id).length;
  return (
    <div className="page">
      <section className="hero">
        <svg className="heroart" viewBox="0 0 200 180" aria-hidden="true"><path d="M100 170C20 110 5 70 25 38c20-30 60-24 75 12 15-36 55-42 75-12 20 32 5 72-75 132z" fill="none" stroke="#fff" strokeWidth="14" strokeLinejoin="round" /><circle cx="100" cy="72" r="16" fill="#fff" /></svg>
        <div className="herotop"><Logo light size={30} /><span>{S.shop_name}</span></div>
        <h2>Sog‘lom qomat —<br />baxtli hayot</h2>
        <p>{S.tagline}. Sifatli, qulay va ishonchli.</p>
        <button className="cta" onClick={() => go('catalog')}>Katalogni ochish <Icon n="chev" size={18} /></button>
      </section>

      <div className="perks">
        <div><Icon n="truck" /><b>Tez yetkazish</b><span>1–2 kun</span></div>
        <div><Icon n="shield" /><b>Sifat kafolati</b><span>Almashtirish</span></div>
        <div><Icon n="chat" /><b>Maslahat</b><span>Bepul</span></div>
      </div>

      <div className="sechead"><h3>Kategoriyalar</h3></div>
      <div className="cattiles">
        {CATS.map((c) => {
          const cover = PRODUCTS.find((p) => p.cat === c.id)?.img;
          return (
          <button key={c.id} className="cattile" onClick={() => { setCat(c.id); go('catalog'); }}>
            <div className={'cimg' + (cover?.startsWith('u:') ? ' plain' : '')}>{cover && <img src={img(cover)} alt="" loading="lazy" />}</div>
            <div className="ctext"><b>{c.emoji} {c.name}</b><span>{c.desc}</span><em>{count(c.id)} ta mahsulot</em></div>
            <Icon n="chev" size={18} />
          </button>
          );
        })}
      </div>

      <div className="sechead"><h3>🔥 Ommabop</h3><button onClick={() => { setCat('all'); go('catalog'); }}>Barchasi</button></div>
      <div className="hscroll">{hits.map((p) => <div className="hitem" key={p.id}><Card p={p} {...cardProps(p)} /></div>)}</div>

      {news.length > 0 && (<>
        <div className="sechead"><h3>✨ Yangi</h3></div>
        <div className="hscroll">{news.map((p) => <div className="hitem" key={p.id}><Card p={p} {...cardProps(p)} /></div>)}</div>
      </>)}

      <div className="tipcard"><div className="tipico">💡</div><div><b>Kun maslahati</b><p>{tip}</p></div></div>
    </div>
  );
}

/* ---------- KATALOG ---------- */
export function Catalog({ cat, setCat, cardProps, favs }) {
  const { products: PRODUCTS, categories: CATS } = useShop();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('pop');
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    let l = PRODUCTS.filter((p) => (cat === 'all' || (cat === 'fav' ? favs.includes(p.id) : p.cat === cat)) && (!q || p.name.toLowerCase().includes(q) || p.model.toLowerCase().includes(q)));
    if (sort === 'asc') l = [...l].sort((a, b) => a.price - b.price);
    else if (sort === 'desc') l = [...l].sort((a, b) => b.price - a.price);
    else l = [...l].sort((a, b) => (b.hit ? 1 : 0) - (a.hit ? 1 : 0));
    return l;
  }, [cat, query, sort, favs, PRODUCTS]);
  const chips = [{ id: 'all', name: 'Hammasi', emoji: '✨' }, ...CATS, { id: 'fav', name: 'Sevimlilar', emoji: '❤️' }];
  return (
    <div className="page">
      <div className="searchrow">
        <div className="searchbox"><Icon n="search" size={18} /><input placeholder="Mahsulot yoki model (Y-10001)" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Saralash">
          <option value="pop">Ommabop</option><option value="asc">Arzon</option><option value="desc">Qimmat</option>
        </select>
      </div>
      <div className="chips">
        {chips.map((c) => <button key={c.id} className={c.id === cat ? 'on' : ''} onClick={() => setCat(c.id)}>{c.emoji} {c.name}</button>)}
      </div>
      <div className="count">{list.length} ta mahsulot</div>
      {list.length === 0 ? <Empty emoji={cat === 'fav' ? '💔' : '🔍'} title={cat === 'fav' ? 'Sevimlilar bo‘sh' : 'Hech narsa topilmadi'} text={cat === 'fav' ? 'Yurakcha belgisini bosib mahsulotni saqlab qo‘ying.' : 'Boshqa so‘z yoki kategoriyani sinab ko‘ring.'} /> : (
        <div className="grid">{list.map((p) => <Card key={p.id} p={p} {...cardProps(p)} />)}</div>
      )}
    </div>
  );
}

/* ---------- SAVAT ---------- */
export function Cart({ items, change, go, onCheckout, onClear }) {
  const { settings: S } = useShop();
  const FREE_DELIVERY_FROM = Number(S.free_from);
  const sub = items.reduce((s, i) => s + i.q * i.price, 0);
  const del = deliveryCost(sub, S);
  if (!items.length) return <div className="page"><Empty emoji="🛒" title="Savat bo‘sh" text="Katalogdan kerakli mahsulotlarni tanlang." action="Katalogga o‘tish" onAction={() => go('catalog')} /></div>;
  const left = FREE_DELIVERY_FROM - sub;
  return (
    <div className="page">
      <div className="sechead"><h3>Savat · {items.reduce((s, i) => s + i.q, 0)} ta</h3><button onClick={onClear}><Icon n="trash" size={15} /> Tozalash</button></div>
      {left > 0 && <div className="freebar"><span>Bepul yetkazishgacha yana <b>{fmt(left)}</b></span><i><u style={{ width: Math.min(100, (sub / FREE_DELIVERY_FROM) * 100) + '%' }} /></i></div>}
      <div className="cartlist">
        {items.map((i) => (
          <div className="crow" key={i.id}>
            <img src={img(i.img)} alt="" />
            <div className="cinfo">
              <div className="name">{i.name}</div>
              <div className="size">{i.model} · {fmt(i.price)}</div>
              <div className="crowbot"><Qty q={i.q} onChange={(d) => change(i.id, d)} /><b>{fmt(i.price * i.q)}</b></div>
            </div>
          </div>
        ))}
      </div>
      <div className="summary">
        <div><span>Mahsulotlar</span><b>{fmt(sub)}</b></div>
        <div><span>Yetkazib berish</span><b>{del ? fmt(del) : 'Bepul'}</b></div>
        <div className="grand"><span>Jami</span><b>{fmt(sub + del)}</b></div>
      </div>
      <button className="add big wide" onClick={onCheckout}>Buyurtma berish</button>
    </div>
  );
}

/* ---------- BUYURTMALAR ---------- */
const STATUS = { new: ['Qabul qilindi', '#B81904'], confirmed: ['Tasdiqlandi', '#7891CC'], shipping: ["Yo'lda", '#d98a00'], delivered: ['Yetkazildi', '#1a8a4a'], cancelled: ['Bekor qilindi', '#7a7f85'] };
export function Orders({ orders, go, sync }) {
  const [open, setOpen] = useState(null);
  useEffect(() => { sync(); }, []);
  if (!orders.length) return <div className="page"><Empty emoji="📦" title="Buyurtmalar yo‘q" text="Birinchi buyurtmangizni bering — u shu yerda saqlanadi." action="Xarid qilish" onAction={() => go('catalog')} /></div>;
  return (
    <div className="page">
      <div className="sechead"><h3>Mening buyurtmalarim</h3></div>
      {orders.map((o) => (
        <div className="order" key={o.id}>
          <button className="orderhead" onClick={() => setOpen(open === o.id ? null : o.id)}>
            <div><b>№ {o.id}</b><span>{fmtDate(o.date)}</span></div>
            <div className="oright"><em style={{ background: STATUS[o.status][1] }}>{STATUS[o.status][0]}</em><b>{fmt(o.total)}</b></div>
          </button>
          {open === o.id && (
            <div className="orderbody">
              {o.items.map((i) => <div className="oitem" key={i.id}><img src={img(i.img)} alt="" /><span>{i.name} × {i.q}</span><b>{fmt(i.price * i.q)}</b></div>)}
              <div className="ometa"><span><Icon n="truck" size={15} /> {o.mode === 'pickup' ? 'Olib ketish' : 'Yetkazib berish'}</span><span>{o.pay === 'card' ? '💳 Karta' : '💵 Naqd'}</span></div>
              {o.address && <div className="ometa"><span><Icon n="pin" size={15} /> {o.address}</span></div>}
              <div className="ometa"><span><Icon n="phone" size={15} /> {o.phone}</span></div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- MA'LUMOT ---------- */
export function Info() {
  const [faq, setFaq] = useState(0);
  const { settings: S, links } = useShop();
  const FREE_DELIVERY_FROM = Number(S.free_from), DELIVERY_FEE = Number(S.delivery_fee);
  return (
    <div className="page">
      <section className="infohero"><Logo size={44} /><div><h2>{S.shop_name}</h2><p>{S.tagline}</p></div></section>
      <div className="infocard">
        <h3><Icon n="pin" size={18} /> Manzil</h3>
        {S.address && <p className="addr">{S.address}</p>}
        <p className="size"><Icon n="clock" size={14} /> {S.work_hours}</p>
        <button className="add big wide" onClick={() => openLink(S.map_url)}>🗺️ Xaritada ochish</button>
        {S.phone && <button className="add big wide ghost" onClick={() => openLink('tel:' + S.phone)}>📞 {S.phone}</button>}
        {S.manager && <button className="add big wide ghost" onClick={() => openLink('https://t.me/' + S.manager)}>💬 Menejerga yozish</button>}
      </div>
      <div className="infocard">
        <h3><Icon n="truck" size={18} /> Yetkazib berish va to‘lov</h3>
        <ul className="ul">
          <li>Shahar bo‘ylab 1–2 kun, viloyatlarga 2–5 kun.</li>
          <li>{fmt(FREE_DELIVERY_FROM)} dan yuqori buyurtmada yetkazish bepul, aks holda {fmt(DELIVERY_FEE)}.</li>
          <li>Do‘kondan olib ketish — bepul.</li>
          <li>To‘lov: naqd pul yoki karta.</li>
        </ul>
      </div>
      <div className="infocard">
        <h3><Icon n="info" size={18} /> Ko‘p so‘raladigan savollar</h3>
        {FAQ.map(([q, a], i) => (
          <div className={'faq' + (faq === i ? ' open' : '')} key={q}>
            <button onClick={() => setFaq(faq === i ? -1 : i)}>{q}<Icon n="chev" size={16} /></button>
            {faq === i && <p>{a}</p>}
          </div>
        ))}
      </div>
      <div className="infocard">
        <h3><Icon n="star" size={18} /> Foydali maslahatlar</h3>
        <ul className="ul">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="note">Bu ma’lumot umumiy xarakterga ega va shifokor maslahatini almashtirmaydi.</p>
      </div>
      <div className="infocard">
        <button className="add big wide ghost" onClick={() => openLink(links.STICKERS_URL)}>😀 Yardim stikerlari</button>
        <button className="add big wide ghost" onClick={() => openLink(links.BOT_URL)}>🤖 Yardim boti</button>
      </div>
    </div>
  );
}
