import '../polyfills.js';
import React from 'react';
import { createRoot } from 'react-dom/client';
import Admin from './Admin.jsx';
import '../styles.css';
import './admin.css';

const tg = window.Telegram?.WebApp;
const dark = tg ? tg.colorScheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.theme = dark ? 'dark' : 'light';
if (tg) { tg.ready(); tg.expand(); try { tg.disableVerticalSwipes?.(); tg.setHeaderColor(dark ? '#000000' : '#f2f2f7'); tg.setBackgroundColor(dark ? '#000000' : '#f2f2f7'); } catch {} }
createRoot(document.getElementById('root')).render(<Admin />);
