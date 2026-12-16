// Íconos del armador artesanal (blender/iconos.py) → public/img/iconos. Uso: node scripts/iconos.mjs [--sin-render]
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { armadores } from '../src/data/carta.js';
const D = 'blender/salida/iconos', P = 'public/img/iconos', { toppings } = armadores.artesanal;
mkdirSync(D, { recursive: true }); mkdirSync(P, { recursive: true });
if (!process.argv.includes('--sin-render')) {
  writeFileSync(`${D}/toppings.json`, JSON.stringify(toppings));
  try { execFileSync('bash', ['blender/b.sh', 'blender/iconos.py', `${D}/toppings.json`], { stdio: 'inherit' }); } catch { /* b.sh termina en grep: sin mensajes devuelve 1 */ }
}
for (const t of toppings) await sharp(`${D}/${t.id}.png`).resize(176).webp({ quality: 86, alphaQuality: 95 }).toFile(`${P}/${t.id}.webp`);

// Salsa: una silueta (máscara para el color) y sus luces y sombras en blanco y negro transparentes. Sirve para cualquier color.
const { data, info } = await sharp(`${D}/salsa.png`).resize(176).raw().toBuffer({ resolveWithObject: true });
const N = info.width * info.height, luz = Buffer.alloc(N * 4), tono = [];
for (let i = 0; i < N; i++) if (data[i * 4 + 3] > 250) tono.push(data[i * 4 + 1]);
const medio = tono.sort((a, b) => a - b)[Math.floor(tono.length * 0.5)] / 255;
for (let i = 0; i < N; i++) {
  const v = data[i * 4 + 1] / 255, a = data[i * 4 + 3] / 255, claro = v > medio;
  luz.fill(claro ? 255 : 0, i * 4, i * 4 + 3);
  luz[i * 4 + 3] = Math.round(255 * a * Math.min(1, claro ? ((v - medio) / (1 - medio)) * 1.35 : ((medio - v) / medio) * 0.8));
}
await sharp(`${D}/salsa.png`).resize(176).webp({ quality: 80, alphaQuality: 100 }).toFile(`${P}/salsa-forma.webp`);
await sharp(luz, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 90, alphaQuality: 100 }).toFile(`${P}/salsa-luz.webp`);

// Bolita: el mismo render del helado (primera fila de luz.webp), en gris y con su silueta. La web la pinta con los tonos de cada sabor.
const W = 160, b = await sharp('public/img/helado3d/luz.webp').extract({ left: 0, top: 0, width: 804, height: 668 }).resize(W).greyscale().raw().toBuffer({ resolveWithObject: true });
const H = b.info.height, fuera = new Uint8Array(W * H), cola = [];
const ve = (x, y) => { const i = y * W + x; if (x >= 0 && y >= 0 && x < W && y < H && !fuera[i] && b.data[i * b.info.channels] < 22) { fuera[i] = 1; cola.push([x, y]); } };
for (let x = 0; x < W; x++) { ve(x, 0); ve(x, H - 1); } for (let y = 0; y < H; y++) { ve(0, y); ve(W - 1, y); }
while (cola.length) { const [x, y] = cola.pop(); ve(x + 1, y); ve(x - 1, y); ve(x, y + 1); ve(x, y - 1); }
const bol = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) { bol.fill(b.data[i * b.info.channels], i * 4, i * 4 + 3); bol[i * 4 + 3] = fuera[i] ? 0 : 255; }
await sharp(bol, { raw: { width: W, height: H, channels: 4 } }).resize(112).webp({ quality: 88, alphaQuality: 100 }).toFile(`${P}/bolita.webp`);
console.log('listo');
