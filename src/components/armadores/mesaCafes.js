// Mesa giratoria de los cafés: los cuadros son renders de blender/cafes.py. Cada café está de frente cada PASO cuadros;
// al elegir uno, la mesa gira por el camino más corto. Siempre se detiene con una taza al frente.
//
// Los cuadros están repartidos en el tiempo (muchos al partir y al frenar), así un giro muestra un cuadro distinto en cada
// refresco de la pantalla. `pos` se mide en cafés (2.5 = a medio camino entre el tercero y el cuarto).
export const PASO = 64;
const UNO = 1080; // lo que dura pasar al café de al lado (ms)
const DOS = 1500; // y al que está a dos puestos
const base = '/img/cafes';
const ruta = (serie, i) => `${base}/${serie}/${String(i).padStart(3, '0')}.webp`;
const vuelta = (x, n) => ((x % n) + n) % n;
const curva = (t) => t * t * (3 - 2 * t); // la misma de a_cuadro() en blender/cafes.py
const inversa = (y) => 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3);

const abrir = async (blob) => {
  if (window.createImageBitmap) return createImageBitmap(blob);
  const url = URL.createObjectURL(blob); const i = new Image(); i.src = url;
  try { await i.decode(); return i; } finally { URL.revokeObjectURL(url); }
};

