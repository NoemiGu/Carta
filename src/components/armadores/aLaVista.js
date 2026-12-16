// Deja un bloque recién abierto en la parte libre de la pantalla: debajo de lo que queda fijo arriba
// (en el celular, el helado que acompaña) y encima del borde inferior. Mueve la página solo lo necesario.
export function aLaVista(bloque, alto = bloque.offsetHeight) {
  const fijo = document.querySelector('[data-helado-fijo]');
  const barra = document.querySelector('#carta nav')?.getBoundingClientRect().bottom ?? 0;
  const tapa = fijo && getComputedStyle(fijo).position === 'sticky' && fijo.offsetWidth > bloque.offsetWidth; // a lo ancho: celular
  const techo = (tapa ? Math.max(0, parseFloat(getComputedStyle(fijo).top)) + fijo.offsetHeight : barra) + 4;
  const piso = window.innerHeight - 12;
  const arriba = bloque.getBoundingClientRect().top;
  let mover = 0;
  if (arriba + alto > piso) mover = arriba + alto - piso;
  if (arriba - mover < techo) mover = arriba - techo; // si no cabe entero, manda el comienzo
  if (Math.abs(mover) < 2) return;
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollBy({ top: mover, behavior: quieto ? 'auto' : 'smooth' });
}
