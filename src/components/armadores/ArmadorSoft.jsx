import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { armadores, formatoPrecio } from '../../data/carta.js';
import BotonPedido from './BotonPedido.jsx';

gsap.registerPlugin(useGSAP);
const { sabores, precio } = armadores.soft;
const INICIAL = sabores[0].id; // se ve primero el primero de la lista (Mixto), ver src/data/carta.js

// Helado soft: el cono a la izquierda y sus tres sabores al lado. Al elegir, el cono cambia (GSAP).
export default function ArmadorSoft() {
  const [sabor, setSabor] = useState(INICIAL);
  const escena = useRef(null);
  const anterior = useRef(sabor);
  const actual = sabores.find((s) => s.id === sabor);

  useGSAP(
    () => {
      const q = gsap.utils.selector(escena);
      const primera = anterior.current === sabor;
      anterior.current = sabor;
      const conos = q('.cono-soft');
      const entra = q(`[data-sabor="${sabor}"]`);
      const resto = conos.filter((el) => el.dataset.sabor !== sabor);
      const pedestal = q('.pedestal');

      // Corta cualquier cambio a medio camino: si se toca rápido, ningún cono queda visible por detrás.
      gsap.killTweensOf([...conos, ...pedestal, ...q('.destello')]);

      // Solo opacidad y desplazamiento (nada de escala ni "visibility: hidden"): así las tres fotos quedan
      // ya dibujadas y nítidas en la tarjeta gráfica, y el cambio no espera a decodificar ni se ve borroso.
      const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (primera) {
        gsap.set(resto, { opacity: 0, y: 0, force3D: true });
        gsap.set(entra, { opacity: 1, y: 0, force3D: true });
        gsap.set(pedestal, { backgroundColor: actual.fondo });
        return;
      }
      if (quieto) {
        gsap.to(resto, { opacity: 0, y: 0, duration: 0.2, overwrite: true });
        gsap.to(entra, { opacity: 1, y: 0, duration: 0.2, overwrite: true });
        gsap.to(pedestal, { backgroundColor: actual.fondo, duration: 0.2 });
        return;
      }

      // Fundido cruzado suave: el que sale baja un poco y se desvanece; el nuevo sube y se asienta.
      gsap.to(resto, { opacity: 0, y: 8, duration: 0.4, ease: 'power2.out', overwrite: true, force3D: true });
      // Si el nuevo ya estaba oculto, parte desde abajo; si estaba a medio salir, sigue desde donde quedó.
      if (gsap.getProperty(entra[0], 'opacity') < 0.05) gsap.set(entra, { y: 14 });
      gsap.to(entra, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', overwrite: true, force3D: true });
      gsap.to(pedestal, { backgroundColor: actual.fondo, duration: 0.5, ease: 'power2.out' });
      gsap.fromTo(q('.destello'), { scale: 0.5, autoAlpha: 0.6 }, { scale: 1.4, autoAlpha: 0, duration: 0.8, ease: 'power2.out' });
    },
    { scope: escena, dependencies: [sabor] },
  );

  return (
    <div className="rounded-[1.75rem] bg-nube p-4 ring-1 ring-petroleo/5 sm:p-6">
      <div className="grid grid-cols-[44%_minmax(0,1fr)] max-[374px]:grid-cols-[38%_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,300px)_minmax(0,380px)] sm:justify-center sm:gap-10">
        {/* Escena: el cono */}
        <div ref={escena} className="relative aspect-[5/9] w-full" aria-live="polite">
          <div className="pedestal absolute inset-x-[2%] bottom-[3%] top-[18%] rounded-[999px] bg-vainilla" />
          <div className="destello pointer-events-none absolute left-1/2 top-[22%] size-[70%] -translate-x-1/2 rounded-full bg-white/70 opacity-0 blur-xl" />
          {/* Sin filtro de sombra: un filtro encima de fotos que se mueven las redibuja en cada cuadro y las emborrona. */}
          {sabores.map((s) => (
            <img
              key={s.id}
              data-sabor={s.id}
              src={`/img/${s.foto}.webp`}
              alt={s.id === sabor ? `Helado soft de ${s.nombre.toLowerCase()}` : ''}
              aria-hidden={s.id !== sabor}
              width="720"
              height="1719"
              loading="eager"
              decoding="sync"
              className="cono-soft pointer-events-none absolute bottom-0 left-1/2 h-[97%] w-auto max-w-none -translate-x-1/2 will-change-[opacity,transform]"
              style={{ opacity: s.id === INICIAL ? 1 : 0 }}
            />
          ))}
        </div>

        {/* Sabores */}
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-turquesa-hondo">Elige tu sabor</p>
          <ul className="mt-2 grid auto-rows-fr gap-2" role="radiogroup" aria-label="Sabor del helado soft">
            {sabores.map((s) => {
              const sel = s.id === sabor;
              return (
                <li key={s.id} className="flex">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={sel}
                    onClick={() => setSabor(s.id)}
                    className={`relative flex min-h-16 w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left max-[374px]:gap-2 max-[374px]:px-2 transition-colors duration-200 ${sel ? 'text-white' : 'bg-white text-petroleo ring-1 ring-petroleo/10'}`}
                  >
                    {sel && (
                      <motion.span
                        layoutId="soft-elegido"
                        className="absolute inset-0 rounded-2xl bg-turquesa-hondo shadow-[0_10px_24px_-12px_rgba(47,110,128,0.9)]"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className="relative size-11 max-[374px]:size-9 shrink-0 overflow-hidden rounded-full ring-2 ring-white/70" style={{ background: s.fondo }}>
                      <img src={`/img/${s.foto}.webp`} alt="" width="360" height="877" loading="lazy" className="absolute left-1/2 top-[6%] h-[230%] w-auto max-w-none -translate-x-1/2" />
                    </span>
                    <span className="relative min-w-0 flex-1">
                      <span className="block font-titulo text-[1.05rem] leading-tight">{s.nombre}</span>
                      <span className={`block text-xs leading-snug ${sel ? 'text-white/85' : 'text-petroleo/70'}`}>
                        {s.detalle}{' '}
                        <span data-precio className="whitespace-nowrap">
                          {precio == null ? 'Precio a consultar' : <>{formatoPrecio(precio)}<span className="sr-only"> pesos</span></>}
                        </span>
                      </span>
                    </span>
                    {/* En la esquina, fuera de la fila: al elegir, el texto no pierde espacio ni se mueve. */}
                    {sel && (
                      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 24 }} className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-turquesa-hondo text-white ring-2 ring-white">
                        <Check size={14} strokeWidth={3.2} aria-hidden="true" />
                      </motion.span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="sm:mx-auto sm:max-w-md">
      <BotonPedido
        etiqueta={`Pedir soft de ${actual.nombre.toLowerCase()}`}
        pedido={`1 helado soft de ${actual.nombre.toLowerCase()}.`}
      />
      </div>
    </div>
  );
}
