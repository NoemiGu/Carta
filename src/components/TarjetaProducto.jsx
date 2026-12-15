import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { precioProducto } from '../data/carta.js';

// Tarjeta de un producto fijo: foto, nombre, descripción y, al final de todo, el precio.
export default function TarjetaProducto({ producto: p, indice = 0 }) {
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
      transition={{ duration: 0.5, delay: (indice % 2) * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col overflow-hidden rounded-[1.5rem] bg-white shadow-[0_14px_30px_-20px_rgba(22,53,61,0.5)] ring-1 ring-petroleo/8"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-nube">
        {!cargada && <div className="skeleton absolute inset-0" />}
        <img
          ref={img}
          src={`/img/${p.foto}-480.webp`}
          alt={p.nombre}
          width="480"
          height="600"
          loading="lazy"
          decoding="async"
          onLoad={() => setCargada(true)}
          className={`h-full w-full object-cover transition-opacity duration-500 ${cargada ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="text-balance font-titulo text-[1.06rem] leading-tight text-petroleo sm:text-xl">{p.nombre}</h3>
        <p className="mt-1.5 flex-1 text-[0.84rem] leading-snug text-petroleo-2 sm:text-[0.95rem]">{p.descripcion}</p>
        <p className="mt-3 border-t border-dashed border-petroleo/15 pt-2 text-[0.84rem] font-semibold text-petroleo/75">{precioProducto(p)}</p>
      </div>
    </motion.article>
  );
}
