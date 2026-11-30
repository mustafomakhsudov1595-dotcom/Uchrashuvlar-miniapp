import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import App from './App.jsx';
import { ShopProvider } from './lib/shop.jsx';
import './styles.css';

const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready(); tg.expand();
  try { tg.setHeaderColor('#B81904'); tg.setBackgroundColor('#F4F5F5'); } catch {}
}
createRoot(document.getElementById('root')).render(<ShopProvider><App /></ShopProvider>);
