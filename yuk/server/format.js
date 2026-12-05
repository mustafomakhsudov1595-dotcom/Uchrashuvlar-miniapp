// Guruhga yuboriladigan e'lon matni (ilova va bot uchun umumiy)
export const CUR = { UZS: "so'm", USD: '$', RUB: '₽' };
const PAY = { full: "To'liq", partial: 'Qisman', cash: 'Naqd' };
export function groupPostText(l, phone = null) {
  const route = l.is_trailer ? `${l.from_city}${l.from_country && l.from_country !== '—' ? ` (${l.from_country})` : ''}${l.to_city && l.to_city !== '—' ? ` → ${l.to_city}${l.to_country && l.to_country !== '—' ? ` (${l.to_country})` : ''}` : ''}`
    : `${l.from_city} (${l.from_country}) → ${l.to_city} (${l.to_country})`;
  const what = l.kind === 'cargo' ? (l.title || 'Yuk') : l.is_trailer ? `Prisep${l.trailer_type ? `: ${l.trailer_type}` : ''}` : `Transport${l.truck_type ? `: ${l.truck_type}` : ''}`;
  const extra = [
    l.kind === 'cargo' && l.truck_type && `Mashina: ${l.truck_type}`,
    l.kind === 'cargo' && l.trailer_type && `Tirkama: ${l.trailer_type}${l.trailer_capacity ? ` · ${l.trailer_capacity} t` : ''}`,
    l.kind !== 'cargo' && !l.is_trailer && l.title,
    l.is_trailer && l.trailer_capacity && `Sig'imi: ${l.trailer_capacity} t`,
    l.distance_km ? `Masofa: ${Number(l.distance_km).toLocaleString('ru')} km` : null,
    l.price != null ? `Narx: ${Number(l.price).toLocaleString('ru')} ${CUR[l.currency] || "so'm"}` : null,
    l.payment && `To'lov: ${PAY[l.payment]}`,
    l.description,
  ].filter(Boolean).join('. ');
  return [
    `📍 Yo‘nalish: ${route}`,
    `📦 Yuk: ${what}`,
    `⚖️ Og‘irligi: ${l.weight != null ? `${l.weight} t` : ''}`.trimEnd(),
    `📝 Qoshimcha Ma’lumotlar: ${extra}`.trimEnd(),
    `📞 Telefon: ${phone || ''}`.trimEnd(),
    '',
    '━━━━━━━━━━━━━━',
    '🚚 YukFarGo — Logistika hamkoringiz!',
  ].join('\n');
}
