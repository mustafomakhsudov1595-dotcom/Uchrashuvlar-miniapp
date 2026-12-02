import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import '../styles.css';
import '../shop.css';
import './admin.css';
import Admin from './Admin.jsx';

createRoot(document.getElementById('root')).render(<Admin />);
