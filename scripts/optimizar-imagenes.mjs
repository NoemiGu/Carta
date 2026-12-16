// Genera las imágenes optimizadas (webp) de public/img a partir de las fotos reales de /image.
// Uso: npm run img
// Cada entrada: archivo de origen, recorte {left, top, width, height}, nombre de salida,
// anchos a generar y si necesita fondo transparente (nobg).
// No altera los productos: solo recorta, quita el fondo y comprime.
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SRC = 'image/Captura de pantalla 2026-12-14 ';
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

  // Tarjetas de productos (recortes de las fotos reales del local)
  { src: '234117', crop: { left: 95, top: 285, width: 450, height: 438 }, out: 'p-helado-soft', widths: [480] },
  { src: '233557', crop: { left: 150, top: 230, width: 520, height: 300 }, out: 'p-helado-artesanal', widths: [480] },
  { src: '233437', crop: { left: 0, top: 140, width: 420, height: 476 }, out: 'p-cono-banado', widths: [480] },
  { src: '234105', crop: { left: 60, top: 250, width: 440, height: 479 }, out: 'p-waffle-cono', widths: [480] },
  { src: '233447', crop: { left: 60, top: 100, width: 560, height: 700 }, out: 'p-copa-clasica', widths: [480] },
  { src: '233455', crop: { left: 40, top: 40, width: 500, height: 625 }, out: 'p-copa-fruta', widths: [480] },
  { src: '233504', crop: { left: 0, top: 0, width: 400, height: 520 }, out: 'p-copa-confites', widths: [480] },
  { src: '233504', crop: { left: 170, top: 340, width: 682, height: 466 }, out: 'p-banana-split', widths: [480] },
  { src: '233519', crop: { left: 210, top: 0, width: 420, height: 560 }, out: 'p-batidos', widths: [480] },
  { src: '233533', crop: { left: 150, top: 60, width: 600, height: 620 }, out: 'p-torta-helado', widths: [480] },
  { src: '233413', crop: { left: 100, top: 400, width: 720, height: 430 }, out: 'p-tortas-dia', widths: [480] },
  { src: '233547', crop: { left: 335, top: 282, width: 95, height: 60 }, out: 'p-donas', widths: [480] },
  { src: '233620', crop: { left: 330, top: 286, width: 112, height: 62 }, out: 'p-berlines', widths: [480] },
  { src: '233620', crop: { left: 468, top: 284, width: 110, height: 62 }, out: 'p-croissants', widths: [480] },
  { src: '233413', crop: { left: 515, top: 575, width: 90, height: 75 }, out: 'p-muffins', widths: [480] },
  { src: '233422', crop: { left: 20, top: 200, width: 250, height: 320 }, out: 'p-cafe', widths: [480] },
  { src: '233413', crop: { left: 600, top: 0, width: 246, height: 300 }, out: 'p-chocolate', widths: [480] },
  { src: '233413', crop: { left: 415, top: 178, width: 160, height: 132 }, out: 'p-te', widths: [480] },
  { src: '233620', crop: { left: 688, top: 288, width: 90, height: 90 }, out: 'p-bebidas', widths: [480] },
  { src: '233413', crop: { left: 38, top: 620, width: 75, height: 165 }, out: 'p-agua', widths: [480] },
];

const force = process.argv.includes('--force');

for (const f of fotos) {
  const done = f.widths.every((w) => existsSync(join(OUT, `${f.out}-${w}.webp`)));
  if (done && !force) { console.log('existe', f.out); continue; }

  const crop = join(TMP, `${f.out}-crop.png`);
  let img = sharp(f.file || `${SRC}${f.src}.png`);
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
