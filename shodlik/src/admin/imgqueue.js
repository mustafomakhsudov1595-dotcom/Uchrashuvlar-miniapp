// Rasm tayyorlash navbati: rasmlar fonda ketma-ket tayyorlanadi, muharrir yopilsa ham davom etadi.
// Saqlashdan keyin tayyor bo'lgan rasm mahsulotga o'zi qo'shiladi (api: 'addimage').
import { toJpeg } from './imgdecode.js';
import { dlog } from './diag.js';

let apiFn = async () => ({ ok: false });
export const configure = (api) => { apiFn = api; };
const jobs = new Map(); const order = []; const subs = new Set(); let seq = 0; let running = false; let version = 0;
const emit = () => { version++; subs.forEach((f) => f(version)); };
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const getJob = (id) => jobs.get(id);
export const allJobs = () => order.map((id) => jobs.get(id)).filter(Boolean);

export function addFiles(files) {
  const ids = files.map((file) => { const id = ++seq; jobs.set(id, { id, file, name: file.name || 'rasm', size: file.size || 0, state: 'pending', stage: 'navbatda', data: null, why: '', target: null, ctl: {}, t0: 0 }); order.push(id); return id; });
  emit(); pump(); return ids;
}
export function cancel(id) {
  const j = jobs.get(id); if (!j) return;
  if (['pending', 'working'].includes(j.state)) { j.ctl.cancelled = true; try { j.ctl.kill?.(); } catch { /* */ } j.state = 'cancelled'; j.file = null; }
  emit();
}
export function consume(id) { const j = jobs.get(id); if (j && j.state === 'ready') { j.state = 'consumed'; j.data = null; emit(); } }
export function setTarget(ids, product) { // mahsulot saqlandi: tugamagan/tayyor rasmlarni unga biriktiramiz
  for (const id of ids) { const j = jobs.get(id); if (!j) continue; if (['pending', 'working', 'ready'].includes(j.state)) { j.target = product; if (j.state === 'ready') attach(j); } }
  emit();
}
async function attach(j) {
  j.state = 'attaching'; emit();
  const r = await apiFn('addimage', { id: j.target.id, image: j.data });
  j.state = r.ok ? 'done' : 'failed'; j.why = r.ok ? '' : r.status === 409 ? '10 ta rasm to‘lgan' : `saqlanmadi (${r.status || 'internet yo‘q'})`; j.data = null; emit();
  setTimeout(() => { const k = order.indexOf(j.id); if (k >= 0 && ['done'].includes(j.state)) { order.splice(k, 1); jobs.delete(j.id); emit(); } }, 4000);
}
async function pump() {
  if (running) return; running = true;
  try {
    for (;;) {
      const j = order.map((id) => jobs.get(id)).find((x) => x && x.state === 'pending'); if (!j) break;
      j.state = 'working'; j.t0 = Date.now(); j.stage = 'boshlandi'; emit();
      const r = await toJpeg(j.file, (s) => { if (j.state === 'working') { j.stage = s; emit(); } }, j.ctl);
      if (j.state === 'cancelled') continue;
      j.file = null; if (r.ok) { j.data = r.data; j.state = 'ready'; } else { j.why = r.why; j.state = 'bad'; dlog('imgfail', `${j.name} ${j.size}B: ${r.why}`); }
      emit(); if (j.state === 'ready' && j.target) await attach(j);
    }
  } finally { running = false; }
}

// Tayyor JPEG (masalan, ilova ichidagi kameradan) — dekodlashsiz to'g'ridan-to'g'ri qo'shiladi
export function addReady(dataUrl, name = 'kamera') {
  const id = ++seq; jobs.set(id, { id, file: null, name, size: dataUrl.length, state: 'ready', stage: '', data: dataUrl, why: '', target: null, ctl: {}, t0: Date.now() }); order.push(id); emit(); return id;
}
