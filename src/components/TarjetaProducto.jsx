import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { formatoPrecio } from '../data/carta.js';

// Tarjeta de un producto fijo: foto, nombre y descripción. El precio va discreto, pegado al final de la descripción.
// En el celular la foto queda al lado del texto; desde tablet, arriba.
export default function TarjetaProducto({ producto: p, formato = '4 / 5', indice = 0 }) {
  const img = useRef(null);
  const [cargada, setCargada] = useState(false);

  // Si la foto ya estaba en caché, onLoad puede no dispararse.
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth) setCargada(true);
  }, []);

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -40px 0px' }}
      transition={{ duration: 0.5, delay: indice * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="flex overflow-hidden rounded-[1.5rem] bg-white shadow-[0_14px_30px_-20px_rgba(22,53,61,0.5)] ring-1 ring-petroleo/8 sm:flex-col"
    >
      <div style={{ aspectRatio: formato }} className="relative w-[44%] shrink-0 self-start overflow-hidden bg-nube sm:w-full">
        {!cargada && <div className="skeleton absolute inset-0" />}
        <img
          ref={img}
          src={`/img/${p.foto}-480.webp`}
          srcSet={`/img/${p.foto}-480.webp 480w, /img/${p.foto}-720.webp 720w`}
          sizes="(min-width: 1152px) 360px, (min-width: 640px) 31vw, 44vw"
          alt={p.nombre}
          loading="lazy"
          decoding="async"
          onLoad={() => setCargada(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${cargada ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center p-4 sm:justify-start sm:p-5">
        <h3 className="text-balance font-titulo text-[1.3rem] leading-tight text-petroleo lg:text-2xl">{p.nombre}</h3>
        <p className="mt-1.5 text-[0.95rem] leading-snug text-petroleo-2 lg:text-base">
          {p.descripcion}{' '}
          <span data-precio className="whitespace-nowrap text-[0.88rem] text-petroleo/75">
            {p.precio == null ? 'Precio a consultar' : <>{formatoPrecio(p.precio)}<span className="sr-only"> pesos</span></>}
          </span>
        </p>
      </div>
    </motion.article>
  );
}
