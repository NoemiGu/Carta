import { useSyncExternalStore } from 'react';

// true si el dispositivo tiene activado "reducir movimiento".
const query = '(prefers-reduced-motion: reduce)';
const subscribe = (cb) => {
  const mq = window.matchMedia(query);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

export function useReduceMovimiento() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
