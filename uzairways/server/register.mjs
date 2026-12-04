// Node.js da `cloudflare:workers` moduli yo'q — bo'sh DurableObject bilan almashtiramiz (D1-mos qatlam ishlatiladi).
import { register } from 'node:module';
register('./hooks.mjs', import.meta.url);
