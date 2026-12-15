// Genera la máscara de la salsa de caramelo (blanco = salsa) para el hero.
import sharp from 'sharp';
const SRC = 'image/hero-helado-caramelo.png';
const OUT = process.argv[2] || 'scripts/hero/mascara.png';
const { data, info } = await sharp(SRC).raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const m = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) {
  const r = data[i*3]/255, g = data[i*3+1]/255, b = data[i*3+2]/255;
  const mx = Math.max(r,g,b), mn = Math.min(r,g,b), d = mx - mn;
  if (d === 0) continue;
  let h = mx === r ? ((g-b)/d) % 6 : mx === g ? (b-r)/d + 2 : (r-g)/d + 4; h *= 60; if (h < 0) h += 360;
  const s = d / mx, v = mx;
  if (h > 24 && h < 52 && s > 0.62 && v > 0.32) m[i] = 255;
}
await sharp(m, { raw: { width: W, height: H, channels: 1 } }).png().toFile(OUT);
