// Escena del helado artesanal en canvas 2D, movida por GSAP.
//
// Todo sale de las imágenes de referencia del cliente (misma luz, mismo cono, mismo ángulo):
//   · el cono, de "helado 1 bolita.png";
//   · una bola real por sabor, de la hoja de sabores;
//   · cada salsa y cada topping como capa real, separada de las variantes alineadas con la base.
// Mundo = píxeles de "helado 1 bolita.png" (1752×2336). Ver scripts/constructores/referencias.mjs y escena-ref.json.
//
// Capas por cuadro (un solo canvas transparente; el fondo con luz va en CSS):
//   cono → bolas de abajo hacia arriba (cada una con su sombra de contacto sobre lo de abajo, source-atop)
//   → luz común → salsa (se derrama siguiendo cada chorreado, recortada con la pila) → toppings que caen → migas.
import gsap from 'gsap';
import ref from '../../../scripts/constructores/escena-ref.json';

const CONO = { src: '/img/cono-ref.webp', ...ref.cono };
const ANCHO = ref.bola.w; // ancho de dibujo de toda bola (el de la bola de la referencia)
const CX = ref.bola.x + ref.bola.w / 2; // eje de la pila
const BASE0 = ref.bola.y + ref.bola.h + 12; // la falda de la bola de abajo tapa el borde del cono
// Cuánto se hunde la bola de arriba en la de abajo (desde su cima). Con 0.24, como en las fotos, quedaba en equilibrio
// sobre la punta; con el peso real se asienta hasta el hombro de la de abajo y su falda la abraza.
const HUNDE = 0.4;
// Bolas de arriba asentadas por su peso: un poco más bajas y con la base más ancha.
const ASIENTO_Y = 0.955;
const ASIENTO_BASE = 0.06;
const asiento = (i) => (i > 0 ? ASIENTO_Y : 1);
const FONDO_VISIBLE = 2290;
const MAX_MIGAS = 30;
const N = 128; // resolución del análisis de siluetas

const cargar = (src) =>
  new Promise((ok, mal) => {
    const i = new Image();
    i.decoding = 'async';
    i.onload = () => ok(i);
    i.onerror = () => mal(new Error(`No cargó ${src}`));
    i.src = src;
  });

// Silueta borrosa (para sombras) sin ctx.filter, que Safari no soporta: la sombra de un dibujo desplazado.
function sombra(fuente, blur, color = '#000') {
  const pad = Math.ceil(blur * 2);
  const c = document.createElement('canvas');
  c.width = fuente.width + pad * 2;
  c.height = fuente.height + pad * 2;
  const x = c.getContext('2d');
  const lejos = c.width + 100;
  x.shadowColor = color;
  x.shadowBlur = blur;
  x.shadowOffsetX = lejos;
  x.drawImage(fuente, pad - lejos, pad);
  return { c, pad };
}

// Sombra que proyecta una bola sobre lo de abajo (suave + contacto, hacia abajo: la luz viene de arriba),
// menos su propia silueta: así solo oscurece lo que queda debajo de su falda.
function anillo(img) {
  const suave = sombra(img, img.width * 0.05, 'rgb(72,38,26)');
  const contacto = sombra(img, img.width * 0.014, 'rgb(64,32,22)');
  const pad = suave.pad;
  const c = document.createElement('canvas');
  c.width = suave.c.width;
  c.height = suave.c.height + Math.round(img.height * 0.06);
  const x = c.getContext('2d');
  x.globalAlpha = 0.32;
  x.drawImage(suave.c, img.width * 0.01, img.height * 0.05);
  x.globalAlpha = 0.42;
  x.drawImage(contacto.c, pad - contacto.pad, pad - contacto.pad + img.height * 0.02);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'destination-out';
  x.drawImage(img, pad, pad - img.height * 0.004);
  return { c, pad };
}

