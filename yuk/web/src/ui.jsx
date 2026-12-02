import { useEffect, useState } from 'react';

// Takliflar uchun; foydalanuvchi ro'yxatda yo'q davlat va shaharni ham o'zi yoza oladi.
export const COUNTRIES = ["O'zbekiston", 'Rossiya', "Qozog'iston", "Qirg'iziston", 'Tojikiston', 'Turkmaniston', 'Afg\'oniston', 'Eron', 'Turkiya', 'Xitoy', 'Hindiston', 'Pokiston',
  'Ozarbayjon', 'Gruziya', 'Armaniston', 'Ukraina', 'Belarus', 'Moldova', 'Polsha', 'Litva', 'Latviya', 'Estoniya', 'Germaniya', 'Fransiya', 'Italiya', 'Ispaniya',
  'Niderlandiya', 'Belgiya', 'Chexiya', 'Slovakiya', 'Vengriya', 'Ruminiya', 'Bolgariya', 'Serbiya', 'Gretsiya', 'Avstriya', 'Shveytsariya', 'Buyuk Britaniya',
  'Shvetsiya', 'Finlyandiya', 'Norvegiya', 'BAA', 'Saudiya Arabistoni', 'Qatar', 'Iroq', 'Isroil', 'Misr', 'Mo\'g\'uliston', 'Koreya', 'Yaponiya', 'Vetnam', 'Tailand',
  'Malayziya', 'Indoneziya', 'AQSh', 'Kanada', 'Braziliya', 'Meksika', 'Janubiy Afrika'];
export const CITIES = ['Toshkent', 'Samarqand', "Farg'ona", 'Andijon', 'Namangan', 'Buxoro', 'Nukus', 'Qarshi', 'Termiz', 'Urganch', 'Navoiy', 'Jizzax', 'Guliston',
  "Qo'qon", 'Marg\'ilon', 'Angren', 'Olmaliq', 'Moskva', 'Sankt-Peterburg', 'Novosibirsk', 'Yekaterinburg', 'Kazan', 'Engels', 'Ivanovo', 'Almati', 'Shimkent',
  'Bishkek', "O'sh", 'Dushanbe', "Ashxobod", 'Istanbul', 'Ankara', 'Urumchi', 'Guanchjou', 'Tehron', 'Dubay', 'Hamburg', 'Varshava', 'Minsk', 'Kiyev'];
export const TRAILERS = ["Tirkamasiz", 'Tent tirkama', 'Ref tirkama', 'Izoterm tirkama', 'Konteyner tashuvchi (shassi)', 'Platforma', 'Past yuklovchi (lowboy)',
  'Sisterna tirkama', 'Samosval tirkama', 'Avtomobil tashuvchi', 'Yog\'och tashuvchi', "Tirkamaning o'zini tashish (bo'sh)", 'Boshqa'];
export const trailerText = (o) => (o?.trailer_type && o.trailer_type !== 'Tirkamasiz' ? `Tirkama: ${o.trailer_type}${o.trailer_capacity ? ` · ${o.trailer_capacity} t` : ''}` : null);

