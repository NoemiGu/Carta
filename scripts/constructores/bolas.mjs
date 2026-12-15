// Bolas reales y cono para la escena del helado artesanal (canvas).
// Reglas: transparencia nítida (sin plumas) y sin halo de fondo en el borde. No se tiñe ni se retoca el producto.
//
// Uso:
//   node scripts/constructores/bolas.mjs frutilla-cono <cuadro-video.png> <recorte-sin-fondo.png>
//      (el recorte sin fondo sale de quitar-fondo.mjs sobre el cuadro recortado en RECORTE_VIDEO)
//   node scripts/constructores/bolas.mjs bola <id> <bola-sin-fondo.png>
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const ANCHO_BOLA = 640;
mkdirSync('public/img/bolas', { recursive: true });

const hsv = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, mx ? d / mx : 0, mx / 255];
};

// Alfa nítida: el borde suave del recorte automático se aprieta a ~1 px.
const apretar = (a) => { const t = Math.max(0, Math.min(1, (a / 255 - 0.3) / 0.4)); return Math.round(255 * t * t * (3 - 2 * t)); };

// Quita el halo: los píxeles del borde toman el color de sus vecinos opacos (no el del fondo).
function descontaminar(rgba, W, H, radio = 4) {
  const op = new Float32Array(W * H), acc = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) if (rgba[i * 4 + 3] >= 250) { op[i] = 1; acc[i * 3] = rgba[i * 4]; acc[i * 3 + 1] = rgba[i * 4 + 1]; acc[i * 3 + 2] = rgba[i * 4 + 2]; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, a = rgba[i * 4 + 3];
    if (a === 0 || a >= 250) continue;
    let s = 0, r = 0, g = 0, b = 0;
    for (let dy = -radio; dy <= radio; dy++) for (let dx = -radio; dx <= radio; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const j = yy * W + xx;
      if (!op[j]) continue;
      const w = 1 / (1 + dx * dx + dy * dy);
      s += w; r += acc[j * 3] * w; g += acc[j * 3 + 1] * w; b += acc[j * 3 + 2] * w;
    }
    if (s) { rgba[i * 4] = r / s; rgba[i * 4 + 1] = g / s; rgba[i * 4 + 2] = b / s; }
  }
}


// Se queda solo con la pieza principal (borra restos sueltos) y rellena agujeritos interiores.
function limpiar(rgba, W, H, { agujeros = 0 } = {}) {
  const m = new Uint8Array(W * H), comp = new Int32Array(W * H).fill(-1);
  for (let i = 0; i < W * H; i++) m[i] = rgba[i * 4 + 3] > 100 ? 1 : 0;
  let mejor = -1, tam = 0, id = 0; const pila = [];
  for (let i = 0; i < W * H; i++) {
    if (!m[i] || comp[i] >= 0) continue;
    let n = 0; pila.push(i); comp[i] = id;
    while (pila.length) {
      const j = pila.pop(); n++;
      const x = j % W, y = (j / W) | 0;
      for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1])
        if (k >= 0 && m[k] && comp[k] < 0) { comp[k] = id; pila.push(k); }
    }
    if (n > tam) { tam = n; mejor = id; }
    id++;
  }
  // píxeles semitransparentes del borde: se quedan si tocan la pieza principal
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (comp[i] === mejor) continue;
    let cerca = false;
    if (!m[i]) for (let d = 1; d <= 2 && !cerca; d++) for (const k of [i - d, i + d, i - d * W, i + d * W]) if (k >= 0 && k < W * H && comp[k] === mejor) { cerca = true; break; }
    if (!cerca) rgba[i * 4 + 3] = 0;
  }
  if (!agujeros) return;
  // agujeros: transparencia rodeada por la pieza en las 4 direcciones (a menos de "agujeros" px)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (rgba[i * 4 + 3] > 200) continue;
    let ok = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let d = 1; d <= agujeros; d++) { const xx = x + dx * d, yy = y + dy * d; if (xx < 0 || yy < 0 || xx >= W || yy >= H) break; if (comp[yy * W + xx] === mejor) { ok++; break; } }
    }
    if (ok === 4) rgba[i * 4 + 3] = 254; // 254: descontaminar le pone el color de los vecinos
  }
}


