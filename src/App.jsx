import { lazy, Suspense } from 'react';
import Presentacion from './components/Presentacion.jsx';
import CartaSkeleton from './components/CartaSkeleton.jsx';

// La carta se descarga aparte para que la presentación abra rápido en el celular.
const Carta = lazy(() => import('./components/Carta.jsx'));

export default function App() {
  return (
    <main>
      <Presentacion />
      <Suspense fallback={<CartaSkeleton />}>
        <Carta />
      </Suspense>
    </main>
  );
}
