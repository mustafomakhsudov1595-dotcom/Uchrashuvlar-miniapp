import { useState } from 'react';
import { Cart, Catalog, Home, Info, Orders } from './components/Pages.jsx';
import { Checkout, Detail } from './components/Sheets.jsx';
import { Icon, Logo } from './components/ui.jsx';
import { useShop } from './lib/shop.jsx';
import { useCart, useFavs, useOrders } from './lib/store.js';

export default function App() {
  const { products: PRODUCTS, settings: S } = useShop();
  const [tab, setTab] = useState('home');
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(null);
  const [checkout, setCheckout] = useState(false);
  const [cart, change, clear] = useCart();
  const [favs, toggleFav] = useFavs();
  const [orders, addOrder, syncOrders] = useOrders();

  const items = PRODUCTS.filter((p) => cart[p.id]).map((p) => ({ ...p, q: cart[p.id] }));
  const count = items.reduce((s, i) => s + i.q, 0);
  const cardProps = (p) => ({ q: cart[p.id], fav: favs.includes(p.id), onFav: toggleFav, onChange: change, onOpen: setOpen });
  const go = (t) => { setTab(t); window.scrollTo({ top: 0 }); };

  const tabs = [['home', 'home', 'Bosh'], ['catalog', 'grid', 'Katalog'], ['cart', 'bag', 'Savat'], ['orders', 'list', 'Buyurtmalar'], ['info', 'info', 'Ma’lumot']];
  return (
    <div className="app">
      {tab !== 'home' && (
        <header className="topbar">
          <Logo light size={26} /><b>{S.shop_name}</b>
          <button onClick={() => go('cart')} aria-label="Savat"><Icon n="bag" size={20} />{count > 0 && <i>{count}</i>}</button>
        </header>
      )}
      {tab === 'home' && <Home go={go} setCat={setCat} cardProps={cardProps} />}
      {tab === 'catalog' && <Catalog cat={cat} setCat={setCat} cardProps={cardProps} favs={favs} />}
      {tab === 'cart' && <Cart items={items} change={change} go={go} onCheckout={() => setCheckout(true)} onClear={clear} />}
      {tab === 'orders' && <Orders orders={orders} go={go} sync={syncOrders} />}
      {tab === 'info' && <Info />}

      <nav className="tabbar">
        {tabs.map(([id, ic, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => go(id)}>
            <span className="tico"><Icon n={ic} size={22} />{id === 'cart' && count > 0 && <i>{count}</i>}</span>
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {open && <Detail p={open} q={cart[open.id]} fav={favs.includes(open.id)} onFav={toggleFav} onChange={change} onClose={() => setOpen(null)} onOpen={setOpen} cardProps={cardProps} />}
      {checkout && <Checkout items={items} onClose={() => setCheckout(false)} onPlace={(o) => { const n = addOrder(o); clear(); return n; }} />}
    </div>
  );
}
