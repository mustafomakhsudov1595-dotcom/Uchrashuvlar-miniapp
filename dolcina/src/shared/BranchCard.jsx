import { hoursInfo } from './format.js';

const tg = window.Telegram?.WebApp;
export const openLink = (u) => (tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'));

// Filial kartochkasi: nom, ochiq/yopiq, manzil, ish vaqti, xarita va qo'ng'iroq tugmalari
export default function BranchCard({ b, hideActions, pick, on, onPick }) {
  const st = hoursInfo(b.hours);
  return (
    <div className={'bcard' + (pick ? ' pick' : '') + (on ? ' on' : '')} onClick={onPick}>
      <div className="bhead">
        <b className="bname">{pick && <span className="radio" />}{b.name || 'Filial nomi'}</b>
        {st && <span className={'bstat ' + (st.open ? 'on' : 'off')}>● {st.text}</span>}
      </div>
      {b.address && <div className="brow"><i>📍</i><span>{b.address}</span></div>}
      {b.hours && <div className="brow"><i>🕘</i><span>Ish vaqti: {b.hours}</span></div>}
      {b.phone && <div className="brow"><i>📞</i><span>{b.phone}</span></div>}
      {!hideActions && (b.mapUrl || b.phone) && (
        <div className="bact">
          {b.mapUrl && <button className="bbtn map" onClick={(e) => { e.stopPropagation(); openLink(b.mapUrl); }}>🗺 Xaritada ko'rish</button>}
          {b.phone && <a className="bbtn" href={'tel:' + b.phone.replace(/[^\d+]/g, '')} onClick={(e) => e.stopPropagation()}>📞 Qo'ng'iroq</a>}
        </div>
      )}
    </div>
  );
}
