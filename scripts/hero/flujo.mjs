// Mapa de flujo de la salsa para el hero (WebGL). PNG a media resolución:
//  R = segundo en que la salsa llega a ese píxel (0..TMAX → 0..255), calculado como un líquido que
//      avanza desde el chorro por la forma real de la salsa (más rápido hacia abajo, lento hacia los lados).
//  G = dónde hay caramelo (para que el brillo fluya solo dentro de la salsa).
//  B = zona que se revela (cubre todo lo que difiere entre la foto con y sin salsa).
import sharp from 'sharp';
import { svgRegiones, W, H } from './regiones.mjs';
import { TRAZOS, TMAX } from '../../src/data/heroSalsa.js';
const w = Math.round(W / 2), h = Math.round(H / 2);
const gris = async (buf, blur) => {
  let s = sharp(buf).resize(w, h, { fit: 'fill' });
  if (blur) s = s.blur(blur);
  return s.extractChannel(0).raw().toBuffer();
};
const zona = await gris(Buffer.from(svgRegiones(30, '#fff', true)), 1.2);
const salsa = await sharp('public/img/hero-caramelo-salsa.webp').resize(w, h, { fit: 'fill' }).extractChannel(0).raw().toBuffer();

const V = 90; // unidades de costo por segundo
const dist = new Float64Array(w * h).fill(Infinity);
// Montículo binario simple
const heap = []; const push = (d, i) => { heap.push([d, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
for (const t of TRAZOS) {
  const [, x, y] = t.d.match(/M\s*(-?[\d.]+)\s+(-?[\d.]+)/).map(Number);
  const i = Math.max(0, Math.round(y / 2)) * w + Math.round(x / 2);
  const d = t.t * V;
  if (d < dist[i]) { dist[i] = d; push(d, i); }
}
const pasos = [[0, 1, 1], [1, 1, 1.3], [-1, 1, 1.3], [1, 0, 2.4], [-1, 0, 2.4], [1, -1, 5], [-1, -1, 5], [0, -1, 6]];
while (heap.length) {
  const [d, i] = pop(); if (d > dist[i]) continue;
  const x = i % w, y = (i / w) | 0;
  for (const [dx, dy, c] of pasos) {
    const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    const j = ny * w + nx; if (zona[j] < 100) continue;
    let costo = c;
    if (ny < 140 && nx > 228 && nx < 260) costo *= 0.35; // chorro: cae rápido
    if (ny > 712 && dy === 0) costo = 0.9; // charco: se extiende
    const nd = d + costo;
    if (nd < dist[j]) { dist[j] = nd; push(nd, j); }
  }
}
const out = Buffer.alloc(w * h * 3);
let max = 0, sin = 0;
for (let i = 0; i < w * h; i++) {
  let t = dist[i] / V;
  if (!isFinite(t)) { t = zona[i] > 100 ? (sin++, 5.5) : TMAX; }
  else max = Math.max(max, t);
  out[i * 3] = Math.round(Math.min(1, t / TMAX) * 255);
  out[i * 3 + 1] = salsa[i];
  out[i * 3 + 2] = zona[i];
}
await sharp(out, { raw: { width: w, height: h, channels: 3 } }).png({ compressionLevel: 9 }).toFile('public/img/hero-caramelo-flujo.png');
console.log('llega hasta', max.toFixed(2), 's; píxeles sin llegar', sin);
