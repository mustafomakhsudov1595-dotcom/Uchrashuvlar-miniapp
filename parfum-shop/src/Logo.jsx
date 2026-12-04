// Million Parfums monogrammasi: yo'l-yo'l "M" + qattiq "P"
let n = 0;
export function Logo({ size = 40, tone = 'gold', className = '' }) {
  const id = 'lg' + (n++ % 1000);
  const green = tone === 'green';
  return (
    <svg className={className} width={size} height={size * 0.62} viewBox="0 0 360 224" role="img" aria-label="Million Parfums" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={id + 'g'} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8e6a6" /><stop offset=".45" stopColor="#e6b84a" /><stop offset="1" stopColor="#a97a22" />
        </linearGradient>
        <linearGradient id={id + 'e'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#13694a" /><stop offset="1" stopColor="#063a28" /></linearGradient>
        <pattern id={id + 's'} width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="12" fill="#fff" /></pattern>
        <mask id={id + 'm'} maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="224"><rect width="360" height="224" fill={`url(#${id}s)`} /></mask>
      </defs>
      <path fill={`url(#${id}${green ? 'e' : 'g'})`} mask={`url(#${id}m)`} d="M0 212V6h56l62 142L180 6h50v206h-46V84l-46 112h-40L46 84v128z" />
      <path fill={`url(#${id}g)`} fillRule="evenodd" d="M196 6h74c52 0 84 24 84 62s-32 66-84 66h-26v62h28v16h-96v-16h24V22h-4zm48 32v74h22c24 0 38-14 38-37s-14-37-38-37z" />
    </svg>
  );
}