export function Lists() {
  return (
    <>
      <datalist id="countries">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
    </>
  );
}
export const TRUCKS = ['Labo', 'Kia Bongo', 'Gazel', 'Sprinter', 'Kichkina Isuzu', 'Tent', 'Ref', 'Izoterm', 'Konteyner', 'Platforma', 'Avtovoz', 'Sisterna', 'Samosval', 'Bort', 'Boshqa'];
export const LANGS = [
  ['uz', "O'zbekcha", '🇺🇿'], ['uz_cyr', 'Ўзбекча (Кирилл)', '🇺🇿'], ['ru', 'Русский', '🇷🇺'],
  ['en', 'English', '🇬🇧'], ['tr', 'Türkçe', '🇹🇷'], ['fa', 'فارسی', '🇮🇷'],
];
export const VEHICLE_GUIDE = [
  { name: 'Labo', kind: 'flat', len: '2.0-2.2 m', h: '~0.3 m bort', cap: '~0.5-0.55 t', fits: "mayda jo'natma, do'kon mollari va maishiy texnika", pros: 'Shahar ichida ixcham va tez harakatlanadi.', cons: 'Ortiqcha yuklash xavfli va jarimaga olib kelishi mumkin.', tip: "Kirish joyi tor bo'lsa, burilish va yuklash masofasini yozing." },
  { name: 'Kia Bongo', kind: 'box', len: '2.7-3.0 m', h: '1.7-2.0 m balandlik', cap: '~1.2-1.6 t', fits: "do'kon mollari, mebel va maishiy texnika", pros: 'Kichik partiyalar uchun xarajatni past ushlaydi.', cons: 'Balandlik va ichki hajmni oldindan tekshirish kerak.', tip: "E'londa kuzov uzunligi, balandligi va eshik turini yozing." },
  { name: 'Gazel', kind: 'flat', len: '~3.5 m', h: '~0.43 m bort', cap: '~4.7-5.0 t', fits: "do'kon mollari, mebel va mayda jo'natma", pros: 'Shahar ichida ixcham va tez harakatlanadi.', cons: 'Ortiqcha yuklash xavfli va jarimaga olib kelishi mumkin.', tip: "E'londa kuzov uzunligi, balandligi va eshik turini yozing." },
  { name: 'Sprinter', kind: 'van', len: '3.3-4.7 m', h: '1.7-2.0 m balandlik', cap: '~1-2.4 t', fits: "mayda jo'natma, do'kon mollari va oziq-ovqat", pros: 'Shahar ichida ixcham va tez harakatlanadi.', cons: 'Balandlik va ichki hajmni oldindan tekshirish kerak.', tip: "Kirish joyi tor bo'lsa, burilish va yuklash masofasini yozing." },
  { name: 'Kichkina Isuzu', kind: 'box', len: '4.3-4.9 m', h: '2.0-2.2 m balandlik', cap: '~3-4 t', fits: 'maishiy texnika, mebel va palletli yuk', pros: "Kuzov yopiq, yuk yomg'ir va changdan yaxshi himoyalanadi.", cons: 'Ortiqcha yuklash xavfli va jarimaga olib kelishi mumkin.', tip: "E'londa kuzov uzunligi, balandligi va eshik turini yozing." },
  { name: 'Tent', kind: 'box', len: '13.6 m', h: '~2.7 m balandlik', cap: '~20-22 t', fits: "uzoq masofa, palletli va qopdagi yuklar", pros: "Yon va orqa tomondan yuklash mumkin, xalqaro reyslar uchun qulay.", cons: 'Manevr qiyin, katta yo‘l va yuklash maydoni kerak.', tip: "Yuklash tomoni va tent turini e'londa ko'rsating." },
  { name: 'Ref', kind: 'box', len: '~13.6 m', h: '~2.5 m balandlik', cap: '~18-22 t', fits: "oziq-ovqat, dori-darmon va sovuqda saqlanadigan yuklar", pros: 'Harorat doimiy saqlanadi.', cons: 'Ijara narxi yuqori, yoqilg‘i sarfi ko‘p.', tip: "Kerakli harorat oralig'ini e'londa yozing." },
]; // o'lchamlar taxminiy
export const SIDES = ['Orqa', 'Yon', 'Tepa'];
export const PAYMENT = { full: "To'liq", partial: 'Qisman', cash: 'Naqd' };
export const ROLES = {
  carrier: ['Yuk tashovchi', 'Transport egasi, yuk tashiydi'],
  dispatcher: ['Dispatcher / Logist', 'Yuk va transportni bog\'laydi'],
  shipper: ['Yuk egasi', "Yuk e'lon qiladi"],
};
export const DOW = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
export const money = (v, cur) => (v == null ? 'Kelishiladi' : cur === 'USD' ? `$${Number(v).toLocaleString('ru')}` : cur === 'RUB' ? `${Number(v).toLocaleString('ru')} ₽` : `${Number(v).toLocaleString('ru')} so'm`);

const toMs = (iso) => new Date(String(iso).replace(' ', 'T') + (/[Zz]|[+-]\d\d:?\d\d$/.test(String(iso)) ? '' : 'Z')).getTime();
// "35 daqiqa oldin", "2 soat 15 daqiqa oldin", "3 kun 4 soat oldin"
export function ago(iso) {
  const s = Math.max(0, (Date.now() - toMs(iso)) / 1000);
  if (s < 60) return 'hozir';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} daqiqa oldin`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} soat${m % 60 ? ` ${m % 60} daqiqa` : ''} oldin`;
  const d = Math.floor(h / 24);
  return `${d} kun${h % 24 ? ` ${h % 24} soat` : ''} oldin`;
}
// Aniq vaqt (O'zbekiston vaqti, UTC+5): bugun — "07:12", aks holda "01.12 07:12"
export function clock(iso) {
  const t = new Date(toMs(iso) + 5 * 3600000), n = new Date(Date.now() + 5 * 3600000);
  const p = (x) => String(x).padStart(2, '0');
  const hm = `${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`;
  return t.getUTCDate() === n.getUTCDate() && t.getUTCMonth() === n.getUTCMonth() ? hm : `${p(t.getUTCDate())}.${p(t.getUTCMonth() + 1)} ${hm}`;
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
export const Tabs = ({ value, onChange, items, wrap }) => (
  <div className={`tabs2${wrap ? ' wrap' : ''}`}>{items.map(([k, label]) => (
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

const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5',
  megaphone: 'M3 11v3a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1zM15 9a4 4 0 010 6M18 6.5a8 8 0 010 11',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  plus: 'M12 5v14M5 12h14',
};
export const Icon = ({ name, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);
export const Skeleton = ({ n = 3 }) => (
  <>{Array.from({ length: n }, (_, i) => <div key={i} className="card skel"><i /><i style={{ width: '60%' }} /><i style={{ width: '85%' }} /></div>)}</>
);
