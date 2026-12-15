import { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { armadores, formatoPrecio, enLista } from '../../data/carta.js';
import BotonPedido from './BotonPedido.jsx';

gsap.registerPlugin(useGSAP);
const { frutas, cremoso, extras: EXTRAS, precio } = armadores.waffle;
const VAINILLA = ['#8C6A3A', '#EBD3A6', '#FFF8E8'];

// Posiciones de los toppings sobre el waffle (viewBox 300×400)
const FRUTILLAS = [
  [118, 78, -30], [100, 118, -14], [96, 160, -4], [102, 202, 10], [114, 240, 22],
];
const PLATANOS = [
  [186, 76], [202, 114], [206, 154], [200, 194], [188, 232],
];
const COLORES = ['#E5484D', '#F5A524', '#3FA7D6', '#8BC34A', '#FFFFFF', '#B36BD6', '#FF8FB1'];
const MOSTACILLAS = Array.from({ length: 56 }, (_, i) => ({
  x: 122 + ((i * 37) % 58),
  y: 66 + ((i * 53) % 176),
  c: COLORES[i % COLORES.length],
}));
const CREMA = 'M 152 58 C 128 80 176 96 150 120 C 126 142 176 158 150 182 C 128 202 170 218 152 244';
const SALSA = 'M 112 72 C 150 70 188 80 194 88 C 160 92 118 104 110 112 C 150 112 192 122 196 130 C 160 136 116 146 108 156 C 150 156 194 166 198 174 C 160 180 118 190 110 200 C 150 200 190 208 194 216 C 164 222 130 230 120 238';

function Frutilla({ x, y, rot }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d="M0 -21 C14 -21 19 -5 14 8 C10 17 3 22 0 24 C-3 22 -10 17 -14 8 C-19 -5 -14 -21 0 -21 Z" fill="url(#w-frutilla)" />
      <path d="M0 -14 C8 -14 10 -4 7 5 C5 11 2 14 0 15 C-2 14 -5 11 -7 5 C-10 -4 -8 -14 0 -14 Z" fill="#F6A3A6" opacity="0.8" />
      <path d="M0 -12 L0 12" stroke="#FFD6D6" strokeWidth="1.6" opacity="0.7" />
      {[[-11, -6], [11, -6], [-12, 4], [12, 4], [-8, 13], [8, 13], [-6, -16], [6, -16]].map(([sx, sy], i) => (
        <ellipse key={i} cx={sx} cy={sy} rx="1" ry="1.6" fill="#FCE9A6" />
      ))}
    </g>
  );
}

function Platano({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="16" fill="url(#w-platano)" stroke="#E2CB86" strokeWidth="1.5" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <ellipse key={a} cx={Math.cos((a * Math.PI) / 180) * 4} cy={Math.sin((a * Math.PI) / 180) * 4} rx="1.3" ry="0.8" fill="#B79A55" opacity="0.7" transform={`rotate(${a} ${Math.cos((a * Math.PI) / 180) * 4} ${Math.sin((a * Math.PI) / 180) * 4})`} />
      ))}
      <path d="M-9 -8 C-5 -12 2 -13 6 -11" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.7" />
    </g>
  );
}

