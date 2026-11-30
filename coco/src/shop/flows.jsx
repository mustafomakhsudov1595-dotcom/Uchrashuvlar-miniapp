import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { api, money } from '../shared/api.js';
import { notify, haptic, tg, confirmDialog } from '../shared/tg.js';
import { Icon } from '../shared/Icons.jsx';
import { shrink, copyText } from '../shared/img.js';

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

function PayBlock({ card, amount, receipt, up, pick, clear }) {
  const [copied, setCopied] = useState('');
  const num = card.number.replace(/(\d{4})(?=\d)/g, '$1 ');
  const doCopy = async (key, text) => { if (await copyText(text)) { setCopied(key); notify(); setTimeout(() => setCopied(''), 1600); } };
  return (
    <div className="payblock">
      <div className="paycard">
        <div className="pc-top"><span>COCO</span><i className="chip" /></div>
        <div className="pc-num">{num}</div>
        <div className="pc-row">
          <div><small>Karta egasi</small><b>{card.holder.toUpperCase()}</b></div>
          <button className="pc-copy" onClick={() => doCopy('n', card.number)}>{copied === 'n' ? <><Icon n="check" size={15} sw={3} />Nusxalandi</> : <><Icon n="copy" size={15} />Nusxalash</>}</button>
        </div>
      </div>
      <div className="payamount">
        <div><small>O'tkazma summasi</small><b>{money(amount)}</b></div>
        <button className="btn sm ghost" onClick={() => doCopy('a', String(amount))}>{copied === 'a' ? 'Nusxalandi' : <><Icon n="copy" size={14} />Summa</>}</button>
      </div>
      <ol className="paysteps">
        <li>Yuqoridagi kartaga <b>{money(amount)}</b> o'tkazing</li>
        <li>To'lov chekining (skrinshot) rasmini yuklang</li>
        <li>Admin to'lovni tasdiqlagach, buyurtma qabul qilinadi</li>
      </ol>
      {receipt ? (
        <div className="receipt-ok"><img src={receipt} alt="Chek" /><div className="grow"><b>Chek yuklandi</b><span className="muted small">Admin tekshiradi</span></div><button className="btn sm danger" onClick={clear}>Almashtirish</button></div>
      ) : (
        <div className="receipt-row">
          <label className={'receipt-up' + (up ? ' busy' : '')}>
            <Icon n="image" size={22} />
            <span>{up ? 'Yuklanmoqda…' : 'Chek rasmini yuklash'}</span>
            <input type="file" accept="image/*,.heic,.heif" hidden onChange={pick} disabled={up} />
          </label>
          <label className={'receipt-cam' + (up ? ' busy' : '')} aria-label="Kamera">
            <Icon n="camera" size={22} />
            <input type="file" accept="image/*" capture="environment" hidden onChange={pick} disabled={up} />
          </label>
        </div>
      )}
    </div>
  );
}

// ===== Sana va vaqt tanlagich: kunlar + vaqt oraliqlari =====
const WD = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
const MO = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const p2 = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
function parseHours(h) {
  const m = /(\d{1,2}):(\d{2})\s*[-–—]\s*(\d{1,2}):(\d{2})/.exec(h || '');
  return m ? [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]] : [9 * 60, 21 * 60];
}
function buildDays(settings, avail) {
  const [open, close] = parseHours(settings.hours);
  const min = Date.now() + (settings.minLeadHours || 0) * 3600e3 - 5 * 60000;
  const out = [];
  for (let i = 0; i < 14; i++) {
    const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() + i);
    const slots = [];
    for (let t = open; t <= close; t += 30) {
      const d = new Date(day); d.setHours(0, t, 0, 0);
      slots.push({ label: `${p2(Math.floor(t / 60))}:${p2(t % 60)}`, ok: d.getTime() >= min, value: `${ymd(day)}T${p2(Math.floor(t / 60))}:${p2(t % 60)}` });
    }
    const key = ymd(day);
    const full = avail?.limit > 0 && (avail.days?.[key] || 0) >= avail.limit;
    out.push({ key, i, wd: i === 0 ? 'Bugun' : i === 1 ? 'Ertaga' : WD[day.getDay()], n: day.getDate(), mo: MO[day.getMonth()], slots, full, free: slots.some((s) => s.ok) });
  }
  return out;
}
function DatePicker({ value, onChange, settings, avail }) {
  const days = useMemo(() => buildDays(settings, avail), [settings, avail]);
  const [selDay, setSelDay] = useState(() => (value ? value.slice(0, 10) : ''));
  useEffect(() => { if (!selDay) { const d = days.find((x) => x.free && !x.full); if (d) setSelDay(d.key); } }, [days]); // eslint-disable-line
  const cur = days.find((d) => d.key === selDay);
  return (
    <div className="dp">
      <div className="dp-days">
        {days.map((d) => (
          <button key={d.key} type="button" disabled={!d.free || d.full} className={(d.key === selDay ? 'on ' : '') + (d.full ? 'full' : '')}
            onClick={() => { haptic(); setSelDay(d.key); if (value && value.slice(0, 10) !== d.key) onChange(''); }}>
            <small>{d.wd}</small><b>{d.n}</b><span>{d.full ? "To'lgan" : d.mo}</span>
          </button>
        ))}
      </div>
      {cur && (
        <div className="dp-slots">
          {cur.slots.filter((s) => s.ok).map((s) => (
            <button key={s.value} type="button" className={value === s.value ? 'on' : ''} onClick={() => { haptic(); onChange(s.value); }}>{s.label}</button>
          ))}
        </div>
      )}
      <p className="dp-note">Ish vaqti: {settings.hours || '09:00 – 21:00'} · kamida {settings.minLeadHours} soat oldin buyurtma beriladi</p>
    </div>
  );
}

