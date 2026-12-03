import { EXTRA_ROWS, ALIAS_PATCH } from './geo-extra.js';
// Shaharlar lug'ati, masofa (km) hisoblash va kirill -> lotin o'giruvchi.
// Lug'atdagi shaharlar tarmoqsiz ham aniqlanadi; qolganlari Open-Meteo orqali topilib bazada saqlanadi.

// [ko'rsatiladigan nom, davlat, ISO, lat, lon, [boshqa yozilishlar: lotin/kirill/ingliz/turk...]]
const CITY_ROWS = [
  ['Toshkent', "O'zbekiston", 'UZ', 41.3111, 69.2797, ['tashkent', 'ташкент', 'тошкент', 'taşkent', 'تاشکند', '塔什干']],
  ['Samarqand', "O'zbekiston", 'UZ', 39.6542, 66.9597, ['samarkand', 'самарканд', 'самарқанд', 'سمرقند', '撒马尔罕', 'semerkant']],
  ["Farg'ona", "O'zbekiston", 'UZ', 40.3864, 71.7864, ['fergana', 'fargona', 'фергана', 'фарғона']],
  ['Andijon', "O'zbekiston", 'UZ', 40.7821, 72.3442, ['andijan', 'андижан', 'андижон']],
  ['Namangan', "O'zbekiston", 'UZ', 41.0011, 71.6726, ['наманган']],
  ['Buxoro', "O'zbekiston", 'UZ', 39.7747, 64.4286, ['bukhara', 'бухара', 'бухоро', 'buhara']],
  ['Nukus', "O'zbekiston", 'UZ', 42.4531, 59.6103, ['нукус']],
  ['Qarshi', "O'zbekiston", 'UZ', 38.8606, 65.7891, ['karshi', 'карши', 'қарши']],
  ['Termiz', "O'zbekiston", 'UZ', 37.2242, 67.2783, ['termez', 'термез', 'термиз']],
  ['Urganch', "O'zbekiston", 'UZ', 41.55, 60.6333, ['urgench', 'ургенч', 'урганч']],
  ['Navoiy', "O'zbekiston", 'UZ', 40.0844, 65.3792, ['navoi', 'навои', 'навоий']],
  ['Jizzax', "O'zbekiston", 'UZ', 40.1158, 67.8422, ['jizzakh', 'джизак', 'жиззах']],
  ['Guliston', "O'zbekiston", 'UZ', 40.4897, 68.7842, ['gulistan', 'гулистан']],
  ["Qo'qon", "O'zbekiston", 'UZ', 40.5286, 70.9425, ['kokand', 'qoqon', 'коканд', 'қўқон']],
  ['Angren', "O'zbekiston", 'UZ', 41.0167, 70.1436, ['ангрен']],
  ['Olmaliq', "O'zbekiston", 'UZ', 40.85, 69.6, ['almalyk', 'алмалык', 'олмалиқ']],
  ['Moskva', 'Rossiya', 'RU', 55.7558, 37.6173, ['moscow', 'москва', 'moskov', 'moskova', 'مسکو', '莫斯科']],
  ['Sankt-Peterburg', 'Rossiya', 'RU', 59.9343, 30.3351, ['peterburg', 'petersburg', 'saint petersburg', 'санкт-петербург', 'петербург', 'питер', 'spb']],
  ['Novosibirsk', 'Rossiya', 'RU', 55.0084, 82.9357, ['новосибирск']],
  ['Yekaterinburg', 'Rossiya', 'RU', 56.8389, 60.6057, ['ekaterinburg', 'екатеринбург']],
  ['Kazan', 'Rossiya', 'RU', 55.7961, 49.1064, ['казань']],
  ['Engels', 'Rossiya', 'RU', 51.4854, 46.1267, ['энгельс']],
  ['Ivanovo', 'Rossiya', 'RU', 57.0004, 40.9739, ['иваново']],
  ['Krasnodar', 'Rossiya', 'RU', 45.0355, 38.9753, ['краснодар']],
  ['Chelyabinsk', 'Rossiya', 'RU', 55.1644, 61.4368, ['челябинск']],
  ['Samara', 'Rossiya', 'RU', 53.1959, 50.1002, ['самара']],
  ['Nijniy Novgorod', 'Rossiya', 'RU', 56.2965, 43.9361, ['nizhny novgorod', 'нижний новгород']],
  ['Almati', "Qozog'iston", 'KZ', 43.2389, 76.8897, ['almaty', 'алматы', 'алма-ата', 'almatı']],
  ['Shimkent', "Qozog'iston", 'KZ', 42.3417, 69.5901, ['shymkent', 'шымкент', 'чимкент']],
  ['Astana', "Qozog'iston", 'KZ', 51.1694, 71.4491, ['астана', 'nur-sultan']],
  ['Bishkek', "Qirg'iziston", 'KG', 42.8746, 74.5698, ['бишкек', 'bişkek']],
  ["O'sh", "Qirg'iziston", 'KG', 40.5283, 72.7985, ['osh', 'ош']],
  ['Dushanbe', 'Tojikiston', 'TJ', 38.5598, 68.787, ['душанбе', 'duşanbe']],
  ['Ashxobod', 'Turkmaniston', 'TM', 37.9601, 58.3261, ['ashgabat', 'ашхабад', 'asgabat', 'aşkabat', 'ashkhabad']],
  ['Istanbul', 'Turkiya', 'TR', 41.0082, 28.9784, ['стамбул', 'istanbul']],
  ['Ankara', 'Turkiya', 'TR', 39.9334, 32.8597, ['анкара']],
  ['Urumchi', 'Xitoy', 'CN', 43.8256, 87.6168, ['urumqi', 'урумчи']],
  ['Guanchjou', 'Xitoy', 'CN', 23.1291, 113.2644, ['guangzhou', 'гуанчжоу', '广州']],
  ['Pekin', 'Xitoy', 'CN', 39.9042, 116.4074, ['beijing', 'пекин', '北京']],
  ['Shanxay', 'Xitoy', 'CN', 31.2304, 121.4737, ['shanghai', 'шанхай', '上海']],
  ['Tehron', 'Eron', 'IR', 35.6892, 51.389, ['tehran', 'тегеран', 'تهران', 'tahran']],
  ['Dubay', 'BAA', 'AE', 25.2048, 55.2708, ['dubai', 'дубай', 'دبي']],
  ['Hamburg', 'Germaniya', 'DE', 53.5511, 9.9937, ['гамбург']],
  ['Berlin', 'Germaniya', 'DE', 52.52, 13.405, ['берлин']],
  ['Varshava', 'Polsha', 'PL', 52.2297, 21.0122, ['warsaw', 'варшава', 'warszawa']],
  ['Minsk', 'Belarus', 'BY', 53.9006, 27.559, ['минск']],
  ['Kiyev', 'Ukraina', 'UA', 50.4501, 30.5234, ['kyiv', 'kiev', 'киев']],
  ['Boku', 'Ozarbayjon', 'AZ', 40.4093, 49.8671, ['baku', 'баку']],
  ['Tbilisi', 'Gruziya', 'GE', 41.7151, 44.8271, ['тбилиси']],
  ['Kobul', 'Afg\'oniston', 'AF', 34.5553, 69.2075, ['kabul', 'кабул']],
  ['Delhi', 'Hindiston', 'IN', 28.6139, 77.209, ['dehli', 'дели']],
  ['Olot', "O'zbekiston", 'UZ', 39.4167, 63.7833, ['alat', 'алат', 'олот']],
  ['Chirchiq', "O'zbekiston", 'UZ', 41.4689, 69.5822, ['chirchik', 'чирчик', 'чирчиқ']],
  ['Zarafshon', "O'zbekiston", 'UZ', 41.5744, 64.2042, ['zarafshan', 'зарафшан']],
  ['Xiva', "O'zbekiston", 'UZ', 41.3783, 60.3639, ['khiva', 'хива']],
  ['Denov', "O'zbekiston", 'UZ', 38.2667, 67.9, ['denau', 'денау']],
  ['Mashhad', 'Eron', 'IR', 36.2605, 59.6168, ['meshed', 'mashad', 'мешхед', 'машхад', 'مشهد']],
  ['Bandar Abbos', 'Eron', 'IR', 27.1832, 56.2666, ['bandar abbas', 'bandarabbas', 'бендер-аббас', 'бендер аббас', 'бандар аббас', 'بندرعباس']],
  ['Isfahon', 'Eron', 'IR', 32.6546, 51.668, ['isfahan', 'esfahan', 'исфахан', 'اصفهان']],
  ['Tabriz', 'Eron', 'IR', 38.0962, 46.2738, ['тебриз', 'تبریز']],
  ['Sheroz', 'Eron', 'IR', 29.5918, 52.5837, ['shiraz', 'шираз', 'شیراز']],
  ['Saraxs', 'Eron', 'IR', 36.5449, 61.1582, ['sarakhs', 'серахс', 'сарахс']],
  ['Zohidon', 'Eron', 'IR', 29.4963, 60.8629, ['zahedan', 'захедан']],
  ["Chorjo'y", 'Turkmaniston', 'TM', 39.0833, 63.5667, ['turkmenabat', 'чарджоу', 'туркменабад', 'chardzhou', 'choʻrjoʻy', 'chorjoy']],
  ['Turkmanboshi', 'Turkmaniston', 'TM', 40.0225, 52.9553, ['turkmenbashi', 'туркменбаши']],
  ['Mari', 'Turkmaniston', 'TM', 37.5994, 61.8306, ['mary', 'мары']],
  ['Hayraton', "Afg'oniston", 'AF', 37.2236, 67.7917, ['hairatan', 'хайратон']],
  ['Mozori Sharif', "Afg'oniston", 'AF', 36.7069, 67.1127, ['mazar-i-sharif', 'mazar', 'мазари шариф', 'мазари-шариф']],
  ['Hirot', "Afg'oniston", 'AF', 34.3529, 62.204, ['herat', 'герат']],
  ['Qandahor', "Afg'oniston", 'AF', 31.628, 65.7372, ['kandahar', 'кандагар']],
  ['Xo\'jand', 'Tojikiston', 'TJ', 40.2826, 69.6222, ['khujand', 'худжанд', 'xujand']],
  ['Aktau', "Qozog'iston", 'KZ', 43.65, 51.15, ['aqtau', 'актау']],
  ["Aqto'ba", "Qozog'iston", 'KZ', 50.2839, 57.167, ['aktobe', 'актобе']],
  ['Turkiston', "Qozog'iston", 'KZ', 43.2973, 68.2517, ['turkistan', 'туркестан']],
  ['Taraz', "Qozog'iston", 'KZ', 42.9, 71.3667, ['тараз']],
  ['Izmir', 'Turkiya', 'TR', 38.4237, 27.1428, ['izmir', 'измир']],
  ['Mersin', 'Turkiya', 'TR', 36.8, 34.6333, ['мерсин']],
  ['Samsun', 'Turkiya', 'TR', 41.2867, 36.33, ['самсун']],
  ['Batumi', 'Gruziya', 'GE', 41.6168, 41.6367, ['батуми']],
  ['Volgograd', 'Rossiya', 'RU', 48.708, 44.5133, ['волгоград']],
  ['Rostov', 'Rossiya', 'RU', 47.2357, 39.7015, ['rostov-na-donu', 'ростов', 'ростов-на-дону']],
  ['Omsk', 'Rossiya', 'RU', 54.9885, 73.3242, ['омск']],
  ['Ufa', 'Rossiya', 'RU', 54.7388, 55.9721, ['уфа']],
  ['Perm', 'Rossiya', 'RU', 58.0105, 56.2502, ['пермь', 'perm']],
];