// Arma tu waffle: el waffle en su cono cambia con cada cosa que marques (GSAP).
export default function ArmadorWaffle() {
  const [elegidos, setElegidos] = useState(['frutilla', 'platano', 'salsa-chocolate', 'mostacillas']);
  const [base, setBase] = useState('crema'); // crema | helado | null
  const escena = useRef(null);
  const previo = useRef(null);

  const alternar = (id) => setElegidos((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const activos = [...elegidos, base].filter(Boolean);

  useGSAP(
    () => {
      const q = gsap.utils.selector(escena);
      const ant = previo.current;
      previo.current = activos;
      const capas = ['frutilla', 'platano', 'crema', 'helado', 'salsa-chocolate', 'mostacillas'];
      const mm = gsap.matchMedia();
      mm.add({ mover: '(prefers-reduced-motion: no-preference)', quieto: '(prefers-reduced-motion: reduce)' }, (ctx) => {
        const mover = ctx.conditions.mover;
        // Sin estado anterior (primera vez o doble montaje de React en desarrollo): solo colocar.
        const a = ant ?? activos;
        capas.forEach((c) => {
          const antes = a.includes(c);
          const ahora = activos.includes(c);
          if (antes === ahora) return gsap.set(q(`.capa-${c}`), { autoAlpha: ahora ? 1 : 0 });
          const capa = q(`.capa-${c}`);
          if (!ahora) return gsap.to(capa, { autoAlpha: 0, y: mover ? -14 : 0, duration: 0.25, ease: 'power1.in' });
          gsap.set(capa, { autoAlpha: 1, y: 0 });
          if (!mover) return gsap.fromTo(capa, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 });
          if (c === 'frutilla' || c === 'platano') {
            gsap.fromTo(q(`.capa-${c} .pieza`), { y: -120, autoAlpha: 0, rotation: -40 }, { y: 0, autoAlpha: 1, rotation: 0, duration: 0.6, ease: 'back.out(1.6)', stagger: 0.08, transformOrigin: '50% 50%' });
          } else if (c === 'crema') {
            gsap.fromTo(q('.crema-trazo'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, ease: 'power1.inOut' });
          } else if (c === 'helado') {
            gsap.fromTo(capa, { y: -160 }, { y: 0, duration: 0.6, ease: 'bounce.out' });
          } else if (c === 'salsa-chocolate') {
            gsap.fromTo(q('.salsa-trazo'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.4, ease: 'power1.inOut' });
          } else if (c === 'mostacillas') {
            gsap.fromTo(q('.capa-mostacillas circle'), { y: -110, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, ease: 'bounce.out', stagger: { each: 0.012, from: 'random' } });
          }
        });
      });
    },
    { scope: escena, dependencies: [elegidos, base] },
  );

  const nombres = [
    ...frutas.filter((f) => elegidos.includes(f.id)).map((f) => f.nombre.toLowerCase()),
    ...(base ? [cremoso.find((c) => c.id === base).nombre.toLowerCase()] : []),
    ...EXTRAS.filter((e) => elegidos.includes(e.id)).map((e) => e.nombre.toLowerCase()),
  ];
  const pedido = `1 waffle en cono${nombres.length ? ` con ${enLista(nombres)}` : ' solo'}.`;

  const Opcion = ({ id, nombre, sel, onClick, rol = 'checkbox', icono }) => (
    <li>
      <button
        type="button"
        role={rol}
        aria-checked={sel}
        onClick={onClick}
        className={`flex min-h-14 w-full items-center gap-2.5 rounded-2xl p-2 pr-3 text-left text-sm font-semibold transition-colors ${sel ? 'bg-turquesa-hondo text-white shadow-[0_10px_22px_-12px_rgba(47,110,128,0.9)]' : 'bg-white text-petroleo ring-1 ring-petroleo/10'}`}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white">{icono}</span>
        <span className="min-w-0 flex-1 leading-tight">{nombre}</span>
        <span className={`grid size-5 shrink-0 place-items-center ${rol === 'radio' ? 'rounded-full' : 'rounded-md'} ${sel ? 'bg-white text-turquesa-hondo' : 'ring-2 ring-petroleo/20'}`}>
          {sel && <Check size={13} strokeWidth={3.5} aria-hidden="true" />}
        </span>
      </button>
    </li>
  );
  const mini = (hijo) => (
    <svg viewBox="-24 -24 48 48" className="size-9" aria-hidden="true">
      {hijo}
    </svg>
  );
  const iconos = {
    frutilla: mini(<Frutilla x={0} y={0} rot={0} />),
    platano: mini(<Platano x={0} y={0} />),
    crema: mini(<path d="M-14 12 C-20 4 -12 -2 -8 0 C-10 -10 0 -14 4 -8 C6 -18 18 -14 14 -4 C22 -2 20 10 12 12 Z" fill="#FFFDF8" stroke="#E2D5BF" strokeWidth="1.6" />),
    helado: mini(<circle r="15" fill="#F3DDB8" stroke="#D9BE8C" strokeWidth="1.6" />),
    'salsa-chocolate': mini(<path d="M-16 -10 C-4 -12 10 -8 14 -6 C4 -2 -10 2 -14 6 C-2 6 10 8 16 12" stroke="#3B1E12" strokeWidth="4.5" strokeLinecap="round" fill="none" />),
    mostacillas: mini(
      <g>
        {[[-10, -8, '#E5484D'], [4, -12, '#F5A524'], [12, -2, '#3FA7D6'], [-4, 2, '#8BC34A'], [8, 10, '#B36BD6'], [-12, 10, '#FF8FB1'], [0, -2, '#F5A524']].map(([x, y, c], i) => (
          <circle key={i} cx={x} cy={y} r="3" fill={c} />
        ))}
      </g>,
    ),
  };

  return (
    <div className="rounded-[1.75rem] bg-nube p-4 ring-1 ring-petroleo/5 sm:p-6">
      <div className="grid gap-4 md:grid-cols-[minmax(0,360px)_1fr] md:items-center md:gap-10">
        <div ref={escena} className="relative mx-auto w-full max-w-[300px]">
          <div className="absolute inset-x-[4%] bottom-[2%] top-[6%] rounded-[999px] bg-[radial-gradient(ellipse_at_50%_35%,#FFFFFF_0%,#FDF1D8_75%)]" />
          <svg viewBox="0 0 300 400" className="relative w-full" role="img" aria-label={`Waffle en cono${nombres.length ? ` con ${enLista(nombres)}` : ''}`}>
            <defs>
              <radialGradient id="w-masa" cx="45%" cy="35%" r="70%">
                <stop offset="0" stopColor="#F3C77B" />
                <stop offset="0.7" stopColor="#D9973F" />
                <stop offset="1" stopColor="#A9661F" />
              </radialGradient>
              <pattern id="w-cuadros" width="17" height="17" patternUnits="userSpaceOnUse" patternTransform="rotate(8)">
                <rect width="17" height="17" fill="#B8762C" opacity="0.55" />
                <rect x="3" y="3" width="11" height="11" rx="2" fill="#F6CF88" opacity="0.65" />
                <rect x="3" y="3" width="11" height="3" rx="1.5" fill="#8C5418" opacity="0.35" />
              </pattern>
              <linearGradient id="w-papel" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#B89366" />
                <stop offset="0.35" stopColor="#DCC197" />
                <stop offset="0.7" stopColor="#D2B385" />
                <stop offset="1" stopColor="#A88356" />
              </linearGradient>
              <radialGradient id="w-frutilla" cx="50%" cy="40%" r="65%">
                <stop offset="0" stopColor="#F05A5F" />
                <stop offset="1" stopColor="#B5121E" />
              </radialGradient>
              <radialGradient id="w-platano" cx="45%" cy="40%" r="60%">
                <stop offset="0" stopColor="#FFF9DE" />
                <stop offset="1" stopColor="#F1DFA4" />
              </radialGradient>
              <linearGradient id="w-crema" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#E9DFCF" />
                <stop offset="0.4" stopColor="#FFFFFF" />
                <stop offset="1" stopColor="#EFE6D7" />
              </linearGradient>
              <filter id="w-tono-vainilla" colorInterpolationFilters="sRGB">
                <feComponentTransfer>
                  {['R', 'G', 'B'].map((c, k) => {
                    const F = `feFunc${c}`;
                    return <F key={c} type="table" tableValues={VAINILLA.map((h) => (parseInt(h.slice(1 + k * 2, 3 + k * 2), 16) / 255).toFixed(3)).join(' ')} />;
                  })}
                </feComponentTransfer>
              </filter>
              <filter id="w-sombra" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#5B3424" floodOpacity="0.3" />
              </filter>
            </defs>

            <ellipse cx="150" cy="393" rx="44" ry="6" fill="#16353D" opacity="0.14" />

            {/* Waffle doblado */}
            <g>
              <path d="M 150 22 C 226 22 262 80 258 150 C 254 214 214 262 150 262 C 86 262 46 214 42 150 C 38 80 74 22 150 22 Z" fill="url(#w-masa)" />
              <path d="M 150 22 C 226 22 262 80 258 150 C 254 214 214 262 150 262 C 86 262 46 214 42 150 C 38 80 74 22 150 22 Z" fill="url(#w-cuadros)" opacity="0.85" />
              <path d="M 150 22 C 226 22 262 80 258 150 C 254 214 214 262 150 262 C 86 262 46 214 42 150 C 38 80 74 22 150 22 Z" fill="none" stroke="#9C5A1A" strokeWidth="3" opacity="0.5" />
              {/* Cara interior, más clara, donde van los toppings */}
              <path d="M 150 40 C 200 40 226 90 226 148 C 226 206 196 248 150 248 C 104 248 74 206 74 148 C 74 90 100 40 150 40 Z" fill="#F2C77E" opacity="0.55" />
            </g>

            <g filter="url(#w-sombra)">
              <g className="capa-frutilla">
                {FRUTILLAS.map(([x, y, r], i) => (
                  <g key={i} className="pieza">
                    <Frutilla x={x} y={y} rot={r} />
                  </g>
                ))}
              </g>
              <g className="capa-platano">
                {PLATANOS.map(([x, y], i) => (
                  <g key={i} className="pieza">
                    <Platano x={x} y={y} />
                  </g>
                ))}
              </g>
              <g className="capa-crema">
                <path className="crema-trazo" d={CREMA} pathLength="1" strokeDasharray="1 1" stroke="url(#w-crema)" strokeWidth="40" strokeLinecap="round" fill="none" />
                <path className="crema-trazo" d={CREMA} pathLength="1" strokeDasharray="1 1" stroke="#fff" strokeWidth="9" strokeLinecap="round" fill="none" opacity="0.9" transform="translate(-6 -3)" />
              </g>
              <g className="capa-helado">
                <image href="/img/bola-gris.webp" x="86" y="78" width="128" height="117" filter="url(#w-tono-vainilla)" />
              </g>
            </g>
            <g className="capa-salsa-chocolate">
              <path className="salsa-trazo" d={SALSA} pathLength="1" strokeDasharray="1 1" stroke="#3B1E12" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path className="salsa-trazo" d={SALSA} pathLength="1" strokeDasharray="1 1" stroke="#9A6143" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.8" transform="translate(-1 -1.5)" />
            </g>
            <g className="capa-mostacillas">
              {MOSTACILLAS.map((m, i) => (
                <circle key={i} cx={m.x} cy={m.y} r="2.4" fill={m.c} />
              ))}
            </g>

            {/* Cono de papel */}
            <path d="M 84 214 L 216 214 L 178 386 Q 150 396 122 386 Z" fill="url(#w-papel)" />
            <path d="M 84 214 L 216 214 L 213 226 L 87 226 Z" fill="#9C7A4E" opacity="0.35" />
            <text x="150" y="300" textAnchor="middle" fontFamily="Young Serif, Georgia, serif" fontSize="19" fill="#2B4E57" opacity="0.9">
              DelaCrem
            </text>
            <path d="M 132 308 L 168 308" stroke="#5497AA" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="170" cy="308" rx="5" ry="3.2" fill="#5497AA" />
          </svg>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-turquesa-hondo">Fruta</p>
          <ul className="mt-2 grid grid-cols-2 gap-2">
            {frutas.map((f) => (
              <Opcion key={f.id} {...f} sel={elegidos.includes(f.id)} onClick={() => alternar(f.id)} icono={iconos[f.id]} />
            ))}
          </ul>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-turquesa-hondo">Crema o helado</p>
          <ul className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Crema o helado">
            {cremoso.map((c) => (
              <Opcion key={c.id} {...c} rol="radio" sel={base === c.id} onClick={() => setBase(base === c.id ? null : c.id)} icono={iconos[c.id]} />
            ))}
          </ul>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-turquesa-hondo">Para terminar</p>
          <ul className="mt-2 grid grid-cols-2 gap-2">
            {EXTRAS.map((e) => (
              <Opcion key={e.id} {...e} sel={elegidos.includes(e.id)} onClick={() => alternar(e.id)} icono={iconos[e.id]} />
            ))}
          </ul>
        </div>
      </div>

      <div className="md:mx-auto md:max-w-md">
        <BotonPedido
          etiqueta={nombres.length ? `Pedir waffle con ${nombres.length} ${nombres.length === 1 ? 'topping' : 'toppings'}` : 'Pedir waffle solo'}
          pedido={pedido}
          precio={precio == null ? 'Precio: consultar' : formatoPrecio(precio)}
        />
      </div>
    </div>
  );
}
