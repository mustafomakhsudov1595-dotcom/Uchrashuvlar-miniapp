import { createRoot } from 'react-dom/client';
import '../shared/base.css';
import './admin.css';
import { initTelegram } from '../shared/tg.js';
import App from './App.jsx';
import Boundary from '../shared/Boundary.jsx';

initTelegram();
createRoot(document.getElementById('root')).render(<Boundary><App /></Boundary>);
