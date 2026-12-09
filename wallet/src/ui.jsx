import { useEffect, useRef } from 'react';
import { fmtMoney, fmtNum } from '../worker/model.js';
import { t } from './i18n/index.js';

/* ---------- ikonkalar (currentColor) ---------- */
const base = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false };
const mk = (children) => function Icon(props) { return <svg {...base} {...props}>{children}</svg>; };
export const I = {
  home: mk(<path d="M3.5 10.8 12 3.5l8.5 7.3V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z" />),
  wallet: mk(<><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" /><path d="M4 7.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 7.5z" /><circle cx="16" cy="13.5" r="1.1" /></>),
  folder: mk(<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />),
  users: mk(<><circle cx="9" cy="8.5" r="3.3" /><path d="M2.8 19.5c.5-3.4 3-5 6.2-5s5.7 1.6 6.2 5M16 5.4a3.3 3.3 0 0 1 0 6.2M18.2 14.8c1.7.6 2.9 2 3.2 4.7" /></>),
  grid: mk(<><rect x="4" y="4" width="6.5" height="6.5" rx="1.6" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" /></>),
  plus: mk(<path d="M12 5v14M5 12h14" />), close: mk(<path d="M6 6l12 12M18 6L6 18" />), check: mk(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  left: mk(<path d="M14.5 6l-6 6 6 6" />), right: mk(<path d="M9.5 6l6 6-6 6" />), down: mk(<path d="M6 9.5l6 6 6-6" />),
  search: mk(<><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" /></>), help: mk(<><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5M12 16.6h.01" /></>),
  gear: mk(<><circle cx="12" cy="12" r="3" /><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" /></>),
  up: mk(<path d="M12 19V6M6.5 11.5 12 6l5.5 5.5" />), downArrow: mk(<path d="M12 5v13M6.5 12.5 12 18l5.5-5.5" />), swap: mk(<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" />),
  doc: mk(<><path d="M6 3.5h8l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z" /><path d="M14 3.5V8h4M8.5 12.5h7M8.5 16h5" /></>),
  undo: mk(<path d="M9 7 4.5 11.5 9 16M5 11.5h9.5a5 5 0 0 1 0 10H12" />), clock: mk(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>),
  task: mk(<><rect x="4" y="4" width="16" height="16" rx="4" /><path d="m8.5 12.3 2.4 2.4 4.6-4.9" /></>), chart: mk(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />),
  spark: mk(<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 16.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />),
  trash: mk(<path d="M4.5 7h15M10 7V4.5h4V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5" />), edit: mk(<><path d="M4 20l.9-4.1L16.3 4.5a2.2 2.2 0 0 1 3.1 3.1L8 19.1z" /><path d="M14.5 6.3l3.2 3.2" /></>),
  cal: mk(<><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>), phone: mk(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />),
  bell: mk(<path d="M6 17v-6a6 6 0 1 1 12 0v6l1.5 2h-15zM10 21a2 2 0 0 0 4 0" />), link: mk(<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" />),
  bank: mk(<path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />), tag: mk(<><path d="M3.5 12.5V4.5h8l9 9-8 8z" /><circle cx="8" cy="9" r="1.3" /></>),
  repeat: mk(<path d="M17 3.5l3 3-3 3M20 6.5H8a4 4 0 0 0-4 4v1M7 20.5l-3-3 3-3M4 17.5h12a4 4 0 0 0 4-4v-1" />), download: mk(<path d="M12 4v11M7 11l5 5 5-5M5 20h14" />),
  send: mk(<path d="M21 3 3 10.5l7 2.5 2.5 7zM10 13l5-5" />), alert: mk(<><path d="M12 4 2.8 19.5h18.4z" /><path d="M12 10v4.5M12 17.2h.01" /></>), user: mk(<><circle cx="12" cy="8.5" r="3.6" /><path d="M4.5 20c.7-3.6 3.6-5.2 7.5-5.2s6.8 1.6 7.5 5.2" /></>),
};
export const TYPE_ICON = { income: I.up, expense: I.downArrow, transfer: I.swap, debt: I.doc, refund: I.undo, pending: I.clock };
// Operatsiya "turi" (rang + ikonka + matn): kind boshqacha bo'lsa o'sha ustun
export function txClass(tx) { if (tx.type === 'transfer') return 'transfer'; if (tx.kind === 'debt' || tx.kind === 'debt_pay') return 'debt'; if (tx.kind === 'refund') return 'refund'; return tx.type; }
export const txLabel = (tx) => t('kind.' + (tx.type === 'transfer' ? 'transfer' : tx.kind === 'sale' || tx.kind === 'exp' ? tx.type : tx.kind + (tx.kind === 'refund' ? '.' + tx.type : '')));

/* ---------- pul ---------- */
export const money = fmtMoney;
export function Money({ cur, v, sign, className = '' }) { const s = sign ? (v > 0 ? '+' : v < 0 ? '' : '') : ''; return <span className={`num ${className}`}>{s}{fmtMoney(cur, v)}</span>; }
export const num = fmtNum;
export const curLine = (obj, f = (c, v) => fmtMoney(c, v)) => { const e = Object.entries(obj || {}).filter(([, v]) => v); return e.length ? e.map(([c, v]) => f(c, v)).join(' · ') : fmtMoney('UZS', 0); };

/* ---------- oyna (sheet) ---------- */
export function Sheet({ title, onClose, children, footer, tall = false, steps }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`sheet${tall ? ' tall' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="sheet-head"><h2 className="sheet-title">{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label={t('c.close')}><I.close /></button></div>
        {steps && <div className="steps" aria-hidden="true">{steps.map((on, i) => <i key={i} className={on ? 'on' : ''} />)}</div>}
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}
export function Dialog({ title, text, okLabel, cancelLabel, danger, onOk, onCancel }) {
  return (
    <div className="dialog-wrap" role="alertdialog" aria-modal="true" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="dialog"><h3>{title}</h3><p>{text}</p><div className="dialog-actions"><button className="btn btn-ghost" onClick={onCancel}>{cancelLabel || t('c.no')}</button><button className={`btn ${danger ? 'btn-destructive' : 'btn-primary'}`} onClick={onOk} autoFocus>{okLabel || t('c.yes')}</button></div></div>
    </div>
  );
}
export function Toast({ toast }) { return <div className="toast-region" aria-live="polite" role="status">{toast && <div className={`toast${toast.kind === 'bad' ? ' bad' : ''}`}>{toast.msg}</div>}</div>; }

/* ---------- umumiy bo'laklar ---------- */
export function Top({ title, kicker, sub, onBack, right }) {
  return (
    <header className="top">
      {onBack && <button type="button" className="icon-btn filled" onClick={onBack} aria-label={t('c.back')}><I.left /></button>}
      <div className="grow">{kicker && <div className="kicker">{kicker}</div>}<h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {right}
    </header>
  );
}
export function Skeleton({ rows = 3, h = 62 }) { return <div className="list" aria-busy="true" aria-label={t('c.loading')}>{Array.from({ length: rows }, (_, i) => <div key={i} style={{ padding: 10 }}><div className="skel" style={{ height: h - 20 }} /></div>)}</div>; }
export function Empty({ title, text, action, onAction, icon }) { return <div className="empty">{icon}<h2>{title}</h2>{text && <p>{text}</p>}{action && <button className="btn btn-accent" onClick={onAction}>{action}</button>}</div>; }
export function ErrorBox({ error, onRetry }) { return <div className="error-box" role="alert"><span>{error.message || t('err.server')}</span>{onRetry && <button className="btn btn-ghost sm" onClick={onRetry}>{t('c.retry')}</button>}</div>; }
export function Seg({ value, onChange, options }) { return <div className="seg" role="group">{options.map(([v, label]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{label}</button>)}</div>; }
export function Chips({ value, onChange, options }) { return <div className="chips" role="group">{options.map(([v, label]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{label}</button>)}</div>; }
export function Field({ label, hint, error, children }) { return <div className="field">{label && <label>{label}</label>}{children}{error ? <div className="error" role="alert">{error}</div> : hint ? <div className="hint">{hint}</div> : null}</div>; }
export function Toggle({ checked, onChange, label, sub }) { return <button type="button" role="switch" aria-checked={checked} className="toggle" onClick={() => onChange(!checked)}><span><b>{label}</b>{sub && <div className="muted" style={{ fontSize: 13 }}>{sub}</div>}</span><span className="sw" /></button>; }
export function Spinner() { return <span className="spin" aria-hidden="true" />; }
export function Progress({ pct, over }) { return <div className={`progress${over ? ' over' : ''}`} role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /></div>; }
export const fmtDate = (iso) => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
export const fmtShort = (iso) => (iso ? iso.slice(8) + '.' + iso.slice(5, 7) : '');
export const relDay = (days) => (days === null || days === undefined ? '' : days < 0 ? t('rel.overdue', { n: -days }) : days === 0 ? t('rel.today') : days === 1 ? t('rel.tomorrow') : t('rel.in', { n: days }));
export const fmtTs = (ms) => { const d = new Date(ms), p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
