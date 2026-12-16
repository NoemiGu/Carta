// Pasa a webp las texturas que exporta Blender (blender/salida/web) → public/img/helado3d
import sharp from 'sharp';
const D = 'blender/salida/web', P = 'public/img/helado3d';
const gris = { quality: 88, smartSubsample: true, effort: 6 };
const exacto = { lossless: true, effort: 6 };
for (const [n, o] of [['luz', gris], ['forma', exacto], ['alto', exacto], ['salsas', exacto], ['esfera', exacto]]) {
  const r = await sharp(`${D}/${n}.png`).removeAlpha().webp(o).toFile(`${P}/${n}.webp`);
  console.log(n, r.width, r.height, Math.round(r.size / 1024) + ' KB');
}