// Contorno superior, cima y colores reales de la bola (para migas y fondo).
function analizar(fuente) {
  const M = Math.round((N * fuente.height) / fuente.width);
  const c = document.createElement('canvas');
  c.width = N;
  c.height = M;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(fuente, 0, 0, N, M);
  const d = x.getImageData(0, 0, N, M).data;
  const arriba = new Float32Array(N).fill(Infinity);
  const colores = [];
  let r = 0, g = 0, b = 0, n = 0;
  for (let u = 0; u < N; u++)
    for (let v = 0; v < M; v++) {
      const i = (v * N + u) * 4;
      if (d[i + 3] > 140) {
        if (arriba[u] === Infinity) arriba[u] = v / M;
        if ((u * 7 + v * 13) % 23 === 0 && colores.length < 48) colores.push(`rgb(${d[i]},${d[i + 1]},${d[i + 2]})`);
        r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
      }
    }
  let cima = Infinity;
  for (let u = Math.round(N * 0.35); u < N * 0.65; u++) cima = Math.min(cima, arriba[u]);
  return { arriba, cima, colores, medio: [r / n, g / n, b / n] };
}

// Marcador visible para un sabor sin foto (no se tiñe ninguna foto para inventar un sabor).
function marcador(nombre) {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 410;
  const x = c.getContext('2d');
  x.beginPath();
  x.ellipse(240, 220, 220, 180, 0, 0, Math.PI * 2);
  x.fillStyle = '#E9EEEF';
  x.fill();
  x.setLineDash([18, 12]);
  x.lineWidth = 6;
  x.strokeStyle = '#8FA3A8';
  x.stroke();
  x.fillStyle = '#4C6469';
  x.textAlign = 'center';
  x.font = '600 34px Figtree, system-ui, sans-serif';
  x.fillText('Foto pendiente', 240, 200);
  x.font = '700 40px Figtree, system-ui, sans-serif';
  x.fillText(nombre, 240, 252, 400);
  return c;
}

// Perfil por columnas de una capa de salsa: dónde empieza y dónde termina cada chorreado.
function perfil(img) {
  const C = 96;
  const F = Math.round((C * img.height) / img.width);
  const c = document.createElement('canvas');
  c.width = C;
  c.height = F;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, C, F);
  const d = x.getImageData(0, 0, C, F).data;
  const cols = [];
  for (let u = 0; u < C; u++) {
    let ini = -1, fin = -1;
    for (let v = 0; v < F; v++) if (d[(v * C + u) * 4 + 3] > 60) { if (ini < 0) ini = v; fin = v; }
    cols.push(ini < 0 ? null : { ini: ini / F, fin: (fin + 1) / F });
  }
  const conSalsa = cols.filter(Boolean);
  const arriba = Math.min(...conSalsa.map((k) => k.ini));
  const largoMax = Math.max(...conSalsa.map((k) => k.fin - k.ini));
  return { cols, arriba, largoMax };
}

// Piezas de un topping (componentes conexas de la capa): cada una cae por su cuenta.
function piezas(img) {
  const W = img.width, H = img.height;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, W, H).data;
  const zona = new Int32Array(W * H).fill(-1);
  const out = [];
  const pila = [];
  for (let i0 = 0; i0 < W * H; i0++) {
    if (d[i0 * 4 + 3] < 30 || zona[i0] >= 0) continue;
    let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0;
    pila.push(i0);
    zona[i0] = out.length;
    while (pila.length) {
      const j = pila.pop();
      const px = j % W, py = (j / W) | 0;
      n++;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      for (const k of [px > 0 ? j - 1 : -1, px < W - 1 ? j + 1 : -1, py > 0 ? j - W : -1, py < H - 1 ? j + W : -1])
        if (k >= 0 && zona[k] < 0 && d[k * 4 + 3] >= 30) { zona[k] = out.length; pila.push(k); }
    }
    out.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n });
  }
  // piezas muy chicas: van juntas con las vecinas (se dibujan en un solo recuadro que aparece)
  return out.filter((p) => p.n >= 6).map((p) => ({ ...p, dy: 0, giro: 0, a: 1 }));
}

