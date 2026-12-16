import { useId } from 'react';

// Logo "DelaCrem": Young Serif con una cuchara turquesa en lugar de la "l".
export function Cuchara({ className = '', color = 'var(--color-turquesa-claro)', fin = 'var(--color-turquesa)' }) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor={fin} />
        </linearGradient>
      </defs>
      <ellipse cx="12" cy="17" rx="10.5" ry="16.5" fill={`url(#${id})`} />
      <ellipse cx="8.6" cy="12" rx="3" ry="6.5" fill="#fff" opacity="0.35" />
      <path d="M9.6 30 L10.2 96.5 Q12 100 13.8 96.5 L14.4 30 Q12 34 9.6 30 Z" fill={`url(#${id})`} />
    </svg>
  );
}

// Sobre fondos turquesa la cuchara cambia de tono para seguir viéndose: "claro" (celeste) o "crema".
export default function Logo({ className = '', cuchara }) {
  const tonos = { claro: { color: '#B5ECF3', fin: '#7CCAD8' }, crema: { color: '#FFFDF8', fin: '#E9DFCB' } }[cuchara] ?? {};
  return (
    <span className={`inline-flex items-baseline font-titulo leading-none tracking-[-0.01em] ${className}`} role="img" aria-label="DelaCrem">
      <span aria-hidden="true">De</span>
      <Cuchara {...tonos} className="mx-[0.02em] h-[0.98em] w-[0.26em] self-baseline translate-y-[0.02em]" />
      <span aria-hidden="true">aCrem</span>
    </span>
  );
}
