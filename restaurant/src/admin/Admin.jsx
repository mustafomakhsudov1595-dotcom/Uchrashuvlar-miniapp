import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NAME } from '../config.js';
import { base, imgSrc } from '../lib/api.js';
import { Icon, Logo } from '../lib/icons.jsx';
import { MODES, STATUS } from '../lib/modes.js';
import { haptic, initTelegram, notify, tg } from '../lib/tg.js';
import { DEFAULT_MENU } from '../menu.js';

const TK = 'sz-admin-token';
const money = (n) => Math.round(n || 0).toLocaleString('ru-RU') + " so'm";
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

let token = (() => { try { return localStorage.getItem(TK) || ''; } catch { return ''; } })();
let onAuthFail = () => {};
async function api(path, { method = 'GET', body, raw, ct } = {}) {
  const h = { Authorization: `Bearer ${token}`, 'X-Init-Data': tg?.initData || '' };
  if (body && !raw) h['Content-Type'] = 'application/json';
  if (ct) h['Content-Type'] = ct;
  const r = await fetch(base() + path, { method, headers: h, body: raw ? raw : body ? JSON.stringify(body) : undefined });
  if (r.status === 401) { onAuthFail(); throw new Error('Ruxsat yo‘q'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) throw new Error(j.error || 'Xatolik');
  return j;
}

/* ---------- kichik komponentlar ---------- */
function Toasts({ list }) {
  return <div className="toasts">{list.map((t) => <div key={t.k} className={'toast ' + (t.err ? 'err' : '')}><Icon n={t.err ? 'close' : 'check'} size={16} sw={2} />{t.t}</div>)}</div>;
}
function Switch({ on, onChange }) {
  return <button type="button" role="switch" aria-checked={on} className={'sw' + (on ? ' on' : '')} onClick={() => { haptic(); onChange(!on); }}><i /></button>;
}
function Modal({ children, onClose }) {
  return <div className="modal" onClick={onClose}><div className="modal-box" onClick={(e) => e.stopPropagation()}>{children}</div></div>;
}
function Confirm({ title, text, ok = 'Ha', danger, onOk, onCancel }) {
  return (
    <Modal onClose={onCancel}>
      <h3>{title}</h3>{text && <p>{text}</p>}
      <div className="row2"><button className="btn ghost" onClick={onCancel}>Yo‘q</button><button className={'btn ' + (danger ? 'danger' : 'gold')} onClick={onOk}>{ok}</button></div>
    </Modal>
  );
}

/* ---------- Kirish ---------- */
function Login({ onIn }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await fetch(base() + '/api/admin/login', { method: 'POST', body: JSON.stringify({ password: pw }) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error);
      token = j.token; try { localStorage.setItem(TK, token); } catch {}
      notify('success'); onIn();
    } catch (x) { setErr(x.message || 'Xatolik'); notify('error'); } finally { setBusy(false); }
  };
  return (
    <form className="login" onSubmit={go}>
      <div className="login-logo"><Logo size={88} draw /></div>
      <h1>{NAME}</h1>
      <p>Admin panel</p>
      <label className="field"><span>Parol</span>
        <div className="pw"><Icon n="lock" size={18} /><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" autoFocus autoComplete="current-password" /></div>
      </label>
      {err && <div className="errbox">{err}</div>}
      <button className="btn gold wide" disabled={busy || !pw}>{busy ? 'Tekshirilmoqda…' : 'Kirish'}</button>
      <small>Parol faqat bir marta so‘raladi va shu qurilmada saqlanadi.</small>
    </form>
  );
}

/* ---------- Buyurtmalar ---------- */
const FILTERS = [['new', 'Yangi'], ['active', 'Jarayonda'], ['done', 'Bajarilgan'], ['cancelled', 'Bekor'], ['all', 'Hammasi']];
const ago = (ts) => { const m = Math.max(0, Math.round((Date.now() - ts) / 60000)); return m < 1 ? 'hozir' : m < 60 ? `${m} daq oldin` : m < 1440 ? `${Math.floor(m / 60)} soat oldin` : new Date(ts).toLocaleDateString('ru-RU'); };
const WHEN = (w) => (w === 'asap' ? 'Imkon qadar tez' : /^\d+$/.test(w) ? `${w} daqiqada` : w);

