import { useEffect, useState } from 'react';

// Kirish animatsiyasi: tort tushib, aylanib joylashadi, atrofida sepkillar aylanadi
const SPRINKLES = [
  ['#d12a3c', 0], ['#3b1710', 30], ['#dcc08f', 60], ['#f08aa0', 90], ['#d12a3c', 120], ['#b8935a', 150],
  ['#3b1710', 180], ['#f08aa0', 210], ['#d12a3c', 240], ['#dcc08f', 270], ['#3b1710', 300], ['#f08aa0', 330],
];
const STARS = [[12, 22, 0], [86, 18, .5], [8, 62, 1.1], [90, 58, .3], [24, 84, .8], [76, 86, 1.4]];

export default function Intro({ onDone, loop }) {
  const [out, setOut] = useState(false);
  const finish = () => { setOut(true); setTimeout(onDone, 750); };
  useEffect(() => {
    if (loop) return;
    const t = setTimeout(finish, 3600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line

  return (
    <div className={'intro' + (out ? ' out' : '')} onClick={() => !loop && !out && finish()} role="presentation">
      <div className="in-glow" />
      {STARS.map(([x, y, d], i) => (
        <svg key={i} className="star" style={{ left: x + '%', top: y + '%', animationDelay: 1.3 + d + 's' }} viewBox="0 0 24 24"><path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12Z" /></svg>
      ))}
      <div className="in-stage">
        <div className="ring-dash" />
        <div className="ring-orbit">
          {SPRINKLES.map(([c, a], i) => (
            <i key={i} style={{ background: c, transform: `rotate(${a}deg) translateY(-148px) rotate(${(i * 47) % 90}deg)` }} />
          ))}
        </div>
        <div className="cake-float">
          <div className="cake-shadow" />
          <img className="cake-img" src="/img/cake.png" alt="" />
        </div>
      </div>
      <img className="in-word" src="/img/coco.png" alt="COCO" />
      <img className="in-love" src="/img/love.png" alt="Made with love" />
      {!loop && <div className="in-bar"><i /></div>}
      {!loop && <div className="in-skip">Davom etish uchun bosing</div>}
    </div>
  );
}
