import { useEffect, useMemo, useState } from 'react';
import { call, imgUrl, money, uploadImage } from '../api.js';
import { Drawer, Empty, Icon, Spinner } from '../ui.jsx';

const BLANK = { name: '', model: '', cat: '', desc: '', price: '', oldPrice: '', img: '', hit: false, isNew: false, active: true };

export function Products({ say }) {
  const [list, setList] = useState(null); const [cats, setCats] = useState([]);
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [edit, setEdit] = useState(null);
  const load = async () => { try { const [p, c] = await Promise.all([call('/admin/products'), call('/admin/categories')]); setList(p); setCats(c); } catch (e) { say(e.message, 'err'); } };
  useEffect(() => { load(); }, []);
  const catName = (id) => cats.find((c) => c.id === id)?.name || id;
  const shown = useMemo(() => (list || []).filter((p) => (!cat || p.cat === cat) && (!q || (p.name + p.model).toLowerCase().includes(q.toLowerCase()))), [list, q, cat]);

  const toggle = async (p, k) => { try { await call('/admin/products/' + p.id, 'PATCH', { [k]: !p[k] }); setList((l) => l.map((x) => (x.id === p.id ? { ...x, [k]: !p[k] } : x))); } catch (e) { say(e.message, 'err'); } };
  const remove = async (p) => {
    if (!confirm(`“${p.name}” mahsulotini butunlay o‘chirasizmi?\n(Vaqtincha yashirish uchun “Faol” tugmasini o‘chiring.)`)) return;
    try { await call('/admin/products/' + p.id, 'DELETE'); say('O‘chirildi'); setEdit(null); load(); } catch (e) { say(e.message, 'err'); }
  };

  return (
    <div className="page">
      <div className="ptitle"><h1>Mahsulotlar <small>{list ? list.length : ''}</small></h1><button className="btn primary" onClick={() => setEdit({ ...BLANK, cat: cats[0]?.id || '' })}><Icon n="plus" size={16} /> Yangi mahsulot</button></div>
      <div className="tools">
        <div className="search"><Icon n="search" size={18} /><input placeholder="Nom yoki model…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Barcha kategoriyalar</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      {!list ? <Spinner /> : shown.length === 0 ? <Empty emoji="📦" text="Mahsulot topilmadi" /> : (
        <div className="plist">{shown.map((p) => (
          <div key={p.id} className={'prow' + (p.active ? '' : ' off')}>
            <img src={imgUrl(p.img)} alt="" onClick={() => setEdit(p)} />
            <div className="pinfo" onClick={() => setEdit(p)}>
              <b>{p.name}</b>
              <span>{p.model} · {catName(p.cat)}</span>
              <div className="pflags">{p.hit && <u>Hit</u>}{p.isNew && <u className="b">Yangi</u>}{p.oldPrice > 0 && <u className="g">Chegirma</u>}</div>
            </div>
            <div className="pprice"><b>{money(p.price)}</b>{p.oldPrice > 0 && <s>{money(p.oldPrice)}</s>}</div>
            <label className="sw" title="Do‘konda ko‘rinsin"><input type="checkbox" checked={p.active} onChange={() => toggle(p, 'active')} /><i /></label>
            <button className="iconbtn" onClick={() => setEdit(p)} aria-label="Tahrirlash"><Icon n="edit" size={18} /></button>
          </div>
        ))}</div>
      )}
      {edit && <Editor p={edit} cats={cats} onClose={() => setEdit(null)} onDelete={remove} onSaved={() => { setEdit(null); load(); say('Saqlandi'); }} say={say} />}
    </div>
  );
}

function Editor({ p, cats, onClose, onSaved, onDelete, say }) {
  const [f, setF] = useState({ ...p, price: p.price || '', oldPrice: p.oldPrice || '' });
  const [busy, setBusy] = useState(false); const [up, setUp] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const pick = async (e) => {
    const file = e.target.files?.[0]; if (!file) return; setUp(true);
    try { const img = await uploadImage(file); setF((x) => ({ ...x, img })); } catch (x) { say('Rasm yuklanmadi: ' + x.message, 'err'); } finally { setUp(false); }
  };
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, price: Number(f.price), oldPrice: Number(f.oldPrice) || 0 };
      if (p.id) await call('/admin/products/' + p.id, 'PUT', body); else await call('/admin/products', 'POST', body);
      onSaved();
    } catch (e) { say(e.message, 'err'); } finally { setBusy(false); }
  };
  const disc = Number(f.oldPrice) > Number(f.price) && Number(f.price) > 0 ? Math.round((1 - f.price / f.oldPrice) * 100) : 0;
  return (
    <Drawer title={p.id ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot'} onClose={onClose} footer={<>
      {p.id && <button className="btn danger" onClick={() => onDelete(p)}><Icon n="trash" size={16} /> O‘chirish</button>}
      <button className="btn primary grow" disabled={busy || !f.name.trim() || !Number(f.price)} onClick={save}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
    </>}>
      <div className="upl">
        <div className="uimg">{f.img ? <img src={imgUrl(f.img)} alt="" /> : <Icon n="img" size={40} />}</div>
        <div><label className="btn"><Icon n="img" size={16} /> {up ? 'Yuklanmoqda…' : f.img ? 'Rasmni almashtirish' : 'Rasm yuklash'}<input type="file" accept="image/*" hidden onChange={pick} /></label><p className="hint">Rasm avtomatik kichraytiriladi (800px).</p></div>
      </div>
      <label>Nomi *<input value={f.name} onChange={set('name')} placeholder="Masalan: Qaddni to‘g‘rilagich" /></label>
      <div className="g2">
        <label>Model<input value={f.model} onChange={set('model')} placeholder="Y-10040" /></label>
        <label>Kategoriya<select value={f.cat} onChange={set('cat')}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      <div className="g2">
        <label>Narxi (so‘m) *<input type="number" inputMode="numeric" value={f.price} onChange={set('price')} /></label>
        <label>Eski narx (chegirma uchun){disc > 0 && <em className="disc">−{disc}%</em>}<input type="number" inputMode="numeric" value={f.oldPrice} onChange={set('oldPrice')} placeholder="ixtiyoriy" /></label>
      </div>
      <label>Tavsif<textarea rows={4} value={f.desc} onChange={set('desc')} placeholder="Mahsulot haqida qisqacha…" /></label>
      <div className="checks">
        <label className="chk"><input type="checkbox" checked={f.active} onChange={set('active')} /> Do‘konda ko‘rinsin</label>
        <label className="chk"><input type="checkbox" checked={f.hit} onChange={set('hit')} /> 🔥 Hit</label>
        <label className="chk"><input type="checkbox" checked={f.isNew} onChange={set('isNew')} /> ✨ Yangi</label>
      </div>
    </Drawer>
  );
}
