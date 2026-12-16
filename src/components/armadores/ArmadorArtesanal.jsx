import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, ChevronDown, MessageCircle } from 'lucide-react';
import { armadores, sabores, formatoPrecio, enLista } from '../../data/carta.js';
import { pedirPorWhatsApp } from '../../config.js';
import EscenaHelado from './EscenaHelado.jsx';
import SelectorSabor from './SelectorSabor.jsx';
import { aLaVista } from './aLaVista.js';

const { tamanos, salsas, toppings } = armadores.artesanal;
const sabor = (id) => sabores.find((s) => s.id === id);
const porciones = (n) => `${n} ${n === 1 ? 'porción' : 'porciones'}`;
const panel = 'rounded-[1.75rem] bg-white shadow-[0_10px_30px_-18px_rgba(22,53,61,0.5)] ring-1 ring-petroleo/8';

// Salsa sola, sin helado detrás: un solo render que toma el color de cada salsa.
function IconoSalsa({ extra }) {
  const forma = 'url(/img/iconos/salsa-forma.webp) center / contain no-repeat';
  return (
    <span className="relative block size-[84%]">
      <span className="absolute inset-0" style={{ background: extra.color, mask: forma, WebkitMask: forma }} />
      <img src="/img/iconos/salsa-luz.webp" alt="" width="176" height="176" loading="lazy" decoding="async" className="absolute inset-0 size-full" />
    </span>
  );
}
// Montoncito del topping (blender/iconos.py). Uno nuevo sin ícono muestra los colores de sus piezas.
function IconoTopping({ extra }) {
  if (extra.icono) return <img src={`/img/iconos/${extra.id}.webp`} alt="" width="176" height="176" loading="lazy" decoding="async" className="size-full" />;
  const c = extra.piezas.flatMap((p) => p.tinte ?? []).slice(0, 5);
  return <span className="size-3/5 rounded-full" style={{ background: `conic-gradient(${(c.length > 1 ? c : ['#C9A377', '#E6C283']).join(', ')})` }} />;
}

