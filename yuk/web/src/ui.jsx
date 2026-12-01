import { useEffect, useState } from 'react';

export const COUNTRIES = ["O'zbekiston", 'Rossiya', "Qozog'iston", "Qirg'iziston", 'Tojikiston', 'Turkmaniston', 'Xitoy', 'Turkiya'];
export const TRUCKS = ['Tent', 'Ref', 'Izoterm', 'Konteyner', 'Platforma', 'Avtovoz', 'Sisterna', 'Samosval', 'Bort', 'Boshqa'];
export const SIDES = ['Orqa', 'Yon', 'Tepa'];
export const PAYMENT = { full: "To'liq", partial: 'Qisman', cash: 'Naqd' };
export const ROLES = {
  carrier: ['Yuk tashovchi', 'Transport egasi, yuk tashiydi'],
  dispatcher: ['Dispatcher / Logist', 'Yuk va transportni bog\'laydi'],
  shipper: ['Yuk egasi', "Yuk e'lon qiladi"],
};
export const DOW = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
export const money = (v) => (v == null ? 'Kelishiladi' : `${Number(v).toLocaleString('ru')} so'm`);

export function ago(iso) {
  const s = (Date.now() - new Date(iso.replace(' ', 'T') + (iso.includes('Z') || iso.includes('T') ? '' : 'Z')).getTime()) / 1000;
  if (s < 120) return 'hozir';
  if (s < 3600) return `${Math.floor(s / 60)} daqiqa oldin`;
  if (s < 86400) return `${Math.floor(s / 3600)} soat oldin`;
  return `${Math.floor(s / 86400)} kun oldin`;
}

export function useLoad(fn, deps) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const reload = () => fn().then((d) => { setData(d); setErr(''); }).catch((e) => setErr(e.message));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, deps);
  return [data, reload, err, setData];
}

export const Field = ({ label, required, children, hint }) => (
  <label className="field"><span>{label}{required && <i className="req"> *</i>}</span>{children}{hint && <small className="muted">{hint}</small>}</label>
);
export const Select = ({ value, onChange, options, placeholder }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)}>
    {placeholder && <option value="">{placeholder}</option>}
    {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
  </select>
);
export const Tabs = ({ value, onChange, items }) => (
  <div className="tabs2">{items.map(([k, label]) => (
    <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{label}</button>))}</div>
);
export const Empty = ({ title, text, action, onAction }) => (
  <div className="card empty"><div className="ico">📦</div><b>{title}</b>{text && <p className="muted">{text}</p>}
    {action && <button className="btn auto" onClick={onAction}>＋ {action}</button>}</div>
);
export const Back = ({ onBack, title }) => (
  <div className="topbar"><button className="round" onClick={onBack} aria-label="Orqaga">←</button><h2>{title}</h2><span /></div>
);
export const Brand = () => <span className="brand">Yuk<b>Line</b></span>;
