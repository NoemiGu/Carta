import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronDown, Pause, Play } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Logo from './Logo.jsx';
import HeroHelado from './HeroHelado.jsx';
import { useReduceMovimiento } from '../hooks/useReduceMovimiento.js';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const aparecer = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] },
});

export default function Presentacion() {
  const scope = useRef(null);
  const reduce = useReduceMovimiento();
  const [pausaUsuario, setPausaUsuario] = useState(false);
  const [visible, setVisible] = useState(true);
  const pausado = pausaUsuario || !visible;

  // Scroll: parallax por profundidad (GSAP en contenedores; Motion solo anima los textos de adentro)
  // y pausa de las animaciones cuando la presentación sale de la pantalla.
  useGSAP(
    () => {
      const st = ScrollTrigger.create({
        trigger: scope.current,
        start: 'top top',
        end: 'bottom top',
        onToggle: (self) => setVisible(self.isActive),
      });
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const scrub = { trigger: scope.current, start: 'top top', end: 'bottom top', scrub: true };
        gsap.to('.escena-wrap', { yPercent: -8, scale: 0.96, ease: 'none', scrollTrigger: scrub });
        gsap.to('.textos-wrap', { yPercent: -30, opacity: 0, ease: 'none', scrollTrigger: scrub });
      });
      return () => st.kill();
    },
    { scope },
  );

  const irALaCarta = () => {
    document.getElementById('carta')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <section
      ref={scope}
      aria-label="Presentación"
      className="relative isolate flex h-svh min-h-[600px] flex-col overflow-hidden bg-[linear-gradient(100deg,#36696B_0%,#3F7779_50%,#4A8A8B_100%)] text-crema md:grid md:grid-cols-2"
    >
      {/* Textos */}
      <div className="textos-wrap relative z-20 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] text-center md:flex md:flex-col md:justify-center md:pl-12 md:pr-4 md:pt-0 md:text-left lg:pl-20">
        <motion.p {...aparecer(0.05)} className="mx-auto max-w-[19rem] text-balance text-xs font-bold uppercase leading-relaxed tracking-[0.16em] text-crema/90 md:mx-0 md:max-w-none">
          Gelatería · Cafetería · Delicias artesanales
        </motion.p>
        <motion.h1 {...aparecer(0.15)} className="mt-1 text-[clamp(2.4rem,11vw,3rem)] leading-none text-crema drop-shadow-[0_2px_10px_rgba(10,40,42,0.35)] md:mt-3 md:text-7xl lg:text-8xl">
          <Logo cuchara="claro" />
        </motion.h1>
        <motion.p {...aparecer(0.3)} className="mt-1 text-balance font-frase text-[clamp(1.35rem,6vw,1.6rem)] font-bold leading-tight text-caramelo-claro md:mt-3 md:text-4xl">
          El antojo perfecto en cada cucharada
        </motion.p>
        <motion.p {...aparecer(0.45)} className="mt-5 hidden max-w-md text-lg leading-relaxed text-crema/90 md:block">
          Helados artesanales y soft, waffles, copas, tortas del día y cafetería.
        </motion.p>
      </div>

      {/* Helado: la salsa de caramelo cae sobre él */}
      <div className="escena-wrap relative z-10 min-h-0 flex-1 md:h-svh">
        <HeroHelado pausado={pausado} />
      </div>

      {/* Barra inferior: desliza para ver la carta + pausar movimiento */}
      <div className="absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-3 px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] md:px-12 lg:px-20">
        <motion.button
          {...aparecer(0.9)}
          type="button"
          onClick={irALaCarta}
          className="flex min-h-11 items-center gap-2 rounded-full bg-laguna-hondo/85 py-2 pl-4 pr-2 text-sm font-semibold text-crema shadow-lg backdrop-blur-md"
        >
          Desliza para ver la carta
          <motion.span
            className="grid size-7 place-items-center rounded-full bg-caramelo-claro text-petroleo"
            animate={reduce ? undefined : { y: [0, 4, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <ChevronDown size={18} strokeWidth={2.6} aria-hidden="true" />
          </motion.span>
        </motion.button>

        {!reduce && (
          <motion.button
            {...aparecer(1)}
            type="button"
            onClick={() => setPausaUsuario((p) => !p)}
            aria-pressed={pausaUsuario}
            aria-label={pausaUsuario ? 'Reanudar animación' : 'Pausar animación'}
            className="grid size-11 place-items-center rounded-full bg-laguna-hondo/85 text-crema shadow-lg backdrop-blur-md"
          >
            {pausaUsuario ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
          </motion.button>
        )}
      </div>
    </section>
  );
}
