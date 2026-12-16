import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { sabores } from '../../data/carta.js';
import { puestos, tonosDe } from '../../data/helado.js';
import { aLaVista } from './aLaVista.js';

// Bolita en miniatura: el mismo render del helado, pintado con los tonos de cada sabor (no necesita foto).
let molde = null;
const listas = new Map();
const cargarMolde = () => (molde ??= new Promise((ok, mal) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = mal;
  i.src = '/img/iconos/bolita.webp';
}));
async function pintar(s) {
  if (listas.has(s.id)) return listas.get(s.id);
  const img = await cargarMolde();
  const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const tonos = tonosDe(s);
  const ultimo = tonos.length - 1;
  const tabla = Array.from({ length: 256 }, (_, v) => {
    const x = v / 255;
    let k = 0;
    while (k < ultimo - 1 && x > puestos[k + 1]) k++;
    const t = ultimo ? Math.min(1, Math.max(0, (x - puestos[k]) / (puestos[k + 1] - puestos[k]))) : 0;
    return [0, 1, 2].map((j) => Math.round(255 * (tonos[k][j] + ((tonos[k + 1] ?? tonos[k])[j] - tonos[k][j]) * t)));
  });
  for (let i = 0; i < d.data.length; i += 4) d.data.set(tabla[d.data[i]], i);
  g.putImageData(d, 0, 0);
  const url = c.toDataURL();
  listas.set(s.id, url);
  return url;
}
export function Bolita({ sabor, className = '' }) {
  const [src, setSrc] = useState(() => listas.get(sabor.id));
  useEffect(() => {
    let vivo = true;
    pintar(sabor).then((u) => vivo && setSrc(u)).catch(() => {});
    return () => { vivo = false; };
  }, [sabor]);
  return src ? <img src={src} alt="" className={`object-contain ${className}`} /> : <span className={className} />;
}

// Desplegable con el sabor de una porción. Se maneja con el dedo, el mouse o el teclado.
export default function SelectorSabor({ numero, valor, alElegir }) {
  const [abierto, setAbierto] = useState(false);
  const [marcado, setMarcado] = useState(0);
  const caja = useRef(null);
  const lista = useRef(null);
  const boton = useRef(null);
  const id = useId();
  const actual = sabores.find((s) => s.id === valor);

  const abrir = () => {
    setMarcado(Math.max(0, sabores.findIndex((s) => s.id === valor)));
    setAbierto(true);
  };
  const elegir = (s) => {
    alElegir(s.id);
    setAbierto(false);
    boton.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => !caja.current?.contains(e.target) && setAbierto(false);
    document.addEventListener('pointerdown', fuera);
    // la casilla y su lista completas quedan a la vista, sin meterse debajo del helado
    const c = caja.current;
    if (lista.current) aLaVista(c, c.offsetHeight + 6 + lista.current.parentElement.offsetHeight);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto]);

  // la opción marcada siempre a la vista dentro de la lista
  useEffect(() => {
    const l = lista.current;
    const o = abierto && l?.children[marcado];
    if (!o) return;
    if (o.offsetTop < l.scrollTop) l.scrollTop = o.offsetTop - 6;
    else if (o.offsetTop + o.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = o.offsetTop + o.offsetHeight - l.clientHeight + 6;
  }, [abierto, marcado]);

  const tecla = (e) => {
    if (!abierto) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); abrir(); }
      return;
    }
    const n = sabores.length;
    const ir = { ArrowDown: (marcado + 1) % n, ArrowUp: (marcado - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (ir !== undefined) { e.preventDefault(); setMarcado(ir); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(sabores[marcado]); }
    else if (e.key === 'Escape') { e.preventDefault(); setAbierto(false); }
    else if (e.key === 'Tab') setAbierto(false);
    else if (e.key.length === 1) {
      const i = sabores.findIndex((s) => s.nombre.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setMarcado(i);
    }
  };

  return (
    <div ref={caja} className={`relative ${abierto ? 'z-[12]' : ''}`}>
      <button
        ref={boton}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={`${id}-lista`}
        aria-activedescendant={abierto ? `${id}-${marcado}` : undefined}
        aria-label={`Porción ${numero}: ${actual.nombre}`}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        onKeyDown={tecla}
        className={`flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-full bg-white py-1.5 pl-3 pr-4 text-left text-petroleo shadow-[0_3px_8px_-4px_rgba(22,53,61,0.35)] ring-1 transition-shadow lg:min-h-14 ${abierto ? 'ring-2 ring-copa-hondo' : 'ring-petroleo/20 hover:ring-petroleo/40'}`}
      >
        <Bolita sabor={actual} className="h-9 w-11 shrink-0 lg:h-10 lg:w-12" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs leading-tight text-petroleo/75">Porción {numero}</span>
          <span className="sabor block text-base font-semibold leading-tight">{actual.nombre}</span>
        </span>
        <ChevronDown size={20} aria-hidden="true" className={`shrink-0 transition-transform duration-200 ${abierto ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {abierto && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="absolute inset-x-0 top-full mt-1.5 overflow-hidden rounded-3xl bg-white shadow-[0_18px_40px_-12px_rgba(22,53,61,0.45)] ring-1 ring-petroleo/10"
          >
            <ul ref={lista} id={`${id}-lista`} role="listbox" aria-label={`Sabor de la porción ${numero}`} className="relative max-h-[min(15.5rem,calc(62svh-9.75rem))] min-h-24 overflow-y-auto md:max-h-[15.5rem] overscroll-contain p-1.5">
              {sabores.map((s, i) => (
                <li
                  key={s.id}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={s.id === valor}
                  onClick={() => elegir(s)}
                  onPointerMove={() => setMarcado(i)}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-2.5 text-base text-petroleo ${i === marcado ? 'bg-turquesa-suave' : ''} ${s.id === valor ? 'font-bold' : 'font-medium'}`}
                >
                  <Bolita sabor={s} className="h-8 w-10 shrink-0" />
                  <span className="min-w-0 flex-1">{s.nombre}</span>
                  {s.id === valor && <Check size={18} strokeWidth={3} aria-hidden="true" className="shrink-0 text-copa-hondo" />}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
