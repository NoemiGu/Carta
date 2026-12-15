// Exporta las fotos del hero (con y sin salsa) y la máscara de la salsa para los brillos.
import sharp from 'sharp';
import { svgRegiones, W, H } from './regiones.mjs';
const SAL = 'public/img';
for (const [src, nombre] of [['image/hero-helado-caramelo.png', 'hero-caramelo'], ['image/hero-helado-caramelo-sin-salsa.png', 'hero-caramelo-limpio']]) {
  for (const w of [720, 941]) {
    const s = sharp(src).resize({ width: w, kernel: 'lanczos3' });
    if (w < W) s.sharpen({ sigma: 0.5 });
    await s.webp({ quality: 84, effort: 6 }).toFile(`${SAL}/${nombre}-${w}.webp`);
  }
}
// Máscara: píxeles color caramelo dentro de las regiones de la salsa.
const { data } = await sharp('image/hero-helado-caramelo.png').raw().toBuffer({ resolveWithObject: true });
const reg = await sharp(Buffer.from(svgRegiones(10))).extractChannel(0).raw().toBuffer();
const m = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) {
  if (reg[i] < 128) continue;
  const r = data[i*3]/255, g = data[i*3+1]/255, b = data[i*3+2]/255;
  const mx = Math.max(r,g,b), mn = Math.min(r,g,b), d = mx - mn; if (!d) continue;
  let h = mx === r ? ((g-b)/d) % 6 : mx === g ? (b-r)/d + 2 : (r-g)/d + 4; h *= 60; if (h < 0) h += 360;
  const s = d / mx;
  if (h > 22 && h < 55 && s > 0.5 && mx > 0.3) m[i] = 255;
}
await sharp(m, { raw: { width: W, height: H, channels: 1 } }).median(5).blur(1.2).resize({ width: 470 }).webp({ quality: 80 }).toFile(`${SAL}/hero-caramelo-salsa.webp`);
console.log('listo');
