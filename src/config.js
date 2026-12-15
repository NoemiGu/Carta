// Número de WhatsApp del local para recibir pedidos. Único lugar donde se escribe.
// Formato internacional sin "+" ni espacios, por ejemplo: '56912345678'.
export const WHATSAPP = '[NÚMERO]';

// Abre WhatsApp con el pedido ya escrito.
export function pedirPorWhatsApp(pedido) {
  const texto = `¡Hola DelaCrem! Quiero pedir: ${pedido}`;
  const numero = WHATSAPP.replace(/\D/g, '');
  const url = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
  window.open(url, '_blank', 'noopener');
  return url;
}
