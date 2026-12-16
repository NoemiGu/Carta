// Helado artesanal en WebGL2, con todo lo hecho en Blender (carpeta blender/).
//   · Bola: un solo render sin color, en capas de luz, brillo y trozos. Aquí se pinta con los tonos del sabor.
//   · Salsa: líquido con grosor que corre por el mapa de recorrido; refleja las luces del estudio de Blender.
//   · Toppings: piezas 3D que caen, rebotan y quedan apoyadas sobre el relieve de la bola.
// Mundo = px de "helado 1 bolita.png" (1752×2336). GSAP mueve los valores; este archivo los dibuja.
import gsap from 'gsap';
import ref from '../../../scripts/constructores/escena-ref.json';
import piezas3d from '../../data/moldesToppings.json';
import { puestos, tonosDe, tonosDeColor, aRgb } from '../../data/helado.js';
import * as G from './helado3d.glsl.js';

const { moldes, vertices } = piezas3d;
const DIR = '/img/helado3d';
const CONO = ref.cono;
const AN = ref.bola.w, AL = ref.bola.h;
const CX = ref.bola.x + AN / 2; // eje de la pila
const BASE0 = ref.bola.y + AL + 12;
const HUNDE = 0.4; // cuánto se asienta cada bola en la de abajo
const FONDO_VISIBLE = 2290;
const CAJA = [-AN / 2 - 14, -AL - 14, 1340, 1114]; // encuadre de la textura respecto a la base de la bola
const ESC = 1340 / 402;
const CAJA_SALSA = [CAJA[0], CAJA[1] - 20 * ESC, 1340, 354 * ESC];
const SALSAS = ['salsa-chocolate', 'salsa-manjar', 'salsa-frutilla']; // figuras disponibles (filas de salsas.webp)
const U = AN / 544;
const LEJOS = -1700;
const MAX = 400; // piezas por dibujo

const cargar = (src) =>
  new Promise((ok, mal) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => mal(new Error(`No cargó ${src}`));
    i.src = src;
  });
const lerp = (a, b, t) => a + (b - a) * t;
// Azar con semilla: los toppings quedan siempre en el mismo lugar
const azar = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const semilla = (txt) => [...txt].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);

// ─── Giros (cuaterniones) ───
const qEje = (x, y, z, a) => {
  const l = Math.hypot(x, y, z) || 1, s = Math.sin(a / 2) / l;
  return [x * s, y * s, z * s, Math.cos(a / 2)];
};
const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
// Gira el eje Z hasta la normal n
const qHacia = (n) => {
  const a = Math.acos(Math.max(-1, Math.min(1, n[2])));
  return a < 1e-4 ? [0, 0, 0, 1] : qEje(-n[1], n[0], 0, a);
};

