import { useEffect, useState } from 'react';
import { call } from '../api.js';
import { Drawer, Icon, Spinner } from '../ui.jsx';

export function Categories({ say }) {
  const [cats, setCats] = useState(null); const [counts, setCounts] = useState({}); const [edit, setEdit] = useState(null);
  const load = async () => { try { const [c, p] = await Promise.all([call('/admin/categories'), call('/admin/products')]); setCats(c); const n = {}; p.forEach((x) => (n[x.cat] = (n[x.cat] || 0) + 1)); setCounts(n); } catch (e) { say(e.message, 'err'); } };
  useEffect(() => { load(); }, []);
  const save = async (c, isNew) => {
    try { await call('/admin/categories', 'POST', c); setEdit(null); say('Saqlandi'); load(); } catch (e) { say(e.message, 'err'); }
  };
  const del = async (c) => {
    if (!confirm(`“${c.name}” kategoriyasini o‘chirasizmi?`)) return;
    try { await call('/admin/categories/' + c.id, 'DELETE'); say('O‘chirildi'); load(); } catch (e) { say(e.message, 'err'); }
  };
  return (
    <div className="page">
      <div className="ptitle"><h1>Kategoriyalar</h1><button className="btn primary" onClick={() => setEdit({ id: '', name: '', emoji: '📦', desc: '', isNew: true })}><Icon n="plus" size={16} /> Yangi kategoriya</button></div>
      {!cats ? <Spinner /> : <div className="clist">{cats.map((c) => (
        <div className="crow" key={c.id}>
          <span className="cemoji">{c.emoji}</span>
          <div><b>{c.name}</b><span>{c.desc || '—'} · {counts[c.id] || 0} ta mahsulot</span></div>
          <button className="iconbtn" onClick={() => setEdit(c)}><Icon n="edit" size={18} /></button>
          <button className="iconbtn" onClick={() => del(c)}><Icon n="trash" size={18} /></button>
        </div>
      ))}</div>}
      {edit && <CatForm c={edit} onClose={() => setEdit(null)} onSave={save} />}
    </div>
  );
}
function CatForm({ c, onClose, onSave }) {
  const [f, setF] = useState(c); const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Drawer title={c.isNew ? 'Yangi kategoriya' : 'Kategoriyani tahrirlash'} onClose={onClose} footer={<button className="btn primary grow" disabled={!f.name.trim() || !f.id.trim()} onClick={() => onSave({ id: f.id, name: f.name, emoji: f.emoji, desc: f.desc })}>Saqlash</button>}>
      <label>Nomi *<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, id: c.isNew && !f.idTouched ? e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) : f.id })} /></label>
      <div className="g2">
        <label>ID (lotincha) *<input value={f.id} disabled={!c.isNew} onChange={(e) => setF({ ...f, id: e.target.value, idTouched: true })} /></label>
        <label>Emoji<input value={f.emoji} onChange={set('emoji')} /></label>
      </div>
      <label>Qisqa izoh<input value={f.desc} onChange={set('desc')} /></label>
    </Drawer>
  );
}

const FIELDS = [
  ['shop_name', 'Do‘kon nomi'], ['tagline', 'Shior'], ['phone', 'Telefon (+998…)'], ['address', 'Manzil'], ['work_hours', 'Ish vaqti'],
  ['map_url', 'Xarita havolasi (Google Maps)'], ['manager', 'Menejer Telegram username (@siz)'],
  ['delivery_fee', 'Yetkazib berish narxi (so‘m)'], ['free_from', 'Bepul yetkazish chegarasi (so‘m)'],
];
export function Settings({ say }) {
  const [s, setS] = useState(null); const [admins, setAdmins] = useState(0); const [busy, setBusy] = useState(false);
  useEffect(() => { call('/admin/settings').then((d) => { setS(d.settings); setAdmins(d.admins); }).catch((e) => say(e.message, 'err')); }, [say]);
  if (!s) return <div className="page"><Spinner /></div>;
  const save = async () => { setBusy(true); try { await call('/admin/settings', 'PUT', { ...s, manager: s.manager.replace('@', '') }); say('Saqlandi — mini ilovada yangilanadi'); } catch (e) { say(e.message, 'err'); } finally { setBusy(false); } };
  return (
    <div className="page">
      <div className="ptitle"><h1>Sozlamalar</h1><button className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button></div>
      <div className="card">
        <h3>Do‘kon ma’lumotlari</h3>
        <div className="gform">{FIELDS.map(([k, l]) => <label key={k}>{l}<input value={s[k] || ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></label>)}</div>
        <p className="hint">Bu ma’lumotlar mini ilovadagi “Ma’lumot” sahifasida, savatda va buyurtmada ishlatiladi.</p>
      </div>
      <div className="card">
        <h3>🔔 Telegram bildirishnomalari</h3>
        <p>Yangi buyurtma kelganda Telegramga xabar olish uchun <b>@yardim_med_bot</b> ga kirib <code>/admin &lt;parol&gt;</code> yozing (parol xabardan so‘ng avtomatik o‘chiriladi).</p>
        <p className="hint">Ulangan chatlar soni: <b>{admins}</b></p>
      </div>
    </div>
  );
}
