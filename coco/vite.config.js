import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Ikkita sahifa: index.html (mijoz) va admin.html (admin)
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: { input: { main: resolve('index.html'), admin: resolve('admin.html') } },
  },
  server: {
    host: true, port: 5173, allowedHosts: true,
    proxy: { '/api': 'http://localhost:3000', '/uploads': 'http://localhost:3000' },
  },
});
