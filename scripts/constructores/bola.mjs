// Bola de helado neutra (grises + transparencia) para teñirla con el color de cada sabor en la web.
// Origen: la bola de pistacho de la foto "torta con helado" (233533), sin fondo (quitar-fondo.mjs).
// Uso: node scripts/constructores/bola.mjs <bola-sin-fondo.png> <salida.webp>
import sharp from 'sharp';
const [SRC, OUT] = process.argv.slice(2);
const rot = await sharp(SRC).rotate(6, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
const { data, info } = await sharp(rot).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
// Base redondeada: recorta la parte de abajo con un arco (la foto estaba apoyada en un plato).
const cx = W * 0.5, cy = H * 0.47, rx = W * 0.47, ry = H * 0.43;
const Ls = [];
for (let i = 0; i < W * H; i++) if (data[i * 4 + 3] > 200) Ls.push(0.299 * data[i*4] + 0.587 * data[i*4+1] + 0.114 * data[i*4+2]);
Ls.sort((a, b) => a - b);
const L0 = Ls[Math.floor(Ls.length * 0.01)], L1 = Ls[Math.floor(Ls.length * 0.995)];
const out = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, o = i * 4;
  const L = 0.299 * data[o] + 0.587 * data[o+1] + 0.114 * data[o+2];
  const g = Math.round(255 * Math.max(0, Math.min(1, (L - L0) / (L1 - L0))));
  const d = Math.hypot((x - cx) / rx, Math.max(0, y - cy) / ry); // solo redondea hacia abajo
  const borde = Math.max(0, Math.min(1, (1.0 - d) / 0.03));
  out[o] = out[o+1] = out[o+2] = g;
  out[o+3] = Math.round(data[o+3] * (y > cy ? borde : 1));
}
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 2 }).resize({ width: 360 }).webp({ quality: 88, alphaQuality: 90 }).toFile(OUT);
console.log('ok', L0, L1);
