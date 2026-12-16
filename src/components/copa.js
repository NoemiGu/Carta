// Motor de la portada: la rueda o el dedo hacen avanzar los cuadros de la copa (renders de blender/copa.py).
// Medidas en "radios de copa" (u): x hacia la derecha desde el centro de la copa, z hacia arriba desde la mesa.
export const CUADROS = 172;
const ZONA = { x0: -1.45, x1: 1.45, z0: -0.45, z1: 3.65 }; // lo que cubre cada cuadro
const FONDO = { x0: -6.2, x1: 6.2, z0: -0.75, z1: 5.65 }; // lo que cubre el fondo
export const ANCHO = '(min-aspect-ratio: 21/20) and (min-width: 600px)'; // texto a la izquierda y copa a la derecha
const ULTIMO = CUADROS - 1;
// Cuadros sin nada en el aire: crema, chocolate, vainilla, pistacho, frutas y salsa. Solo ahí se detiene.
const PAUSAS = [0, 24, 38, 51, 73, 116, ULTIMO];
const TOPE = 46; // velocidad máxima, en cuadros por segundo
const VENTAJA = 34; // cuánto puede adelantarse un gesto fuerte a lo que se ve
const POR_RUEDA = 0.13; // cuadros por píxel de rueda (un giro normal = 100 px)
const POR_DEDO = 0.24; // cuadros por píxel de dedo

const base = '/img/copa';
const ruta = (serie, i) => `${base}/${serie}/${String(i).padStart(3, '0')}.webp`;

const imagen = (src) => new Promise((ok, mal) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src;
});
const aBitmap = (blob) => (window.createImageBitmap ? createImageBitmap(blob) : (async () => {
  const url = URL.createObjectURL(blob);
  try { const i = await imagen(url); await i.decode?.(); return i; } finally { URL.revokeObjectURL(url); }
})());

export class Copa {
  constructor({ seccion, escenario, fondo, lienzo, arriba, boton, quieto }) {
    Object.assign(this, { seccion, escenario, fondo, lienzo, arriba, boton, quieto });
    this.ctx = lienzo.getContext('2d', { alpha: false });
    this.blobs = new Map(); this.bits = new Map(); this.pidiendo = new Set();
    this.decos = [...escenario.querySelectorAll('[data-deco]')].map((el) => {
      const [x, z, prof] = el.dataset.deco.split(',').map(Number); return { el, x, z, prof };
    });
    this.meta = this.pos = quieto || window.scrollY > window.innerHeight * 0.5 ? ULTIMO : 0; this.dibujado = -1; this.sentido = 1; this.ultimo = this.vel = 0; this.tLista = -1e9; this.vivo = true; this.corta = new AbortController();

    const { signal } = this.corta;
    this.medir();
    this.serie = this.elegirSerie();
    this.escuchar(signal);
    this.ro = new ResizeObserver(() => { this.medir(); this.despertar(); });
    [escenario, arriba, boton].forEach((e) => this.ro.observe(e));
    document.fonts?.ready.then(() => this.vivo && this.medir());

    imagen(`${base}/fondo.webp`).then((i) => { if (!this.vivo) return; this.imgFondo = i; this.pintarFondo(); }).catch(() => {});
    this.cargar();
  }

  elegirSerie() {
    const px = 2.9 * this.u * Math.min(window.devicePixelRatio || 1, 2);
    return Math.min(window.innerWidth, window.innerHeight) >= 600 && px > 720 ? 'g' : 'm';
  }

