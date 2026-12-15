// Geometría de la salsa para los scripts (la fuente es src/data/heroSalsa.js).
import { W, H, TRAZOS as T, RESTOS, CHARCO } from '../../src/data/heroSalsa.js';
export { W, H, CHARCO };
export const TRAZOS = T.map((t) => [t.d, t.w]);
export function svgRegiones(extra = 0, color = '#fff', restos = false) {
  const t = (restos ? TRAZOS.concat(RESTOS) : TRAZOS)
    .map(([d, w]) => `<path d="${d}" stroke="${color}" stroke-width="${w + extra}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  const [cx, cy, rx, ry] = CHARCO;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${t}<ellipse cx="${cx}" cy="${cy}" rx="${rx + extra / 2}" ry="${ry + extra / 2 + (restos ? 8 : 0)}" fill="${color}"/></svg>`;
}
