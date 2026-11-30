import { useId } from 'react';

// Vektor "qadoq" rasmlari: ProductArt({ a: [tur, rang1, rang2, yozuv, kichik yozuv] })
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
};
const tfs = (t, max = 20, w = 78) => Math.max(9, Math.min(max, (w / Math.max(1, t.length)) * 1.75));

export default function ProductArt({ a }) {
  const [t, c1 = '#cccccc', c2 = shade(c1, 0.75), l = '', s = ''] = a;
  const id = useId().replace(/:/g, '');
  const g = `g${id}`, h = `h${id}`, k = `k${id}`;
  const dark = shade(c2, 0.55);
  const Label = ({ x, y, w, hh, r = 8 }) => (
    <g>
      <rect x={x} y={y} width={w} height={hh} rx={r} fill="#fff" opacity=".93" />
      <rect x={x} y={y} width={w} height="5" rx="2.5" fill={c2} opacity=".9" />
      <text x={x + w / 2} y={y + hh / 2 + (s ? 3 : 8)} textAnchor="middle" fontWeight="800" fontSize={tfs(l, 19, w - 10)} fill={dark} fontFamily="Inter,-apple-system,sans-serif">{l}</text>
      {s && <text x={x + w / 2} y={y + hh - 8} textAnchor="middle" fontWeight="700" fontSize="10.5" fill="#666" fontFamily="Inter,-apple-system,sans-serif">{s}</text>}
    </g>
  );
  const shadow = <ellipse cx="100" cy="184" rx="58" ry="9" fill="#000" opacity=".16" />;
  const gloss = (x, y, w, hh) => <rect x={x} y={y} width={w} height={hh} rx={w / 2} fill="#fff" opacity=".35" />;
  let body = null;

  if (t === 'bottle' || t === 'water' || t === 'pump') {
    const liquid = t === 'water' ? '#bfe6ff' : c1;
    body = (<>
      {t === 'pump' ? <><rect x="94" y="14" width="12" height="22" rx="3" fill={c2} /><rect x="80" y="12" width="30" height="8" rx="4" fill={c2} /></> : <rect x="87" y="14" width="26" height="20" rx="5" fill={t === 'water' ? '#2f7de1' : '#fff'} stroke={shade(c2, .8)} strokeWidth="1" />}
      <path d="M88 34h24v16c0 10 32 16 32 44v74a14 14 0 0 1-14 14H70a14 14 0 0 1-14-14V94c0-28 32-34 32-44z" fill={`url(#${g})`} />
      {gloss(64, 92, 9, 76)}
      <Label x={58} y={108} w={84} hh={58} />
    </>);
    return wrap(<linearGradient id={g} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t === 'water' ? '#e6f5ff' : shade(liquid, 1.12)} /><stop offset="1" stopColor={t === 'water' ? '#9ed3f7' : c2} /></linearGradient>, <>{shadow}{body}</>);
  }
  if (t === 'carton') {
    body = (<>
      <path d="M62 74 100 46l38 28z" fill={shade(c1, 1.25)} />
      <rect x="92" y="40" width="16" height="10" rx="3" fill="#fff" stroke="#ddd" />
      <rect x="62" y="74" width="76" height="104" rx="5" fill={`url(#${g})`} />
      <rect x="62" y="74" width="14" height="104" rx="4" fill="#000" opacity=".12" />
      {gloss(82, 82, 7, 80)}
      <Label x={70} y={100} w={60} hh={54} r={7} />
    </>);
    return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(c1, 1.1)} /><stop offset="1" stopColor={c2} /></linearGradient>, <>{shadow}{body}</>);
  }
  if (t === 'bag') {
    const zig = (y, up) => Array.from({ length: 12 }, (_, i) => `L${52 + (i + 1) * 8} ${y + (i % 2 ? 0 : up)}`).join('');
    body = (<>
      <path d={`M52 40${zig(40, 6)} L148 174${Array.from({ length: 12 }, (_, i) => `L${148 - (i + 1) * 8} ${174 + (i % 2 ? 0 : -6)}`).join('')}Z`} fill={`url(#${g})`} />
      <path d="M52 52c0 40 0 80 0 122" stroke="#000" strokeOpacity=".1" strokeWidth="14" fill="none" />
      {gloss(64, 56, 8, 96)}
      <Label x={62} y={84} w={76} hh={64} r={10} />
    </>);
    return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(c1, 1.12)} /><stop offset="1" stopColor={c2} /></linearGradient>, <>{shadow}{body}</>);
  }
  if (t === 'box') {
    body = (<>
      <polygon points="136,52 156,64 156,188 136,178" fill={shade(c2, .8)} />
      <polygon points="58,52 78,40 156,40 136,52" fill={shade(c1, 1.25)} />
      <rect x="58" y="52" width="78" height="126" rx="3" fill={`url(#${g})`} />
      {gloss(66, 60, 7, 100)}
      <Label x={64} y={86} w={66} hh={62} r={7} />
    </>);
    return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(c1, 1.12)} /><stop offset="1" stopColor={c2} /></linearGradient>, <>{shadow}{body}</>);
  }
  if (t === 'can' || t === 'tin') {
    const top = t === 'tin' ? 90 : 48;
    body = (<>
      <rect x="62" y={top} width="76" height={176 - top} rx="4" fill={`url(#${g})`} />
      <ellipse cx="100" cy="176" rx="38" ry="9" fill={shade(c2, .8)} />
      <ellipse cx="100" cy={top} rx="38" ry="9" fill="#e9edf0" /><ellipse cx="100" cy={top} rx="30" ry="6" fill="#cfd6db" />
      {gloss(70, top + 8, 8, 176 - top - 22)}
      <Label x={66} y={top + 22} w={68} hh={Math.min(64, 176 - top - 40)} r={6} />
    </>);
    return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={shade(c1, 1.2)} /><stop offset=".5" stopColor={c1} /><stop offset="1" stopColor={c2} /></linearGradient>, <>{shadow}{body}</>);
  }
  if (t === 'jar' || t === 'cup') {
    body = t === 'jar' ? (<>
      <rect x="64" y="46" width="72" height="22" rx="6" fill={c2} /><rect x="64" y="46" width="72" height="6" rx="3" fill="#fff" opacity=".3" />
      <rect x="58" y="68" width="84" height="110" rx="16" fill={`url(#${g})`} />
      {gloss(66, 76, 8, 90)}<Label x={64} y={98} w={72} hh={58} r={8} />
    </>) : (<>
      <ellipse cx="100" cy="62" rx="44" ry="10" fill="#e6e9ec" /><ellipse cx="100" cy="62" rx="38" ry="7" fill="#fff" />
      <path d="M56 64h88l-12 114H68z" fill={`url(#${g})`} />
      {gloss(70, 80, 8, 80)}<Label x={66} y={100} w={68} hh={56} r={8} />
    </>);
    return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(c1, 1.15)} /><stop offset="1" stopColor={c2} /></linearGradient>, <>{shadow}{body}</>);
  }
  if (t === 'eggs') {
    const eggs = [0, 1, 2, 3, 4].flatMap((i) => [0, 1].map((j) => <ellipse key={i + '-' + j} cx={54 + i * 23} cy={90 + j * 38} rx="12" ry="15" fill={j ? '#f5e3c8' : '#f9ecd6'} stroke="#e1c9a4" />));
    return wrap(null, <>{shadow}<rect x="34" y="62" width="132" height="106" rx="16" fill="#cdb48e" /><rect x="34" y="62" width="132" height="14" rx="7" fill="#b89d73" />{eggs}<rect x="34" y="150" width="132" height="22" rx="10" fill="#bfa47a" /></>);
  }
  if (t === 'loaf') return wrap(<linearGradient id={g} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6c37a" /><stop offset="1" stopColor="#c47a2c" /></linearGradient>, <>{shadow}<path d="M34 138c-8-34 20-62 66-62s74 28 66 62c-2 14-14 30-66 30s-64-16-66-30z" fill={`url(#${g})`} />{[62, 88, 114, 140].map((x) => <path key={x} d={`M${x} 98c8 6 14 18 14 30`} stroke="#fbe2b3" strokeWidth="7" strokeLinecap="round" fill="none" opacity=".85" />)}<path d="M52 92c20-14 76-14 96 0" stroke="#fff" strokeOpacity=".3" strokeWidth="6" fill="none" strokeLinecap="round" /></>);
  if (t === 'toast') return wrap(<linearGradient id={g} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f2b765" /><stop offset="1" stopColor="#bd7425" /></linearGradient>, <>{shadow}<path d="M44 168V92c0-26 20-40 56-40s56 14 56 40v76z" fill={`url(#${g})`} /><rect x="56" y="104" width="88" height="58" rx="10" fill="#fbe9c4" /><circle cx="84" cy="130" r="3" fill="#e2bd7e" /><circle cx="112" cy="140" r="3" fill="#e2bd7e" /><circle cx="126" cy="118" r="3" fill="#e2bd7e" /></>);
  if (t === 'flat' || t === 'patir') return wrap(<radialGradient id={g} cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#f9d58f" /><stop offset="1" stopColor="#c98a3a" /></radialGradient>, <>{shadow}<circle cx="100" cy="112" r="64" fill={`url(#${g})`} />{t === 'patir' ? <><circle cx="100" cy="112" r="24" fill="#e0a550" />{Array.from({ length: 18 }, (_, i) => <circle key={i} cx={100 + Math.cos(i * 0.349) * 14} cy={112 + Math.sin(i * 0.349) * 14} r="2" fill="#a8681f" />)}<circle cx="100" cy="112" r="54" fill="none" stroke="#e8b25e" strokeWidth="3" strokeDasharray="3 6" /></> : <>{[[78, 90], [120, 100], [96, 134], [128, 138], [70, 124]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="10" ry="6" fill="#b3741f" opacity=".5" />)}</>}</>);
  if (t === 'fruit') { // c1 = rang; l = shakl: tomato|apple|lemon|onion|potato
    const pts = [[78, 118, 38], [124, 112, 36], [100, 142, 38]];
    const leaf = <path d="M96 76c-6-12 4-22 14-18-2 10-6 16-14 18z" fill="#3f9b3a" />;
    const shape = (x, y, r, i) => {
      if (l === 'lemon') return <ellipse key={i} cx={x} cy={y} rx={r + 4} ry={r - 6} fill={`url(#${g})`} transform={`rotate(${-20 + i * 20} ${x} ${y})`} />;
      if (l === 'potato') return <ellipse key={i} cx={x} cy={y} rx={r + 2} ry={r - 8} fill={`url(#${g})`} transform={`rotate(${i * 30 - 20} ${x} ${y})`} />;
      return <circle key={i} cx={x} cy={y} r={r} fill={`url(#${g})`} />;
    };
    return wrap(<radialGradient id={g} cx=".35" cy=".3" r=".85"><stop offset="0" stopColor={shade(c1, 1.25)} /><stop offset="1" stopColor={c2} /></radialGradient>, <>{shadow}{pts.map(([x, y, r], i) => <g key={i}>{shape(x, y, r, i)}{l === 'potato' && <><circle cx={x - 8} cy={y - 4} r="2.4" fill={shade(c2, .6)} /><circle cx={x + 10} cy={y + 6} r="2.4" fill={shade(c2, .6)} /></>}{(l === 'tomato' || l === 'apple') && <ellipse cx={x - r * 0.3} cy={y - r * 0.35} rx={r * 0.18} ry={r * 0.3} fill="#fff" opacity=".4" transform={`rotate(25 ${x} ${y})`} />}</g>)}{l === 'tomato' && pts.map(([x, y, r], i) => <path key={'s' + i} d={`M${x - 9} ${y - r + 3} l9 6 9-6-4 10h-10z`} fill="#3f9b3a" />)}{l === 'apple' && leaf}{l === 'onion' && pts.map(([x, y, r], i) => <path key={'o' + i} d={`M${x - 3} ${y - r + 2} q3-16 6 0z`} fill="#c7a15a" />)}</>);
  }
  if (t === 'banana') return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe36e" /><stop offset="1" stopColor="#e5a912" /></linearGradient>, <>{shadow}{[0, 18, 36].map((o, i) => <path key={i} d={`M${46 + o * 0.3} ${70 + o}c20 80 90 90 120 30-10 18-40 34-72 22-24-9-38-30-48-52z`} fill={`url(#${g})`} stroke="#c99410" strokeWidth="1.5" />)}<rect x="40" y="58" width="12" height="18" rx="3" fill="#6b5b2a" transform="rotate(-24 46 66)" /></>);
  if (t === 'carrot') return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff9a3c" /><stop offset="1" stopColor="#e2630f" /></linearGradient>, <>{shadow}{[-14, 18].map((o, i) => <g key={i} transform={`rotate(${o} 100 110)`}><path d={`M${84 + i * 14} 70h32l-14 108z`} fill={`url(#${g})`} />{[92, 110, 128].map((y) => <path key={y} d={`M${92 + i * 12} ${y}h10`} stroke="#c9540a" strokeWidth="2.5" strokeLinecap="round" opacity=".6" />)}<path d={`M${100 + i * 14} 70c-10-18-2-30 4-34 6 8 2 24-4 34zM${100 + i * 14} 70c-14-8-24-4-26 2 8 6 20 6 26-2z`} fill="#3f9b3a" /></g>)}</>);
  if (t === 'cucumber') return wrap(<linearGradient id={g} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fd36b" /><stop offset="1" stopColor="#2f8f2a" /></linearGradient>, <>{shadow}{[[-24, 70], [-8, 98], [10, 128]].map(([r, y], i) => <g key={i} transform={`rotate(${r + 24} 100 120)`}><rect x="44" y={y} width="112" height="34" rx="17" fill={`url(#${g})`} />{[64, 84, 104, 124, 140].map((x) => <circle key={x} cx={x} cy={y + 10} r="2" fill="#bff0a8" opacity=".8" />)}<rect x="56" y={y + 5} width="70" height="6" rx="3" fill="#fff" opacity=".3" /></g>)}</>);
  if (t === 'meat') return wrap(<radialGradient id={g} cx=".4" cy=".3" r=".9"><stop offset="0" stopColor="#ff8c8c" /><stop offset="1" stopColor="#b8323a" /></radialGradient>, <>{shadow}<ellipse cx="100" cy="150" rx="74" ry="26" fill="#f4f6f8" stroke="#dfe3e8" /><path d="M42 116c4-30 40-44 76-40 34 4 46 30 36 52-8 18-40 24-70 20-30-4-46-14-42-32z" fill={`url(#${g})`} /><path d="M46 124c10 22 44 28 74 26 24-2 38-12 36-24-8 14-30 22-62 20-24-2-40-8-48-22z" fill="#fde7e0" opacity=".9" /><ellipse cx="94" cy="104" rx="18" ry="9" fill="#fff" opacity=".28" /></>);
  if (t === 'drum') return wrap(<radialGradient id={g} cx=".4" cy=".3" r=".9"><stop offset="0" stopColor="#f6c07a" /><stop offset="1" stopColor="#c06f1e" /></radialGradient>, <>{shadow}<g transform="rotate(-30 100 110)"><rect x="124" y="98" width="46" height="14" rx="7" fill="#f3ead8" /><circle cx="172" cy="96" r="9" fill="#f3ead8" /><circle cx="172" cy="114" r="9" fill="#f3ead8" /><path d="M40 112c0-30 24-48 56-46 30 2 36 20 32 46s-26 38-56 36-32-14-32-36z" fill={`url(#${g})`} /><ellipse cx="84" cy="94" rx="22" ry="10" fill="#fff" opacity=".28" /></g></>);
  if (t === 'sausage') return wrap(<linearGradient id={g} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f08a7e" /><stop offset="1" stopColor="#b84436" /></linearGradient>, <>{shadow}{[[-6, 76], [4, 104], [-2, 132]].map(([r, y], i) => <g key={i} transform={`rotate(${r} 100 ${y})`}><rect x="36" y={y} width="128" height="26" rx="13" fill={`url(#${g})`} /><rect x="50" y={y + 4} width="84" height="6" rx="3" fill="#fff" opacity=".35" /></g>)}</>);
  if (t === 'roll') return wrap(null, <>{shadow}{[[62, 108], [138, 108], [100, 70]].map(([x, y], i) => <g key={i}><ellipse cx={x} cy={y + 52} rx="34" ry="9" fill="#e6e8ec" /><rect x={x - 34} y={y} width="68" height="52" fill="#fff" /><ellipse cx={x} cy={y} rx="34" ry="9" fill="#f6f7f9" stroke="#e3e6ea" /><ellipse cx={x} cy={y} rx="12" ry="3.4" fill="#c6a679" />{[10, 24, 38].map((o) => <path key={o} d={`M${x - 34} ${y + o}c20 5 48 5 68 0`} stroke="#e1e4e9" fill="none" />)}</g>)}</>);
  if (t === 'soap') return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(c1, 1.2)} /><stop offset="1" stopColor={c2} /></linearGradient>, <>{shadow}<rect x="46" y="94" width="108" height="66" rx="22" fill={`url(#${g})`} transform="rotate(-8 100 126)" /><text x="100" y="134" textAnchor="middle" fontWeight="800" fontSize="16" fill="#fff" opacity=".9" transform="rotate(-8 100 126)" fontFamily="Inter,sans-serif">{l}</text>{[[56, 70, 14], [150, 60, 10], [128, 84, 7], [70, 52, 7]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity=".6" stroke="#bfe3ff" />)}</>);
  if (t === 'bar') return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(c1, 1.15)} /><stop offset="1" stopColor={c2} /></linearGradient>, <>{shadow}<g transform="rotate(-8 100 110)"><rect x="48" y="44" width="104" height="132" rx="8" fill={`url(#${g})`} /><rect x="48" y="44" width="104" height="14" fill="#f0c46c" /><rect x="48" y="162" width="104" height="14" fill="#f0c46c" /><rect x="58" y="76" width="84" height="64" rx="8" fill="#fff" opacity=".92" /><text x="100" y="104" textAnchor="middle" fontWeight="800" fontSize={tfs(l, 18, 74)} fill={dark} fontFamily="Inter,sans-serif">{l}</text><text x="100" y="124" textAnchor="middle" fontWeight="700" fontSize="11" fill="#777" fontFamily="Inter,sans-serif">{s}</text></g></>);
  if (t === 'lolly') return wrap(<radialGradient id={g} cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#ffb3c7" /><stop offset="1" stopColor="#e0245e" /></radialGradient>, <>{shadow}<rect x="96" y="108" width="8" height="74" rx="4" fill="#fff" stroke="#ddd" /><circle cx="100" cy="82" r="48" fill={`url(#${g})`} /><path d="M100 82m0 0c0-10 10-10 10 0s-16 14-20 0 20-26 30-6-4 36-28 30-34-34-12-50" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" opacity=".85" /></>);
  if (t === 'tea') return wrap(<linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(c1, 1.15)} /><stop offset="1" stopColor={c2} /></linearGradient>, <>{shadow}<polygon points="140,54 158,66 158,186 140,176" fill={shade(c2, .75)} /><polygon points="56,54 74,42 158,42 140,54" fill={shade(c1, 1.3)} /><rect x="56" y="54" width="84" height="122" rx="3" fill={`url(#${g})`} /><circle cx="98" cy="96" r="22" fill="#fff" opacity=".92" /><path d="M90 96c0-8 16-8 16 0s-16 10-16 0z" fill={c2} opacity=".6" /><text x="98" y="140" textAnchor="middle" fontWeight="800" fontSize={tfs(l, 18, 70)} fill="#fff" fontFamily="Inter,sans-serif">{l}</text><text x="98" y="158" textAnchor="middle" fontWeight="600" fontSize="10.5" fill="#fff" opacity=".85" fontFamily="Inter,sans-serif">{s}</text></>);
  // zaxira
  return wrap(null, <><rect x="60" y="60" width="80" height="110" rx="14" fill={c1} /><text x="100" y="124" textAnchor="middle" fontWeight="800" fontSize="16" fill="#fff">{l}</text></>);

  function wrap(def, inner) {
    return (
      <svg className="art" viewBox="0 0 200 200" role="img" aria-label={l}>
        <defs>{def}</defs>
        <g className="artg">{inner}</g>
      </svg>
    );
  }
}
