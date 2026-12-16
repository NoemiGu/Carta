// Pasa los renders de la copa (blender/salida/copa) a la web: dos tamaños de la secuencia, el fondo y las frutas desenfocadas.
// Uso: node scripts/copa.mjs
import sharp from 'sharp';
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';

const DE = 'blender/salida/copa', A = 'public/img/copa';
rmSync(A, { recursive: true, force: true });
const cuadros = readdirSync(DE).filter((f) => /^c\d{3}\.png$/.test(f)).sort();
for (const [serie, ancho, q] of [['g', 928, 80], ['m', 720, 64]]) {
  mkdirSync(`${A}/${serie}`, { recursive: true }); let kb = 0;
  for (let i = 0; i < cuadros.length; i += 8) {
    await Promise.all(cuadros.slice(i, i + 8).map(async (f) => {
      const o = await sharp(`${DE}/${f}`).resize(ancho).webp({ quality: q, effort: 5, smartSubsample: true }).toFile(`${A}/${serie}/${f.slice(1, 4)}.webp`); kb += o.size / 1024;
    }));
  }
  console.log(serie, cuadros.length, 'cuadros', Math.round(kb), 'KB');
}
await sharp(`${DE}/fondo.png`).webp({ quality: 88, effort: 6, smartSubsample: true }).toFile(`${A}/fondo.webp`);
// desenfoque de cámara ya incluido en la imagen: más liviano que un filtro en vivo
for (const [n, b] of [['almendra', 9], ['pistacho', 10], ['frambuesa', 11], ['frutilla', 10]]) {
  await sharp(await sharp(`${DE}/deco-${n}.png`).trim().resize(300, 300, { fit: 'contain', background: '#0000' }).extend({ top: 40, bottom: 40, left: 40, right: 40, background: '#0000' }).png().toBuffer())
    .blur(b).resize(200).webp({ quality: 84, alphaQuality: 90 }).toFile(`${A}/deco-${n}.webp`);
}
console.log('fondo', Math.round(statSync(`${A}/fondo.webp`).size / 1024), 'KB');
