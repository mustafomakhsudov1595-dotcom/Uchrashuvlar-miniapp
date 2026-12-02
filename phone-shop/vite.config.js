import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' -> istalgan papkadan ishlaydi. Ikkita sahifa: do'kon (index) va admin
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { rollupOptions: { input: { main: 'index.html', admin: 'admin.html' } } },
  server: { host: true, port: 5175, allowedHosts: true },
});