export class EscenaHelado {
  constructor(canvas, { reducido = false, alCambiarFondo } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reducido = reducido;
    this.alCambiarFondo = alCambiarFondo;
    this.bolas = new Map();
    this.capas = new Map();
    // gelB / gelT: deformación blanda (la base se abre al caer, la cima se aplasta cuando le cae otra)
    this.ranuras = [0, 1, 2].map(() => ({ rec: null, y: 0, x: 0, sx: 1, sy: 1, rot: 0, a: 0, gelB: 0, gelT: 0 }));
    this.migas = [];
    this.cam = { s: 0.2, oy: 0, temblor: 0 };
    this.salsa = { id: null, p: 0, a: 0, sobre: -1 };
    this.toppings = {}; // id -> { a, sobre, piezas }
    this.estado = null;
    this.t = 0;
    this.activa = false;
    this.ultima = null;
    this.dibujar = this.dibujar.bind(this);
  }

  async preparar(sabores, salsas, toppings) {
    this.cono = await cargar(CONO.src);
    await Promise.all([
      ...sabores.map((s) => this.recurso(s)),
      ...[...salsas, ...toppings].map(async ({ id }) => {
        const pos = ref.capas[id];
        if (!pos) return;
        try {
          const img = await cargar(`/img/capas/${id}.webp`);
          const capa = { img, ...pos };
          if (id.startsWith('salsa')) capa.perfil = perfil(img);
          else capa.piezas = piezas(img);
          this.capas.set(id, capa);
        } catch { /* sin capa: el extra no se ve, pero el pedido sigue funcionando */ }
      }),
    ]);
    toppings.forEach(({ id }) => (this.toppings[id] = { a: 0, sobre: -1, piezas: this.capas.get(id)?.piezas ?? [] }));
    this.medir();
  }

  async recurso(s) {
    if (this.bolas.has(s.id)) return this.bolas.get(s.id);
    let img;
    try {
      img = s.foto ? await cargar(`/img/${s.foto}.webp`) : marcador(s.nombre);
    } catch {
      img = marcador(s.nombre);
    }
    const rec = { id: s.id, img, w: ANCHO, h: (ANCHO * img.height) / img.width, k: ANCHO / img.width, anillo: anillo(img), ...analizar(img) };
    this.bolas.set(s.id, rec);
    return rec;
  }