export class EscenaHelado3D {
  constructor(canvas, { reducido = false, alCambiarFondo } = {}) {
    this.canvas = canvas;
    this.reducido = reducido;
    this.alCambiarFondo = alCambiarFondo;
    this.sabores = new Map();
    // gelB / gelT: deformación blanda (la base se abre al caer, la cima se aplasta). mez: avance del cambio de sabor A → B
    this.ranuras = [0, 1, 2].map(() => ({ id: null, A: null, B: null, mez: 1, y: 0, sx: 1, sy: 1, rot: 0, a: 0, gelB: 0, gelT: 0 }));
    this.capasSalsa = [0, 1].map(() => ({ id: null, p: 0, fin: 0, a: 0, mov: 0, sobre: -1 }));
    this.actualSalsa = 0;
    this.toppings = {};
    this.migas = [];
    this.cam = { s: 0.2, oy: 0, temblor: 0 };
    this.estado = null;
    this.t = 0;
    this.activa = false;
    this.ultima = null;
    this.dibujar = this.dibujar.bind(this);
    this.perdido = (e) => { e.preventDefault(); this.roto = true; };
    this.vuelve = () => { this.montar(); this.roto = false; };
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!this.gl || !(this.gl.getExtension('EXT_color_buffer_float') || this.gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('sin WebGL2');
    canvas.addEventListener('webglcontextlost', this.perdido);
    canvas.addEventListener('webglcontextrestored', this.vuelve);
  }

  async preparar(sabores, salsas, toppings) {
    const [luz, forma, alto, mapa, esfera, cono, bin] = await Promise.all([
      ...['luz', 'forma', 'alto', 'salsas', 'esfera'].map((n) => cargar(`${DIR}/${n}.webp`)),
      cargar('/img/cono-ref.webp'),
      fetch(`${DIR}/toppings.bin`).then((r) => { if (!r.ok) throw new Error('No cargó toppings.bin'); return r.arrayBuffer(); }),
    ]);
    this.img = { luz, forma, mapa, esfera, cono };
    this.bin = bin;
    this.relieve(alto);
    sabores.forEach((s) => this.sabores.set(s.id, this.receta(s)));
    this.salsas = new Map(salsas.map((s) => [s.id, { color: aRgb(s.color), fila: Math.max(0, SALSAS.indexOf(s.forma ?? s.id)) }]));
    toppings.forEach((t) => (this.toppings[t.id] = { a: 0, t0: 0, sale: null, sobre: -1, brillo: t.brillo ?? 0.5, piezas: this.esparcir(t) }));
    this.montar();
    this.medir();
  }

  // Un sabor = sus tonos + (si lleva) trozos grandes y motas
  receta(s) {
    const plano = (t) => new Float32Array(t.flat());
    const t = tonosDe(s), g = s.trozos, c = s.motas;
    return {
      t: plano(t),
      g: plano(g ? tonosDeColor(g.color) : t),
      c: plano(c ? tonosDeColor(c) : t),
      hay: [g ? Math.min(1, g.cantidad ?? 0.6) + 0.02 : 0, c ? 1 : 0, g?.brillo ?? 1],
      medio: t[3].map((v) => v * 255),
    };
  }

  // Alturas y normales del relieve (para apoyar los toppings y dar volumen a la salsa)
  relieve(img) {
    const w = img.width, h = img.height;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, w, h).data;
    const z = new Float32Array(w * h), o = new Float32Array(w * h * 4);
    for (let i = 0; i < w * h; i++) z[i] = ((d[i * 4] * 256 + d[i * 4 + 1]) / 65535) * 260 * U;
    const paso = 1340 / w, e = 2;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        const i0 = Math.max(0, i - e), i1 = Math.min(w - 1, i + e), j0 = Math.max(0, j - e), j1 = Math.min(h - 1, j + e);
        const nx = -(z[j * w + i1] - z[j * w + i0]) / ((i1 - i0) * paso), ny = (z[j1 * w + i] - z[j0 * w + i]) / ((j1 - j0) * paso);
        const l = Math.hypot(nx, ny, 1);
        o.set([nx / l, ny / l, 1 / l, z[k]], k * 4);
      }
    this.alto = { w, h, o };
  }

  // [nx, ny, nz, altura] de la bola en un punto local (px; origen en el centro de la base)
  apoyo(x, y) {
    const { w, h, o } = this.alto;
    const i = Math.max(0, Math.min(w - 1, Math.round(((x - CAJA[0]) / CAJA[2]) * w)));
    const j = Math.max(0, Math.min(h - 1, Math.round(((y - CAJA[1]) / CAJA[3]) * h)));
    return o.subarray((j * w + i) * 4, (j * w + i) * 4 + 4);
  }

  // ─── Reparte las piezas de un topping: montón arriba, algunas por delante y otras en la falda ───
  esparcir(top) {
    const r = azar(semilla(top.id));
    const out = [];
    const cx = CAJA[0] + 14 + 270 * U, cy = CAJA[1] + 14 + 212 * U, R = 214 * U;
    const lista = (top.piezas ?? [])
      .flatMap((p) => Array.from({ length: p.n }, (_, k) => ({ ...p, k, tam: lerp(p.tam[0], p.tam[1], r()) * 1.18 })))
      .sort((a, b) => b.tam - a.tam);
    for (const p of lista) {
      let mejor = null;
      for (let k = 0; k < 26; k++) {
        let x, y, z = 0, n = null;
        if (p.zona === 'falda') {
          const a = lerp(0.12, 0.88, r()) * Math.PI;
          x = cx + Math.cos(a) * 246 * U;
          y = cy + Math.sin(a) * 186 * U;
        } else {
          const f = p.zona === 'frente' ? lerp(0.85, 1.75, r()) : Math.pow(r(), 0.62) * 1.02;
          const a = p.zona === 'frente' ? lerp(0.1, 0.9, r()) * Math.PI : lerp(-0.12, 1.12, r()) * Math.PI;
          n = [Math.sin(f) * Math.cos(a), Math.cos(f), Math.sin(f) * Math.sin(a)];
          x = cx + n[0] * R;
          y = cy - n[1] * R;
          z = n[2] * R;
        }
        if (!n || n[2] > 0.25) {
          const q = this.apoyo(x, y);
          n = [q[0], q[1], q[2]];
          z = q[3];
        }
        const hueco = out.reduce((m, o) => Math.min(m, Math.hypot(o.sx - x, o.sy - y, (o.sz - z) * 0.8) - (o.tam + p.tam) * 0.62), 1e3);
        if (!mejor || hueco > mejor.hueco) mejor = { x, y, z, n, hueco };
        if (hueco > 0) break;
      }
      const { x, y, z, n, hueco } = mejor;
      const sube = p.tam * (p.hunde ?? 0.35) + Math.max(0, -hueco) * 0.75; // si no cabe, se monta sobre las otras
      const q = qMul(qEje(r() - 0.5, r() - 0.5, r() - 0.5, (r() - 0.5) * 0.9), qMul(qHacia(n), qMul(qEje(0, 0, 1, r() * 6.283), p.molde.startsWith('rizo') ? qEje(1, 0, 0, 1.35) : [0, 0, 0, 1])));
      const tinte = Array.isArray(p.tinte) ? p.tinte[p.k % p.tinte.length] : p.tinte;
      out.push({
        molde: p.molde, tam: p.tam, q, c: tinte ? aRgb(tinte) : [1, 1, 1],
        x: x + n[0] * sube, y: y - n[1] * sube, z: z + n[2] * sube, sx: x, sy: y, sz: z,
        // caída: cuándo sale, cuánto demora, dónde toca primero, cuánto salta y cómo gira
        d: r() * 0.75 + (p.tam < 18 ? 0.2 : 0), t1: lerp(0.5, 0.66, r()), t2: lerp(0.15, 0.23, r()), t3: 0.1,
        lado: Math.sign(n[0] || r() - 0.5), dx: (r() - 0.5) * 150, dz: 40 + r() * 160, ix: lerp(14, 46, r()), iy: -lerp(8, 34, r()),
        h2: lerp(22, 62, r()), h3: lerp(4, 12, r()), eje: [r() - 0.5, r() - 0.5, r() - 0.5], vel: lerp(5, 13, r()) * (r() < 0.5 ? -1 : 1),
      });
    }
    return out;
  }

  // Dónde está una pieza t segundos después de soltarla (cae con gravedad, rebota cuesta abajo y se queda)
  pieza(p, t, sale, out) {
    let { x, y, z } = p;
    let a = 1, g = 0;
    const ix = -p.lado * p.ix;
    t -= p.d;
    if (t < 0) return false;
    if (t < p.t1) {
      const k = t / p.t1;
      x += ix + p.dx * (1 - k);
      y += p.iy + (LEJOS + 300) * (1 - k * k);
      z += p.dz * (1 - k);
      g = p.vel * ((1 - k) * p.t1 + 0.14);
      a = Math.min(1, k * 8);
    } else if (t < p.t1 + p.t2) {
      const k = (t - p.t1) / p.t2;
      x += ix * (1 - k);
      y += p.iy * (1 - k) - p.h2 * 4 * k * (1 - k);
      z += p.h2 * 2 * k * (1 - k);
      g = p.vel * 0.14 * (1 - k * 0.8);
    } else if (t < p.t1 + p.t2 + p.t3) {
      const k = (t - p.t1 - p.t2) / p.t3;
      y -= p.h3 * 4 * k * (1 - k);
      g = p.vel * 0.028 * (1 - k);
    }
    if (sale != null) {
      // se retiran rodando hacia afuera
      const s = Math.max(0, sale - p.d * 0.22);
      x += p.lado * 420 * s;
      y += -330 * s + 2900 * s * s;
      z += 260 * s;
      g += p.vel * s;
      a *= 1 - Math.max(0, Math.min(1, (s - 0.22) / 0.26));
    }
    if (a <= 0.003) return false;
    out.x = x; out.y = y; out.z = z; out.a = a;
    out.h = Math.hypot(y - p.y, (x - p.x) * 0.5);
    out.q = g ? qMul(qEje(...p.eje, g), p.q) : p.q;
    return true;
  }

  // ─── GPU ───────────────────────────────────────────────────
  montar() {
    const gl = this.gl;
    const prog = (v, f) => {
      const p = gl.createProgram();
      for (const [tipo, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(tipo);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      ['aP', 'aN', 'aC', 'iP', 'iR', 'iC'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(p, i).name;
        u[n.replace('[0]', '')] = gl.getUniformLocation(p, n);
      }
      return { p, u };
    };
    this.P = {
      bola: prog(G.vBola, G.fBola), cono: prog(G.vBola, G.fCono), grosor: prog(G.vPlano, G.fGrosor), suave: prog(G.vPlano, G.fSuave),
      salsa: prog(G.vBola, G.fSalsa), pieza: prog(G.vPieza, G.fPieza), mancha: prog(G.vMancha, G.fMancha),
    };
    const tex = (src, lod = 0) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      this.filtro(lod);
      return t;
    };
    const { luz, forma, mapa, esfera, cono } = this.img;
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const tCono = tex(cono, 3);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.T = { luz: tex(luz, 2), forma: tex(forma, 2), mapa: tex(mapa), esfera: tex(esfera), cono: tCono, sombra: tex(this.siluetas(forma)), alto: gl.createTexture() };
    gl.bindTexture(gl.TEXTURE_2D, this.T.alto);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.alto.w, this.alto.h, 0, gl.RGBA, gl.FLOAT, this.alto.o);
    this.filtro(0);
    this.capasSalsa.forEach((S) => {
      S.b = [0, 1].map(() => this.lienzo(402, 354));
      S.sucia = true;
    });

    // Geometría: una tira de 24 pasos (deformación blanda), las piezas y sus manchas de sombra
    const tira = [];
    for (let i = 0; i <= 24; i++) tira.push(0, i / 24, 1, i / 24);
    const bufer = (tipo, datos) => {
      const b = gl.createBuffer();
      gl.bindBuffer(tipo, b);
      gl.bufferData(tipo, datos, gl.STATIC_DRAW);
    };
    const atributo = (i, n, tipo, norma, paso, desde) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, tipo, norma, paso, desde);
    };
    const porInstancia = () => [3, 4, 5].forEach((l) => { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); });
    this.vTira = gl.createVertexArray();
    gl.bindVertexArray(this.vTira);
    bufer(gl.ARRAY_BUFFER, new Float32Array(tira));
    atributo(0, 2, gl.FLOAT, false, 0, 0);
    this.bInst = gl.createBuffer();
    this.inst = new Float32Array(12 * MAX);
    const corte = vertices * 16;
    this.vPiezas = gl.createVertexArray();
    gl.bindVertexArray(this.vPiezas);
    bufer(gl.ARRAY_BUFFER, new Uint8Array(this.bin, 0, corte));
    atributo(0, 3, gl.SHORT, true, 16, 0);
    atributo(1, 3, gl.BYTE, true, 16, 8);
    atributo(2, 3, gl.UNSIGNED_BYTE, true, 16, 12);
    bufer(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(this.bin, corte));
    porInstancia();
    this.vManchas = gl.createVertexArray();
    gl.bindVertexArray(this.vManchas);
    bufer(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    atributo(0, 2, gl.FLOAT, false, 0, 0);
    porInstancia();
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  filtro(lod) {
    const gl = this.gl, T = gl.TEXTURE_2D;
    if (lod) gl.generateMipmap(T);
    gl.texParameteri(T, gl.TEXTURE_MAX_LOD, lod);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, lod ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  lienzo(w, h) {
    const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    this.filtro(0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f, w, h };
  }

  // Silueta de la bola desenfocada (R: contacto, G: suave) para la sombra que deja sobre lo de abajo.
  // Se suaviza a mano porque Safari no soporta ctx.filter.
  siluetas(forma) {
    const W = 246, H = 217, c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    // caja de 1968×1738 que parte en (-984, -1410), igual que en el shader
    x.drawImage(forma, 0, 0, forma.width, forma.height / 2, ((CAJA[0] + 984) / 1968) * W, ((CAJA[1] + 1410) / 1738) * H, (1340 / 1968) * W, (1114 / 1738) * H);
    const im = x.getImageData(0, 0, W, H), base = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) base[i] = im.data[i * 4 + 3] ? im.data[i * 4] : 0;
    const suavizar = (a, r) => {
      for (let vez = 0; vez < 3; vez++)
        for (const [n, m, p, q] of [[H, W, 1, W], [W, H, W, 1]]) {
          const b = new Float32Array(a.length);
          for (let j = 0; j < n; j++) {
            let s = 0;
            for (let i = -r; i < m; i++) {
              if (i + r < m) s += a[j * q + (i + r) * p];
              if (i - r - 1 >= 0) s -= a[j * q + (i - r - 1) * p];
              if (i >= 0) b[j * q + i * p] = s / (2 * r + 1);
            }
          }
          a = b;
        }
      return a;
    };
    const r = suavizar(base, 2), g = suavizar(base, 7);
    for (let i = 0; i < W * H; i++) im.data.set([r[i], g[i], 0, 255], i * 4);
    return im;
  }

  medir() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cw = r.width;
    this.ch = r.height;
    const w = Math.max(1, Math.round(r.width * this.dpr)), h = Math.max(1, Math.round(r.height * this.dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  encuadre(n, extras = []) {
    const arriba = BASE0 - AL - (n - 1) * AL * (1 - HUNDE) - 150 - (extras.length ? 70 : 0);
    const s = Math.min(this.ch / (FONDO_VISIBLE - arriba), (this.cw * 0.78) / AN);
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

  // Base de la bola i: si la de abajo se comprime, lo de arriba baja con ella
  base(i) {
    let y = BASE0;
    for (let j = 0; j < i; j++) y -= AL * (1 - HUNDE) * this.ranuras[j].sy;
    return y + this.ranuras[i].y;
  }

  usar(P, texs = {}) {
    const gl = this.gl;
    gl.useProgram(P.p);
    Object.entries(texs).forEach(([n, t], k) => {
      gl.activeTexture(gl.TEXTURE0 + k);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(P.u[n], k);
    });
    if (P.u.uCam) {
      gl.uniform4f(P.u.uCam, this.cam.s, this.cw / 2 - CX * this.cam.s, this.cam.temblor - this.cam.oy * this.cam.s, 0);
      gl.uniform2f(P.u.uPant, this.cw, this.ch);
    }
    return P.u;
  }

  ubicar(u, i) {
    const gl = this.gl;
    if (i < 0) {
      gl.uniform4f(u.uPos, 0, 0, 1, 1);
      gl.uniform3f(u.uDef, 0, 0, 0);
      return;
    }
    const r = this.ranuras[i], resp = this.reducido ? 0 : Math.sin(this.t * 1.6 + i * 0.9) * 0.0022; // respira ~1 px
    gl.uniform4f(u.uPos, CX, this.base(i), r.sx * (1 - resp * 0.4), r.sy * (1 + resp));
    gl.uniform3f(u.uDef, (r.rot * Math.PI) / 180 + [0, 0.022, -0.018][i], r.gelB, r.gelT);
  }

  // Sombras de las dos bolas de encima sobre la i (o sobre el cono, con i = -1)
  sombras(u, i) {
    const v = new Float32Array(8);
    for (let k = 0; k < 2; k++) {
      const r = this.ranuras[i + 1 + k];
      if (!r || r.a < 0.01) continue;
      v.set([CX, this.base(i + 1 + k), 1, r.a * Math.max(0, 1 - Math.abs(r.y) / 420) * (i < 0 ? 0.8 : 1)], k * 4);
    }
    this.gl.uniform4fv(u.uSob, v);
  }

  tira(u, caja) {
    const gl = this.gl;
    if (caja) gl.uniform4f(u.uCaja, ...caja);
    gl.bindVertexArray(this.vTira);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 50);
  }

  dibujar(_, dtMs) {
    if (this.roto) return;
    const dt = Math.min(0.05, (dtMs || 16) / 1000), { gl, P, T } = this;
    this.t += dt;
    gl.disable(gl.DEPTH_TEST);
    this.capasSalsa.forEach((S) => this.fluir(S));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);

    let u = this.usar(P.cono, { uTex: T.cono, uSombra: T.sombra });
    this.ubicar(u, -1);
    this.sombras(u, -1);
    this.tira(u, [CONO.x, CONO.y, CONO.w, CONO.h]);

    this.ranuras.forEach((r, i) => {
      if (!r.B || r.a <= 0.003) return;
      u = this.usar(P.bola, { uLuz: T.luz, uForma: T.forma, uAlto: T.alto, uSombra: T.sombra });
      this.ubicar(u, i);
      this.sombras(u, i);
      gl.uniform1f(u.uAlfa, r.a);
      gl.uniform1f(u.uMez, r.mez);
      gl.uniform1f(u.uZ, -34); // un poco atrás: los toppings se asoman sobre el relieve fino
      gl.uniform1f(u.uGiroIds, i * 0.37); // cada bola muestra otros trozos
      gl.uniform1fv(u.uQ, puestos);
      for (const [l, s] of [['A', r.A ?? r.B], ['B', r.B]]) {
        gl.uniform3fv(u[`uT${l}`], s.t);
        gl.uniform3fv(u[`uG${l}`], s.g);
        gl.uniform3fv(u[`uC${l}`], s.c);
        gl.uniform3fv(u[`uHay${l}`], s.hay);
      }
      this.tira(u, CAJA);
      this.dibujarExtras(i, r);
    });
    this.dibujarMigas(dt);
    gl.bindVertexArray(null);
    this.publicar();
  }

  // Salsa y toppings apoyados en la bola i
  dibujarExtras(i, r) {
    const { gl, P, T } = this;
    gl.depthMask(false);
    for (const k of [1 - this.actualSalsa, this.actualSalsa]) {
      const S = this.capasSalsa[k];
      if (!S.id || S.sobre !== i || S.a <= 0.003 || S.p <= 0) continue;
      const u = this.usar(P.salsa, { uTex: S.b[0].t, uAlto: T.alto, uEsfera: T.esfera, uLuz: T.luz, uForma: T.forma });
      this.ubicar(u, i);
      gl.uniform3fv(u.uColor, this.salsas.get(S.id).color);
      gl.uniform1f(u.uA, S.a * r.a);
      gl.uniform2f(u.uPx, 1 / 402, 1 / 354);
      this.tira(u, CAJA_SALSA);
    }
    const grupos = new Map(), manchas = [], o = {};
    for (const top of Object.values(this.toppings)) {
      if (!top.a || top.sobre !== i) continue;
      const t = this.t - top.t0, sale = top.sale == null ? null : this.t - top.sale;
      if (sale > 0.9) { top.a = 0; continue; }
      for (const p of top.piezas) {
        if (!this.pieza(p, t, sale, o)) continue;
        const clave = `${p.molde}|${top.brillo}`;
        if (!grupos.has(clave)) grupos.set(clave, { molde: p.molde, brillo: top.brillo, filas: [] });
        grupos.get(clave).filas.push([o.x, o.y, o.z, p.tam, ...o.q, ...p.c, o.a * r.a]);
        manchas.push([o.x, o.y, o.z, p.tam, p.sx + (o.x - p.x), p.sy, o.h, 0, ...p.c, o.a * r.a]);
      }
    }
    if (manchas.length) {
      let u = this.usar(P.mancha, { uForma: T.forma });
      this.ubicar(u, i);
      this.instancias(this.vManchas, manchas, (n) => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n));
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      u = this.usar(P.pieza, { uEsfera: T.esfera });
      this.ubicar(u, i);
      gl.uniform1f(u.uZ, 0);
      for (const g of grupos.values()) {
        gl.uniform1f(u.uBrillo, g.brillo);
        this.repetir(g.molde, g.filas);
      }
      gl.depthFunc(gl.ALWAYS);
    }
    gl.depthMask(true);
  }

  repetir(molde, filas) {
    const [i0, n] = moldes[molde], gl = this.gl;
    this.instancias(this.vPiezas, filas, (k) => gl.drawElementsInstanced(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, i0 * 2, k));
  }

  instancias(vao, filas, pinta) {
    const gl = this.gl, n = Math.min(filas.length, MAX);
    for (let k = 0; k < n; k++) this.inst.set(filas[k], k * 12);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bInst);
    gl.bufferData(gl.ARRAY_BUFFER, this.inst.subarray(0, n * 12), gl.DYNAMIC_DRAW);
    [3, 4, 5].forEach((l, k) => gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, k * 16));
    pinta(n);
  }

  // Calcula el grosor del líquido en este instante (solo mientras se mueve)
  fluir(S) {
    if (!S.id || S.a <= 0.003 || S.p <= 0) return;
    const firma = `${S.id}|${S.p}|${S.fin}|${S.mov}`;
    if (firma === S.firma && !S.sucia) return;
    S.firma = firma;
    S.sucia = false;
    const { gl, P } = this;
    const pasar = (dest, prog, texs, pone) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dest.f);
      gl.viewport(0, 0, dest.w, dest.h);
      pone(this.usar(prog, texs));
      this.tira();
    };
    gl.disable(gl.BLEND);
    const [a, b] = S.b;
    pasar(a, P.grosor, { uMapa: this.T.mapa }, (u) => {
      gl.uniform1f(u.uFila, this.salsas.get(S.id).fila);
      gl.uniform1f(u.uFilas, SALSAS.length);
      gl.uniform1f(u.uP, S.p);
      gl.uniform1f(u.uFin, S.fin);
      gl.uniform1f(u.uT, this.t);
      gl.uniform1f(u.uMov, S.mov);
    });
    for (let k = 0; k < 2; k++) {
      pasar(b, P.suave, { uTex: a.t }, (u) => gl.uniform2f(u.uD, 1 / a.w, 0));
      pasar(a, P.suave, { uTex: b.t }, (u) => gl.uniform2f(u.uD, 0, 1 / a.h));
    }
    gl.enable(gl.BLEND);
  }

  // ─── Migas de helado al caer una bola ───
  golpe(i) {
    const r = this.ranuras[i];
    if (this.reducido || !r.B) return;
    const y = this.base(i) - AL * 0.12, z = () => Math.random() - 0.5;
    for (let k = 0; k < 18; k++) {
      const lado = k % 2 ? 1 : -1, j = 2 + (k % 4);
      this.migas.push({
        x: CX + lado * AN * (0.3 + Math.random() * 0.18), y: y - Math.random() * 90, z: Math.random() * 300,
        vx: lado * (200 + Math.random() * 620), vy: -(260 + Math.random() * 640), r: 6 + Math.random() * 15,
        g: Math.random() * 6, vg: z() * 16, eje: [z(), z(), z()], vida: 0, dura: 0.7 + Math.random() * 0.45, c: [...r.B.t.subarray(j * 3, j * 3 + 3)],
      });
    }
  }

  dibujarMigas(dt) {
    this.migas = this.migas.filter((m) => (m.vida += dt) < m.dura);
    if (!this.migas.length) return;
    const gl = this.gl;
    const filas = this.migas.map((m) => {
      m.vy += 3000 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.g += m.vg * dt;
      return [m.x, m.y, m.z, m.r, ...qEje(...m.eje, m.g), ...m.c, Math.min(1, (m.dura - m.vida) / 0.25)];
    });
    const u = this.usar(this.P.pieza, { uEsfera: this.T.esfera });
    this.ubicar(u, -1);
    gl.uniform1f(u.uZ, 600);
    gl.uniform1f(u.uBrillo, 0.15);
    this.repetir('lasca', filas);
  }

  // Lo que se ve, en atributos del canvas (para las pruebas)
  publicar() {
    const q = this.ranuras.filter((r) => r.id && r.a > 0.99 && Math.abs(r.y) < 1 && r.mez >= 1);
    const S = this.capasSalsa[this.actualSalsa];
    const tops = Object.entries(this.toppings).filter(([, T]) => T.a && T.sale == null).map(([id]) => id);
    const txt = [q.map((r) => r.id).join(','), S.id && S.p >= 1 && !S.fin ? S.id : '', tops.join(',')].join('|');
    if (txt === this.publicado) return;
    this.publicado = txt;
    const [sab, sal, top] = txt.split('|');
    Object.assign(this.canvas.dataset, { bolas: sab ? sab.split(',').length : 0, sabores: sab, salsa: sal, toppings: top, motor: 'blender' });
  }

  // ─── Cambios de estado ─────────────────────────────────────
  // Recibe { cantidad, elegidos, salsa, extras } y anima solo lo que cambió.
  actualizar(nuevo, { animar = true } = {}) {
    const ant = this.estado;
    this.estado = { ...nuevo, elegidos: nuevo.elegidos.slice(0, nuevo.cantidad), extras: [...nuevo.extras] };
    const ids = this.estado.elegidos, n = ids.length, mover = animar && !this.reducido;
    const cuadro = this.encuadre(n, nuevo.extras);
    this.alCambiarFondo?.(this.sabores.get(ids[n - 1]).medio, mover);

    if (!ant || !mover) {
      this.ultima?.kill();
      gsap.killTweensOf([this.cam, ...this.ranuras]);
      this.ranuras.forEach((r, i) => {
        const s = i < n ? this.sabores.get(ids[i]) : null;
        Object.assign(r, { id: s ? ids[i] : null, A: s, B: s, mez: 1, y: 0, sx: 1, sy: 1, rot: 0, gelB: 0, gelT: 0, a: s ? 1 : 0 });
      });
      Object.assign(this.cam, cuadro);
      this.ponerExtras(false);
      return;
    }

    // El sabor cambia en su lugar: la bola no se mueve, el color baja por ella
    const nAnt = ant.elegidos.length;
    for (let i = 0; i < Math.min(n, nAnt); i++) if (ids[i] !== ant.elegidos[i]) this.pintar(i, ids[i]);
    gsap.to(this.cam, { s: cuadro.s, oy: cuadro.oy, duration: 0.7, ease: 'power2.inOut', overwrite: 'auto' });
    if (n === nAnt) {
      // si hay una pila cayendo, ella pondrá los extras al terminar
      if (!this.pendiente) this.ponerExtras(true);
      return;
    }

    this.pendiente = true; // los extras esperan a que la pila esté lista (ponerExtras lo apaga)
    // Cambia la cantidad de bolitas: se corta lo que estuviera en curso y se sigue desde ahí
    this.ultima?.kill();
    const tl = gsap.timeline();
    for (let i = 0; i < Math.min(n, nAnt); i++) {
      const r = this.ranuras[i];
      gsap.killTweensOf(r, 'y,a,sx,sy,rot,gelB,gelT');
      tl.to(r, { y: 0, a: 1, sx: 1, sy: 1, rot: 0, gelB: 0, gelT: 0, duration: r.y ? 0.35 : 0.15, ease: 'power2.in' }, 0);
    }
    if (n > nAnt) {
      const habia = this.quitarExtras();
      for (let i = nAnt; i < n; i++) {
        this.poner(i, ids[i]);
        tl.add(this.caida(i), i === nAnt ? (habia ? 0.3 : 0.05) : '-=0.45');
      }
      tl.add(() => this.ponerExtras(true), '-=0.35');
    } else {
      // la de arriba se va con su salsa y sus toppings
      for (let i = nAnt - 1; i >= n; i--) {
        const r = this.ranuras[i], en = (nAnt - 1 - i) * 0.07;
        gsap.killTweensOf(r);
        tl.to(r, { y: LEJOS, duration: 0.5, ease: 'power2.in' }, en).to(r, { a: 0, duration: 0.16, ease: 'none', onComplete: () => { r.id = null; } }, en + 0.34);
      }
      tl.add(() => {
        this.soltarExtras();
        this.ponerExtras(true);
      });
    }
    this.ultima = tl;
  }

  poner(i, id) {
    const r = this.ranuras[i], s = this.sabores.get(id);
    gsap.killTweensOf(r);
    Object.assign(r, { id, A: s, B: s, mez: 1, y: LEJOS, a: 0, sx: 1, sy: 1, rot: 0, gelB: 0, gelT: 0 });
  }

  pintar(i, id) {
    const r = this.ranuras[i];
    gsap.killTweensOf(r, 'mez');
    if (r.mez < 0.5) r.B = r.A; // iba a medio camino: sigue desde lo que más se veía
    Object.assign(r, { A: r.B, B: this.sabores.get(id), id, mez: 0 });
    gsap.to(r, { mez: 1, duration: 0.95, ease: 'power1.inOut' });
    if (r.y) return;
    gsap.killTweensOf(r, 'gelT,gelB');
    gsap.to(r, { keyframes: [{ gelT: 0.018, gelB: 0.012, duration: 0.2, ease: 'sine.out' }, { gelT: 0, gelB: 0, duration: 0.7, ease: 'elastic.out(1, 0.5)' }] });
  }

  redimensionar() {
    this.medir();
    if (!this.estado) return;
    gsap.killTweensOf(this.cam, 's,oy');
    Object.assign(this.cam, this.encuadre(this.estado.elegidos.length, this.estado.extras));
  }

  // Una bola cae con gravedad, se aplasta al tocar, la pila cede y saltan migas.
  caida(i) {
    const r = this.ranuras[i], tl = gsap.timeline();
    tl.set(r, { y: LEJOS, a: 1, sx: 0.98, sy: 1.03, gelB: -0.03, rot: i % 2 ? 2 : -2 })
      .to(r, { y: 0, rot: 0, duration: 0.6, ease: 'power2.in' })
      .addLabel('golpe')
      .add(() => this.golpe(i), 'golpe')
      .to(r, { sy: 0.93, sx: 1.02, gelB: 0.08, duration: 0.07, ease: 'power1.out' }, 'golpe')
      .to(r, { sy: 1, sx: 1, gelB: 0, duration: 0.75, ease: 'elastic.out(1, 0.45)' }, 'golpe+=0.07');
    for (let j = 0; j < i; j++) {
      const cede = 0.03 / (i - j), q = this.ranuras[j];
      tl.to(q, { sy: 1 - cede, gelT: cede * 1.6, gelB: cede * 0.8, duration: 0.08, ease: 'power1.out' }, 'golpe')
        .to(q, { sy: 1, gelT: 0, gelB: 0, duration: 0.65, ease: 'elastic.out(1, 0.45)' }, 'golpe+=0.08');
    }
    return tl.to(this.cam, { keyframes: [{ temblor: 3, duration: 0.05 }, { temblor: 0, duration: 0.4, ease: 'elastic.out(1, 0.4)' }] }, 'golpe');
  }

  // ─── Extras ────────────────────────────────────────────────
  soltarExtras() {
    this.capasSalsa.forEach((S) => {
      gsap.killTweensOf(S);
      Object.assign(S, { id: null, a: 0, p: 0 });
    });
    Object.values(this.toppings).forEach((T) => Object.assign(T, { a: 0, sale: null, sobre: -1 }));
  }

  // La salsa escurre desde arriba hasta desaparecer
  quitarSalsa(S, dura = 0.9) {
    if (!S.id || S.fin) return false;
    gsap.killTweensOf(S);
    S.mov = 0;
    S.fin = 0.001;
    gsap.to(S, { fin: 1, duration: dura, ease: 'power1.in' });
    gsap.to(S, { a: 0, duration: dura * 0.4, delay: dura * 0.6, onComplete: () => { S.id = null; } });
    return true;
  }

  quitarExtras() {
    let habia = false;
    this.capasSalsa.forEach((S) => { habia = this.quitarSalsa(S, 0.5) || habia; });
    Object.values(this.toppings).forEach((T) => {
      if (T.a && T.sale == null) { T.sale = this.t; habia = true; }
    });
    return habia;
  }

  // Deja sobre la bola de arriba la salsa y los toppings elegidos; anima solo lo que falta.
  ponerExtras(animar) {
    const e = this.estado, cima = e.elegidos.length - 1;
    this.pendiente = false;
    if (!animar) this.soltarExtras();
    let S = this.capasSalsa[this.actualSalsa], vierte = false;
    const esta = S.id && S.id === e.salsa && S.sobre === cima && !S.fin;
    if (e.salsa && !esta) {
      const vieja = S;
      this.actualSalsa = 1 - this.actualSalsa;
      S = this.capasSalsa[this.actualSalsa];
      gsap.killTweensOf(S);
      Object.assign(S, { id: e.salsa, p: animar ? 0 : 1, fin: 0, a: 1, mov: animar ? 1 : 0, sobre: cima, sucia: true });
      if (animar) {
        vierte = true;
        gsap.to(S, { p: 1, duration: 2.1, ease: 'sine.out' });
        gsap.to(S, { mov: 0, duration: 0.9, delay: 1.5, ease: 'sine.inOut' });
        this.quitarSalsa(vieja, 1.3); // la nueva cae encima y la anterior escurre por debajo
      }
    } else if (!e.salsa) this.capasSalsa.forEach((c) => this.quitarSalsa(c));

    for (const [id, T] of Object.entries(this.toppings)) {
      const quiere = e.extras.includes(id);
      if (quiere && (!T.a || T.sale != null || T.sobre !== cima)) Object.assign(T, { a: 1, sale: null, sobre: cima, t0: animar ? this.t + (vierte ? 0.9 : 0) : -99 });
      else if (!quiere && T.a && T.sale == null) T.sale = this.t;
    }
  }

  // La primera vez que se ve: las bolas caen una a una
  entrada() {
    if (this.reducido || !this.estado) return;
    const ids = this.estado.elegidos, desde = ids.length > 1 ? 1 : 0;
    this.soltarExtras();
    this.pendiente = true;
    const tl = gsap.timeline({ delay: 0.25 });
    for (let i = desde; i < ids.length; i++) {
      this.poner(i, ids[i]);
      tl.add(this.caida(i), i > desde ? '-=0.3' : 0);
    }
    tl.add(() => this.ponerExtras(true));
    this.ultima = tl;
  }

  destruir() {
    this.apagar();
    this.ultima?.kill();
    gsap.killTweensOf([this.cam, ...this.ranuras, ...this.capasSalsa]);
    this.canvas.removeEventListener('webglcontextlost', this.perdido);
    this.canvas.removeEventListener('webglcontextrestored', this.vuelve);
  }
}
