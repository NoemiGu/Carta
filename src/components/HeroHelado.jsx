import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { W, H, TMAX } from '../data/heroSalsa.js';
import { useReduceMovimiento } from '../hooks/useReduceMovimiento.js';

// Helado con salsa de caramelo real que cae y fluye (WebGL).
// Tres imágenes de la misma foto: sin salsa, con su salsa y un mapa de flujo
// (cuándo llega la salsa a cada punto y dónde hay caramelo; ver scripts/hero/flujo.mjs).
// La salsa avanza como un líquido por su forma real; después, la textura del caramelo
// sigue bajando (flow map) y el chorro se mece. Con "reducir movimiento": la foto quieta con salsa.

const RETRASO = 0.9; // segundos sin salsa antes de que empiece a caer
const elegirAncho = () => {
  const px = Math.min(window.innerWidth, 640) * (window.devicePixelRatio || 1);
  return px > 900 ? 941 : 720;
};
const cargar = (src) =>
  new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = mal;
    img.src = src;
  });

const VERTICES = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAGMENTOS = `
precision highp float;
uniform sampler2D uLimpia, uSalsa, uFlujo;
uniform vec2 uRes, uImg;
uniform float uT, uTmax, uMov, uRetraso;

void main(){
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float s = min(uRes.x / uImg.x, uRes.y / uImg.y);
  vec2 off = vec2((uRes.x - uImg.x * s) * 0.5, uRes.y - uImg.y * s);
  vec2 p = (frag - off) / s;
  if (p.x < 0.0 || p.y < 0.0 || p.x > uImg.x || p.y > uImg.y) { gl_FragColor = vec4(0.0); return; }
  vec2 uv = p / uImg;
  vec2 px = 1.0 / uImg;
  float t = uT - uRetraso;

  // El chorro se mece un poco: quieto arriba (sale del frasco) y donde toca la almendra.
  float chorro = (1.0 - smoothstep(262.0, 292.0, p.y)) * smoothstep(436.0, 462.0, p.x) * (1.0 - smoothstep(514.0, 540.0, p.x));
  float vaiven = uMov * chorro * sin(3.14159 * clamp(p.y / 280.0, 0.0, 1.0))
               * (sin(uT * 2.7 + p.y * 0.021) * 1.7 + sin(uT * 5.3 - p.y * 0.05) * 0.6);
  vec2 uvS = (p - vec2(vaiven, 0.0)) / uImg;

  vec3 f = texture2D(uFlujo, uvS).rgb;
  float llega = f.r * uTmax;
  float hay = f.g;
  float zona = smoothstep(0.35, 0.65, f.b);
  float d = t - llega;
  float revela = zona * smoothstep(-0.03, 0.05, d);

  // Dirección en que corre el caramelo: hacia donde la salsa llega más tarde (y un poco hacia abajo).
  float e = 4.0;
  vec2 g = vec2(texture2D(uFlujo, uvS + vec2(e * px.x, 0.0)).r - texture2D(uFlujo, uvS - vec2(e * px.x, 0.0)).r,
                texture2D(uFlujo, uvS + vec2(0.0, e * px.y)).r - texture2D(uFlujo, uvS - vec2(0.0, e * px.y)).r);
  vec2 dir = normalize(g * 30.0 + vec2(0.0, 0.35));

  // Flow map en dos fases: la textura real del caramelo baja sin deformarse.
  float largo = mix(13.0, 38.0, chorro);
  float ritmo = mix(0.75, 2.4, chorro);
  float f0 = fract(uT * ritmo), f1 = fract(uT * ritmo + 0.5);
  vec2 o0 = dir * largo * f0 * px, o1 = dir * largo * f1 * px;
  vec3 base = texture2D(uSalsa, uvS).rgb;
  vec3 c0 = texture2D(uSalsa, uvS - o0).rgb, c1 = texture2D(uSalsa, uvS - o1).rgb;
  float m0 = texture2D(uFlujo, uvS - o0).g, m1 = texture2D(uFlujo, uvS - o1).g;
  c0 = mix(base, c0, m0 * hay);
  c1 = mix(base, c1, m1 * hay);
  vec3 fluye = mix(c0, c1, abs((0.5 - f0) / 0.5));
  vec3 salsa = mix(base, fluye, uMov * hay);

  // Borde que avanza: más grueso y brillante, como el frente de un líquido espeso.
  float frente = uMov * hay * smoothstep(0.0, 0.06, d) * (1.0 - smoothstep(0.06, 0.5, d));
  salsa *= 1.0 - 0.16 * frente * (1.0 - smoothstep(0.0, 0.12, d));
  salsa += vec3(1.0, 0.86, 0.55) * 0.22 * frente * smoothstep(0.08, 0.2, d);

  vec3 limpia = texture2D(uLimpia, uv).rgb;
  vec3 col = mix(limpia, salsa, revela);

  // Bordes de la foto difuminados para fundirse con el fondo.
  float a = smoothstep(0.0, 0.13, uv.x) * (1.0 - smoothstep(0.87, 1.0, uv.x)) * smoothstep(0.0, 0.06, uv.y);
  gl_FragColor = vec4(col * a, a);
}`;

