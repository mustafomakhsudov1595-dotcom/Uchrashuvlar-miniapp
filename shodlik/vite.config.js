import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
// base './' -> istalgan papkadan ishlaydi. Ikki sahifa: do'kon (/) va admin (/admin/)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), admin: resolve(__dirname, 'admin/index.html') } } },
  server: { host: true, port: 5175, allowedHosts: true },
});