  medir() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.cw = r.width;
    this.ch = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
  }

  // Borde de abajo de cada bola en reposo
  bases(ids) {
    const out = [];
    let tope = 0;
    ids.forEach((id, i) => {
      const rec = this.bolas.get(id);
      const base = i === 0 ? BASE0 : tope + HUNDE * out[i - 1].h;
      out.push({ base, h: rec.h });
      tope = base - rec.h + rec.cima * rec.h;
    });
    return out;
  }

  encuadre(ids, extras = []) {
    const b = this.bases(ids);
    const ultimo = b[b.length - 1];
    const arriba = ultimo.base - ultimo.h - 150 - (extras.length ? 120 : 0);
    const s = Math.min(this.ch / (FONDO_VISIBLE - arriba), (this.cw * 0.78) / ANCHO);
    return { s, oy: FONDO_VISIBLE - this.ch / s };
  }

  // ─── Dibujo ────────────────────────────────────────────────
  encender() {
    if (this.activa) return;
    this.activa = true;
    gsap.ticker.add(this.dibujar);
  }
  apagar() {
    this.activa = false;
    gsap.ticker.remove(this.dibujar);
  }

  posicion(i) {
    const r = this.ranuras[i];
    let base = BASE0;
    let tope = 0;
    for (let j = 0; j <= i; j++) {
      const q = this.ranuras[j];
      if (!q.rec) break;
      if (j > 0) base = tope + HUNDE * this.ranuras[j - 1].rec.h;
      const comp = (1 - q.sy * asiento(j)) * q.rec.h; // la de abajo se comprime con el golpe: lo de arriba baja con ella
      tope = base + q.y - q.rec.h + q.rec.cima * q.rec.h + comp * 0.9;
    }
    const resp = this.reducido ? 0 : Math.sin(this.t * 1.6 + i * 0.9) * (0.6 / this.cam.s); // respiración ~1 px
    return { x: CX + r.x, base: base + r.y + resp };
  }

  aplicar(ctx, i, pos, r) {
    ctx.translate(pos.x, pos.base);
    if (r.rot) ctx.rotate((r.rot * Math.PI) / 180);
    ctx.scale(r.sx, r.sy * asiento(i) * (this.reducido ? 1 : 1 + Math.sin(this.t * 1.6 + i * 0.9) * 0.003));
  }

  // La bola en franjas horizontales: cada franja se ensancha distinto, como helado blando (no una imagen rígida).
  bola(ctx, rec, r = null, asentada = 0) {
    const img = rec.img;
    const gB = (r?.gelB || 0) + asentada, gT = r?.gelT || 0;
    if (Math.abs(gB) + Math.abs(gT) < 0.002) {
      ctx.drawImage(img, -rec.w / 2, -rec.h, rec.w, rec.h);
      return;
    }
    const S = 16, ih = img.height;
    for (let k = 0; k < S; k++) {
      const v0 = k / S, v1 = (k + 1) / S, v = (v0 + v1) / 2;
      const sx = 1 + gB * v * v - gB * 0.25 * (1 - v) + gT * (1 - v) * (1 - v);
      ctx.drawImage(img, 0, v0 * ih, img.width, (v1 - v0) * ih, (-rec.w / 2) * sx, -rec.h + v0 * rec.h, rec.w * sx, (v1 - v0) * rec.h + 0.8);
    }
  }

  sombraDe(ctx, rec, alfa) {
    const { anillo: a, k, w, h } = rec;
    ctx.globalAlpha = alfa;
    ctx.drawImage(a.c, -w / 2 - a.pad * k, -h - a.pad * k, a.c.width * k, a.c.height * k);
    ctx.globalAlpha = 1;
  }

  // Luz común muy suave (las fotos ya comparten luz): da vida, se mueve apenas como en un video.
  luz(ctx, arriba) {
    const W = ANCHO * 1.2, H = FONDO_VISIBLE - arriba;
    const mov = this.reducido ? 0 : Math.sin(this.t * 0.45) * 0.05;
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const g = ctx.createLinearGradient(CX - W * 0.5, arriba, CX + W * 0.5, FONDO_VISIBLE);
    g.addColorStop(0, 'rgba(255,252,246,0.07)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(38,20,24,0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(CX - W, arriba - 300, W * 2, H + 600);
    const cx = CX - W * (0.15 - mov), cy = arriba + H * 0.12;
    const r = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.5);
    r.addColorStop(0, 'rgba(255,255,255,0.07)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r;
    ctx.fillRect(CX - W, arriba - 300, W * 2, H + 600);
    ctx.restore();
  }

  dibujar(_, dtMs) {
    const dt = Math.min(0.05, (dtMs || 16) / 1000);
    this.t += dt;
    const { ctx, cam } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const s = cam.s * this.dpr;
    ctx.setTransform(s, 0, 0, s, (this.cw / 2 - CX * cam.s) * this.dpr, (-cam.oy * cam.s + cam.temblor) * this.dpr);
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(this.cono, CONO.x, CONO.y, CONO.w, CONO.h);
    const vis = this.ranuras.map((r) => r.rec && r.a > 0.001);
    let cima = -1;
    vis.forEach((v, i) => { if (v) cima = i; });
    this.ranuras.forEach((r, i) => {
      if (!vis[i]) return;
      const pos = this.posicion(i);
      ctx.save();
      this.aplicar(ctx, i, pos, r);
      ctx.globalCompositeOperation = 'source-atop';
      this.sombraDe(ctx, r.rec, r.a * (i === 0 ? 0.55 : 1));
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = r.a;
      this.bola(ctx, r.rec, r, i > 0 ? ASIENTO_BASE : 0);
      ctx.restore();
    });
    ctx.globalAlpha = 1;

    if (cima >= 0) {
      const r = this.ranuras[cima];
      const pos = this.posicion(cima);
      this.luz(ctx, pos.base - r.rec.h);
      ctx.save();
      this.aplicar(ctx, cima, pos, r);
      this.dibujarSalsa(ctx, r.rec);
      this.dibujarToppings(ctx, r.rec, r.a);
      ctx.restore();
    }

    this.dibujarMigas(ctx, dt);
    ctx.globalAlpha = 1;
    this.publicar();
  }

  // Rectángulo de una capa sobre la bola (coordenadas locales: origen al centro de la base de la bola)
  rect(capa, rec) {
    return { x: -rec.w / 2 + capa.x * rec.w, y: -rec.h + capa.y * rec.h, w: capa.w * rec.w, h: capa.h * rec.h };
  }

  // ─── Salsa real que se derrama ─────────────────────────────
  // Cada columna del chorreado avanza a su ritmo: primero cubre la cima, después baja por cada gota.
  dibujarSalsa(ctx, rec) {
    const S = this.salsa;
    const capa = S.id && this.capas.get(S.id);
    if (!capa || S.a <= 0.001 || S.p <= 0) return;
    const R = this.rect(capa, rec);
    ctx.save();
    ctx.globalAlpha = S.a;
    ctx.globalCompositeOperation = 'source-atop'; // solo sobre el helado (y la bola de abajo si llega)
    if (S.p < 1) {
      const { cols, arriba, largoMax } = capa.perfil;
      const n = cols.length;
      const camino = new Path2D();
      const abajo = [];
      let primero = true;
      cols.forEach((k, u) => {
        const x = R.x + ((u + 0.5) / n) * R.w;
        if (!k) { abajo.push([x, R.y]); if (primero) { camino.moveTo(x, R.y - 4); primero = false; } else camino.lineTo(x, R.y - 4); return; }
        const xn = Math.abs(u / n - 0.5) * 2;
        const espera = 0.06 + (k.ini - arriba) * 1.4 + xn * 0.12;
        const dura = 0.3 + 0.62 * ((k.fin - k.ini) / largoMax);
        const t = Math.max(0, Math.min(1, (S.p - espera) / dura));
        const e = 1 - Math.pow(1 - t, 2.2); // empieza rápido y se frena al final de la gota
        const yTop = R.y + k.ini * R.h - 6;
        if (primero) { camino.moveTo(x, yTop); primero = false; } else camino.lineTo(x, yTop);
        abajo.push([x, R.y + (k.ini + (k.fin - k.ini) * e) * R.h]);
      });
      for (let u = abajo.length - 1; u >= 0; u--) camino.lineTo(abajo[u][0], abajo[u][1]);
      camino.closePath();
      ctx.clip(camino);
    }
    ctx.drawImage(capa.img, R.x, R.y, R.w, R.h);
    ctx.restore();
  }

  // ─── Toppings reales: cada pieza cae, gira, rebota y queda apoyada ─────
  dibujarToppings(ctx, rec, alfaBola) {
    for (const [id, T] of Object.entries(this.toppings)) {
      const capa = this.capas.get(id);
      if (!capa || T.a <= 0.001) continue;
      const R = this.rect(capa, rec);
      const kx = R.w / capa.img.width, ky = R.h / capa.img.height;
      for (const p of T.piezas) {
        if (p.a <= 0.001) continue;
        ctx.save();
        ctx.globalAlpha = T.a * p.a * alfaBola;
        const cx = R.x + (p.x + p.w / 2) * kx, cy = R.y + (p.y + p.h / 2) * ky + p.dy;
        ctx.translate(cx, cy);
        if (p.giro) ctx.rotate((p.giro * Math.PI) / 180);
        ctx.drawImage(capa.img, p.x, p.y, p.w, p.h, (-p.w / 2) * kx, (-p.h / 2) * ky, p.w * kx, p.h * ky);
        ctx.restore();
      }
    }
  }

  // ─── Migas ─────────────────────────────────────────────────
  golpe(i, rec) {
    if (this.reducido) return;
    const pos = this.posicion(i);
    const y = pos.base - rec.h * 0.1;
    const n = Math.min(22, MAX_MIGAS - this.migas.length);
    for (let k = 0; k < n; k++) {
      const lado = k % 2 ? 1 : -1;
      this.migas.push({
        x: pos.x + lado * rec.w * (0.28 + Math.random() * 0.2),
        y: y - Math.random() * rec.h * 0.1,
        vx: lado * (260 + Math.random() * 760),
        vy: -(300 + Math.random() * 760),
        r: 8 + Math.random() * 18,
        giro: Math.random() * 6,
        vg: (Math.random() - 0.5) * 12,
        vida: 0,
        dura: 0.75 + Math.random() * 0.5,
        color: k % 5 === 0 ? '#F4EAD9' : rec.colores[(k * 5) % rec.colores.length] || '#ddd',
        forma: Array.from({ length: 6 }, (_, j) => 0.65 + ((k * 13 + j * 29) % 10) / 22),
      });
    }
  }

  dibujarMigas(ctx, dt) {
    if (!this.migas.length) return;
    const G = 3000;
    this.migas = this.migas.filter((m) => (m.vida += dt) < m.dura);
    for (const m of this.migas) {
      m.vy += G * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vx *= 0.985;
      m.giro += m.vg * dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (m.dura - m.vida) / 0.25);
      ctx.translate(m.x, m.y);
      ctx.rotate(m.giro);
      ctx.fillStyle = m.color;
      ctx.beginPath();
      m.forma.forEach((f, j) => {
        const a = (j / 6) * Math.PI * 2;
        j ? ctx.lineTo(Math.cos(a) * m.r * f, Math.sin(a) * m.r * f) : ctx.moveTo(Math.cos(a) * m.r * f, Math.sin(a) * m.r * f);
      });
      ctx.fill();
      ctx.restore();
    }
  }

  // Lo que se ve en la escena, en atributos del canvas (para las pruebas y para depurar).
  publicar() {
    const quietas = this.ranuras.filter((r) => r.rec && r.a > 0.99 && Math.abs(r.y) < 1);
    const S = this.salsa;
    const tops = Object.entries(this.toppings).filter(([, T]) => T.a > 0.99).map(([id]) => id);
    const txt = [quietas.map((r) => r.rec.id).join(','), S.id && S.a > 0.99 && S.p >= 1 ? S.id : '', tops.join(',')].join('|');
    if (txt === this.publicado) return;
    this.publicado = txt;
    const [sab, sal, top] = txt.split('|');
    const d = this.canvas.dataset;
    d.bolas = sab ? sab.split(',').length : 0;
    d.sabores = sab;
    d.salsa = sal;
    d.toppings = top;
  }

  // ─── Cambios de estado ─────────────────────────────────────
  // Recibe { cantidad, elegidos, salsa, extras } y anima solo lo que cambió.
  actualizar(nuevo, { animar = true } = {}) {
    const ant = this.estado;
    this.estado = { ...nuevo, elegidos: nuevo.elegidos.slice(0, nuevo.cantidad), extras: [...nuevo.extras] };
    const ids = this.estado.elegidos;
    const mover = animar && !this.reducido;
    const cuadro = this.encuadre(ids, nuevo.extras);
    this.alCambiarFondo?.(this.bolas.get(ids[ids.length - 1]).medio, mover);

    if (!ant || !mover) {
      // Todo en su lugar (primera vez, sin animación o movimiento reducido)
      this.ultima?.kill();
      gsap.killTweensOf([this.cam, ...this.ranuras, this.salsa, ...Object.values(this.toppings)]);
      this.ranuras.forEach((r, i) => {
        r.rec = i < ids.length ? this.bolas.get(ids[i]) : null;
        Object.assign(r, { y: 0, x: 0, sx: 1, sy: 1, rot: 0, gelB: 0, gelT: 0 });
        if (!ant || !this.reducido) r.a = r.rec ? 1 : 0;
      });
      const fade = ant && this.reducido ? 0.3 : 0;
      Object.assign(this.cam, cuadro);
      this.ponerExtras(ant, false, fade);
      if (fade) this.ranuras.forEach((r) => gsap.to(r, { a: r.rec ? 1 : 0, duration: fade }));
      return;
    }

    // Desde qué bola hay que rehacer la pila
    let desde = Math.min(ant.elegidos.length, ids.length);
    for (let i = 0; i < desde; i++) if (ant.elegidos[i] !== ids[i]) { desde = i; break; }
    const cambiaPila = desde < Math.max(ant.elegidos.length, ids.length);

    if (!cambiaPila) {
      gsap.to(this.cam, { s: cuadro.s, oy: cuadro.oy, duration: 0.6, ease: 'power2.inOut' });
      // si hay una pila cayendo, ella pondrá los extras al terminar
      if (this.ultima && this.ultima.progress() < 1) return;
      this.ponerExtras(ant, true);
      return;
    }

    const tl = gsap.timeline();
    // 1) salsa y toppings se recogen; lo de arriba (desde la bola que cambia) se eleva y sale
    tl.to([this.salsa, ...Object.values(this.toppings)], { a: 0, duration: 0.2 }, 0);
    const sale = this.ranuras.slice(desde).filter((r) => r.rec && r.a > 0).reverse();
    sale.forEach((r, k) => {
      tl.to(r, { y: -1600, duration: 0.45, ease: 'power2.in' }, k * 0.06);
      tl.to(r, { a: 0, duration: 0.2, ease: 'none' }, k * 0.06 + 0.25);
    });
    tl.add(() => {
      this.ranuras.forEach((r, i) => {
        if (i < desde) return;
        r.rec = i < ids.length ? this.bolas.get(ids[i]) : null;
        Object.assign(r, { y: -1600, a: 0, sx: 1, sy: 1, rot: 0, gelB: 0, gelT: 0 });
      });
    });
    // 2) la cámara encuadra la pila nueva
    tl.to(this.cam, { s: cuadro.s, oy: cuadro.oy, duration: 0.6, ease: 'power2.inOut' }, sale.length ? '-=0.15' : 0);
    // 3) caen una a una
    for (let i = desde; i < ids.length; i++) tl.add(this.caida(i), '-=0.35');
    // 4) lo último que eligieron (pudieron tocar salsas o toppings mientras caía)
    tl.add(() => this.ponerExtras(null, true));
    this.encolar(tl);
  }

  // Si todavía hay una animación de la pila en curso, la nueva espera su turno (sin saltos).
  encolar(tl) {
    const prev = this.ultima;
    if (prev && prev.progress() < 1) tl.delay(Math.max(0, prev.endTime() - tl.startTime()));
    this.ultima = tl;
  }

  redimensionar() {
    this.medir();
    if (this.estado) Object.assign(this.cam, this.encuadre(this.estado.elegidos, this.estado.extras));
  }

  // Una bola cae con gravedad, se estira, se aplasta al tocar, la pila cede y saltan migas.
  caida(i) {
    const r = this.ranuras[i];
    const tl = gsap.timeline();
    tl.set(r, { y: -1600, a: 1, sx: 0.98, sy: 1.03, gelB: -0.03, rot: i % 2 ? 2 : -2 })
      .to(r, { y: 0, rot: 0, duration: 0.62, ease: 'power2.in' })
      .addLabel('golpe')
      .add(() => r.rec && this.golpe(i, r.rec), 'golpe')
      .to(r, { sy: 0.94, sx: 1.02, gelB: 0.1, duration: 0.07, ease: 'power1.out' }, 'golpe')
      .to(r, { sy: 1, sx: 1, gelB: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)' }, 'golpe+=0.07');
    for (let j = 0; j < i; j++) {
      const q = this.ranuras[j];
      const cede = 0.03 / (i - j);
      tl.to(q, { sy: 1 - cede, gelT: cede * 1.8, gelB: cede * 0.8, duration: 0.08, ease: 'power1.out' }, 'golpe')
        .to(q, { sy: 1, gelT: 0, gelB: 0, duration: 0.6, ease: 'elastic.out(1, 0.45)' }, 'golpe+=0.08');
    }
    tl.to(this.cam, { keyframes: [{ temblor: 3, duration: 0.05 }, { temblor: 0, duration: 0.4, ease: 'elastic.out(1, 0.4)' }] }, 'golpe');
    return tl;
  }

  // Salsa y toppings sobre la bola de arriba, según el último estado elegido.
  // ant = estado anterior (para saber qué cambió); null = se vuelve a echar todo (la pila cambió).
  ponerExtras(ant, animar, fade = 0) {
    const e = this.estado;
    const cima = e.elegidos.length - 1;
    const S = this.salsa;
    const nuevaPila = !ant || S.sobre !== cima;

    // Salsa
    if (e.salsa) {
      const nueva = nuevaPila || S.id !== e.salsa || S.a < 0.99;
      if (nueva) {
        gsap.killTweensOf(S);
        Object.assign(S, { id: e.salsa, sobre: cima });
        if (animar) gsap.fromTo(S, { p: 0, a: 1 }, { p: 1.0001, duration: 1.75, ease: 'none' });
        else { S.p = 1.0001; gsap.fromTo(S, { a: fade ? 0 : 1 }, { a: 1, duration: fade }); }
      }
    } else if (S.id) {
      gsap.killTweensOf(S);
      gsap.to(S, { a: 0, duration: animar ? 0.3 : fade, onComplete: () => { S.id = null; } });
    }

    // Toppings: después de la salsa (si se está derramando), cada pieza cae por su cuenta
    const conSalsaNueva = e.salsa && S.p < 1;
    Object.entries(this.toppings).forEach(([id, T]) => {
      const quiere = e.extras.includes(id);
      if (quiere && (nuevaPila || T.a < 0.99 || T.sobre !== cima)) {
        gsap.killTweensOf([T, ...T.piezas]);
        T.sobre = cima;
        T.a = 1;
        if (!animar) {
          T.piezas.forEach((p) => Object.assign(p, { dy: 0, giro: 0, a: 1 }));
          gsap.fromTo(T, { a: fade ? 0 : 1 }, { a: 1, duration: fade });
          return;
        }
        const espera = conSalsaNueva ? 0.9 : 0;
        T.piezas.forEach((p) => {
          const d = 0.42 + Math.random() * 0.2;
          const desde = 500 + Math.random() * 600;
          const delay = espera + Math.random() * 0.45;
          p.dy = -desde;
          p.a = 0;
          p.giro = (Math.random() - 0.5) * 90;
          gsap.to(p, { a: 1, duration: 0.08, delay });
          gsap.to(p, { keyframes: [{ dy: 0, duration: d, ease: 'power2.in' }, { dy: -14, duration: 0.1, ease: 'power1.out' }, { dy: 0, duration: 0.12, ease: 'power1.in' }], delay });
          gsap.to(p, { giro: 0, duration: d + 0.05, ease: 'power1.out', delay });
        });
      } else if (!quiere && T.a > 0) {
        gsap.killTweensOf([T, ...T.piezas]);
        if (animar) {
          T.piezas.forEach((p) => gsap.to(p, { dy: -40 - Math.random() * 60, a: 0, duration: 0.3, ease: 'power1.in', delay: Math.random() * 0.12 }));
          gsap.to(T, { a: 0, duration: 0.45 });
        } else gsap.to(T, { a: 0, duration: fade });
      }
    });
  }

  // Entrada: como en el video, la primera bola ya está en el cono y las de arriba caen una a una.
  entrada() {
    if (this.reducido || !this.estado) return;
    const n = this.estado.elegidos.length;
    const desde = n > 1 ? 1 : 0;
    this.ranuras.forEach((r, i) => { if (i >= desde) Object.assign(r, { a: 0, y: -1600 }); });
    this.salsa.a = 0;
    Object.values(this.toppings).forEach((T) => (T.a = 0));
    const tl = gsap.timeline({ delay: 0.25 });
    for (let i = desde; i < n; i++) tl.add(this.caida(i), i > desde ? '+=0.25' : 0);
    tl.add(() => this.ponerExtras(null, true));
    this.encolar(tl);
  }

  destruir() {
    this.apagar();
    this.ultima?.kill();
    gsap.killTweensOf([this.cam, ...this.ranuras, this.salsa, ...Object.values(this.toppings)]);
  }
}
