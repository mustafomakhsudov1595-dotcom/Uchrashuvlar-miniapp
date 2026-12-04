import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '@fontsource-variable/manrope';
import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/700.css';
import './styles.css';
import './shop.css';
import './luxe.css';

createRoot(document.getElementById('root')).render(<App />);
