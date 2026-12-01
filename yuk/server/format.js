// Guruhga yuboriladigan e'lon matni (ilova va bot uchun umumiy)
export const CUR = { UZS: "so'm", USD: '$', RUB: '₽' };
const PAY = { full: "To'liq", partial: 'Qisman', cash: 'Naqd' };
export function groupPostText(l) {
  return [
    l.kind === 'cargo' ? "📦 Yangi yuk e'loni" : l.is_trailer ? "🚛 Yangi prisep e'loni" : "🚚 Yangi transport e'loni",
    `${l.from_city} (${l.from_country}) → ${l.to_city} (${l.to_country})`,
    [l.title, l.weight && `${l.weight} t`, l.truck_type].filter(Boolean).join(' · '),
    l.trailer_type && `Tirkama: ${l.trailer_type}${l.trailer_capacity ? ` · ${l.trailer_capacity} t` : ''}`,
    l.distance_km ? `Masofa: ${Number(l.distance_km).toLocaleString('ru')} km` : null,
    l.price != null ? `Narx: ${Number(l.price).toLocaleString('ru')} ${CUR[l.currency] || "so'm"}` : null,
    l.payment && `To'lov: ${PAY[l.payment]}`,
    l.description,
  ].filter(Boolean).join('\n');
}
