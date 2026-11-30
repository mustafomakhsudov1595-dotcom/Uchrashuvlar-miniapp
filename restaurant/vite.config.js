import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' -> GitHub Pages / istalgan papkadan ishlaydi
export default defineConfig({ base: './', plugins: [react()], build: { rollupOptions: { input: { main: 'index.html', admin: 'admin.html' } } }, server: { host: true, port: 5175, allowedHosts: true } });
