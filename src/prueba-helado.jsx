// Página de prueba (solo desarrollo): el armador del helado artesanal, sin el resto de la carta.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import ArmadorArtesanal from './components/armadores/ArmadorArtesanal.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <main className="mx-auto max-w-5xl px-3 py-6">
        <ArmadorArtesanal />
      </main>
    </MotionConfig>
  </StrictMode>,
);
