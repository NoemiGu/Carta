// Recursos del helado artesanal a partir de las imágenes de referencia del cliente (carpeta _apoyo/referencias/).
// Todas comparten cono, luz y ángulo. Las salsas y los toppings vienen como capas aisladas (fondo transparente),
// alineadas píxel a píxel con "helado 1 bolita.png": no se dibuja nada.
//
// Uso:
//   node scripts/constructores/referencias.mjs recortes <carpeta-temporal>   → recorta cada sabor de la hoja
//   (después: quitar-fondo.mjs y bolas.mjs bola <id> por cada recorte)
//   node scripts/constructores/referencias.mjs cono-y-capas                  → cono, salsas, toppings e íconos
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const R = '_apoyo/referencias/';
const BASE = R + 'helado 1 bolita.png';
// La bola de la base (en px de la imagen base 1752×2336): las capas se ubican relativas a este cuadro.
export const BOLA_BASE = { x: 228, y: 358, w: 1312, h: 1082 }; // abajo = 1440 (falda sobre el borde del cono)

const hsv = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, mx ? d / mx : 0, mx / 255];
};
const [paso, ...args] = process.argv.slice(2);

if (paso === 'recortes') {
  // Hoja de sabores: 5 columnas × 2 filas, fondo gris liso. Se recorta solo la bola (sin el nombre de abajo).
  const [DEST] = args;
  mkdirSync(DEST, { recursive: true });
  const orden = [
    ['pistacho', 'arandano', 'cola-de-mono', 'pina', 'selva-negra'],
    ['frutilla', 'manjar-nuez', 'chirimoya-naranja', 'melon', 'yogurt-frambuesa'],
  ];
  const filas = [[200, 520], [810, 520]];
  for (let f = 0; f < 2; f++)
    for (let c = 0; c < 5; c++) {
      const id = orden[f][c];
      await sharp(R + 'sabores de helado artesanal.jpeg')
        .extract({ left: c * 544, top: filas[f][0], width: 544, height: filas[f][1] })
        .png()
        .toFile(`${DEST}/${id}.png`);
      console.log('recorte', id);
    }
} else if (paso === 'cono-y-capas') {
  mkdirSync('public/img/capas', { recursive: true });
  const leer = async (f) => (await sharp(R + f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
  const base = await leer('helado 1 bolita.png');
  const W = 1752, H = 2336;

  // ── Cono: todo lo que queda debajo del último píxel de helado de cada columna ──
  const esBola = (i) => { const [h, , v] = hsv(base[i], base[i + 1], base[i + 2]); return h >= 48 && h <= 110 && v > 0.5; };
  const cono = Buffer.alloc(W * H * 4);
  for (let x = 0; x < W; x++) {
    let ultimo = -1, racha = 0;
    for (let y = 0; y < 1560; y++) {
      const i = (y * W + x) * 4;
      if (base[i + 3] > 100 && esBola(i)) { if (++racha >= 3) ultimo = y; } else racha = 0;
    }
    for (let y = Math.max(ultimo + 3, 1080); y < H; y++) {
      const i = (y * W + x) * 4;
      cono[i] = base[i]; cono[i + 1] = base[i + 1]; cono[i + 2] = base[i + 2]; cono[i + 3] = base[i + 3];
    }
  }
  const c = await sharp(cono, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  const conoInfo = { x: -c.info.trimOffsetLeft, y: -c.info.trimOffsetTop, w: c.info.width, h: c.info.height };
  await sharp(c.data).resize({ width: 760 }).webp({ quality: 88, alphaQuality: 100 }).toFile('public/img/cono-ref.webp');
  console.log('cono', conoInfo);

  // ── Capas: el cliente las entrega aisladas, con fondo transparente y alineadas con la base ──
  const capas = {
    'salsa chocolate.png': 'salsa-chocolate',
    'salsa caramelo.png': 'salsa-manjar',
    'salsa frambuesa.png': 'salsa-frutilla',
    'toppings 1.png': 'nueces',
    'toppings 2.png': 'mostacillas',
    'toppings 3.png': 'chocolate-blanco',
  };
  const info = {};
  for (const [archivo, id] of Object.entries(capas)) {
    const px = await leer(archivo);
    for (let i = 3; i < px.length; i += 4) if (px[i] < 8) px[i] = 0; // sin bruma casi invisible alrededor
    const t = await sharp(px, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
    const caja = { x: -t.info.trimOffsetLeft, y: -t.info.trimOffsetTop, w: t.info.width, h: t.info.height };
    await sharp(t.data).resize({ width: Math.round(caja.w * 0.5) }).webp({ quality: 90, alphaQuality: 100 }).toFile(`public/img/capas/${id}.webp`);
    // relativo a la bola base: así se ajusta a cualquier bola de arriba
    info[id] = {
      x: +((caja.x - BOLA_BASE.x) / BOLA_BASE.w).toFixed(4),
      y: +((caja.y - BOLA_BASE.y) / BOLA_BASE.h).toFixed(4),
      w: +(caja.w / BOLA_BASE.w).toFixed(4),
      h: +(caja.h / BOLA_BASE.h).toFixed(4),
    };
    // ícono del botón: la capa sobre la bola base, encuadrando la cima
    const cx = caja.x + caja.w / 2, lado = Math.round(Math.min(caja.w, 560));
    const sola = await sharp(BASE).composite([{ input: t.data, left: caja.x, top: caja.y }]).png().toBuffer();
    await sharp(sola).extract({ left: Math.round(cx - lado / 2), top: Math.max(0, caja.y - 20), width: lado, height: lado }).flatten({ background: '#ffffff' }).resize(112, 112).webp({ quality: 85 }).toFile(`public/img/capas/icono-${id}.webp`);
    console.log('capa', id, caja);
  }
  writeFileSync('scripts/constructores/escena-ref.json', JSON.stringify({ base: { W, H }, bola: BOLA_BASE, cono: conoInfo, capas: info }, null, 2));
} else console.log('paso: recortes <carpeta> | cono-y-capas');
