import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronLeft, ChevronRight, MessageCircle } from 'lucide-react';
import { armadores, formatoPrecio } from '../../data/carta.js';
import { pedirPorWhatsApp } from '../../config.js';
import { useReduceMovimiento } from '../../hooks/useReduceMovimiento.js';
import { MesaCafes } from './mesaCafes.js';

const { cafes, inicial } = armadores.cafe;
const N = cafes.length;
const INICIAL = cafes.findIndex((c) => c.id === inicial);

// Cafés: una mesa giratoria (renders de Blender) trae al frente la taza elegida, con su nombre, descripción y precio.
export default function ArmadorCafe() {
  const [i, setI] = useState(INICIAL);
  const reduce = useReduceMovimiento();
  const lienzo = useRef(null);
  const mesa = useRef(null);
  const fila = useRef(null);
  const ultimo = useRef(INICIAL);
  const cafe = cafes[i];

  useEffect(() => {
    const m = new MesaCafes({ lienzo: lienzo.current, cuantos: N, inicial: ultimo.current, quieto: reduce, alCambiar: setI });
    mesa.current = m;
    return () => m.destruir();
  }, [reduce]);

  // El café elegido queda siempre a la vista en la fila (solo se mueve la fila, no la página).
  useEffect(() => {
    ultimo.current = i;
    const f = fila.current; const b = f.children[i];
    f.scrollTo({ left: b.offsetLeft - (f.clientWidth - b.clientWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  }, [i, reduce]);

  const elegir = (k) => { setI(k); mesa.current?.elegir(k); };
  const mover = (d) => elegir((i + d + N) % N);
  const teclas = (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault(); mover(d); fila.current.children[(i + d + N) % N].querySelector('button').focus({ preventScroll: true });
  };
  const flecha = 'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-petroleo shadow-[0_4px_14px_-6px_rgba(22,53,61,0.5)] ring-1 ring-caramelo/35 transition-colors hover:bg-caramelo-suave md:hidden';

  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-white pb-6 pt-7 shadow-[0_24px_60px_-30px_rgba(22,53,61,0.45)] ring-1 ring-petroleo/8 md:py-9 lg:min-h-[39rem]">
      {/* Título: el mismo orden de las demás secciones (frase, nombre y una línea breve) */}
      <header className="relative z-10 px-5 text-center lg:w-[58%] lg:px-9 lg:text-left">
        <p className="font-frase text-[1.7rem] font-bold leading-none text-copa-hondo md:text-4xl">Para tu pausa</p>
        <h2 id="t-cafes" className="font-titulo text-[1.9rem] leading-tight text-petroleo md:text-[2.9rem]">Cafés</h2>
        <p className="text-balance text-base text-petroleo/75 md:text-lg">Elige el tuyo y míralo llegar a la mesa.</p>
      </header>

      {/* Selección */}
      <div className="relative z-10 mt-4 flex items-center gap-1.5 px-2.5 md:mt-6 md:px-6 lg:mt-7 lg:w-[62%] lg:px-9">
        <button type="button" aria-label="Café anterior" onClick={() => mover(-1)} className={flecha}><ChevronLeft size={22} aria-hidden="true" /></button>
        <ul ref={fila} role="radiogroup" aria-label="Elige tu café" onKeyDown={teclas} className="relative flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto px-1 py-2.5 [scrollbar-width:none] md:grid md:grid-cols-5 md:gap-2 md:overflow-visible md:px-0 lg:gap-3 [&::-webkit-scrollbar]:hidden">
          {cafes.map((c, k) => {
            const sel = k === i;
            return (
              <li key={c.id} className="w-[calc((100%-1rem)/3)] shrink-0 snap-center md:w-auto">
                <button
                  type="button"
                  role="radio"
                  aria-checked={sel}
                  tabIndex={sel ? 0 : -1}
                  onClick={() => elegir(k)}
                  className={`relative flex w-full cursor-pointer flex-col items-center rounded-2xl px-1 pb-2.5 pt-2 transition-colors duration-200 md:pb-3.5 md:pt-3 ${sel ? 'text-white' : 'bg-crema text-petroleo ring-1 ring-petroleo/10 hover:ring-petroleo/30'}`}
                >
                  {sel && <motion.span layoutId="cafe-elegido" className="absolute inset-0 rounded-2xl bg-copa-hondo shadow-[0_12px_24px_-12px_rgba(10,95,92,0.9)]" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                  <img src={`/img/cafes/icono-${c.id}.webp`} alt="" width="240" height="240" loading="lazy" decoding="async" className="relative aspect-square w-full max-w-[6.5rem]" />
                  <span className="relative mt-1 font-titulo text-[0.82rem] leading-tight lg:text-[0.95rem]">{c.corto}</span>
                  {sel && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 24 }} className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-copa-hondo text-white ring-2 ring-white md:size-7">
                      <Check size={14} strokeWidth={3.2} aria-hidden="true" />
                    </motion.span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" aria-label="Café siguiente" onClick={() => mover(1)} className={flecha}><ChevronRight size={22} aria-hidden="true" /></button>
      </div>

      {/* La mesa */}
      <div className="cafe-escena relative mx-4 mt-2.5 aspect-[10/9] overflow-hidden rounded-[1.6rem] bg-nube md:mx-auto md:mt-4 md:w-[34rem] lg:absolute lg:inset-y-0 lg:right-0 lg:m-0 lg:aspect-auto lg:w-[54%] lg:rounded-none lg:bg-transparent">
        <canvas ref={lienzo} width="1040" height="1040" role="img" aria-label={cafe.nombre} className="absolute inset-0 size-full cursor-grab touch-pan-y select-none object-cover opacity-0 transition-opacity duration-500 active:cursor-grabbing" />
      </div>

      {/* Nombre, descripción y precio del café elegido */}
      <div className="relative z-10 mt-4 px-5 text-center md:mt-6 lg:w-[46%] lg:px-9 lg:text-left">
        <div className="grid" aria-live="polite">
          {/* todas las descripciones ocupan el mismo lugar: el botón no salta al cambiar */}
          {cafes.map((c) => (
            <p key={c.id} aria-hidden="true" className="invisible col-start-1 row-start-1 pt-9 text-[0.98rem] leading-snug md:pt-12 md:text-lg md:leading-snug">{c.descripcion} {c.precio == null ? 'Precio a consultar' : formatoPrecio(c.precio)}</p>
          ))}
          <AnimatePresence initial={false}>
            <motion.div
              key={cafe.id}
              initial={{ opacity: 0, y: reduce ? 0 : 10 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.4, delay: 0.14, ease: [0.22, 1, 0.36, 1] } }}
              exit={{ opacity: 0, transition: { duration: 0.14 } }}
              className="col-start-1 row-start-1"
            >
              <h3 className="font-titulo text-[1.5rem] leading-tight text-petroleo md:text-[2rem]">{cafe.nombre}</h3>
              <p className="mt-1 text-[0.98rem] leading-snug text-petroleo-2 md:text-lg md:leading-snug">
                {cafe.descripcion}{' '}
                <span data-precio className="whitespace-nowrap text-[0.9rem] text-petroleo/75 md:text-base">
                  {cafe.precio == null ? 'Precio a consultar' : <>{formatoPrecio(cafe.precio)}<span className="sr-only"> pesos</span></>}
                </span>
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => pedirPorWhatsApp(`1 ${cafe.nombre.toLowerCase()}.`)}
          className="mt-4 flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-copa-hondo px-6 text-lg font-bold text-white shadow-[0_14px_28px_-14px_rgba(10,95,92,0.9)] transition-colors hover:bg-[#084E4B] md:mt-5 md:w-auto"
        >
          <MessageCircle size={22} aria-hidden="true" className="shrink-0" />
          Pedir {cafe.nombre.toLowerCase()}
        </motion.button>
        <p className="mt-2 text-sm text-petroleo/75">Se abre WhatsApp con tu pedido escrito.</p>
      </div>
    </div>
  );
}
