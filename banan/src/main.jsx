import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready(); tg.expand();
  try { tg.setHeaderColor('#070707'); tg.setBackgroundColor('#070707'); } catch {}
}
createRoot(document.getElementById('root')).render(<App />);
