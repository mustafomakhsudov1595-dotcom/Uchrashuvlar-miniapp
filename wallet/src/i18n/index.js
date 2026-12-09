// Tarjima tizimi: uz (asosiy), ru, en. Kalit topilmasa o'zbekchaga qaytadi — hech qachon bo'sh matn chiqmaydi.
import uz from './uz.js';
import ru from './ru.js';
import en from './en.js';
import err from './err.uz.js';
const dict = { uz: { ...uz, ...err }, ru, en };
let lang = 'uz';
export const setLang = (l) => { lang = dict[l] ? l : 'uz'; if (typeof document !== 'undefined') document.documentElement.lang = lang; };
export const getLang = () => lang;
export const LANGS = [['uz', 'O‘zbekcha'], ['ru', 'Русский'], ['en', 'English']];
export function t(key, params) {
  let s = (dict[lang] && dict[lang][key]) ?? dict.uz[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, v);
  return s;
}
