import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { categorias, productos } from '../data/carta.js';
import TarjetaProducto from './TarjetaProducto.jsx';
import ArmadorSoft from './armadores/ArmadorSoft.jsx';
import ArmadorArtesanal from './armadores/ArmadorArtesanal.jsx';
import ArmadorWaffle from './armadores/ArmadorWaffle.jsx';
import { useReduceMovimiento } from '../hooks/useReduceMovimiento.js';

const ARMADORES = { soft: ArmadorSoft, artesanal: ArmadorArtesanal, waffles: ArmadorWaffle };

// Carta: barra fija de secciones (lleva directo a cada una), armadores (soft, artesanal, waffle) y productos fijos.
export default function Carta() {
  const [activa, setActiva] = useState(categorias[0].id);
  const reduce = useReduceMovimiento();
  const nav = useRef(null);
  const saltando = useRef(false);

  // Marca la sección que está en pantalla.
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entradas) => {
        if (saltando.current) return;
        const visible = entradas.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActiva(visible.target.id.replace('sec-', ''));
      },
      { rootMargin: '-35% 0px -60% 0px' },
    );
    categorias.forEach((c) => {
      const el = document.getElementById(`sec-${c.id}`);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  // Mantiene visible la pestaña activa dentro de la barra (solo desplaza la barra, nunca la página).
  useEffect(() => {
    const barra = nav.current;
    const boton = barra?.querySelector(`[data-cat="${activa}"]`);
    if (!barra || !boton) return;
    const izq = boton.offsetLeft - (barra.clientWidth - boton.clientWidth) / 2;
    barra.scrollTo({ left: Math.max(0, izq), behavior: reduce ? 'auto' : 'smooth' });
  }, [activa, reduce]);

  const ir = (id) => {
    setActiva(id);
    saltando.current = true;
    document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => (saltando.current = false), 1000);
  };

  return (
    <section id="carta" aria-labelledby="titulo-carta" className="relative z-10 -mt-7 rounded-t-[2rem] bg-white pb-24 pt-8 [overflow-anchor:none]">
      <header className="px-5 text-center">
        <p className="font-frase text-2xl text-caramelo-hondo">Elige tu antojo</p>
        <h2 id="titulo-carta" className="font-titulo text-[2.1rem] leading-tight text-petroleo md:text-5xl">
          Nuestra carta
        </h2>
      </header>

      {/* Navegación fija por secciones */}
      <nav aria-label="Secciones de la carta" className="sticky top-0 z-20 mt-5 border-b border-petroleo/8 bg-white/92 backdrop-blur-md">
        <ul ref={nav} className="flex gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] md:justify-center [&::-webkit-scrollbar]:hidden">
          {categorias.map((c) => {
            const sel = c.id === activa;
            return (
              <li key={c.id} className="shrink-0">
                <button
                  type="button"
                  data-cat={c.id}
                  aria-current={sel ? 'true' : undefined}
                  onClick={() => ir(c.id)}
                  className={`relative min-h-11 rounded-full px-4 text-[0.95rem] font-bold transition-colors duration-200 ${sel ? 'text-white' : 'bg-nube text-petroleo ring-1 ring-petroleo/10'}`}
                >
                  {sel && <motion.span layoutId="seccion-activa" className="absolute inset-0 rounded-full bg-turquesa-hondo" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <span className="relative">{c.corto}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {categorias.map((c) => {
          const Armador = ARMADORES[c.id];
          const lista = productos.filter((p) => p.categoria === c.id);
          return (
            <section key={c.id} id={`sec-${c.id}`} aria-labelledby={`t-${c.id}`} className="scroll-mt-16 pt-10">
              {/* el helado artesanal trae su propio título */}
              {c.id !== 'artesanal' && (
                <div className="mb-4 flex items-end justify-between gap-3 border-b-2 border-dashed border-turquesa/25 pb-3">
                  <div>
                    <p className="font-frase text-xl leading-none text-caramelo-hondo">{c.frase}</p>
                    <h2 id={`t-${c.id}`} className="font-titulo text-[1.75rem] leading-tight text-petroleo md:text-4xl">
                      {c.nombre}
                    </h2>
                  </div>
                  {!Armador && (
                    <span className="pb-1 text-sm text-petroleo/70">
                      {lista.length} {lista.length === 1 ? 'producto' : 'productos'}
                    </span>
                  )}
                </div>
              )}

              {Armador ? (
                <Armador />
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
                  {lista.map((p, i) => (
                    <TarjetaProducto key={p.id} producto={p} indice={i} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
