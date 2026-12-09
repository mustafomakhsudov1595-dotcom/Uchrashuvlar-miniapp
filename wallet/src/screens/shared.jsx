import { t } from '../i18n/index.js';
import { useApp } from '../store.jsx';
import { Empty, I, Money, TYPE_ICON, fmtShort, money, txClass, txLabel, fmtDate } from '../ui.jsx';

// Bitta operatsiya qatori: rang + ikonka + matn (rangga tayanmaymiz)
export function TxRow({ tx, accountId, onClick }) {
  const c = txClass(tx), Ic = TYPE_ICON[c] || I.up, incoming = tx.type === 'transfer' && accountId && tx.to_account_id === accountId;
  const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : incoming ? '+' : '';
  const amount = incoming ? money(tx.to_currency || tx.currency, tx.to_amount) : money(tx.currency, tx.amount);
  const sub = [tx.type === 'transfer' ? `${tx.account} → ${tx.to_account}` : tx.account, tx.category, tx.project || tx.client].filter(Boolean).join(' · ');
  return (
    <button type="button" className={`row${tx.status === 'cancelled' ? ' cancelled' : ''}`} onClick={onClick}>
      <span className={`ico ${c}`}><Ic /></span>
      <span className="row-main"><span className="row-name">{tx.title}{tx.note ? <span className="muted" style={{ fontWeight: 500 }}> · {tx.note}</span> : null}</span><span className="row-sub">{fmtShort(tx.date)} · {sub}</span></span>
      <span className="row-end"><span className={`amt ${c}`}>{sign}{amount}</span><span className={`chip ${tx.status === 'cancelled' ? 'bad' : c}`}>{tx.status === 'cancelled' ? t('tx.cancelled') : txLabel(tx)}</span></span>
    </button>
  );
}
// Sana bo'yicha guruhlangan ro'yxat
export function TxGroups({ items, accountId, emptyTitle, emptyText }) {
  const { go, boot } = useApp();
  if (!items.length) return <Empty title={emptyTitle || t('tx.none')} text={emptyText} />;
  const groups = []; for (const x of items) { const g = groups[groups.length - 1]; if (g && g.date === x.date) g.items.push(x); else groups.push({ date: x.date, items: [x] }); }
  const label = (d) => (d === boot.today ? t('rel.today') : fmtDate(d));
  return groups.map((g) => (
    <div key={g.date}><div className="day-head">{label(g.date)}</div><ul className="list">{g.items.map((x) => <li key={x.id}><TxRow tx={x} accountId={accountId} onClick={() => go('tx', { id: x.id })} /></li>)}</ul></div>
  ));
}
export const Chev = () => <I.right width={18} height={18} style={{ color: 'var(--muted)' }} />;
export function SumLine({ sums }) {
  const e = Object.entries(sums || {}); if (!e.length) return null;
  return <div className="card pad mt" aria-live="polite">{e.map(([c, v]) => <div key={c} className="row-flex" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><span className="muted">{t('tx.sumsFor', { cur: c })}</span><span><span className="amt income num">+{money(c, v.income)}</span> · <span className="amt expense num">−{money(c, v.expense)}</span> · <b className="num">{money(c, v.profit)}</b></span></div>)}</div>;
}
export { Money };
