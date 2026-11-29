import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../shared/base.css';
import './shop.css';
import './intro.css';
import { initTelegram } from '../shared/tg.js';
import App from './App.jsx';
import Intro from './Intro.jsx';
import Boundary from '../shared/Boundary.jsx';

initTelegram();

const params = new URLSearchParams(location.search);
const LOOP = params.get('intro') === 'loop'; // video yozib olish uchun
const seen = () => { try { return sessionStorage.getItem('coco-intro') === '1'; } catch { return false; } };

function Root() {
  const [intro, setIntro] = useState(LOOP || !seen());
  if (LOOP) return <Intro loop onDone={() => {}} />;
  return (
    <>
      <App introOpen={intro} />
      {intro && <Intro onDone={() => { try { sessionStorage.setItem('coco-intro', '1'); } catch {} setIntro(false); }} />}
    </>
  );
}

createRoot(document.getElementById('root')).render(<Boundary><Root /></Boundary>);