// Apertura morfológica: borra hilos finos del borde (restos del borde del cono) sin cambiar la silueta.
async function abrir(rgba, W, H, r) {
  const m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) m[i] = rgba[i * 4 + 3] > 128 ? 1 : 0;
  const pasar = (src, esMin) => {
    const t = new Uint8Array(W * H), o = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = esMin ? 1 : 0;
      for (let d = -r; d <= r; d++) { const xx = Math.min(W - 1, Math.max(0, x + d)); const z = src[y * W + xx]; v = esMin ? Math.min(v, z) : Math.max(v, z); }
      t[y * W + x] = v;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = esMin ? 1 : 0;
      for (let d = -r; d <= r; d++) { const yy = Math.min(H - 1, Math.max(0, y + d)); const z = t[yy * W + x]; v = esMin ? Math.min(v, z) : Math.max(v, z); }
      o[y * W + x] = v;
    }
    return o;
  };
  const ab = pasar(pasar(m, true), false);
  // la caja deja escalones: se suaviza la máscara y se aprieta de nuevo
  const suave = await sharp(Buffer.from(ab.map((v) => v * 255)), { raw: { width: W, height: H, channels: 1 } }).blur(r * 0.6).extractChannel(0).raw().toBuffer();
  for (let i = 0; i < W * H; i++) if (m[i] && !ab[i]) rgba[i * 4 + 3] = Math.min(rgba[i * 4 + 3], apretar(suave[i]));
  // los semitransparentes del borde que quedaron sueltos también
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (m[i] || !rgba[i * 4 + 3]) continue;
    if (!ab[i - 1] && !ab[i + 1] && !ab[i - W] && !ab[i + W]) rgba[i * 4 + 3] = 0;
  }
}

async function guardar(rgba, W, H, salida, ancho) {
  const png = await sharp(Buffer.from(rgba), { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  const { info } = png;
  await sharp(png.data).resize({ width: ancho ?? info.width, kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 100, smartSubsample: true }).toFile(salida);
  const m = await sharp(salida).metadata();
  console.log('ok', salida, m.width, m.height, 'recorte en', info.trimOffsetLeft, info.trimOffsetTop, info.width, info.height);
  return { izq: -info.trimOffsetLeft, arr: -info.trimOffsetTop, w: info.width, h: info.height };
}

const [modo, ...args] = process.argv.slice(2);

if (modo === 'frutilla-cono') {
  // Cuadro del video en reposo (t < 1,4 s): bola de frutilla en su cono.
  const [CUADRO, SINFONDO] = args;
  const R = { left: 80, top: 300, width: 600, height: 980 }; // RECORTE_VIDEO
  const { data } = await sharp(CUADRO).extract(R).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const al = await sharp(SINFONDO).ensureAlpha().extractChannel(3).raw().toBuffer();
  const W = R.width, H = R.height;
  // Frutilla vs. barquillo por matiz, suavizado para que la frontera no quede dentada.
  const rosa = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i++) {
    const [h, s, v] = hsv(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
    rosa[i] = (h > 300 || h < 14 || (s < 0.2 && v > 0.75)) ? 255 : 0;
  }
  const rosaS = await sharp(rosa, { raw: { width: W, height: H, channels: 1 } }).median(9).blur(0.8).extractChannel(0).raw().toBuffer();
  const bola = new Uint8ClampedArray(W * H * 4), cono = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const a = apretar(al[i]), k = rosaS[i] / 255;
    for (const [img, f] of [[bola, k], [cono, 1 - k]]) {
      img[i * 4] = data[i * 3]; img[i * 4 + 1] = data[i * 3 + 1]; img[i * 4 + 2] = data[i * 3 + 2];
      img[i * 4 + 3] = Math.round(a * (f > 0.5 ? 1 : f > 0.35 ? (f - 0.35) / 0.15 : 0));
    }
  }
  // el fondo oscuro de la boca del cono no es helado
  for (let i = 0; i < W * H; i++) if (hsv(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])[2] < 0.3) bola[i * 4 + 3] = 0;
  await abrir(bola, W, H, 6);
  limpiar(bola, W, H, { agujeros: 24 }); limpiar(cono, W, H, { agujeros: 14 });
  // los agujeros rellenos toman el color de sus vecinos
  const huecos = [];
  for (const img of [bola, cono]) for (let i = 0; i < W * H; i++) if (img[i * 4 + 3] === 254) { img[i * 4 + 3] = 128; huecos.push([img, i]); }
  descontaminar(bola, W, H, 8); descontaminar(cono, W, H, 8);
  for (const [img, i] of huecos) img[i * 4 + 3] = 255;
  const b = await guardar(bola, W, H, 'public/img/bolas/frutilla.webp', ANCHO_BOLA);
  const c = await guardar(cono, W, H, 'public/img/cono-barquillo.webp');
  // Dónde va la bola respecto del cono (en píxeles del recorte): la escena lo usa para encajar la bola de abajo.
  writeFileSync('scripts/constructores/encaje-cono.json', JSON.stringify({ bola: b, cono: c }, null, 2));
} else if (modo === 'bola') {
  const [id, SINFONDO] = args;
  const { data, info } = await sharp(SINFONDO).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const rgba = new Uint8ClampedArray(data);
  for (let i = 0; i < info.width * info.height; i++) rgba[i * 4 + 3] = apretar(rgba[i * 4 + 3]);
  await abrir(rgba, info.width, info.height, 4);
  limpiar(rgba, info.width, info.height);
  descontaminar(rgba, info.width, info.height);
  await guardar(rgba, info.width, info.height, `public/img/bolas/${id}.webp`, Math.min(ANCHO_BOLA, info.width));
} else console.log('modo: frutilla-cono | bola');
