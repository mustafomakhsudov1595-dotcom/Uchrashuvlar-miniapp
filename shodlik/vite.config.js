import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
// base './' -> istalgan papkadan ishlaydi. Ikki sahifa: do'kon (/) va admin (/admin/)
// target/cssTarget: eski Android WebView'lar (Samsung va b.) uchun kod pastroq standartga o'giriladi
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: ['es2018', 'chrome69', 'safari12'], cssTarget: 'chrome69', rollupOptions: { input: { main: resolve(__dirname, 'index.html'), admin: resolve(__dirname, 'admin/index.html') } } },
  server: { host: true, port: 5175, allowedHosts: true },
});
