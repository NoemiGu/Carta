// Genera las imágenes optimizadas (webp) de public/img a partir de las fotos reales de /image.
// Uso: npm run img
// Cada entrada: archivo de origen (file), recorte {left, top, width, height}, nombre de salida,
// anchos a generar y si necesita fondo transparente (nobg).
// No altera los productos: solo recorta, quita el fondo y comprime.
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OUT = 'public/img';
const TMP = join(tmpdir(), 'delacrem-img');
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });

export const fotos = [
  // La presentación (helado con caramelo) se prepara aparte: ver blender/copa.py y scripts/copa.mjs.

  // Batidos, donas y tortas: una foto por variedad. El recorte sigue el `formato` de la sección en src/data/carta.js.
  { file: 'image/batido 1.png', out: 'p-batido-chocolate', widths: [480, 720] },
  { file: 'image/batido 2.png', out: 'p-batido-frutilla', widths: [480, 720] },
  { file: 'image/batido 3.png', out: 'p-batido-vainilla', widths: [480, 720] },
  { file: 'image/dona 1.png', crop: { left: 252, top: 0, width: 1024, height: 1024 }, out: 'p-dona-rosada', widths: [480, 720] },
  { file: 'image/dona 2.png', crop: { left: 228, top: 0, width: 1024, height: 1024 }, out: 'p-dona-chocolate', widths: [480, 720] },
  { file: 'image/dona 3.png', crop: { left: 248, top: 0, width: 1024, height: 1024 }, out: 'p-dona-blanca', widths: [480, 720] },
  { file: 'image/torta amor.jpg', crop: { left: 0, top: 109, width: 731, height: 914 }, out: 'p-torta-amor', widths: [480, 720] },
  { file: 'image/torta chocolate.png', crop: { left: 0, top: 540, width: 1152, height: 1440 }, out: 'p-torta-chocolate', widths: [480, 720] },
  { file: 'image/torta maracuya.jpg', crop: { left: 0, top: 61, width: 736, height: 920 }, out: 'p-torta-maracuya', widths: [480, 720] },
];

const force = process.argv.includes('--force');

for (const f of fotos) {
  const done = f.widths.every((w) => existsSync(join(OUT, `${f.out}-${w}.webp`)));
  if (done && !force) { console.log('existe', f.out); continue; }

  const crop = join(TMP, `${f.out}-crop.png`);
  let img = sharp(f.file);
  if (f.crop) img = img.extract(f.crop);
  await img.png().toFile(crop);

  let base = crop;
  if (f.nobg) {
    // Proceso aparte: imgly trae su propio sharp y no puede convivir con este.
    base = join(TMP, `${f.out}-nobg.png`);
    execFileSync('node', ['scripts/quitar-fondo.mjs', crop, base], { stdio: 'ignore' });
  }

  if (f.nobg && f.afinar !== false) {
    // Afina el borde del recorte (~1 px) para quitar el halo del fondo original.
    const alfa = await sharp(base).extractChannel(3).blur(0.9).raw().toBuffer();
    const { data, info } = await sharp(base).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < alfa.length; i++) data[i * 4 + 3] = Math.max(0, Math.min(255, alfa[i] * 1.6 - 150));
    const limpio = join(TMP, `${f.out}-limpio.png`);
    await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(limpio);
    base = limpio;
  }

  if (f.quebrar) {
    // Corta la parte de abajo con una línea irregular, como un trozo partido.
    const { width: w, height: h } = await sharp(base).metadata();
    const pts = [];
    for (let i = 0; i <= 14; i++) pts.push(`${(w * i) / 14},${h * f.quebrar + Math.sin(i * 2.3) * h * 0.035 + (i % 2 ? h * 0.012 : -h * 0.008)}`);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><polygon points="0,0 ${w},0 ${pts.reverse().join(' ')}" fill="#fff"/></svg>`;
    const quebrado = join(TMP, `${f.out}-quebrado.png`);
    await sharp(base).composite([{ input: Buffer.from(svg), blend: 'dest-in' }]).png().toFile(quebrado);
    base = quebrado;
  }

  for (const w of f.widths) {
    let pipe = sharp(base);
    if (f.nobg) pipe = pipe.trim();
    await pipe
      .resize({ width: w, kernel: 'lanczos3', withoutEnlargement: false })
      .sharpen({ sigma: 0.6 })
      .webp({ quality: 86, alphaQuality: 95, effort: 6 })
      .toFile(join(OUT, `${f.out}-${w}.webp`));
  }
  console.log('ok', f.out);
}
