import { motion, AnimatePresence } from 'motion/react';
import { MessageCircle } from 'lucide-react';
import { pedirPorWhatsApp } from '../../config.js';

// Botón final de cada armador: resume lo elegido y abre WhatsApp con el pedido escrito.
// `etiqueta` es lo que se ve en el botón; `pedido` el texto que se envía; `precio` (opcional) se muestra abajo.
export default function BotonPedido({ etiqueta, pedido, precio }) {
  return (
    <div className="mt-5">
      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={() => pedirPorWhatsApp(pedido)}
        className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full bg-turquesa-hondo px-5 py-3 text-center text-base font-bold text-white shadow-[0_14px_30px_-14px_rgba(47,110,128,0.9)] transition-colors hover:bg-[#285F6F]"
      >
        <MessageCircle size={20} aria-hidden="true" className="shrink-0" />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={etiqueta}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="text-balance"
          >
            {etiqueta}
          </motion.span>
        </AnimatePresence>
      </motion.button>
      <p className="mt-2 text-center text-sm text-petroleo/70">
        {precio && `${precio} · `}Se abre WhatsApp con tu pedido escrito
      </p>
    </div>
  );
}