  // ── Encuadre: la copa se acomoda al espacio libre de cada pantalla ──
  medir() {
    const e = this.escenario.getBoundingClientRect(); const W = e.width; const H = e.height; if (!W || !H) return;
    const visto = this.boton.parentElement.getBoundingClientRect().height || H; // alto sin la barra del navegador
    let u; let cx; let suelo; let corte = null;
    if (window.matchMedia(ANCHO).matches) {
      u = Math.min(visto / 3.5, W / 4.3);
      cx = Math.min(Math.max(W * 0.73, W / 2 + 0.6 * u), W - 1.42 * u);
      suelo = visto - 0.4 * u;
      this.escenario.style.setProperty('--columna', `${Math.round(cx - 1.42 * u)}px`);
    } else {
      const t = this.arriba.getBoundingClientRect().bottom - e.top; const b = this.boton.getBoundingClientRect().top - e.top;
      const libre = b - t; u = Math.min(W / 2.72, libre / 3.14);
      cx = W / 2; suelo = b - 0.2 * u - (libre - 3.14 * u) * 0.42;
      corte = t; // lo que cae aparece por debajo del texto
    }
    Object.assign(this, { W, H, u, cx, suelo });

    const w = (ZONA.x1 - ZONA.x0) * u; const h = (ZONA.z1 - ZONA.z0) * u; const x = cx + ZONA.x0 * u; const y = suelo - ZONA.z1 * u;
    const s = this.lienzo.style; s.width = `${w}px`; s.height = `${h}px`; s.transform = `translate3d(${x}px, ${y}px, 0)`;
    // bordes fundidos con el fondo: no se nota dónde termina el cuadro
    const desde = corte === null ? 0 : Math.max(0, corte - y); const hasta = corte === null ? (y > 0 ? 0.4 * u : 0) : desde + 0.2 * u;
    const abajo = suelo - ZONA.z0 * u < H;
    const vert = `linear-gradient(to bottom, transparent ${desde}px, #000 ${hasta}px, #000 ${h - (abajo ? 0.16 * u : 0)}px, transparent ${h}px)`;
    const hor = 'linear-gradient(to right, transparent, #000 5%, #000 88%, transparent)';
    s.webkitMaskImage = s.maskImage = `${vert}, ${hor}`; s.webkitMaskComposite = 'source-in'; s.maskComposite = 'intersect';

    this.pintarFondo(); this.moverDecos();
  }

