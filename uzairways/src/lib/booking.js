// Onlayn bron (Nemo Travel): chipta natijalari sahifasiga to'g'ridan-to'g'ri havola.
// Format agentlikning hozirgi saytidagi bilan bir xil: {booking}/results/{a|c}FROM{a|c}TO{YYYYMMDD}ADT1-class=Economy
export const METRO_CODES = ['MOW', 'LON', 'PAR', 'NYC', 'MIL', 'ROM', 'TYO', 'SEL', 'BJS', 'SHA', 'OSA', 'WAS', 'CHI', 'STO', 'BUH', 'SAO', 'RIO', 'BUE', 'YTO', 'YMQ', 'JKT', 'BER'];
// Moskva aeroportlari bronda shahar kodi bilan qidiriladi
const AIRPORT_TO_CITY = { VKO: 'MOW', DME: 'MOW', SVO: 'MOW', ZIA: 'MOW' };

export const isIata = (c) => /^[A-Z]{3}$/.test(String(c ?? '').trim().toUpperCase());
export const cityCode = (c) => {
  const u = String(c ?? '').trim().toUpperCase();
  return AIRPORT_TO_CITY[u] ?? u;
};

export function bookingBase(url) {
  const u = String(url ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : '';
}

/** @returns {string|null} */
export function searchUrl(base, from, to, iso) {
  const b = bookingBase(base);
  const a = cityCode(from), z = cityCode(to);
  const d = String(iso ?? '').slice(0, 10);
  if (!b || !isIata(a) || !isIata(z) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const pfx = (c) => (METRO_CODES.includes(c) ? 'c' : 'a');
  return `${b}/results/${pfx(a)}${a}${pfx(z)}${z}${d.replaceAll('-', '')}ADT1-class=Economy`;
}
