// Conos soft para el constructor, desde las fotos reales del cliente (mismo cono, luz y encuadre).
// Limpia el borde: los píxeles semitransparentes toman el color del helado de al lado, así no queda
// un filo oscuro o claro al achicar la foto o al ponerle sombra.
// Uso: node scripts/constructores/soft.mjs [carpeta]   (por defecto image/constructores)
import sharp from 'sharp';

const DIR = process.argv[2] ?? 'image/constructores';
const SABORES = ['soft-vainilla', 'soft-chocolate', 'soft-mixto'];
const ANCHO = 720; // 2x del tamaño en pantalla

for (const nombre of SABORES) {
  const { data, info } = await sharp(`${DIR}/${nombre}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const out = Buffer.from(data);
  const R = 4;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 4;
      const a = data[p + 3];
      if (a === 255) continue;
      if (a < 10) { out[p] = out[p + 1] = out[p + 2] = out[p + 3] = 0; continue; }
      // Promedio de los vecinos opacos más cercanos.
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -R; dy <= R; dy++) {
        const yy = y + dy; if (yy < 0 || yy >= H) continue;
        for (let dx = -R; dx <= R; dx++) {
          const xx = x + dx; if (xx < 0 || xx >= W) continue;
          const q = (yy * W + xx) * 4;
          if (data[q + 3] >= 250) { r += data[q]; g += data[q + 1]; b += data[q + 2]; n++; }
        }
      }
      if (n) { out[p] = Math.round(r / n); out[p + 1] = Math.round(g / n); out[p + 2] = Math.round(b / n); }
    }
  }
  const destino = `public/img/${nombre}.webp`;
  const res = await sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .resize({ width: ANCHO, kernel: 'lanczos3' })
    .webp({ quality: 86, alphaQuality: 100, smartSubsample: true, effort: 6 })
    .toFile(destino);
  console.log(destino, `${res.width}x${res.height}`, `${Math.round(res.size / 1024)} KB`);
}
