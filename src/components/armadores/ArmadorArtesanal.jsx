import { useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { armadores, sabores, formatoPrecio, enLista } from '../../data/carta.js';
import { esferaCss } from '../../data/helado.js';
import BotonPedido from './BotonPedido.jsx';
import EscenaHelado from './EscenaHelado.jsx';
const { tamanos, salsas, toppings } = armadores.artesanal;
const sabor = (id) => sabores.find((s) => s.id === id);

// Ícono de cada salsa y topping: su foto (public/img/capas). Uno nuevo sin foto muestra una gota de su color.
function IconoExtra({ extra }) {
  const c = extra.color ?? '#C9A377';
  if (!extra.icono) return <span className="size-full rounded-full" style={{ background: `radial-gradient(circle at 34% 26%, #fff 0 5%, transparent 13%), radial-gradient(circle at 40% 35%, ${c}, color-mix(in srgb, ${c} 62%, #000))` }} />;
  return <img src={`/img/capas/icono-${extra.id}.webp`} alt="" width="48" height="48" loading="lazy" decoding="async" className="size-full rounded-full object-cover" />;
}

// Helado artesanal: el cono al centro; a la izquierda las bolitas (cantidad y sabor de cada una),
// a la derecha salsas y toppings. Todo lo que se elige aparece en el cono (EscenaHelado: renders de Blender en WebGL + GSAP).
export default function ArmadorArtesanal() {
  const [cantidad, setCantidad] = useState(2);
  const [elegidos, setElegidos] = useState(['pistacho', 'frutilla', 'manjar-nuez']);
  const [activa, setActiva] = useState(1);
  const [salsa, setSalsa] = useState(null);
  const [extras, setExtras] = useState([]);

  const precio = tamanos.find((t) => t.bolas === cantidad).precio;
  const activaReal = Math.min(activa, cantidad - 1);

  const cambiarCantidad = (n) => {
    setCantidad(n);
    setActiva(n - 1);
  };
  const elegirSabor = (id) => setElegidos((xs) => xs.map((x, i) => (i === activaReal ? id : x)));
  const alternarExtra = (id) => setExtras((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));

  const nombres = elegidos.slice(0, cantidad).map((id) => sabor(id).nombre.toLowerCase());
  const salsaSel = salsas.find((s) => s.id === salsa);
  const extrasSel = toppings.filter((t) => extras.includes(t.id)).map((t) => t.nombre.toLowerCase());
  const conTodo = [salsaSel && `salsa de ${salsaSel.nombre.toLowerCase()}`, ...extrasSel].filter(Boolean);
  const pedido = `1 helado artesanal de ${cantidad} ${cantidad === 1 ? 'bola' : 'bolas'} (${enLista(nombres)})${conTodo.length ? `, con ${enLista(conTodo)}` : ''}.`;

  const elegirSaborUI = (
    <div>
      <p className="text-sm font-semibold text-petroleo">
        Sabor de la bolita {activaReal + 1}
        <span className="font-normal text-petroleo/70"> · {sabor(elegidos[activaReal]).nombre}</span>
      </p>
      <ul className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label={`Sabor de la bolita ${activaReal + 1}`}>
        {sabores.map((s) => {
          const sel = elegidos[activaReal] === s.id;
          return (
            <li key={s.id} className="flex">
              <button
                type="button"
                role="radio"
                aria-checked={sel}
                onClick={() => elegirSabor(s.id)}
                className={`flex min-h-12 w-full items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-left text-sm font-semibold transition-colors ${sel ? 'bg-petroleo text-white' : 'bg-white text-petroleo ring-1 ring-petroleo/10'}`}
              >
                <span className="size-7 shrink-0 rounded-full ring-2 ring-white" style={{ background: esferaCss(s) }} />
                <span className="min-w-0 leading-tight">{s.nombre}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div className="rounded-[1.75rem] bg-nube p-3 ring-1 ring-petroleo/5 sm:p-6">
      <div className="grid grid-cols-[minmax(4.5rem,5.25rem)_minmax(0,1fr)_minmax(4.5rem,5.25rem)] items-start gap-2 md:grid-cols-[minmax(0,1fr)_minmax(260px,340px)_minmax(0,1fr)] md:items-start md:gap-6">
        {/* Izquierda: bolitas */}
        <div className="flex flex-col items-center gap-2 md:items-stretch md:rounded-[1.5rem] md:bg-white md:p-5 md:ring-1 md:ring-petroleo/5">
          <p className="text-center text-xs font-bold uppercase tracking-[0.12em] text-turquesa-hondo md:text-left">Bolitas</p>
          <div className="flex w-full flex-col gap-1.5 md:flex-row" role="radiogroup" aria-label="Cantidad de bolitas">
            {tamanos.map((t) => {
              const sel = t.bolas === cantidad;
              return (
                <button
                  key={t.bolas}
                  type="button"
                  role="radio"
                  aria-checked={sel}
                  aria-label={`${t.bolas} ${t.bolas === 1 ? 'bolita' : 'bolitas'}, ${formatoPrecio(t.precio)}`}
                  onClick={() => cambiarCantidad(t.bolas)}
                  className={`relative flex min-h-12 w-full flex-col items-center justify-center rounded-2xl leading-none transition-colors md:w-auto md:flex-1 ${sel ? 'text-white' : 'bg-white text-petroleo ring-1 ring-petroleo/10'}`}
                >
                  {sel && <motion.span layoutId="art-cantidad" className="absolute inset-0 rounded-2xl bg-turquesa-hondo" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <span className="relative font-titulo text-xl">{t.bolas}</span>
                  <span className={`relative mt-0.5 text-xs font-semibold ${sel ? 'text-white/85' : 'text-petroleo/70'}`}>{formatoPrecio(t.precio)}</span>
                </button>
              );
            })}
          </div>

          <ul className="mt-1 flex w-full flex-col-reverse gap-1.5" aria-label="Tus bolitas (toca una para cambiar su sabor)">
            {Array.from({ length: cantidad }, (_, i) => {
              const s = sabor(elegidos[i]);
              const sel = i === activaReal;
              return (
                <li key={i}>
                  <button
                    type="button"
                    aria-pressed={sel}
                    onClick={() => setActiva(i)}
                    className={`flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-0.5 rounded-2xl p-1 text-center transition-colors md:w-full md:flex-row md:gap-2.5 md:p-1.5 md:text-left ${sel ? 'bg-white ring-2 ring-turquesa-hondo' : 'ring-1 ring-transparent'}`}
                  >
                    <span className="size-8 shrink-0 rounded-full ring-2 ring-white shadow-sm" style={{ background: esferaCss(s) }} />
                    <span className="w-full text-[0.75rem] font-semibold leading-tight text-petroleo [overflow-wrap:anywhere] [hyphens:auto] md:text-sm" lang="es">
                      <span className="sr-only">Bolita {i + 1}: </span>
                      {s.nombre}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="hidden md:mt-3 md:block">{elegirSaborUI}</div>
        </div>

        {/* Centro: el helado (WebGL con GSAP) */}
        {/* en el celular la escena queda a la vista mientras se recorren las opciones */}
        <div className="sticky top-[4.75rem] min-w-0 self-start md:static">
          <EscenaHelado cantidad={cantidad} elegidos={elegidos} salsa={salsa} extras={extras} etiqueta={`Tu helado: ${pedido}`} />
        </div>
        {/* Derecha: salsas y toppings */}
        <div className="flex flex-col items-center gap-2 md:items-stretch md:rounded-[1.5rem] md:bg-white md:p-5 md:ring-1 md:ring-petroleo/5">
          <p className="text-center text-xs font-bold uppercase tracking-[0.12em] text-turquesa-hondo md:text-left">Salsas</p>
          <ul className="flex w-full flex-col gap-1.5 md:grid md:grid-cols-3 md:gap-3">
            {salsas.map((s) => {
              const sel = salsa === s.id;
              return (
                <li key={s.id}>
                  <button type="button" aria-pressed={sel} onClick={() => setSalsa(sel ? null : s.id)} className="group flex min-h-[4.75rem] w-full flex-col items-center gap-1">
                    <span className={`relative grid size-12 place-items-center rounded-full bg-white transition-shadow ${sel ? 'ring-[3px] ring-turquesa-hondo' : 'ring-1 ring-petroleo/10'}`}>
                      <IconoExtra extra={s} />
                      {sel && (
                        <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-turquesa-hondo text-white">
                          <Check size={12} strokeWidth={3.5} aria-hidden="true" />
                        </span>
                      )}
                    </span>
                    <span className="text-center text-[0.75rem] font-semibold leading-tight text-petroleo [overflow-wrap:anywhere] [hyphens:auto]">{s.nombre}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-1 text-center text-xs font-bold uppercase tracking-[0.12em] text-turquesa-hondo md:mt-3 md:text-left">Toppings</p>
          <ul className="flex w-full flex-col gap-1.5 md:grid md:grid-cols-3 md:gap-3">
            {toppings.map((t) => {
              const sel = extras.includes(t.id);
              return (
                <li key={t.id}>
                  <button type="button" aria-pressed={sel} onClick={() => alternarExtra(t.id)} className="flex min-h-[4.75rem] w-full flex-col items-center gap-1">
                    <span className={`relative grid size-12 place-items-center rounded-full bg-white transition-shadow ${sel ? 'ring-[3px] ring-turquesa-hondo' : 'ring-1 ring-petroleo/10'}`}>
                      <IconoExtra extra={t} />
                      {sel && (
                        <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-turquesa-hondo text-white">
                          <Check size={12} strokeWidth={3.5} aria-hidden="true" />
                        </span>
                      )}
                    </span>
                    <span className="text-center text-[0.75rem] font-semibold leading-tight text-petroleo [overflow-wrap:anywhere] [hyphens:auto]">{t.nombre}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-1 hidden text-xs text-petroleo/70 md:block">Salsas y toppings: precio a consultar.</p>
        </div>
      </div>

      <div className="mt-4 md:hidden">{elegirSaborUI}</div>

      <div className="md:mx-auto md:max-w-md">
        <BotonPedido
          etiqueta={`Pedir ${cantidad} ${cantidad === 1 ? 'bola' : 'bolas'}${conTodo.length ? ` + ${conTodo.length} ${conTodo.length === 1 ? 'extra' : 'extras'}` : ''} · ${formatoPrecio(precio)}`}
          pedido={pedido}
          precio={conTodo.length ? `${formatoPrecio(precio)} + extras (consultar)` : formatoPrecio(precio)}
        />
      </div>
    </div>
  );
}
