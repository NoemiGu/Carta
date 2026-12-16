import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { armadores, sabores } from '../../data/carta.js';
import { EscenaHelado3D } from './helado3d.js';

const { salsas, toppings } = armadores.artesanal;
const mezcla = (rgb, otro, t) => `rgb(${rgb.map((v, i) => Math.round(v + (otro[i] - v) * t)).join(',')})`;

// Fondo con luz desde arriba a la izquierda (como el video); su color se acerca al sabor de arriba.
function colores(rgb) {
  return {
    '--luz': mezcla(rgb, [255, 255, 255], 0.88),
    '--fondo': mezcla(rgb, [226, 238, 241], 0.74),
    '--sombra': mezcla(rgb, [150, 176, 186], 0.62),
  };
}

// Escena del helado artesanal: WebGL con los renders de Blender (helado3d.js). Si el equipo no tiene WebGL2,
// se usa la versión anterior con fotos (escenaHelado.js). GSAP mueve todo lo de adentro y el color del fondo.
export default function EscenaHelado({ cantidad, elegidos, salsa, extras, etiqueta }) {
  const caja = useRef(null);
  const lienzo = useRef(null);
  const motor = useRef(null);
  const intro = useRef(false);
  const [lista, setLista] = useState(false);
  const estado = { cantidad, elegidos, salsa, extras, salsas };
  const estadoRef = useRef(estado);
  estadoRef.current = estado;

  useEffect(() => {
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const opciones = {
      reducido,
      alCambiarFondo: (rgb, animar) => (animar ? gsap.to(caja.current, { ...colores(rgb), duration: 0.9, ease: 'power1.inOut' }) : gsap.set(caja.current, colores(rgb))),
    };
    let m = null;
    let propio = null; // canvas puesto a mano si hubo que cambiar de motor
    const crear = async () => {
      const original = lienzo.current;
      try {
        m = new EscenaHelado3D(original, opciones);
        await m.preparar(sabores, salsas, toppings);
      } catch (e) {
        if (!vivo) return;
        console.warn('Helado 3D no disponible, uso las fotos:', e.message);
        m?.destruir();
        // un canvas que ya dio WebGL no puede dibujar en 2D: se tapa con uno limpio
        propio = original.cloneNode();
        propio.classList.add('absolute', 'inset-0');
        original.after(propio);
        const { EscenaHelado: Fotos } = await import('./escenaHelado.js');
        m = new Fotos(propio, opciones);
        await m.preparar(sabores, salsas, toppings);
      }
    };
    let vivo = true;
    let visible = false;
    const obs = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (!motor.current) return;
        if (visible) motor.current.encender();
        else motor.current.apagar();
        // Entrada: la primera vez que se ve, las bolas caen una a una
        if (e.intersectionRatio >= 0.45 && !intro.current) {
          intro.current = true;
          motor.current.entrada();
        }
      },
      { threshold: [0, 0.45] },
    );
    const ro = new ResizeObserver(() => motor.current?.redimensionar());
    crear().then(() => {
      if (!vivo) return;
      motor.current = m;
      m.actualizar(estadoRef.current, { animar: false });
      if (reducido) intro.current = true;
      obs.observe(caja.current);
      ro.observe(lienzo.current);
      setLista(true);
    });
    return () => {
      vivo = false;
      obs.disconnect();
      ro.disconnect();
      m?.destruir();
      propio?.remove();
      motor.current = null;
    };
  }, []);

  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    // Un cambio antes de la entrada la reemplaza: se anima solo lo que cambió.
    intro.current = true;
    m.actualizar(estadoRef.current);
  }, [cantidad, elegidos, salsa, extras]);

  return (
    <div
      ref={caja}
      className="escena-helado relative mx-auto w-full overflow-hidden rounded-[1.5rem]"
      style={{ background: 'radial-gradient(130% 95% at 30% 16%, var(--luz, #fff) 0%, var(--fondo, #E2EEF1) 58%, var(--sombra, #A9C1C9) 100%)' }}
    >
      <canvas ref={lienzo} className="block aspect-[10/16] w-full md:aspect-[10/13]" role="img" aria-label={etiqueta} />
      {!lista && <div className="skeleton absolute inset-0" aria-hidden="true" />}
    </div>
  );
}
