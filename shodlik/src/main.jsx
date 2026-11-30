import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready(); tg.expand();
  try { tg.setHeaderColor('#e11d2e'); tg.setBackgroundColor(getComputedStyle(document.body).backgroundColor); } catch {}
}
createRoot(document.getElementById('root')).render(<App />);
