// Borra la salsa de la foto con LaMa (ONNX, local) => versión "sin salsa" para la animación.
// Uso: node scripts/hero/rellenar.mjs <modelo.onnx> <salida.png>
import sharp from 'sharp';
import ort from 'onnxruntime-node';
import { svgRegiones, W, H } from './regiones.mjs';
const [MODELO, OUT] = process.argv.slice(2);
const T = 512, MARGEN = 64;
const img = new Float32Array((await sharp('image/hero-helado-caramelo.png').raw().toBuffer()).map(v => v)); // RGB intercalado
const mascBuf = await sharp(Buffer.from(svgRegiones(14, "#fff", true))).extractChannel(0).raw().toBuffer();
const mask = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) mask[i] = mascBuf[i] > 127 ? 1 : 0;
const ses = await ort.InferenceSession.create(MODELO);
const xs = [100, 429], ys = [0, 384, 768, 1100];
for (const y0 of ys) for (const x0 of xs) {
  const im = new Float32Array(3 * T * T), mk = new Float32Array(T * T); let hay = 0;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const p = (y0 + y) * W + x0 + x, q = y * T + x;
    mk[q] = mask[p]; hay += mask[p];
    for (let c = 0; c < 3; c++) im[c * T * T + q] = mask[p] ? 0 : img[p * 3 + c] / 255;
  }
  if (!hay) continue;
  const r = await ses.run({ image: new ort.Tensor('float32', im, [1, 3, T, T]), mask: new ort.Tensor('float32', mk, [1, 1, T, T]) });
  const o = r.output.data; const escala = Math.max(...o.slice(0, 2000)) > 2 ? 1 : 255;
  const x1 = x0 === 0 ? 0 : MARGEN, x2 = x0 + T >= W ? T : T - MARGEN, y1 = y0 === 0 ? 0 : MARGEN, y2 = y0 + T >= H ? T : T - MARGEN;
  for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) {
    const p = (y0 + y) * W + x0 + x, q = y * T + x;
    if (!mask[p]) continue;
    for (let c = 0; c < 3; c++) img[p * 3 + c] = Math.max(0, Math.min(255, o[c * T * T + q] * escala));
    mask[p] = 0;
  }
  console.log('tile', x0, y0, 'ok');
}
let resto = 0; for (const v of mask) resto += v; console.log('sin rellenar', resto);
await sharp(Buffer.from(Uint8Array.from(img)), { raw: { width: W, height: H, channels: 3 } }).png().toFile(OUT);
