import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

const tg = window.Telegram?.WebApp;
const dark = tg ? tg.colorScheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.theme = dark ? 'dark' : 'light';
if (tg) {
  tg.ready(); tg.expand();
  try { tg.disableVerticalSwipes?.(); tg.setHeaderColor(dark ? '#14080b' : '#fbf6f0'); tg.setBackgroundColor(dark ? '#14080b' : '#fbf6f0'); } catch {}
}
createRoot(document.getElementById('root')).render(<App />);