function nextActions(o) {
  if (o.status === 'new') return [['confirmed', 'Tasdiqlash', 'gold'], ['cancelled', 'Bekor qilish', 'danger']];
  if (o.status === 'confirmed') return [[o.mode === 'delivery' ? 'delivering' : 'ready', o.mode === 'delivery' ? 'Yo‘lga chiqdi' : 'Tayyor', 'gold'], ['cancelled', 'Bekor', 'danger']];
  if (o.status === 'delivering' || o.status === 'ready') return [['done', 'Bajarildi', 'gold']];
  return [];
}

function Orders({ orders, reload, loading, toast }) {
  const [f, setF] = useState('new');
  const [busy, setBusy] = useState('');
  const [conf, setConf] = useState(null);
  const list = orders.filter((o) => f === 'all' || (f === 'new' && o.status === 'new') || (f === 'active' && ['confirmed', 'delivering', 'ready'].includes(o.status)) || (f === 'done' && o.status === 'done') || (f === 'cancelled' && o.status === 'cancelled'));
  const cnt = (k) => orders.filter((o) => (k === 'new' ? o.status === 'new' : k === 'active' ? ['confirmed', 'delivering', 'ready'].includes(o.status) : false)).length;
  const act = async (o, status) => {
    setBusy(o.id + status);
    try { await api(`/api/admin/orders/${o.id}/status`, { method: 'POST', body: { status } }); notify('success'); toast(STATUS[status]); await reload(); }
    catch (e) { toast(e.message, true); } finally { setBusy(''); }
  };
  return (
    <div className="pg">
      <div className="pg-head"><div><small>Buyurtmalar</small><h1>Kelib tushgan</h1></div>
        <button className={'icon-btn' + (loading ? ' spin' : '')} onClick={reload} aria-label="Yangilash"><Icon n="refresh" size={19} /></button></div>
      <div className="chips scroll">{FILTERS.map(([k, n]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{n}{cnt(k) > 0 && <i>{cnt(k)}</i>}</button>)}</div>
      {!list.length && <div className="empty"><Icon n="receipt" size={30} sw={1.3} /><p>Bu bo‘limda buyurtma yo‘q</p></div>}
      <div className="stack">
        {list.map((o) => {
          const m = MODES.find((x) => x.id === o.mode) || MODES[0];
          return (
            <article key={o.id} className={'ocard st-' + o.status}>
              <header>
                <div><b>№ {o.id}</b><small>{ago(o.ts)}</small></div>
                <span className={'badge b-' + o.status}><i />{STATUS[o.status]}</span>
              </header>
              <div className="kind"><Icon n={m.icon} size={16} sw={1.5} />{m.name}{o.guests ? ` · ${o.guests} kishi` : ''}<span><Icon n="clock" size={14} />{WHEN(o.when)}</span></div>
              <div className="cust">
                <b>{o.name}</b>
                <a href={`tel:${o.phone}`}><Icon n="phone" size={15} />{o.phone}</a>
                {o.username && <a href={`https://t.me/${o.username}`}>@{o.username}</a>}
                {o.address && <p><Icon n="pin" size={15} />{o.address}</p>}
                {o.location && <a href={`https://maps.google.com/?q=${o.location.lat},${o.location.lng}`}><Icon n="pin" size={15} />Xaritada ko‘rish</a>}
              </div>
              <ul>{o.items.map((i, n) => <li key={n}><span>{i.name} <em>× {i.qty}</em></span><b>{money(i.price * i.qty)}</b></li>)}</ul>
              {o.comment && <div className="note">{o.comment}</div>}
              <footer>
                <div><small>{o.pay === 'card' ? 'Karta' : 'Naqd'}{o.fee ? ` · yetkazish ${money(o.fee)}` : ''}</small><b>{money(o.total)}</b></div>
              </footer>
              {nextActions(o).length > 0 && (
                <div className="acts">
                  {nextActions(o).map(([s, t, k]) => (
                    <button key={s} className={'btn ' + k} disabled={!!busy} onClick={() => (s === 'cancelled' ? setConf({ o, s }) : act(o, s))}>{busy === o.id + s ? '…' : t}</button>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {conf && <Confirm danger title="Buyurtmani bekor qilasizmi?" text={`№ ${conf.o.id} — mijozga xabar yuboriladi.`} ok="Bekor qilish" onCancel={() => setConf(null)} onOk={() => { const c = conf; setConf(null); act(c.o, c.s); }} />}
    </div>
  );
}

/* ---------- Rasm siqish va yuklash ---------- */
async function compress(file) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
  const w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
  const k = Math.min(1, 1280 / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Rasm o‘qilmadi'))), 'image/jpeg', 0.84));
}

/* ---------- Taom tahrirlash ---------- */
function ItemEditor({ item, cats, onSave, onDelete, onClose, toast }) {
  const isNew = !item.name;
  const [d, setD] = useState({ ...item, images: [...(item.images || [])] });
  const [up, setUp] = useState(0);
  const [conf, setConf] = useState(false);
  const file = useRef(null);
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const left = 10 - d.images.length - up;

  const add = async (files) => {
    const arr = [...files].slice(0, Math.max(0, left));
    if (files.length > arr.length) toast('Eng ko‘pi bilan 10 ta rasm', true);
    setUp((n) => n + arr.length);
    for (const f of arr) {
      try {
        const blob = await compress(f);
        const j = await api('/api/admin/upload', { method: 'POST', raw: blob, ct: 'image/jpeg' });
        setD((x) => ({ ...x, images: [...x.images, j.id] }));
      } catch (e) { toast(e.message || 'Yuklanmadi', true); }
      setUp((n) => n - 1);
    }
  };
  const move = (i, dir) => setD((x) => { const a = [...x.images]; const j = i + dir; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, images: a }; });
  const del = (i) => setD((x) => ({ ...x, images: x.images.filter((_, k) => k !== i) }));
  const cancel = () => {
    d.images.filter((r) => r.startsWith('u:') && !(item.images || []).includes(r)).forEach((r) => api('/api/admin/img/' + r.slice(2), { method: 'DELETE' }).catch(() => {}));
    onClose();
  };
  const valid = d.name.trim() && Number(d.price) >= 0 && d.cat;

  return (
    <div className="sheet-wrap" onClick={cancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-top"><h2>{isNew ? 'Yangi taom' : 'Taomni tahrirlash'}</h2><button className="icon-btn" onClick={cancel}><Icon n="close" size={18} /></button></div>
        <div className="sheet-body">
          <div className="field"><span>Rasmlar <em>{d.images.length + up}/10</em></span>
            <div className="imgs">
              {d.images.map((r, i) => (
                <div className="im" key={r + i}>
                  <img src={imgSrc(r)} alt="" />
                  {i === 0 && <b>Asosiy</b>}
                  <div className="im-act">
                    <button onClick={() => move(i, -1)} disabled={i === 0}><Icon n="left" size={15} sw={2} /></button>
                    <button onClick={() => del(i)} className="d"><Icon n="trash" size={15} sw={2} /></button>
                    <button onClick={() => move(i, 1)} disabled={i === d.images.length - 1}><Icon n="right" size={15} sw={2} /></button>
                  </div>
                </div>
              ))}
              {Array.from({ length: up }).map((_, i) => <div className="im load" key={'u' + i}><span className="spinner" /></div>)}
              {left > 0 && <button className="im add" onClick={() => file.current?.click()}><Icon n="upload" size={22} sw={1.6} /><span>Rasm qo‘shish</span></button>}
            </div>
            <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
            <small className="hint">Birinchi rasm — asosiy. Strelkalar bilan tartibini o‘zgartiring.</small>
          </div>
          <label className="field"><span>Nomi</span><input value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="Masalan: Sazan" /></label>
          <label className="field"><span>Tavsif</span><textarea rows={3} value={d.desc} onChange={(e) => set('desc', e.target.value)} placeholder="Qisqa ta’rif" /></label>
          <div className="grid2">
            <label className="field"><span>Narxi (so‘m)</span><input inputMode="numeric" value={d.price || ''} onChange={(e) => set('price', Number(e.target.value.replace(/\D/g, '')))} placeholder="0" /></label>
            <label className="field"><span>Hajmi / porsiya</span><input value={d.size} onChange={(e) => set('size', e.target.value)} placeholder="1 porsiya" /></label>
          </div>
          <label className="field"><span>Kategoriya</span>
            <div className="select"><select value={d.cat} onChange={(e) => set('cat', e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><Icon n="chevD" size={18} /></div></label>
          <div className="toggles">
            <div><span><Icon n="star" size={17} />Signature (Hit)</span><Switch on={d.hit} onChange={(v) => set('hit', v)} /></div>
            <div><span><Icon n="tag" size={17} />«Yangi» belgisi</span><Switch on={d.isNew} onChange={(v) => set('isNew', v)} /></div>
            <div><span><Icon n="eyeoff" size={17} />Menyudan yashirish</span><Switch on={d.hidden} onChange={(v) => set('hidden', v)} /></div>
          </div>
        </div>
        <div className="sheet-foot">
          {!isNew && <button className="btn danger sq" onClick={() => setConf(true)} aria-label="O‘chirish"><Icon n="trash" size={19} /></button>}
          <button className="btn gold grow" disabled={!valid || up > 0} onClick={() => onSave({ ...d, name: d.name.trim(), price: Number(d.price) || 0 })}>{up > 0 ? 'Rasm yuklanmoqda…' : 'Saqlash'}</button>
        </div>
        {conf && <Confirm danger title="Taomni o‘chirasizmi?" text={`«${d.name}» menyudan butunlay o‘chiriladi.`} ok="O‘chirish" onCancel={() => setConf(false)} onOk={() => onDelete(d)} />}
      </div>
    </div>
  );
}

/* ---------- Menyu ---------- */
function MenuTab({ menu, saveMenu, toast }) {
  const [edit, setEdit] = useState(null);
  const [q, setQ] = useState('');
  const items = menu.items.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()));
  const rmImgs = (refs) => refs.filter((r) => r.startsWith('u:')).forEach((r) => api('/api/admin/img/' + r.slice(2), { method: 'DELETE' }).catch(() => {}));
  const upd = (item) => {
    const old = menu.items.find((i) => i.id === item.id);
    if (old) rmImgs(old.images.filter((r) => !item.images.includes(r)));
    const exists = !!old;
    saveMenu({ ...menu, items: exists ? menu.items.map((i) => (i.id === item.id ? item : i)) : [...menu.items, item] });
    setEdit(null);
  };
  const del = (item) => { rmImgs(menu.items.find((i) => i.id === item.id)?.images || []); saveMenu({ ...menu, items: menu.items.filter((i) => i.id !== item.id) }); setEdit(null); };
  const blank = () => ({ id: uid('i'), cat: menu.categories[0]?.id || '', name: '', desc: '', size: '1 porsiya', price: 0, images: [], hit: false, isNew: false, hidden: false });
  return (
    <div className="pg">
      <div className="pg-head"><div><small>Menyu</small><h1>Taomlar</h1></div>
        <button className="btn gold sm" onClick={() => (menu.categories.length ? setEdit(blank()) : toast('Avval kategoriya qo‘shing', true))}><Icon n="plus" size={17} sw={2} />Taom</button></div>
      <div className="search"><Icon n="list" size={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Taom qidirish" /></div>
      {menu.categories.map((c) => {
        const rows = items.filter((i) => i.cat === c.id);
        if (!rows.length && q) return null;
        return (
          <section key={c.id} className="grp">
            <h3>{c.name}<em>{rows.length}</em></h3>
            {!rows.length && <p className="muted">Bu kategoriyada taom yo‘q</p>}
            {rows.map((i) => (
              <div className={'row' + (i.hidden || !i.price ? ' dim' : '')} key={i.id} onClick={() => setEdit(i)}>
                <div className="thumb">{i.images[0] ? <img src={imgSrc(i.images[0])} alt="" /> : <Icon n="image" size={20} />}{i.images.length > 1 && <b>{i.images.length}</b>}</div>
                <div className="grow"><b>{i.name}</b><small>{i.price ? money(i.price) : 'Narx yo‘q'}{i.hidden ? ' · yashirin' : ''}</small></div>
                <div onClick={(e) => e.stopPropagation()}><Switch on={!i.hidden} onChange={(v) => saveMenu({ ...menu, items: menu.items.map((x) => (x.id === i.id ? { ...x, hidden: !v } : x)) })} /></div>
              </div>
            ))}
          </section>
        );
      })}
      {items.some((i) => !menu.categories.find((c) => c.id === i.cat)) && <p className="muted">Kategoriyasiz taomlar bor — ularni tahrirlab kategoriya bering.</p>}
      {edit && <ItemEditor item={edit} cats={menu.categories} onSave={upd} onDelete={del} onClose={() => setEdit(null)} toast={toast} />}
    </div>
  );
}

/* ---------- Kategoriyalar ---------- */
function CatsTab({ menu, saveMenu }) {
  const [name, setName] = useState('');
  const [ed, setEd] = useState(null);
  const [conf, setConf] = useState(null);
  const cats = menu.categories;
  const mv = (i, dir) => { const a = [...cats]; const j = i + dir; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; saveMenu({ ...menu, categories: a }); };
  const cnt = (id) => menu.items.filter((i) => i.cat === id).length;
  return (
    <div className="pg">
      <div className="pg-head"><div><small>Menyu</small><h1>Kategoriyalar</h1></div></div>
      <form className="addcat" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; saveMenu({ ...menu, categories: [...cats, { id: uid('c'), name: name.trim() }] }); setName(''); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Yangi kategoriya nomi" />
        <button className="btn gold sm" disabled={!name.trim()}><Icon n="plus" size={17} sw={2} />Qo‘shish</button>
      </form>
      <div className="stack">
        {cats.map((c, i) => (
          <div className="row cat" key={c.id}>
            <div className="ord"><button onClick={() => mv(i, -1)} disabled={i === 0}><Icon n="up" size={15} sw={2} /></button><button onClick={() => mv(i, 1)} disabled={i === cats.length - 1}><Icon n="down" size={15} sw={2} /></button></div>
            <div className="grow">
              {ed?.id === c.id
                ? <form onSubmit={(e) => { e.preventDefault(); if (ed.name.trim()) saveMenu({ ...menu, categories: cats.map((x) => (x.id === c.id ? { ...x, name: ed.name.trim() } : x)) }); setEd(null); }}>
                    <input autoFocus value={ed.name} onChange={(e) => setEd({ ...ed, name: e.target.value })} onBlur={(e) => e.currentTarget.form.requestSubmit()} /></form>
                : <><b>{c.name}</b><small>{cnt(c.id)} ta taom</small></>}
            </div>
            <button className="icon-btn" onClick={() => setEd({ id: c.id, name: c.name })}><Icon n="edit" size={17} /></button>
            <button className="icon-btn danger" onClick={() => setConf(c)}><Icon n="trash" size={17} /></button>
          </div>
        ))}
      </div>
      {conf && <Confirm danger title="Kategoriyani o‘chirasizmi?" text={cnt(conf.id) ? `«${conf.name}» ichidagi ${cnt(conf.id)} ta taom ham o‘chiriladi.` : `«${conf.name}» o‘chiriladi.`} ok="O‘chirish" onCancel={() => setConf(null)}
        onOk={() => { saveMenu({ categories: cats.filter((x) => x.id !== conf.id), items: menu.items.filter((i) => i.cat !== conf.id) }); setConf(null); }} />}
    </div>
  );
}

/* ---------- Sozlamalar ---------- */
function Settings({ settings, setSettings, toast, onLogout }) {
  const [s, setS] = useState(settings);
  const [me, setMe] = useState({ inTelegram: false, notify: false });
  useEffect(() => { api('/api/admin/me').then(setMe).catch(() => {}); }, []);
  const save = async () => { try { const j = await api('/api/admin/settings', { method: 'PUT', body: s }); setSettings(j.settings); notify('success'); toast('Saqlandi'); } catch (e) { toast(e.message, true); } };
  const toggleNotify = async (on) => { try { const j = await api('/api/admin/notify', { method: 'POST', body: { on } }); setMe((m) => ({ ...m, notify: j.notify })); toast(on ? 'Bildirishnoma yoqildi' : 'O‘chirildi'); } catch (e) { toast(e.message, true); } };
  const dirty = JSON.stringify(s) !== JSON.stringify(settings);
  return (
    <div className="pg">
      <div className="pg-head"><div><small>Boshqaruv</small><h1>Sozlamalar</h1></div></div>
      <div className="card">
        <div className="toggle-row"><div><b>Buyurtma qabul qilish</b><small>{s.acceptOrders ? 'Mijozlar buyurtma bera oladi' : 'Mijozlarga «yopiq» ko‘rinadi'}</small></div><Switch on={s.acceptOrders} onChange={(v) => setS({ ...s, acceptOrders: v })} /></div>
        {!s.acceptOrders && <label className="field"><span>Mijozga xabar</span><input value={s.notice} onChange={(e) => setS({ ...s, notice: e.target.value })} placeholder="Masalan: Hozir dam olish vaqti, 10:00 da ochamiz" /></label>}
      </div>
      <div className="card">
        <div className="grid2">
          <label className="field"><span>Yetkazib berish narxi</span><input inputMode="numeric" value={s.deliveryFee || ''} onChange={(e) => setS({ ...s, deliveryFee: Number(e.target.value.replace(/\D/g, '')) })} placeholder="0 — bepul" /></label>
          <label className="field"><span>Minimal buyurtma (dastavka)</span><input inputMode="numeric" value={s.minDelivery || ''} onChange={(e) => setS({ ...s, minDelivery: Number(e.target.value.replace(/\D/g, '')) })} placeholder="0 — cheklov yo‘q" /></label>
        </div>
      </div>
      <button className="btn gold wide" disabled={!dirty} onClick={save}>Saqlash</button>
      <div className="card">
        <div className="toggle-row"><div><b>Bildirishnomalar</b><small>{me.inTelegram ? 'Yangi buyurtma kelganda shu Telegram akkauntga xabar (tugmalar bilan)' : 'Telegram ichida ochsangiz yoqiladi'}</small></div><Switch on={me.notify} onChange={(v) => me.inTelegram ? toggleNotify(v) : toast('Telegram ichida oching', true)} /></div>
      </div>
      <button className="btn ghost wide" onClick={onLogout}><Icon n="logout" size={18} />Chiqish</button>
    </div>
  );
}

/* ---------- Asosiy ---------- */
const TABS = [['orders', 'Buyurtmalar', 'orders'], ['menu', 'Menyu', 'menu'], ['cats', 'Kategoriya', 'folder'], ['set', 'Sozlama', 'sliders']];

function Panel({ onLogout }) {
  const [tab, setTab] = useState('orders');
  const [menu, setMenu] = useState(null);
  const [settings, setSettings] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState([]);
  const seen = useRef(null);
  const toast = useCallback((t, err) => { const k = Math.random(); setToasts((l) => [...l, { k, t, err }]); setTimeout(() => setToasts((l) => l.filter((x) => x.k !== k)), 2400); }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const j = await api('/api/admin/orders');
      const news = j.orders.filter((o) => o.status === 'new').map((o) => o.id);
      if (seen.current && news.some((id) => !seen.current.includes(id))) { notify('success'); toast('Yangi buyurtma!'); }
      seen.current = news;
      setOrders(j.orders);
    } catch {} finally { setLoading(false); }
  }, [toast]);

  useEffect(() => {
    fetch(base() + '/api/menu').then((r) => r.json()).then((j) => { setMenu(j.menu || DEFAULT_MENU); setSettings(j.settings); });
    reload();
    const t = setInterval(reload, 12000);
    return () => clearInterval(t);
  }, [reload]);

  const saveMenu = async (m) => {
    const prev = menu; setMenu(m);
    try { const j = await api('/api/admin/menu', { method: 'PUT', body: m }); setMenu(j.menu); notify('success'); toast('Saqlandi'); }
    catch (e) { setMenu(prev); toast(e.message, true); }
  };
  const newCount = orders.filter((o) => o.status === 'new').length;
  if (!menu || !settings) return <div className="boot"><Logo size={70} draw /></div>;
  return (
    <div className="shell">
      <header className="top"><div className="brand"><Logo size={30} /><span>{NAME}</span><em>Admin</em></div></header>
      <main key={tab}>
        {tab === 'orders' && <Orders orders={orders} reload={reload} loading={loading} toast={toast} />}
        {tab === 'menu' && <MenuTab menu={menu} saveMenu={saveMenu} toast={toast} />}
        {tab === 'cats' && <CatsTab menu={menu} saveMenu={saveMenu} />}
        {tab === 'set' && <Settings settings={settings} setSettings={setSettings} toast={toast} onLogout={onLogout} />}
      </main>
      <nav className="tabbar">
        {TABS.map(([id, name, ic]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => { haptic(); setTab(id); window.scrollTo({ top: 0 }); }}>
            <span className="tb-ic"><Icon n={ic} size={23} sw={1.5} />{id === 'orders' && newCount > 0 && <i>{newCount}</i>}</span><em>{name}</em>
          </button>
        ))}
      </nav>
      <Toasts list={toasts} />
    </div>
  );
}

export default function Admin() {
  const [authed, setAuthed] = useState(!!token);
  useEffect(() => { initTelegram(); onAuthFail = () => { token = ''; try { localStorage.removeItem(TK); } catch {} setAuthed(false); }; }, []);
  useEffect(() => { if (!authed) return; api('/api/admin/me').catch(() => {}); }, [authed]);
  const logout = () => { token = ''; try { localStorage.removeItem(TK); } catch {} setAuthed(false); };
  return authed ? <Panel onLogout={logout} /> : <Login onIn={() => setAuthed(true)} />;
}