export class MesaCafes {
  // alCambiar(i): se llama cuando la persona gira la mesa con el dedo y queda otro café al frente
  constructor({ lienzo, cuantos, inicial, quieto, alCambiar }) {
    Object.assign(this, { lienzo, cuantos, quieto, alCambiar });
    this.n = cuantos * PASO; this.ctx = lienzo.getContext('2d', { alpha: false });
    this.pos = inicial; this.elegido = inicial; this.dibujado = -1; this.giro = null; this.vivo = true;
    this.blobs = new Map(); this.bits = new Map(); this.abriendo = new Set(); this.cola = []; this.corta = new AbortController();
    this.serie = lienzo.getBoundingClientRect().width * Math.min(window.devicePixelRatio || 1, 2) > 800 ? 'g' : 'm';
    this.arrastrar();
    // se descarga recién cuando la sección está por aparecer
    this.io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { this.io.disconnect(); this.cargar(); } }, { rootMargin: '1400px 0px' });
    this.io.observe(lienzo);
  }

  // posición (en cafés) → cuadro
  cuadro(p) { const x = vuelta(p, this.cuantos); const k = Math.floor(x); return vuelta(Math.round((k + inversa(x - k)) * PASO), this.n); }

  // ── Descarga ──
  async cargar() {
    const orden = []; const ya = new Set(); const mete = (i) => { const k = vuelta(i, this.n); if (!ya.has(k)) { ya.add(k); orden.push(k); } };
    const c = this.elegido * PASO;
    mete(c); for (let i = 0; i < this.cuantos; i++) mete(i * PASO); // primero cada café de frente
    // después el giro completo cada vez más fino, partiendo por los dos vecinos del que se ve
    if (!this.quieto) for (const salto of navigator.connection?.saveData ? [8, 4] : [8, 4, 2, 1]) for (let d = salto; d <= this.n / 2; d += salto) { mete(c + d); mete(c - d); }
    this.cola = orden;
    const fila = async () => { while (this.vivo && this.cola.length) await this.traer(this.cola.shift()); };
    await Promise.all(Array.from({ length: 6 }, fila));
  }
  async traer(i, intento = 0) {
    if (this.blobs.has(i)) return;
    try {
      const r = await fetch(ruta(this.serie, i), { signal: this.corta.signal });
      if (!r.ok || !r.headers.get('content-type')?.startsWith('image')) throw new Error(r.status);
      this.blobs.set(i, await r.blob()); this.lienzo.dataset.cargados = this.blobs.size; this.preparar(); this.despertar();
    } catch { if (this.vivo && intento < 3) { await new Promise((ok) => setTimeout(ok, 600 * 2 ** intento)); if (this.vivo) await this.traer(i, intento + 1); } }
  }

  // ── Cuadros descomprimidos: durante un giro, justo los que vienen; en reposo, la partida hacia ambos lados ──
  preparar() {
    if (!this.vivo) return;
    const quiero = []; const g = this.giro; const c = this.cuadro(this.pos);
    if (g && !g.fundido) { for (let j = g.paso; j < g.lista.length && j < g.paso + 26; j++) quiero.push(g.lista[j]); quiero.push(g.lista.at(-1)); }
    else if (g) quiero.push(g.lista.at(-1));
    else { quiero.push(c); for (let k = 1; k <= 10; k++) quiero.push(vuelta(c + k, this.n), vuelta(c - k, this.n)); }
    for (let i = 0; i < this.cuantos; i++) quiero.push(i * PASO);
    for (const i of quiero) {
      if (this.abriendo.size >= 5) break;
      if (!this.blobs.has(i) || this.bits.has(i) || this.abriendo.has(i)) continue;
      this.abriendo.add(i);
      abrir(this.blobs.get(i)).then((b) => { if (this.vivo) this.bits.set(i, b); else b.close?.(); }).catch(() => {}).finally(() => { this.abriendo.delete(i); if (this.vivo) { this.preparar(); this.despertar(); } });
    }
    if (this.bits.size > 44) { const sirve = new Set(quiero); sirve.add(c); for (const [i, b] of this.bits) if (!sirve.has(i)) { b.close?.(); this.bits.delete(i); } }
  }

  // ── Giro ──
  elegir(i) { if (i !== this.elegido || this.arrastre) { this.elegido = i; this.girarA(i); } }
  girarA(i) {
    let d = vuelta(i - this.pos, this.cuantos); if (d > this.cuantos / 2) d -= this.cuantos;
    if (Math.abs(d) < 1e-4) { this.giro = null; this.pos = i; this.despertar(); return; }
    const a = Math.abs(d); const dura = a <= 1 ? Math.max(420, UNO * Math.sqrt(a)) : UNO + (DOS - UNO) * Math.min(1, a - 1);
    // si se elige otro a medio giro, la mesa sigue con el impulso que traía en vez de frenar en seco
    const v0 = this.giro && !this.giro.fundido ? Math.max(-2.5, Math.min(2.5, (this.vel || 0) * dura / d)) : 0;
    const avance = (t) => curva(t) + v0 * t * (1 - t) ** 2;
    const pasos = Math.max(2, Math.round(dura / (1000 / 60))); const desde = this.pos; const lista = [];
    for (let j = 0; j <= pasos; j++) lista.push(this.cuadro(j === pasos ? i : desde + d * avance(j / pasos)));
    this.giro = { hasta: i, desde, d, dura, avance, pasos, lista, paso: 0, t: 0, inicio: performance.now(), previa: 0, fundido: this.quieto };
    if (this.quieto) this.copiar();
    else if (this.cola.length) { const u = new Set(lista); const falta = [...u].filter((k) => !this.blobs.has(k)); this.cola = [...falta, ...this.cola.filter((k) => !u.has(k))]; } // estos cuadros se adelantan en la descarga
    this.preparar(); this.despertar();
  }
  copiar() {
    const c = document.createElement('canvas'); c.width = this.lienzo.width; c.height = this.lienzo.height; c.getContext('2d').drawImage(this.lienzo, 0, 0);
    Object.assign(this.giro, { fundido: true, copia: c, dura: 320, t: 0, previa: 0 });
  }

  despertar() { if (this.vivo && !this.raf) this.raf = requestAnimationFrame((t) => { this.raf = 0; this.tic(t); }); }
  tic(ahora) {
    const g = this.giro;
    if (!g) { this.dibujar(this.cuadro(this.pos), 4); this.estado(); return; }
    const espera = performance.now() - g.inicio;
    const hay = (j) => this.bits.has(g.lista[Math.min(j, g.pasos)]);
    if (!g.previa) {
      // parte cuando ya están listos los primeros cuadros, para no tropezar
      if (g.fundido ? !hay(g.pasos) : !(hay(1) && hay(3) && hay(5)) && espera < 900) { this.preparar(); this.estado(); this.despertar(); return; }
      if (!g.fundido && g.lista.filter((k) => this.blobs.has(k)).length < g.pasos * 0.3) { this.copiar(); this.preparar(); this.despertar(); return; } // conexión muy lenta
      g.previa = ahora - 16.7;
    }
    // el reloj nunca da saltos: si el equipo se atrasa un instante, la mesa sigue desde donde iba
    const dt = Math.min(Math.max(0, ahora - g.previa), 34); g.previa = ahora;
    if (g.fundido) {
      g.t = Math.min(1, g.t + dt / g.dura); this.pintar(this.bits.get(g.lista.at(-1))); this.ctx.globalAlpha = 1 - g.t; this.ctx.drawImage(g.copia, 0, 0); this.ctx.globalAlpha = 1;
    } else {
      let t = Math.min(1, g.t + dt / g.dura); const j = Math.min(g.pasos, Math.round(t * g.pasos));
      // si el cuadro que toca está por abrirse, lo espera en vez de saltárselo (y si no ha bajado, usa el más cercano)
      if (!hay(j) && this.blobs.has(g.lista[j]) && (g.atraso = (g.atraso || 0) + dt) < 200) t = g.t;
      else { g.atraso = 0; const p = g.desde + g.d * g.avance(t); this.vel = (p - this.pos) / Math.max(8, dt); this.pos = p; g.t = t; g.paso = j; this.dibujar(g.lista[j], 10); }
    }
    if (g.t >= 1) { this.pos = g.hasta; this.giro = null; this.vel = 0; this.dibujado = -1; this.dibujar(g.hasta * PASO, 0); }
    this.preparar(); this.estado(); if (this.giro) this.despertar();
  }
  estado() { this.lienzo.dataset.girando = this.giro || this.arrastre ? 'si' : 'no'; }

  // dibuja el cuadro pedido o, si todavía no está, el más parecido
  dibujar(c, margen) {
    let mejor = this.bits.has(c) ? c : -1;
    if (mejor < 0) { let d = margen + 1; for (const i of this.bits.keys()) { const e = Math.abs(vuelta(i - c + this.n / 2, this.n) - this.n / 2); if (e < d) { d = e; mejor = i; } } }
    if (mejor < 0 || mejor === this.dibujado) return;
    this.pintar(this.bits.get(mejor)); this.dibujado = mejor; this.lienzo.dataset.cuadro = mejor; this.lienzo.style.opacity = 1;
  }
  pintar(b) {
    const w = b.naturalWidth || b.width; const h = b.naturalHeight || b.height;
    if (this.lienzo.width !== w) { this.lienzo.width = w; this.lienzo.height = h; }
    this.ctx.drawImage(b, 0, 0);
  }

  // ── Arrastrar hacia los lados gira la mesa; hacia arriba o abajo la página se mueve como siempre (touch-action: pan-y) ──
  arrastrar() {
    const { signal } = this.corta; const l = this.lienzo;
    l.addEventListener('pointerdown', (e) => { if (this.quieto || e.button || this.blobs.size < this.n / 4) return; this.toque = { id: e.pointerId, x: e.clientX, pos: this.pos, ult: e.clientX, t: e.timeStamp, v: 0 }; }, { signal });
    l.addEventListener('pointermove', (e) => {
      const q = this.toque; if (!q || q.id !== e.pointerId) return; const dx = e.clientX - q.x;
      if (!this.arrastre) { if (Math.abs(dx) < 7) return; this.arrastre = true; this.giro = null; q.x = e.clientX; q.pos = this.pos; try { l.setPointerCapture(e.pointerId); } catch { /* el puntero ya no está */ } return; }
      q.v = q.v * 0.6 + ((e.clientX - q.ult) / Math.max(1, e.timeStamp - q.t)) * 0.4; q.ult = e.clientX; q.t = e.timeStamp;
      this.pos = q.pos - (dx / l.clientWidth) * 1.1; this.preparar(); this.despertar();
    }, { signal });
    const suelta = (e) => {
      const q = this.toque; if (!q || q.id !== e.pointerId) return; this.toque = null; if (!this.arrastre) return;
      const partida = Math.round(q.pos); let k = Math.round(this.pos - Math.max(-0.45, Math.min(0.45, q.v * 0.5)));
      if (k === partida && Math.abs(this.pos - q.pos) > 0.2) k += Math.sign(this.pos - q.pos);
      const i = vuelta(k, this.cuantos); this.arrastre = false; this.elegido = i; this.girarA(i); this.alCambiar(i);
    };
    l.addEventListener('pointerup', suelta, { signal }); l.addEventListener('pointercancel', suelta, { signal });
  }

  destruir() { this.vivo = false; this.corta.abort(); this.io.disconnect(); cancelAnimationFrame(this.raf); this.bits.forEach((b) => b.close?.()); this.bits.clear(); this.blobs.clear(); }
}
