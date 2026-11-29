document.body.classList.add('light');
import React from 'react';
import { createRoot } from 'react-dom/client';
import Admin from './Admin.jsx';
import '../shared/styles.css';

const tg = window.Telegram?.WebApp;
if (tg) { tg.ready(); tg.expand(); try { tg.setHeaderColor('#5E0B0A'); } catch {} }
createRoot(document.getElementById('root')).render(<Admin />);
