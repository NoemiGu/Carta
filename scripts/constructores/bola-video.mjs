// Bola de helado neutra (grises + transparencia) para teñirla con el color de cada sabor.
// Origen: la bola de vainilla del video de referencia del cliente (cuadro en reposo, 720×1280),
// separada por color del fondo azul y de la bola rosada de abajo.
// Uso: node scripts/constructores/bola-video.mjs <cuadro.png> <recorte-sin-fondo.png> <salida.webp>
// (el recorte sin fondo sale de quitar-fondo.mjs sobre el mismo recorte C)
import sharp from 'sharp';
const [SRC, SINFONDO, OUT] = process.argv.slice(2);
const C = { left: 100, top: 330, width: 520, height: 420 };
const { data } = await sharp(SRC).extract(C).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = C;
const fondo = await sharp(SINFONDO).ensureAlpha().extractChannel(3).raw().toBuffer();
const m = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) {
  const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
  let h = 0;
  if (mx !== mn) { h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h *= 60; if (h < 0) h += 360; }
  const rosa = (h > 320 || h < 14) && sat > 0.26; // la bola de frutilla de abajo
  m[i] = rosa ? 0 : fondo[i];
}
const alfa = await sharp(m, { raw: { width: W, height: H, channels: 1 } }).median(7).blur(1.3).extractChannel(0).raw().toBuffer();
// Grises con contraste estirado
const Ls = [];
for (let i = 0; i < W * H; i++) if (alfa[i] > 220) Ls.push(0.299 * data[i * 3] + 0.587 * data[i * 3 + 1] + 0.114 * data[i * 3 + 2]);
Ls.sort((a, b) => a - b);
const L0 = Ls[Math.floor(Ls.length * 0.01)], L1 = Ls[Math.floor(Ls.length * 0.995)];
const out = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  const L = 0.299 * data[i * 3] + 0.587 * data[i * 3 + 1] + 0.114 * data[i * 3 + 2];
  out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = Math.round(255 * Math.max(0, Math.min(1, (L - L0) / (L1 - L0))));
  out[i * 4 + 3] = alfa[i];
}
const { data: f, info } = await sharp(await sharp(out, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 2 }).png().toBuffer())
  .resize({ width: 420 }).raw().toBuffer({ resolveWithObject: true });
// La mitad derecha se recorta con una elipse suave: ahí asomaba un trozo de la bola rosada del video.
const E = { cx: 195, cy: 175, rx: 182, ry: 175, borde: 5 };
for (let y = 0; y < info.height; y++) for (let x = Math.ceil(E.cx); x < info.width; x++) {
  const d = Math.hypot((x - E.cx) / E.rx, (y - E.cy) / E.ry);
  const k = Math.max(0, Math.min(1, (1 - d) * E.rx / E.borde + 0.5));
  const i = (y * info.width + x) * 4 + 3;
  f[i] = Math.round(f[i] * k);
}
await sharp(f, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 90, alphaQuality: 95 }).toFile(OUT);
const meta = await sharp(OUT).metadata();
console.log('ok', meta.width, meta.height, L0.toFixed(0), L1.toFixed(0));