// Foydalanuvchi yoza oladigan davlat nomlari -> ISO (Open-Meteo qidiruvini aniqlashtirish uchun)
export const COUNTRY_ISO = {
  "o'zbekiston": 'UZ', rossiya: 'RU', "qozog'iston": 'KZ', "qirg'iziston": 'KG', tojikiston: 'TJ', turkmaniston: 'TM', turkiya: 'TR', xitoy: 'CN', eron: 'IR',
  baa: 'AE', germaniya: 'DE', polsha: 'PL', belarus: 'BY', ukraina: 'UA', ozarbayjon: 'AZ', gruziya: 'GE', "afg'oniston": 'AF', hindiston: 'IN', pokiston: 'PK',
  armaniston: 'AM', fransiya: 'FR', italiya: 'IT', ispaniya: 'ES', niderlandiya: 'NL', belgiya: 'BE', chexiya: 'CZ', slovakiya: 'SK', vengriya: 'HU', ruminiya: 'RO',
  bolgariya: 'BG', serbiya: 'RS', gretsiya: 'GR', avstriya: 'AT', litva: 'LT', latviya: 'LV', estoniya: 'EE', moldova: 'MD', iroq: 'IQ', misr: 'EG', koreya: 'KR',
  yaponiya: 'JP', vetnam: 'VN', tailand: 'TH', 'buyuk britaniya': 'GB', aqsh: 'US', kanada: 'CA',
  "shvetsiya": 'SE', "norvegiya": 'NO', "finlyandiya": 'FI', "daniya": 'DK', "shveytsariya": 'CH', "portugaliya": 'PT', "irlandiya": 'IE', "xorvatiya": 'HR', "sloveniya": 'SI', "bosniya": 'BA', "albaniya": 'AL', "shimoliy makedoniya": 'MK', "livan": 'LB', "suriya": 'SY', "isroil": 'IL', "saudiya arabistoni": 'SA', "quvayt": 'KW', "qatar": 'QA', "ummon": 'OM', "yaman": 'YE', "jordaniya": 'JO', "mo'g'uliston": 'MN', "indoneziya": 'ID', "malayziya": 'MY', "singapur": 'SG', "filippin": 'PH', "bangladesh": 'BD', "nepal": 'NP', "marokash": 'MA', "jazoir": 'DZ', "tunis": 'TN', "liviya": 'LY', "efiopiya": 'ET', "nigeriya": 'NG', "braziliya": 'BR', "argentina": 'AR', "meksika": 'MX', "avstraliya": 'AU', "kipr": 'CY', "janubiy afrika": 'ZA', "kuba": 'CU', "chernogoriya": 'ME', "islandiya": 'IS', "lyuksemburg": 'LU', "malta": 'MT',
};