const lineUnit = (l) => (l.p.options?.length ? (l.p.options[l.opt] || l.p.options[0]).price : l.p.price);
const STEP_NAMES = ["Ma'lumot", 'Vaqt', "To'lov"];

// ===== 3 bosqichli buyurtma =====
export function Checkout({ lines, total, settings, card, close, onDone }) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem('coco-contact')) || {}; } catch { return {}; } })();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    name: saved.name || tg?.initDataUnsafe?.user?.first_name || '', phone: saved.phone || '+998',
    delivery: saved.address ? 'delivery' : 'pickup', address: saved.address || '', date: '', inscription: '', comment: '', website: '', payment: 'cash', receipt: '',
  });
  const [avail, setAvail] = useState(null);
  const [up, setUp] = useState(false);
  const [geo, setGeo] = useState(null);
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promo, setPromo] = useState(null);
  const bodyRef = useRef(null);
  useEffect(() => { api('/availability').then(setAvail).catch(() => {}); }, []);
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [step]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const fee = f.delivery === 'delivery' ? settings.deliveryFee || 0 : 0;
  const discount = promo?.discount || 0;
  const pay = total - discount + fee;
  const payload = lines.map((l) => ({ id: l.p.id, opt: l.opt, qty: l.qty }));

  function locate() {
    if (!navigator.geolocation) return setErr("Bu qurilma joylashuvni qo'llamaydi. Manzilni yozing");
    setLocating(true); setErr('');
    navigator.geolocation.getCurrentPosition(
      (p) => { setGeo({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }); setLocating(false); notify(); },
      () => { setLocating(false); setErr('Joylashuvga ruxsat berilmadi. Manzilni yozib qoldiring'); notify('error'); },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  }
  async function applyPromo() {
    setErr('');
    try { setPromo(await api('/promo', { method: 'POST', body: { code: promoCode, items: payload } })); notify(); }
    catch (e) { setPromo(null); setErr(e.message); notify('error'); }
  }
  async function pickReceipt(e) {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    setUp(true); setErr('');
    try {
      const blob = await shrink(file);
      const r = await api('/receipt', { method: 'POST', body: blob, raw: true, headers: { 'content-type': blob.type || 'image/jpeg' } });
      setF((x) => ({ ...x, receipt: r.url })); notify();
    } catch (er) { setErr(er.message || 'Rasm yuklanmadi'); notify('error'); }
    setUp(false);
  }
  function check(s) {
    if (s >= 0) {
      if (!f.name.trim()) return 'Ismingizni kiriting';
      if (f.phone.replace(/\D/g, '').length < 9) return "Telefon raqamini to'liq kiriting";
      if (f.delivery === 'delivery' && !f.address.trim() && !geo) return 'Manzilni yozing yoki joylashuvni yuboring';
    }
    if (s >= 1 && !f.date) return 'Sana va vaqtni tanlang';
    if (s >= 2 && f.payment === 'card' && !f.receipt) return "To'lov chekining rasmini yuklang";
    return '';
  }
  function next() {
    const m = check(step);
    if (m) { setErr(m); notify('error'); return; }
    setErr(''); haptic();
    if (step < 2) setStep(step + 1); else submit();
  }
  async function submit() {
    setBusy(true); setErr('');
    try {
      const r = await api('/orders', { method: 'POST', body: { ...f, date: new Date(f.date).toISOString(), geo: f.delivery === 'delivery' ? geo : null, promo: promo?.code || '', items: payload } });
      try { localStorage.setItem('coco-contact', JSON.stringify({ name: f.name, phone: f.phone, address: f.delivery === 'delivery' ? f.address : saved.address || '' })); } catch {}
      onDone(r.id, f.payment === 'card');
    } catch (e) { setErr(e.message); notify('error'); setBusy(false); }
  }

  return (
    <div className="sheet-bg" onClick={close}>
      <div className="sheet tall" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="co-head">
          <div className="co-steps">
            {STEP_NAMES.map((n, i) => (
              <button key={n} className={(i === step ? 'on ' : '') + (i < step ? 'done' : '')} onClick={() => i < step && setStep(i)} disabled={i > step}>
                <i>{i < step ? <Icon n="check" size={13} sw={3.4} /> : i + 1}</i><span>{n}</span>
              </button>
            ))}
          </div>
          <button className="co-x" onClick={close} aria-label="Yopish"><Icon n="x" size={18} sw={2.4} /></button>
        </div>

        <div className="co-body" ref={bodyRef}>
          <div key={step} className="co-pane">
            {step === 0 && (
              <>
                <h2 className="co-title">Kim uchun buyurtma?</h2>
                <label className="field"><span>Ismingiz</span><input className="input" value={f.name} onChange={set('name')} autoComplete="name" /></label>
                <label className="field"><span>Telefon</span><input className="input" type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" /></label>
                <div className="lbl">Qanday olasiz?</div>
                <div className="seg">
                  <button className={f.delivery === 'pickup' ? 'on' : ''} onClick={() => setF({ ...f, delivery: 'pickup' })}><Icon n="store" size={18} /> Olib ketaman</button>
                  <button className={f.delivery === 'delivery' ? 'on' : ''} onClick={() => setF({ ...f, delivery: 'delivery' })}><Icon n="truck" size={18} /> Yetkazib bering{settings.deliveryFee > 0 && <small> +{money(settings.deliveryFee)}</small>}</button>
                </div>
                {f.delivery === 'delivery' && (
                  <>
                    <label className="field"><span>Manzil</span><textarea className="input" value={f.address} onChange={set('address')} placeholder="Ko'cha, uy, mo'ljal" /></label>
                    <button type="button" className={'geo' + (geo ? ' ok' : '')} onClick={locate} disabled={locating}>
                      <Icon n={geo ? 'check' : 'pin'} size={18} sw={geo ? 3 : 2} />{locating ? 'Aniqlanmoqda…' : geo ? 'Joylashuv olindi — dastavchikka yuboriladi' : 'Joylashuvimni yuborish'}
                    </button>
                  </>
                )}
                <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set('website')} />
              </>
            )}

            {step === 1 && (
              <>
                <h2 className="co-title">Qachonga kerak?</h2>
                <DatePicker value={f.date} onChange={(v) => setF((x) => ({ ...x, date: v }))} settings={settings} avail={avail} />
                <label className="field" style={{ marginTop: 18 }}><span>Tort ustidagi yozuv (ixtiyoriy)</span><input className="input" maxLength={120} value={f.inscription} onChange={set('inscription')} placeholder="Masalan: Xadicha, 5 yosh" /></label>
                <label className="field"><span>Izoh (ixtiyoriy)</span><textarea className="input" value={f.comment} onChange={set('comment')} placeholder="Qo'shimcha istaklaringiz" /></label>
              </>
            )}

            {step === 2 && (
              <>
                <h2 className="co-title">To'lov va tasdiqlash</h2>
                <div className="co-sum">
                  {lines.map((l) => (
                    <div key={l.k} className="co-line"><span>{l.p.name}{l.p.options?.length ? ` · ${l.p.options[l.opt].label}` : ''} <em>× {l.qty}</em></span><b>{money(lineUnit(l) * l.qty)}</b></div>
                  ))}
                  <div className="co-meta"><Icon n="clock" size={14} />{f.date ? new Date(f.date).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : '—'}<span>·</span>{f.delivery === 'delivery' ? 'Yetkazib berish' : 'Olib ketish'}</div>
                </div>
                <div className="lbl">To'lov usuli</div>
                <div className="seg">
                  <button className={f.payment === 'cash' ? 'on' : ''} onClick={() => setF({ ...f, payment: 'cash' })}><Icon n="cash" size={18} /> Naqd pul</button>
                  <button className={f.payment === 'card' ? 'on' : ''} onClick={() => setF({ ...f, payment: 'card' })}><Icon n="card" size={18} /> Karta orqali</button>
                </div>
                {f.payment === 'card' && card && <PayBlock card={card} amount={pay} receipt={f.receipt} up={up} pick={pickReceipt} clear={() => setF({ ...f, receipt: '' })} />}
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
                  <div className="rowb tot"><span>Jami</span><b>{money(pay)}</b></div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="co-foot">
          {err && <p className="err co-err">{err}</p>}
          <div className="row">
            {step > 0 && <button className="btn ghost back" onClick={() => { setErr(''); setStep(step - 1); }} aria-label="Orqaga"><Icon n="left" size={20} sw={2.6} /></button>}
            <button className="btn grow" disabled={busy} onClick={next}>
              {busy ? 'Yuborilmoqda…' : step < 2 ? <>Davom etish <Icon n="right" size={18} sw={2.6} /></> : f.payment === 'card' ? 'Yuborish va to\'lovni tasdiqlatish' : 'Buyurtma berish'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const ST = { new: 'Yangi', awaiting: "To'lov kutilmoqda", confirmed: 'Tasdiqlangan', ready: 'Tayyor', delivered: 'Topshirildi', cancelled: 'Bekor qilingan' };
const STEPS = ['new', 'confirmed', 'ready', 'delivered'];
const STEPS_CARD = ['awaiting', 'confirmed', 'ready', 'delivered'];
const fmtWhen = (d) => { const t = new Date(d); return isNaN(t) ? d : t.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }); };

function RateBox({ o, done }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  async function pick(n) {
    setRating(n); haptic();
    try { await api('/review', { method: 'POST', body: { orderId: o.id, rating: n } }); notify(); } catch (e) { alert(e.message); }
  }
  async function send() {
    setBusy(true);
    try { await api('/review', { method: 'POST', body: { orderId: o.id, rating, text } }); notify(); setSent(true); done(); } catch (e) { alert(e.message); }
    setBusy(false);
  }
  if (sent) return <div className="rate-thanks">Rahmat! Fikringiz qabul qilindi 💛</div>;
  return (
    <div className="ratebox">
      <div className="rb-q">Buyurtma qanday bo'ldi?</div>
      <div className="stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} className={n <= rating ? 'on' : ''} onClick={() => pick(n)} aria-label={n + ' yulduz'}><Icon n="star" size={30} sw={1.6} /></button>)}</div>
      {rating > 0 && (
        <>
          <textarea className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={400} placeholder="Fikringizni yozing (ixtiyoriy)" />
          <button className="btn sm" disabled={busy} onClick={send}>{text.trim() ? 'Yuborish' : 'Tayyor'}</button>
        </>
      )}
    </div>
  );
}

export function Orders({ products, onRepeat }) {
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
        const steps = o.payment === 'card' ? STEPS_CARD : STEPS;
        const step = steps.indexOf(o.status);
        const canRepeat = o.items.some((i) => products.some((p) => p.id === i.id));
        return (
          <div key={o.id} className="card order">
            <div className="row between"><b className="serif">Buyurtma #{o.id}</b><span className={'st ' + o.status}>{ST[o.status]}</span></div>
            {o.status !== 'cancelled' && (
              <div className="steps">{steps.map((k, i) => <i key={k} className={i <= step ? 'on' : ''} title={ST[k]} />)}</div>
            )}
            {o.items.map((i) => <div key={i.id + (i.option || '')} className="oi"><span>{i.name}{i.option ? ' (' + i.option + ')' : ''} × {i.qty}</span><span className="muted">{money(i.price * i.qty)}</span></div>)}
            {o.payment === 'card' && <div className="meta muted"><Icon n="card" size={15} />{o.paid ? "Karta — to'langan" : "Karta — to'lov tekshirilmoqda"}</div>}
            {o.date && <div className="meta muted"><Icon n="clock" size={15} />{fmtWhen(o.date)}</div>}
            {o.inscription && <div className="meta muted">✍️ «{o.inscription}»</div>}
            {o.discount > 0 && <div className="meta muted">Promokod {o.promo}: −{money(o.discount)}</div>}
            <div className="row between"><span className="muted small">{fmtWhen(o.createdAt)}</span><b className="price">{money(o.total)}</b></div>
            {o.status === 'delivered' && (o.review ? <div className="rate-done"><span className="stars ro">{[1, 2, 3, 4, 5].map((n) => <Icon key={n} n="star" size={16} sw={1.6} className={n <= o.review.rating ? 'on' : ''} />)}</span>{o.review.text && <em>«{o.review.text}»</em>}</div> : <RateBox o={o} done={load} />)}
            <div className="row">
              {canRepeat && <button className="btn sm ghost grow" onClick={() => onRepeat(o.items.filter((i) => products.some((p) => p.id === i.id)))}><Icon n="repeat" size={15} />Qayta buyurtma</button>}
              {(o.status === 'new' || o.status === 'awaiting') && <button className="btn sm danger" onClick={() => cancel(o)}>Bekor qilish</button>}
            </div>
          </div>
        );
      })}
    </>
  );
}
