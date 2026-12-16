import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import Logo from './Logo.jsx';
import { Copa } from './copa.js';
import { useReduceMovimiento } from '../hooks/useReduceMovimiento.js';

const aparecer = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] },
});

// Frutas y frutos secos desenfocados alrededor de la copa.
// x, z: posición en radios de copa · prof: cuánto se mueve con el scroll · t: tamaño (100 = un radio)
const DECOS = [
  { img: 'almendra', x: -1.3, z: 2.62, prof: 0.5, t: 38, giro: 10, seg: 7 },
  { img: 'frambuesa', x: -0.84, z: 2.82, prof: 0.25, t: 17, giro: 40, seg: 9 },
  { img: 'frambuesa', x: -1.4, z: 1.78, prof: 0.4, t: 33, giro: 0, seg: 8 },
  { img: 'almendra', x: 1.14, z: 2.8, prof: 0.45, t: 34, giro: -75, seg: 8.5 },
  { img: 'frambuesa', x: 1.42, z: 2.2, prof: 0.75, t: 37, giro: 60, seg: 7.5 },
  { img: 'almendra', x: 1.36, z: 1.5, prof: 0.4, t: 36, giro: -80, seg: 9.5 },
  { img: 'pistacho', x: -1.5, z: 1.2, prof: 0.3, t: 17, giro: 25, seg: 8 },
  // sobre la mesa
  { img: 'frutilla', x: -1.4, z: 0.5, prof: 0, t: 74, giro: -8, mesa: true },
  { img: 'pistacho', x: -1.08, z: 0.06, prof: 0, t: 28, giro: -20, mesa: true },
  { img: 'almendra', x: 0.8, z: 0.46, prof: 0, t: 34, giro: -22, mesa: true },
  { img: 'pistacho', x: 1.5, z: 0.5, prof: 0, t: 26, giro: -40, mesa: true },
];

export default function Presentacion() {
  const seccion = useRef(null);
  const escenario = useRef(null);
  const fondo = useRef(null);
  const lienzo = useRef(null);
  const arriba = useRef(null);
  const aviso = useRef(null);
  const reduce = useReduceMovimiento();

  useEffect(() => {
    const copa = new Copa({
      seccion: seccion.current, escenario: escenario.current, fondo: fondo.current, lienzo: lienzo.current,
      arriba: arriba.current, boton: aviso.current, quieto: reduce,
    });
    return () => copa.destruir();
  }, [reduce]);

  return (
    // Al deslizar se arma la copa (helado, frutas y salsa); cuando está lista, el siguiente deslizamiento muestra la carta.
    <section ref={seccion} aria-label="Presentación" className="relative bg-copa pb-7 text-crema">
      <div ref={escenario} className="copa-escenario relative isolate h-lvh overflow-hidden">
        <canvas ref={fondo} aria-hidden="true" className="absolute inset-0 size-full" />
        <canvas ref={lienzo} role="img" aria-label="Copa de vidrio con helado de chocolate, vainilla y pistacho, frutas y salsa de caramelo" className="copa-lienzo absolute left-0 top-0 max-w-none opacity-0" />
        <div aria-hidden="true" className="copa-sombra absolute inset-0" />
        <svg aria-hidden="true" viewBox="0 0 600 160" preserveAspectRatio="none" className="absolute bottom-0 left-0 hidden h-[17%] w-[46%] text-[#60A9A7] ancho:block">
          <path d="M0 28 C90 8 170 62 270 92 C380 125 480 112 600 160 L0 160 Z" fill="currentColor" opacity="0.28" />
          <path d="M0 78 C110 62 190 108 300 126 C390 141 450 142 510 160 L0 160 Z" fill="currentColor" opacity="0.4" />
        </svg>

        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {DECOS.map((d, i) => (
            <div key={i} data-deco={`${d.x},${d.z},${d.prof}`} className="absolute left-0 top-0 will-change-transform">
              {d.mesa && <span className="copa-apoyo" style={{ width: d.t * 1.1, height: d.t * 0.3, left: d.t * -0.5, top: d.t * 0.12 }} />}
              <img
                src={`/img/copa/deco-${d.img}.webp`} alt="" width={d.t} height={d.t} decoding="async"
                className={`max-w-none ${d.mesa ? '' : 'copa-flota'}`}
                style={{ width: d.t, height: d.t, marginLeft: -d.t / 2, marginTop: -d.t / 2, rotate: `${d.giro}deg`, animationDuration: d.seg && `${d.seg}s`, animationDelay: `${-i * 1.3}s` }}
              />
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="copa-grano absolute inset-0" />

        {/* Textos y aviso: arriba y abajo en el celular, a la izquierda en pantallas anchas */}
        <div className="absolute inset-x-0 top-0 flex h-svh flex-col items-center justify-between px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[max(1.75rem,env(safe-area-inset-top))] text-center ancho:right-auto ancho:w-(--columna,50%) ancho:justify-center ancho:gap-[4.5svh] ancho:py-0 ancho:pl-[4%] ancho:pr-0">
          <div ref={arriba} className="copa-textos w-full">
            <motion.p {...aparecer(0.05)} className="copa-rubro font-semibold uppercase">
              Gelatería · Cafetería ·<br />Delicias artesanales
            </motion.p>
            <motion.h1 {...aparecer(0.15)} className="copa-logo leading-none">
              <Logo cuchara="crema" />
            </motion.h1>
            <motion.p {...aparecer(0.3)} className="copa-frase font-frase font-bold text-caramelo-claro">
              El antojo perfecto en<br />cada cucharada
              <svg aria-hidden="true" viewBox="0 0 200 14" className="mx-auto mt-[0.1em] block w-[6.2em]">
                <path d="M3 9 C50 2 130 1 197 5 C150 5 95 7 62 12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </motion.p>
          </div>

          <div ref={aviso}>
            <motion.p {...aparecer(0.6)} className="copa-aviso flex flex-col items-center font-semibold text-crema">
              Desliza para ver la carta
              <motion.span
                aria-hidden="true"
                className="text-caramelo-claro"
                animate={reduce ? undefined : { y: [0, 6, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              >
                <ChevronDown className="size-[1.7em]" strokeWidth={2.4} />
              </motion.span>
            </motion.p>
          </div>
        </div>
      </div>
    </section>
  );
}