// Qidiruv kaliti: kichik harf, apostroflarsiz, faqat harf/raqam
export const key = (s) => String(s || '').toLowerCase().replace(/[ʻʼ'’`´‘]/g, '').replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, '');

const INDEX = new Map();
export const CITIES = CITY_ROWS.map(([name, country, iso, lat, lon, aliases]) => {
  const c = { name, country, iso, lat, lon };
  for (const k of [name, ...aliases]) INDEX.set(key(k), c);
  return c;
});
// Qo'shimcha joylar va imlolar (geo-extra.js): mavjud nomlarni bosmaydi, faqat yetishmaganini qo'shadi
for (const [name, country, iso, lat, lon, aliases] of EXTRA_ROWS) {
  let c = INDEX.get(key(name));
  if (!c) { c = { name, country, iso, lat, lon }; CITIES.push(c); INDEX.set(key(name), c); }
  for (const a of aliases) { const k = key(a); if (k && !INDEX.has(k)) INDEX.set(k, c); }
}
for (const [name, aliases] of Object.entries(ALIAS_PATCH)) {
  const c = INDEX.get(key(name));
  if (c) for (const a of aliases) { const k = key(a); if (k && !INDEX.has(k)) INDEX.set(k, c); }
}

// Ruscha/turkcha kelishik qo'shimchalarini ham hisobga olib shaharni topadi: Ташкента, Москву, Taşkent'ten
export function findCity(word, { exact = false } = {}) {
  const w = String(word || '').trim();
  if (!w) return null;
  const variants = exact ? [w] : [w, w.split(/['’]/)[0]]; // aniq rejim (ikki so'zli nom): apostrofgacha qirqilmaydi
  for (const v of variants) {
    const k = key(v);
    if (INDEX.has(k)) return INDEX.get(k);
    if (/\p{Script=Cyrillic}/u.test(v)) { const kt = key(translit(v)); if (INDEX.has(kt)) return INDEX.get(kt); } // kirillcha yozilgan: lotincha nomga o'giramiz (ДЕНОВ → Denov)
    if (exact) continue; // ikki so'zli nomlarda qo'shimcha qirqilmaydi
    for (const cut of [1, 2, 3, 4, 5]) {
      if (k.length - cut < (cut > 3 ? 4 : 3)) break;
      const stem = k.slice(0, -cut);
      for (const cand of [stem, `${stem}а`, `${stem}ь`, `${stem}a`]) if (INDEX.has(cand)) return INDEX.get(cand);
    }
  }
  return null;
}

// ---- davlat nomlari (turli tilda yozilishi) ----
const COUNTRY_ALIASES = {
  "O'zbekiston": ['uzbekistan', 'узбекистан', 'узбекистон', 'ozbekiston', 'uzbekiston', 'uzb', 'узб', 'ўзбекистон', 'узбекстан', 'uzbek'],
  Rossiya: ['russia', 'россия', 'rusiya', 'rossia', 'rus', 'россии', 'russland'],
  "Qozog'iston": ['kazakhstan', 'казахстан', 'qozogiston', 'qozoq', 'kazakistan'],
  "Qirg'iziston": ['kyrgyzstan', 'киргизия', 'кыргызстан', 'qirgiziston', 'qirgiz'],
  Tojikiston: ['tajikistan', 'таджикистан', 'tojik'],
  Turkmaniston: ['turkmenistan', 'туркменистан', 'turkmen', 'туркмения', 'turkmaniston'],
  Turkiya: ['turkey', 'türkiye', 'turkiye', 'турция', 'turk'],
  Xitoy: ['china', 'китай', 'xitoy', 'çin'],
  Eron: ['iran', 'иран', 'ایران', 'eron'],
  "Afg'oniston": ['afghanistan', 'афганистан', 'afgoniston', 'afgon'],
  BAA: ['uae', 'оаэ', 'emirates', 'emiratlar'],
  Germaniya: ['germany', 'германия', 'deutschland', 'nemis'],
  Polsha: ['poland', 'польша', 'polska'],
  Ukraina: ['ukraine', 'украина'], Belarus: ['belarus', 'беларусь', 'белоруссия', 'belorussiya'],
  Ozarbayjon: ['azerbaijan', 'азербайджан', 'azerbaycan'], Gruziya: ['georgia', 'грузия', 'gürcistan'],
  Hindiston: ['india', 'индия'], Pokiston: ['pakistan', 'пакистан'],
  Rossiya: ['rasiya', 'rosiya', 'rassiya', 'rusia', 'rasia', 'росия'],
  Armaniston: ['armenia', 'армения', 'ermenistan'],
  Fransiya: ['france', 'франция', 'fransa'],
  Italiya: ['italy', 'италия', 'italya'],
  Ispaniya: ['spain', 'испания', 'ispanya', 'ispaniya', 'espana'],
  Niderlandiya: ['netherlands', 'holland', 'gollandiya', 'нидерланды', 'голландия', 'hollanda'],
  Belgiya: ['belgium', 'бельгия', 'belçika', 'belcika'],
  Chexiya: ['czechia', 'czech', 'чехия', 'çekya', 'chehiya'],
  Slovakiya: ['slovakia', 'словакия'],
  Vengriya: ['hungary', 'венгрия', 'macaristan'],
  Ruminiya: ['romania', 'румыния', 'romanya'],
  Bolgariya: ['bulgaria', 'болгария', 'bulgaristan'],
  Serbiya: ['serbia', 'сербия', 'sırbistan'],
  Gretsiya: ['greece', 'греция', 'yunanistan', 'gresiya'],
  Avstriya: ['austria', 'австрия', 'avusturya'],
  Litva: ['lithuania', 'литва', 'litvaniya'],
  Latviya: ['latvia', 'латвия'],
  Estoniya: ['estonia', 'эстония'],
  Moldova: ['moldova', 'молдова', 'moldaviya', 'молдавия'],
  Iroq: ['iraq', 'ирак', 'irak'],
  Misr: ['egypt', 'египет', 'mısır', 'misir', 'egipet'],
  Koreya: ['korea', 'корея', 'janubiy koreya', 'southkorea'],
  Yaponiya: ['japan', 'япония', 'japonya'],
  Vetnam: ['vietnam', 'вьетнам'],
  Tailand: ['thailand', 'таиланд', 'tayland'],
  "Buyuk Britaniya": ['britain', 'england', 'великобритания', 'англия', 'angliya', 'britaniya', 'ingiltere', 'ingliz yurti'],
  Aqsh: ['usa', 'america', 'сша', 'америка', 'amerika', 'ssha'],
  Kanada: ['canada', 'канада'],
  Shvetsiya: ['sweden', 'швеция', 'isveç', 'shvesiya'],
  Norvegiya: ['norway', 'норвегия', 'norveç'],
  Finlyandiya: ['finland', 'финляндия', 'finlandiya'],
  Daniya: ['denmark', 'дания', 'danimarka'],
  Shveytsariya: ['switzerland', 'швейцария', 'isviçre', 'shveysariya'],
  Portugaliya: ['portugal', 'португалия', 'portekiz'],
  Irlandiya: ['ireland', 'ирландия', 'irlanda'],
  Xorvatiya: ['croatia', 'хорватия', 'hırvatistan'],
  Sloveniya: ['slovenia', 'словения'],
  Bosniya: ['bosnia', 'босния'],
  Albaniya: ['albania', 'албания', 'arnavutluk'],
  "Shimoliy Makedoniya": ['macedonia', 'македония', 'makedoniya'],
  Livan: ['lebanon', 'ливан', 'lübnan'],
  Suriya: ['syria', 'сирия'],
  Isroil: ['israel', 'израиль'],
  "Saudiya Arabistoni": ['saudi arabia', 'саудовская аравия', 'saudiya', 'suudi arabistan', 'saudiya arabiston'],
  Quvayt: ['kuwait', 'кувейт'],
  Qatar: ['катар'],
  Ummon: ['oman', 'оман'],
  Yaman: ['yemen', 'йемен'],
  Jordaniya: ['jordan', 'иордания', 'ürdün'],
  "Mo'g'uliston": ['mongolia', 'монголия', 'mogoliston'],
  Indoneziya: ['indonesia', 'индонезия'],
  Malayziya: ['malaysia', 'малайзия'],
  Singapur: ['singapore', 'сингапур'],
  Filippin: ['philippines', 'филиппины'],
  Bangladesh: ['бангладеш'],
  Nepal: ['непал'],
  Marokash: ['morocco', 'марокко', 'marokko'],
  Jazoir: ['algeria', 'алжир', 'cezayir'],
  Tunis: ['tunisia', 'тунис'],
  Liviya: ['libya', 'ливия'],
  Efiopiya: ['ethiopia', 'эфиопия'],
  Nigeriya: ['nigeria', 'нигерия'],
  Braziliya: ['brazil', 'бразилия', 'brezilya'],
  Argentina: ['аргентина', 'arjantin'],
  Meksika: ['mexico', 'мексика'],
  Avstraliya: ['australia', 'австралия', 'avustralya'],
  Kipr: ['cyprus', 'кипр', 'kıbrıs'],
  "Janubiy Afrika": ['south africa', 'юар'],
  Kuba: ['cuba', 'куба'],
  Chernogoriya: ['montenegro', 'черногория'],
  Islandiya: ['iceland', 'исландия'],
  Lyuksemburg: ['luxembourg', 'люксембург'],
  Malta: ['мальта'],
};
const COUNTRY_INDEX = new Map();
const titleCountry = (k) => (k.length <= 3 ? k.toUpperCase() : k.replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()));
for (const k of Object.keys(COUNTRY_ISO)) COUNTRY_INDEX.set(key(k), titleCountry(k));
for (const [name, aliases] of Object.entries(COUNTRY_ALIASES)) for (const a of [name, ...aliases]) COUNTRY_INDEX.set(key(a), name);

// Davlat nomini topadi: Eron, Iran, Иран, Eronga, Rossiyadan ...
export function findCountry(word, { exact = false } = {}) {
  const k = key(word);
  if (k.length < 3) return null;
  if (COUNTRY_INDEX.has(k)) return COUNTRY_INDEX.get(k);
  if (exact) return null;
  for (const cut of [1, 2, 3, 4, 5]) {
    if (k.length - cut < 3) break;
    const stem = k.slice(0, -cut);
    if (COUNTRY_INDEX.has(stem)) return COUNTRY_INDEX.get(stem);
    if (COUNTRY_INDEX.has(`${stem}а`)) return COUNTRY_INDEX.get(`${stem}а`);
    if (COUNTRY_INDEX.has(`${stem}я`)) return COUNTRY_INDEX.get(`${stem}я`);
  }
  if (k.length >= 6) { // imlo xatosi: faqat bir ma'noli eng yaqin davlat
    const hits = new Set();
    for (const [ck, name] of COUNTRY_INDEX) if (Math.abs(ck.length - k.length) <= 1 && lev(ck, k, 1) <= 1) hits.add(name);
    if (hits.size === 1) return [...hits][0];
  }
  return null;
}


// Viloyatlar: "Xorazm", "Buxoro viloyati" — shu hududdagi barcha shahar/tumanlar bo'yicha qidiriladi
const REGION_ROWS = [
  ['Buxoro viloyati', ['buxoro viloyati', 'buxoro viloyat', 'бухарская область', 'бухарская обл', 'bukhara region', 'buxoro obl'], ['Buxoro', "G'ijduvon", 'Kogon', 'Olot', 'Vobkent', 'Romitan', 'Shofirkon', "Qorako'l", 'Jondor', 'Peshku', 'Qorovulbozor']],
  ['Samarqand viloyati', ['samarqand viloyati', 'samarqand viloyat', 'самаркандская область', 'samarkand region'], ['Samarqand', "Kattaqo'rg'on", 'Urgut', 'Jomboy', 'Ishtixon', "Pastdarg'om", "Bulung'ur", 'Nurobod', 'Oqdaryo', 'Payariq']],
  ["Farg'ona viloyati", ["farg'ona viloyati", 'fargona viloyati', 'ферганская область', 'fergana region'], ["Farg'ona", "Marg'ilon", "Qo'qon", 'Quvasoy', 'Rishton', 'Oltiariq', 'Beshariq', 'Quva', "Uchko'prik", 'Buvayda', "Dang'ara", "Bag'dod", 'Toshloq', 'Furqat', "So'x"]],
  ['Andijon viloyati', ['andijon viloyati', 'андижанская область', 'andijan region'], ['Andijon', 'Asaka', 'Xonobod', 'Shahrixon', 'Marhamat', 'Paxtaobod', 'Jalaquduq', "Qo'rg'ontepa", "Bo'z", "Ulug'nor", "Oltinko'l"]],
  ['Namangan viloyati', ['namangan viloyati', 'наманганская область', 'namangan region'], ['Namangan', 'Chust', 'Pop', 'Kosonsoy', "Uchqo'rg'on", 'Chortoq', "To'raqo'rg'on", 'Mingbuloq', 'Uychi']],
  ['Jizzax viloyati', ['jizzax viloyati', 'джизакская область', 'jizzakh region'], ['Jizzax', 'Zomin', "G'allaorol", "Do'stlik", 'Paxtakor', 'Forish', 'Zarbdor']],
  ['Navoiy viloyati', ['navoiy viloyati', 'навоийская область', 'navoi region'], ['Navoiy', 'Zarafshon', 'Uchquduq', 'Nurota', 'Konimex', 'Qiziltepa', 'Xatirchi', 'Tomdi']],
  ['Toshkent viloyati', ['toshkent viloyati', 'ташкентская область', 'tashkent region', 'toshkent obl'], ['Chirchiq', 'Angren', 'Olmaliq', 'Bekobod', 'Nurafshon', "Yangiyo'l", 'Ohangaron', 'Gazalkent', "Zangiota", 'Chinoz', 'Piskent', "Bo'ka", 'Parkent', 'Qibray', 'Keles', "Do'stobod", 'Toshkent']],
  ['Xorazm viloyati', ['xorazm', 'xorazm viloyati', 'хорезм', 'хорезмская область', 'khorezm', 'xorezm'], ['Urganch', 'Xiva', 'Xonqa', 'Shovot', "Bog'ot", 'Yangiariq', 'Hazorasp', "Qo'shko'pir", 'Gurlan', 'Pitnak', 'Yangibozor', 'Xorazm']],
  ['Qashqadaryo viloyati', ['qashqadaryo', 'qashqadaryo viloyati', 'кашкадарья', 'кашкадарьинская область', 'kashkadarya'], ['Qarshi', 'Shahrisabz', 'Kitob', 'Koson', 'Muborak', "G'uzor", 'Dehqonobod', 'Chiroqchi', "Yakkabog'", 'Nishon', 'Qamashi', 'Kasbi', 'Mirishkor']],
  ['Surxondaryo viloyati', ['surxondaryo', 'surxondaryo viloyati', 'сурхандарья', 'сурхандарьинская область', 'surkhandarya'], ['Termiz', 'Denov', 'Sherobod', "Sho'rchi", "Jarqo'rg'on", 'Boysun', 'Angor', "Qumqo'rg'on", 'Uzun', 'Oltinsoy']],
  ['Sirdaryo viloyati', ['sirdaryo', 'sirdaryo viloyati', 'сырдарья', 'сырдарьинская область', 'syrdarya'], ['Guliston', 'Sirdaryo', 'Yangiyer', 'Shirin', 'Boyovut', 'Xovos', 'Sardoba']],
  ["Qoraqalpog'iston", ["qoraqalpog'iston", 'qoraqalpogiston', 'каракалпакстан', 'karakalpakstan', "qoraqalpog'iston respublikasi"], ['Nukus', "Qo'ng'irot", "Xo'jayli", "Mo'ynoq", 'Beruniy', "To'rtko'l", 'Chimboy', 'Taxiatosh', "Qorao'zak"]],
];
const REGION_INDEX = new Map();
export const REGIONS = REGION_ROWS.map(([name, aliases, cities]) => { const r = { name, cities }; for (const a of [name, ...aliases]) REGION_INDEX.set(key(a), r); return r; });
export const findRegion = (word) => REGION_INDEX.get(key(word)) || null;

// Imlo xatosini tuzatish: "Tehrbon" -> Tehron. Faqat bir ma'noli eng yaqin nom (1 harf xato, uzun nomlarda 2) olinadi.
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let min = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); min = Math.min(min, cur[j]); }
    if (min > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
export function fuzzyCity(word) {
  const k = key(word);
  if (k.length < 6 || /\p{Script=Han}|\p{Script=Arabic}/u.test(k)) return null;
  const maxD = k.length >= 9 ? 2 : 1;
  let best = null, bestD = 99, tie = false;
  for (const [alias, city] of INDEX) {
    const d = lev(k, alias, maxD);
    if (d > maxD) continue;
    if (d < bestD) { best = city; bestD = d; tie = false; } else if (d === bestD && city !== best) tie = true;
  }
  return best && !tie ? best : null;
}

// Kirill (rus/o'zbek) -> o'zbekcha lotin. Lug'atda yo'q shaharlar uchun.
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x',
  ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', қ: 'q', ғ: "g'", ҳ: 'h', ў: "o'", ҷ: 'j', ӣ: 'i' };
export const translit = (s) => String(s || '').replace(/\p{Script=Cyrillic}/gu, (ch) => {
  const lo = ch.toLowerCase(), t = TR[lo] ?? ch;
  return ch !== lo ? t.charAt(0).toUpperCase() + t.slice(1) : t;
});

// ---- masofa ----
const rad = (d) => (d * Math.PI) / 180;
export function haversineKm(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Ochiq xizmatlar (Open-Meteo, OSRM) User-Agent'siz so'rovni rad etadi
const HEADERS = { 'user-agent': 'YukLine-logistics/1.0 (freight listings; distance calc)' };
// Davlat noma'lum bo'lsa, bizning mintaqadagi natija ustun (masalan "Olot" Ispaniyadagi emas, Buxorodagi)
const REGION = ['UZ', 'TM', 'IR', 'AF', 'KZ', 'KG', 'TJ', 'RU', 'TR', 'AZ', 'GE', 'CN', 'PK', 'IN', 'AE', 'AM', 'BY', 'UA'];

// Shahar koordinatasi: lug'at -> bazadagi kesh -> Open-Meteo geokodlash (har bir shahar bir marta so'raladi)
export async function geocode(db, city, country, fetchFn = fetch) {
  const known = findCity(city);
  if (known) return { lat: known.lat, lon: known.lon };
  const k = key(city);
  if (k.length < 2) return null;
  const cached = db.prepare('SELECT lat, lon FROM places WHERE k = ?').get(k);
  if (cached) return cached.lat == null ? null : { lat: cached.lat, lon: cached.lon };
  let found = null;
  try {
    const r = await fetchFn(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(translit(city))}&count=10&language=en&format=json`, { headers: HEADERS });
    const data = await r.json();
    const iso = COUNTRY_ISO[String(country || '').toLowerCase()];
    const list = data.results || [];
    const rank = (x) => { const i = REGION.indexOf(x.country_code); return i < 0 ? 99 : i; };
    const hit = (iso && list.find((x) => x.country_code === iso)) || [...list].sort((x, y) => rank(x) - rank(y))[0];
    if (hit) found = { lat: hit.latitude, lon: hit.longitude };
  } catch { return null; } // tarmoq xatosi: keshga yozmaymiz, keyin qayta urinamiz
  db.prepare('INSERT OR REPLACE INTO places (k, lat, lon) VALUES (?, ?, ?)').run(k, found?.lat ?? null, found?.lon ?? null);
  return found;
}

// Avtomobil yo'li bo'yicha masofa (OSRM); bo'lmasa to'g'ri chiziq x 1.3 taxmin
export async function roadKm(a, b, fetchFn = fetch) {
  const hosts = ['https://router.project-osrm.org/route/v1/driving', 'https://routing.openstreetmap.de/routed-car/route/v1/driving'];
  for (const host of hosts) {
    try {
      const r = await fetchFn(`${host}/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`, { headers: HEADERS });
      const data = await r.json();
      const m = data.routes?.[0]?.distance;
      if (data.code === 'Ok' && m > 0) return { km: Math.round(m / 1000), src: 'road' };
    } catch { /* keyingisini sinaymiz */ }
  }
  return { km: Math.round(haversineKm(a, b) * 1.3), src: 'estimate' };
}

// E'lon uchun masofani hisoblab bazaga yozadi. Shaharlardan biri topilmasa, null.
export async function computeDistance(db, listingId, fetchFn = fetch) {
  const l = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId);
  if (!l || l.distance_km != null) return null;
  db.prepare('UPDATE listings SET distance_try = distance_try + 1 WHERE id = ?').run(listingId);
  const [a, b] = [await geocode(db, l.from_city, l.from_country, fetchFn), await geocode(db, l.to_city, l.to_country, fetchFn)];
  if (!a || !b) return null;
  const { km, src } = await roadKm(a, b, fetchFn);
  db.prepare('UPDATE listings SET distance_km = ?, distance_src = ? WHERE id = ?').run(km, src, listingId);
  return { km, src };
}

// Davlat bayrog'i: "O'zbekiston" -> 🇺🇿 (noma'lum bo'lsa bo'sh)
export function countryFlag(name) {
  const iso = COUNTRY_ISO[String(name || '').toLowerCase().replace(/[ʻʼ’`´‘]/g, "'")];
  return iso ? String.fromCodePoint(...[...iso].map((c) => 127397 + c.charCodeAt(0))) : '';
}
