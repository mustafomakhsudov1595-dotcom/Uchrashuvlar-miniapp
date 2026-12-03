// Cloudflare Workers AI: avto-tarjima (m2m100) va realistik rasm yaratish (FLUX). env.AI bo'lmasa — aniq xato.
export const hasAI = (env) => !!env.AI;

const LANG_EN = { ru: 'Russian', uz: 'Uzbek (Latin script, official 1995 orthography; use oʻ and gʻ)', en: 'English', ar: 'Modern Standard Arabic' };
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

export async function translateOne(env, text, from, to) {
  if (!env.AI) throw new Error('AI ulanmagan');
  const src = String(text ?? '').trim();
  if (!src || from === to) return src;
  const r = await env.AI.run(MODEL, {
    messages: [
      { role: 'system', content: `You are a professional translator for an airline ticket agency website (Uzbekistan Airways, Moscow–Uzbekistan flights). Translate the user's text from ${LANG_EN[from]} into ${LANG_EN[to]}. Keep brand names, IATA codes, flight numbers, numbers, dates, currency signs, URLs and line breaks exactly. Use natural wording a native speaker would use on a travel website, with polite formal address (Uzbek: siz-form; Russian: вы-form). Output ONLY the translation, with no notes or quotes.` },
      { role: 'user', content: src },
    ],
    max_tokens: Math.min(3000, 200 + src.length * 3),
    temperature: 0.2,
  });
  let res = (r?.response ?? r?.choices?.[0]?.message?.content ?? '').toString().trim().replace(/^["«“]|["»”]$/g, '');
  if (!res) throw new Error('Tarjima bo‘sh');
  if (to === 'uz') res = res.replace(/([oOgG])['‘’`ʼ´](?=[a-zA-Z\s.,!?]|$)/g, '$1ʻ').replace(/ʻ/g, '‘');
  return res;
}

/** langs: maqsad tillari; qaytadi {lang: tarjima} (xato bo'lgan til tushib qoladi) */
export async function translateMany(env, text, from, langs) {
  const res = {};
  await Promise.all(langs.filter((l) => l !== from).map(async (l) => {
    for (let k = 0; k < 2 && !res[l]; k++) { try { const v = await translateOne(env, text, from, l); if (v) res[l] = v; } catch { /* qayta uriniladi, keyin o'tkazib yuboriladi */ } }
  }));
  return res;
}

export async function generateImage(env, prompt, { steps = 6, width = 1344, height = 768 } = {}) {
  if (!env.AI) throw new Error('AI ulanmagan');
  const r = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: String(prompt).slice(0, 1800), steps });
  const b64 = r?.image;
  if (!b64) throw new Error('Rasm yaratilmadi');
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf; // JPEG
}
