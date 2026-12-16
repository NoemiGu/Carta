// Pasa los renders de los cafés (blender/salida/cafes) a la web: dos tamaños del giro de la mesa y un ícono por café.
// Uso: node scripts/cafes.mjs
import sharp from 'sharp';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { armadores } from '../src/data/carta.js';

const DE = 'blender/salida/cafes', A = 'public/img/cafes';
const cuadros = readdirSync(DE).filter((f) => /^c\d{3}\.png$/.test(f)).sort();
if (cuadros.length !== 320) throw new Error(`faltan cuadros: hay ${cuadros.length} de 320`);
rmSync(A, { recursive: true, force: true });
for (const [serie, ancho, q, qFijo] of [['g', 1040, 80, 88], ['m', 800, 76, 84]]) {
  mkdirSync(`${A}/${serie}`, { recursive: true }); let kb = 0;
  for (let i = 0; i < cuadros.length; i += 8) {
    await Promise.all(cuadros.slice(i, i + 8).map(async (f) => {
      const fijo = +f.slice(1, 4) % 64 === 0; // la taza de frente queda en pantalla: va con un poco más de calidad
      const o = await sharp(`${DE}/${f}`).resize(ancho).webp({ quality: fijo ? qFijo : q, effort: 5, smartSubsample: true }).toFile(`${A}/${serie}/${f.slice(1, 4)}.webp`); kb += o.size / 1024;
    }));
  }
  console.log(serie, cuadros.length, 'cuadros', Math.round(kb), 'KB');
}
for (const [i, c] of armadores.cafe.cafes.entries()) {
  const t = await sharp(`${DE}/icono${i}.png`).trim().png().toBuffer();
  await sharp(t).resize(224, 224, { fit: 'contain', background: '#0000', kernel: 'lanczos3' }).extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#0000' }).webp({ quality: 86, alphaQuality: 92 }).toFile(`${A}/icono-${c.id}.webp`);
}
