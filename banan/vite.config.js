import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from "@cloudflare/vite-plugin";
// base './' -> GitHub Pages / istalgan papkadan ishlaydi
export default defineConfig({ base: './', plugins: [react(), cloudflare()], server: { host: true, port: 5175, allowedHosts: true } });