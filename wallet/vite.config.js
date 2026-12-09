import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Dev: /api so'rovlari lokal `wrangler dev` (8799) ga yo'naltiriladi.
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5180, allowedHosts: true, proxy: { '/api': 'http://localhost:8799' } },
});