function Opciones({ lista, elegido, alternar, Icono }) {
  return (
    <ul className="grid grid-cols-3 gap-2">
      {lista.map((x) => {
        const sel = elegido(x.id);
        return (
          <li key={x.id}>
            <button type="button" aria-pressed={sel} onClick={() => alternar(x.id)} className="group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-2xl pb-1">
              <span className={`relative grid aspect-square w-full max-w-[4.75rem] place-items-center rounded-full bg-white shadow-[0_4px_12px_-5px_rgba(22,53,61,0.4)] transition-shadow ${sel ? 'ring-[2.5px] ring-copa-hondo' : 'ring-1 ring-petroleo/10 group-hover:ring-petroleo/30'}`}>
                <Icono extra={x} />
                {sel && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 24 }} className="absolute -right-1 -top-1 grid size-6 place-items-center rounded-full bg-copa-hondo text-white ring-2 ring-white">
                    <Check size={13} strokeWidth={3.5} aria-hidden="true" />
                  </motion.span>
                )}
              </span>
              <span className="text-balance text-center text-sm font-semibold leading-tight text-petroleo">{x.nombre}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// Salsas y toppings: siempre a la vista en pantallas grandes; en el celular, una casilla que se despliega.
function Extras({ titulo, id, vacio, elegidos, Icono, ...opciones }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);
  const contenido = useRef(null);
  const alternarCasilla = () => {
    // se sabe desde antes cuánto va a medir abierta: la página se acomoda mientras se despliega
    if (!abierto) requestAnimationFrame(() => aLaVista(caja.current, caja.current.firstElementChild.nextElementSibling.offsetHeight + contenido.current.offsetHeight));
    setAbierto(!abierto);
  };
  return (
    <section ref={caja} aria-label={titulo} className={`${panel} md:p-5 lg:p-6`}>
      <h3 className="hidden font-titulo text-xl text-petroleo md:mb-3 md:block">{titulo}</h3>
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={id}
        aria-label={`${titulo}: ${elegidos.length ? enLista(elegidos.map((x) => x.nombre)) : vacio}`}
        onClick={alternarCasilla}
        className="flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-[1.75rem] py-2 pl-3.5 pr-4 text-left text-petroleo md:hidden"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white ring-1 ring-petroleo/10"><Icono extra={elegidos[0] ?? opciones.lista[0]} /></span>
        <span className="font-titulo text-lg">{titulo}</span>
        <span className="min-w-0 flex-1 truncate text-sm text-petroleo/75">{elegidos.length ? elegidos.map((x) => x.nombre).join(', ') : vacio}</span>
        <ChevronDown size={20} aria-hidden="true" className={`shrink-0 transition-transform duration-200 ${abierto ? 'rotate-180' : ''}`} />
      </button>
      <div id={id} className={`${abierto ? 'grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0'} grid transition-all duration-300 ease-out md:visible md:block md:opacity-100`}>
        <div className="overflow-hidden px-4 md:overflow-visible md:p-0">
          <div ref={contenido} className="pb-4 pt-2 md:p-0">
            <Opciones Icono={Icono} {...opciones} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Olas() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem]">
      <svg viewBox="0 0 560 74" preserveAspectRatio="none" className="absolute right-0 top-0 h-9 w-[64%] md:h-[4.6rem] md:w-[52%]">
        <path d="M0 0 H560 V30 C500 52 430 74 350 70 C230 64 130 18 0 0 Z" fill="#6DB4B0" />
        <path d="M0 0 H520 C450 18 400 50 290 50 C180 48 100 14 0 0 Z" fill="#1F7F7B" />
      </svg>
      <svg viewBox="0 0 230 80" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-10 w-[40%] md:h-20 md:w-[21%]">
        <path d="M0 0 C70 22 110 70 230 80 H0 Z" fill="#1F7F7B" />
        <path d="M0 44 C60 40 110 64 160 80 H0 Z" fill="#6DB4B0" />
      </svg>
      <svg viewBox="0 0 100 46" preserveAspectRatio="none" className="absolute bottom-0 right-0 h-6 w-[22%] md:h-11 md:w-[9%]">
        <path d="M0 46 C50 40 70 16 100 0 V46 Z" fill="#3D9A95" />
      </svg>
    </div>
  );
}

// Helado artesanal: el cono al centro (EscenaHelado: renders de Blender en WebGL + GSAP); a la izquierda la cantidad y el
// sabor de cada porción, a la derecha la salsa y los toppings. Todo lo que se elige aparece en el cono.
export default function ArmadorArtesanal() {
  const [cantidad, setCantidad] = useState(2);
  const [elegidos, setElegidos] = useState(['pistacho', 'frutilla', 'manjar-nuez']);
  const [salsa, setSalsa] = useState(null);
  const [extras, setExtras] = useState([]);

  const precio = tamanos.find((t) => t.bolas === cantidad).precio;
  const elegirSabor = (n, id) => setElegidos((xs) => xs.map((x, i) => (i === n ? id : x)));
  const alternarExtra = (id) => setExtras((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));

  const nombres = elegidos.slice(0, cantidad).map((id) => sabor(id).nombre.toLowerCase());
  const salsaSel = salsas.find((s) => s.id === salsa);
  const extrasSel = toppings.filter((t) => extras.includes(t.id));
  const conTodo = [salsaSel && `salsa de ${salsaSel.nombre.toLowerCase()}`, ...extrasSel.map((t) => t.nombre.toLowerCase())].filter(Boolean);
  const pedido = `1 helado artesanal de ${porciones(cantidad)} (${enLista(nombres)})${conTodo.length ? `, con ${enLista(conTodo)}` : ''}.`;

  return (
    <div className="relative rounded-[2rem] bg-white px-3.5 pb-12 pt-9 shadow-[0_24px_60px_-30px_rgba(22,53,61,0.45)] ring-1 ring-petroleo/8 sm:px-6 md:pb-16 lg:px-9 lg:pt-8">
      <Olas />
      <header className="relative text-center md:text-left">
        <p className="font-frase text-[1.7rem] font-bold leading-none text-copa-hondo md:text-4xl">Crea tu</p>
        <h2 id="t-artesanal" className="relative inline-block font-titulo text-[1.9rem] leading-tight text-petroleo md:text-[2.9rem]">
          Helado artesanal
          <svg aria-hidden="true" viewBox="0 0 40 40" className="absolute -right-7 -top-3 size-7 text-[#1F7F7B] md:-right-11 md:-top-4 md:size-11">
            <path d="M6 22 C5 14 8 7 13 4 C15 10 12 17 6 22 Z M15 27 C18 19 25 14 32 14 C30 21 23 26 15 27 Z M18 35 C24 30 31 29 37 32 C32 37 25 38 18 35 Z" fill="currentColor" />
          </svg>
        </h2>
        <p className="text-balance text-base text-petroleo/75 md:text-lg">Personaliza tu helado y disfrútalo a tu gusto.</p>
      </header>

      <div className="relative mt-4 flex flex-col gap-3 md:mt-6 md:grid md:grid-cols-[minmax(240px,300px)_minmax(0,1fr)] md:items-start md:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(290px,340px)_minmax(0,1fr)]">
        {/* El helado. En el celular queda a la vista mientras se recorren las opciones. */}
        <div data-helado-fijo className="sticky top-[3.9rem] z-[15] -mx-3.5 self-stretch bg-linear-to-b from-white from-95% to-transparent px-3.5 pb-3 pt-2 md:top-20 md:z-auto md:col-start-1 md:row-span-2 md:row-start-1 md:mx-0 md:self-start md:bg-none md:p-0 lg:static lg:col-start-2">
          <div className="mx-auto w-[min(64vw,29svh)] min-w-40 md:w-full">
            <EscenaHelado cantidad={cantidad} elegidos={elegidos} salsa={salsa} extras={extras} etiqueta={`Tu helado: ${pedido}`} />
          </div>
        </div>

        {/* Cantidad y sabor de cada porción */}
        <section aria-label="Porciones" className={`${panel} p-4 sm:p-5 md:col-start-2 md:row-start-1 lg:col-start-1 lg:row-span-2 lg:p-6`}>
          <h3 id="art-cantidad" className="font-titulo text-lg text-petroleo md:text-xl">Cantidad de porciones</h3>
          <div className="mt-2.5 grid grid-cols-3 gap-2.5" role="radiogroup" aria-labelledby="art-cantidad">
            {tamanos.map((t) => {
              const sel = t.bolas === cantidad;
              return (
                <button
                  key={t.bolas}
                  type="button"
                  role="radio"
                  aria-checked={sel}
                  aria-label={`${porciones(t.bolas)}, ${formatoPrecio(t.precio)} pesos`}
                  onClick={() => setCantidad(t.bolas)}
                  className={`relative min-h-11 cursor-pointer rounded-full text-lg font-bold leading-none transition-colors lg:min-h-12 ${sel ? 'text-white' : 'bg-white text-petroleo ring-1 ring-petroleo/25 hover:ring-petroleo/50'}`}
                >
                  {sel && <motion.span layoutId="art-cantidad" className="absolute inset-0 rounded-full bg-copa-hondo" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <span className="relative">{t.bolas}</span>
                </button>
              );
            })}
          </div>

          <h3 className="mt-4 border-t border-petroleo/15 pt-3.5 font-titulo text-lg text-petroleo md:mt-5 md:pt-4 md:text-xl">Sabores</h3>
          <div className="mt-2.5 flex flex-col gap-2.5 lg:gap-3">
            {/* en el mismo orden del cono: la de arriba primero */}
            {Array.from({ length: cantidad }, (_, i) => cantidad - 1 - i).map((i) => (
              <motion.div key={i} initial={i > 1 ? { opacity: 0, y: -8 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="relative">
                <SelectorSabor numero={i + 1} valor={elegidos[i]} alElegir={(id) => elegirSabor(i, id)} />
              </motion.div>
            ))}
          </div>
        </section>

        {/* Salsa y toppings */}
        <div className="flex flex-col gap-3 md:col-start-2 md:row-start-2 md:gap-5 lg:col-start-3 lg:row-span-2 lg:row-start-1">
          <Extras titulo="Salsa" id="art-salsas" vacio="Elige una" elegidos={salsaSel ? [salsaSel] : []} lista={salsas} elegido={(id) => salsa === id} alternar={(id) => setSalsa((x) => (x === id ? null : id))} Icono={IconoSalsa} />
          <Extras titulo="Toppings" id="art-toppings" vacio="A tu gusto" elegidos={extrasSel} lista={toppings} elegido={(id) => extras.includes(id)} alternar={alternarExtra} Icono={IconoTopping} />
        </div>
      </div>

      {/* Pedido */}
      <div className="relative mt-5 md:mt-8 md:flex md:items-center md:justify-center md:gap-8">
        <p className="hidden items-baseline gap-3 md:flex">
          <span className="font-frase text-4xl font-bold text-copa-hondo">Tu helado personalizado</span>
          <span className="text-lg text-petroleo/75">{formatoPrecio(precio)}<span className="sr-only"> pesos</span></span>
        </p>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => pedirPorWhatsApp(pedido)}
          className="flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-copa-hondo px-6 text-lg font-bold text-white shadow-[0_14px_28px_-14px_rgba(10,95,92,0.9)] transition-colors hover:bg-[#084E4B] md:w-auto md:min-w-72"
        >
          <MessageCircle size={24} aria-hidden="true" className="shrink-0" />
          Pedir {porciones(cantidad)}
          <span className="text-base font-normal md:hidden">{formatoPrecio(precio)}<span className="sr-only"> pesos</span></span>
        </motion.button>
      </div>
      <p className="relative mt-2.5 text-center text-sm text-petroleo/75">
        {conTodo.length ? 'Salsas y toppings: precio a consultar. ' : ''}Se abre WhatsApp con tu pedido escrito.
      </p>
    </div>
  );
}