  pintarFondo() {
    const { imgFondo: i, fondo: c, W, H, u, cx, suelo } = this; if (!i || !W) return;
    const k = Math.min(window.devicePixelRatio || 1, 1.5); c.width = Math.round(W * k); c.height = Math.round(H * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.setTransform(k, 0, 0, k, 0, 0);
    const x0 = cx + FONDO.x0 * u; const x1 = cx + FONDO.x1 * u; const y0 = suelo - FONDO.z1 * u; const y1 = suelo - FONDO.z0 * u;
    const iw = i.naturalWidth; const ih = i.naturalHeight;
    // en pantallas muy anchas o muy altas se prolonga el último borde del fondo
    const cols = [[0, 2, -1, x0 + 1], [0, iw, x0, x1], [iw - 2, 2, x1 - 1, W + 1]]; const filas = [[0, 2, -1, y0 + 1], [0, ih, y0, y1], [ih - 2, 2, y1 - 1, H + 1]];
    for (const [sx, sw, a, b] of cols) for (const [sy, sh, d, e] of filas) if (b > a && e > d && b > 0 && a < W && e > 0 && d < H) g.drawImage(i, sx, sy, sw, sh, a, d, b - a, e - d);
    this.escenario.dataset.fondo = 'listo';
  }

  moverDecos() {
    const p = this.pos / (CUADROS - 1);
    for (const d of this.decos) d.el.style.transform = `translate3d(${this.cx + d.x * this.u}px, ${this.suelo - (d.z + d.prof * (p - 0.5)) * this.u}px, 0) scale(${this.u / 100})`;
  }

  // ── Cuadros ──
  async cargar() {
    const orden = [];
    if (this.quieto) orden.push(CUADROS - 1);
    else {
      // primero el que se ve, después unos pocos repartidos y al final todos los intermedios
      const ya = new Set(); const mete = (i) => { if (i >= 0 && i < CUADROS && !ya.has(i)) { ya.add(i); orden.push(i); } };
      const salto = navigator.connection?.saveData ? 3 : 1;
      mete(Math.round(this.meta));
      for (const paso of [16, 8, 4, 2, 1]) if (paso >= salto) for (let i = 0; i < CUADROS; i += paso) mete(i);
      mete(CUADROS - 1);
    }
    const trae = async (i, intento = 0) => {
      try {
        const r = await fetch(ruta(this.serie, i), { signal: this.corta.signal }); if (!r.ok || !r.headers.get('content-type')?.startsWith('image')) throw new Error(r.status);
        this.blobs.set(i, await r.blob()); this.escenario.dataset.cargados = this.blobs.size; this.despertar();
      } catch {
        if (this.vivo && intento < 3) { await new Promise((ok) => setTimeout(ok, 600 * 2 ** intento)); if (this.vivo) await trae(i, intento + 1); }
      }
    };
    await trae(orden.shift());
    const fila = async () => { while (this.vivo && orden.length) await trae(orden.shift()); };
    await Promise.all(Array.from({ length: 6 }, fila));
  }

  fijo(i) { return i % 16 === 0 || i === CUADROS - 1; } // siempre a mano, por si el scroll da un salto grande

  preparar() {
    // se descomprimen por adelantado los cuadros que vienen, en el sentido del scroll
    const c = Math.round(this.pos); const s = this.meta >= this.pos ? 1 : -1; const quiero = [];
    for (let k = 0; k <= 14; k++) { quiero.push(c + s * k); if (k && k <= 5) quiero.push(c - s * k); }
    for (const i of quiero) if (this.pidiendo.size < 5) this.abrir(i);
    if (!this.pidiendo.size) for (const i of this.blobs.keys()) if (this.fijo(i) && this.pidiendo.size < 2) this.abrir(i);
    for (const [i, b] of this.bits) if (!this.fijo(i) && Math.abs(i - c) > 18) { b.close?.(); this.bits.delete(i); }
  }

  abrir(i) {
    if (!this.blobs.has(i) || this.bits.has(i) || this.pidiendo.has(i)) return;
    this.pidiendo.add(i);
    aBitmap(this.blobs.get(i)).then((b) => { if (this.vivo) this.bits.set(i, b); else b.close?.(); }).catch(() => {}).finally(() => { this.pidiendo.delete(i); this.despertar(); });
  }

  dibujar() {
    const c = Math.round(this.pos); let mejor = -1; let d = 1e9;
    for (const i of this.bits.keys()) { const e = Math.abs(i - c); if (e < d) { d = e; mejor = i; } }
    if (mejor < 0 || mejor === this.dibujado) return;
    const b = this.bits.get(mejor); const w = b.naturalWidth || b.width; const h = b.naturalHeight || b.height;
    if (this.lienzo.width !== w || this.lienzo.height !== h) { this.lienzo.width = w; this.lienzo.height = h; }
    this.ctx.drawImage(b, 0, 0); this.dibujado = mejor; this.lienzo.dataset.cuadro = mejor; this.lienzo.style.opacity = 1;
  }

  // ── Gestos: mientras la copa no está lista, la rueda y el dedo arman la copa en vez de mover la página ──
  arribaDelTodo() { return window.scrollY < 2; }
  // ¿este gesto es para la copa? (bajar cuando falta armarla, o subir cuando hay algo que desarmar)
  toma(sentido) { return !this.quieto && this.dibujado >= 0 && this.arribaDelTodo() && (sentido > 0 ? this.pos < ULTIMO - 0.5 : this.pos > 0.5); }

  avanzar(cuanto) {
    const s = Math.sign(cuanto); if (!s) return;
    if (s !== this.sentido) { this.sentido = s; this.meta = this.pos; }
    // un gesto muy fuerte no puede adelantarse más que esto
    const m = this.meta + cuanto; this.meta = s > 0 ? Math.min(m, this.pos + VENTAJA, ULTIMO) : Math.max(m, this.pos - VENTAJA, 0);
    this.ultimo = performance.now(); this.despertar();
  }
  // al parar, sigue solo hasta el próximo momento en que no hay nada en el aire
  siguiente(p, s) { return s > 0 ? PAUSAS.find((x) => x >= p - 0.5) ?? ULTIMO : [...PAUSAS].reverse().find((x) => x <= p + 0.5) ?? 0; }

  escuchar(signal) {
    const duro = { passive: false, signal };
    this.seccion.addEventListener('wheel', (e) => {
      if (e.ctrlKey || this.quieto || !e.deltaY) return; // ctrl + rueda: zoom
      const t = performance.now(); const nuevo = t - (this.tRueda ?? -1e9) > 180; this.tRueda = t; const s = Math.sign(e.deltaY);
      const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
      if (!this.arribaDelTodo()) { this.ajeno = true; return; } // la página viene moviéndose
      if (nuevo) this.ajeno = false;
      if (this.ajeno) { e.preventDefault(); return; } // el impulso que sobra no desarma la copa
      if (this.toma(s)) { e.preventDefault(); this.avanzar(Math.max(-13, Math.min(13, px * POR_RUEDA))); return; }
      // la copa está lista: el mismo giro que la terminó no se lleva la página; el siguiente muestra la carta
      if (s > 0) { e.preventDefault(); if (nuevo || t - this.tLista > 700) { this.ajeno = true; this.irALaCarta(); } }
    }, duro);

    let y = null; let mio = null;
    this.seccion.addEventListener('touchstart', (e) => { y = e.touches.length === 1 ? e.touches[0].clientY : null; mio = null; }, { passive: true, signal });
    this.seccion.addEventListener('touchmove', (e) => {
      if (y === null || e.touches.length !== 1) return;
      const d = y - e.touches[0].clientY; if (mio === null) { if (!d) return; mio = this.toma(Math.sign(d)); }
      if (!mio) return;
      if (e.cancelable) e.preventDefault(); // el dedo que arma la copa no mueve la página hasta soltarse
      y = e.touches[0].clientY; this.avanzar(d * POR_DEDO);
    }, duro);

    window.addEventListener('keydown', (e) => {
      if (e.target !== document.body && e.target !== document.documentElement) return;
      const s = ['ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey) ? 1 : ['ArrowUp', 'PageUp'].includes(e.key) || e.key === ' ' ? -1 : 0;
      if (s && this.toma(s)) { e.preventDefault(); this.avanzar(s * 8); }
    }, { signal });
    // si llegan a la carta de otra forma (barra lateral, tabulador), la copa los espera lista
    window.addEventListener('scroll', () => { if (!this.quieto && window.scrollY > this.H * 0.5 && this.pos < ULTIMO) { this.pos = this.meta = ULTIMO; this.despertar(); } }, { passive: true, signal });
  }

  irALaCarta() { document.getElementById('carta')?.scrollIntoView({ behavior: 'smooth' }); }

  despertar() { if (!this.raf && this.vivo) { this.antes = 0; this.raf = requestAnimationFrame((t) => this.paso(t)); } }

  paso(t) {
    this.raf = 0; if (!this.vivo) return;
    const dt = (this.antes ? Math.min(50, t - this.antes) : 16) / 1000;
    if (performance.now() - this.ultimo > 130) this.meta = this.siguiente(this.meta, this.sentido);
    // velocidad con tope y arranque suave: siempre se alcanza a ver cómo cae cada cosa
    const falta = this.meta - this.pos; const v = Math.max(-TOPE, Math.min(TOPE, falta * 9)); this.vel += (v - this.vel) * (1 - Math.exp(-dt / 0.07));
    const dx = this.vel * dt; const llega = Math.abs(falta) < 0.06 || (Math.abs(dx) >= Math.abs(falta) && dx * falta > 0);
    this.pos = llega ? this.meta : Math.max(0, Math.min(ULTIMO, this.pos + dx)); if (llega) this.vel = 0;
    if (this.pos >= ULTIMO && !this.lista) this.tLista = performance.now(); this.lista = this.pos >= ULTIMO;
    this.preparar(); this.dibujar(); this.moverDecos();
    const reposo = this.pos === this.meta && PAUSAS.includes(this.pos); this.escenario.dataset.reposo = reposo;
    if (!reposo) { this.antes = t; this.raf = requestAnimationFrame((x) => this.paso(x)); }
  }

  destruir() {
    this.vivo = false; cancelAnimationFrame(this.raf); this.corta.abort(); this.ro.disconnect();
    for (const b of this.bits.values()) b.close?.(); this.bits.clear(); this.blobs.clear();
  }
}