function crearEscena(canvas, imgs) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return null;
  const sh = (tipo, src) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERTICES));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAGMENTOS));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  ['uLimpia', 'uSalsa', 'uFlujo'].forEach((nombre, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgs[i]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(prog, nombre), i);
  });
  const u = (n) => gl.getUniformLocation(prog, n);
  gl.uniform2f(u('uImg'), W, H);
  gl.uniform1f(u('uTmax'), TMAX);
  gl.uniform1f(u('uRetraso'), RETRASO);
  return {
    // escala < 1: menos píxeles si el teléfono no alcanza a mantener la fluidez.
    dibujar(t, mov, escala = 1) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * escala;
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(u('uRes'), w, h);
      gl.uniform1f(u('uT'), t);
      gl.uniform1f(u('uMov'), mov ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

export default function HeroHelado({ pausado = false }) {
  const canvas = useRef(null);
  const reduce = useReduceMovimiento();
  const [imgs, setImgs] = useState(null);
  const [sinWebgl, setSinWebgl] = useState(null);
  const pausadoRef = useRef(pausado);
  pausadoRef.current = pausado;

  // Precarga las tres imágenes del tamaño justo: mientras tanto se ve el skeleton.
  useEffect(() => {
    const w = elegirAncho();
    Promise.all([`/img/hero-caramelo-limpio-${w}.webp`, `/img/hero-caramelo-${w}.webp`, '/img/hero-caramelo-flujo.png'].map(cargar))
      .then(setImgs)
      .catch(() => setSinWebgl(`/img/hero-caramelo-${w}.webp`));
  }, []);

  useEffect(() => {
    if (!imgs || !canvas.current) return;
    let escena;
    try {
      escena = crearEscena(canvas.current, imgs);
    } catch {
      escena = null;
    }
    if (!escena) {
      setSinWebgl(imgs[1].src);
      return;
    }
    const el = canvas.current;
    // Reducir movimiento: la foto quieta, con toda su salsa.
    if (reduce) {
      const quieto = () => escena.dibujar(100, false);
      quieto();
      el.dataset.vertido = '1';
      window.addEventListener('resize', quieto);
      return () => window.removeEventListener('resize', quieto);
    }
    // Reloj propio que se detiene en pausa (y cuando la presentación sale de pantalla).
    let t = 0, previo = performance.now(), raf, escala = 1, n = 0, suma = 0;
    const cuadro = (ahora) => {
      const dt = Math.max(0, Math.min(0.05, (ahora - previo) / 1000));
      previo = ahora;
      if (!pausadoRef.current) {
        t += dt;
        // Si los primeros cuadros van lentos (menos de ~45 por segundo), baja la resolución.
        if (n < 60) {
          n++;
          suma += dt;
          if (n === 60 && suma / 60 > 1 / 45) escala = 0.7;
        }
        escena.dibujar(t, true, escala);
        el.dataset.t = t.toFixed(3);
        el.dataset.vertido = Math.min(1, Math.max(0, (t - RETRASO) / 7.1)).toFixed(3);
      }
      raf = requestAnimationFrame(cuadro);
    };
    escena.dibujar(0, true);
    el.dataset.vertido = '0';
    raf = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(raf);
  }, [imgs, reduce]);

  const listo = imgs || sinWebgl;
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <AnimatePresence>
        {!listo && (
          <motion.div key="sk" className="absolute inset-0 flex items-end justify-center pb-[6%]" exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="skeleton-laguna h-[80%] w-[50%] max-w-[300px] rounded-b-[40px] rounded-t-[999px]" />
          </motion.div>
        )}
      </AnimatePresence>

      {sinWebgl ? (
        <img src={sinWebgl} alt="" className="h-full w-full object-contain object-bottom" />
      ) : (
        imgs && (
          <motion.canvas
            ref={canvas}
            className="hero-salsa h-full w-full"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          />
        )
      )}
    </div>
  );
}
