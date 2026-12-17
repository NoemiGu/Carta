// Junta toda la carta (código, fotos, animaciones y letras) en un solo archivo para mandarlo: compartir/DelaCrem.html
// Uso: node scripts/un-archivo.mjs      Se abre con doble clic, sin internet. Para publicar la página se usa dist/, no esto.
import { build } from 'vite';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { productos } from '../src/data/carta.js';

// ── Código en un solo bloque ──
const tmp = mkdtempSync(join(tmpdir(), 'delacrem-'));
await build({
  logLevel: 'warn',
  build: { outDir: tmp, emptyOutDir: true, copyPublicDir: false, modulePreload: false, cssCodeSplit: false, rollupOptions: { output: { codeSplitting: false } } },
  plugins: [{ name: 'fondos', enforce: 'pre', transform: (c, id) => (/src[\\/].*\.jsx?$/.test(id) && c.includes("'url(/img/") ? c.replace(/'url\((\/img\/[^)]+)\)([^']*)'/g, '`url(${window.__foto("$1")})$2`') : null) }],
});
const assets = readdirSync(join(tmp, 'assets')); const js = assets.filter((f) => f.endsWith('.js')); const css = assets.filter((f) => f.endsWith('.css'));
if (js.length !== 1) throw new Error(`se esperaba un solo archivo de código y hay ${js.length}`);
// Como script normal (no módulo): algunos visores, como el de Google Drive, son más estrictos con los módulos.
// import.meta solo lo usa el ayudante de carga de Vite, que aquí no se llama: se reemplaza por la dirección de la página.
const codigo = readFileSync(join(tmp, 'assets', js[0]), 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--').replace(/\bimport\.meta\b/g, '({ url: location.href })');
new (await import('node:vm')).Script(codigo); // falla aquí, y no en el visor, si el código no sirve como script normal
const estilos = css.map((f) => readFileSync(join(tmp, 'assets', f), 'utf8')).join('\n');
let html = readFileSync(join(tmp, 'index.html'), 'utf8'); rmSync(tmp, { recursive: true, force: true });

// ── Letras de Google, dentro del archivo (solo el alfabeto latino) ──
const enlace = html.match(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/)[0].replace(/&amp;/g, '&');
const hoja = await (await fetch(enlace, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' } })).text();
let letras = [...hoja.matchAll(/\/\* latin \*\/\s*(@font-face \{[^}]+\})/g)].map((m) => m[1]).join('\n');
if (!letras) throw new Error('no se pudieron descargar las letras');
for (const u of new Set([...letras.matchAll(/https:[^)]+\.woff2/g)].map((m) => m[0]))) letras = letras.replaceAll(u, `data:font/woff2;base64,${Buffer.from(await (await fetch(u)).arrayBuffer()).toString('base64')}`);

// ── Imágenes: una sola medida de cada animación y solo las fotos que se usan ──
const usadas = new Set(productos.map((p) => `${p.foto}-720.webp`)); const fotos = {};
const junta = (dir) => {
  for (const f of readdirSync(`public${dir}`)) {
    const r = `${dir}/${f}`;
    if (statSync(`public${r}`).isDirectory()) { if (f !== 'g') junta(r); } else if (!f.startsWith('p-') || usadas.has(f)) fotos[r] = readFileSync(`public${r}`).toString('base64');
  }
};
junta('/img');

// Cada pedido de "/img/…" se responde con lo que viene adentro del archivo, como data: (igual que una foto escrita en la
// página). Nada de blob:, que los visores con reglas de seguridad estrictas (Google Drive) bloquean y dejan la carta sin fotos.
const puente = `(() => {
  const F = JSON.parse(document.getElementById('fotos').textContent);
  const ruta = (r) => r.replace(/^\\.?\\/(img\\/)/, '/$1').replace('/g/', '/m/').replace(/-480\\.webp$/, '-720.webp');
  const bytes = (r) => { const b = atob(F[r]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  const foto = window.__foto = (r) => { const k = ruta(r); return F[k] ? 'data:' + (k.endsWith('.webp') ? 'image/webp' : 'application/octet-stream') + ';base64,' + F[k] : r; };
  const cambia = (v) => (typeof v === 'string' && v.includes('/img/') ? v.replace(/\\/img\\/[^\\s,"')]+/g, foto) : v);
  const pone = Element.prototype.setAttribute; Element.prototype.setAttribute = function (n, v) { return pone.call(this, n, cambia(v)); };
  const pns = Element.prototype.setAttributeNS; Element.prototype.setAttributeNS = function (s, n, v) { return pns.call(this, s, n, cambia(v)); };
  for (const p of ['src', 'srcset']) { const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, p); Object.defineProperty(HTMLImageElement.prototype, p, { ...d, set(v) { d.set.call(this, cambia(v)); } }); }
  const pide = window.fetch; window.fetch = (u, o) => { const k = typeof u === 'string' && ruta(u); return k && F[k] ? Promise.resolve(new Response(bytes(k), { headers: { 'Content-Type': k.endsWith('.webp') ? 'image/webp' : 'application/octet-stream' } })) : pide(u, o); };
})();`;

const pon = (marca, texto) => { if (!html.includes(marca)) throw new Error(`falta ${marca}`); html = html.replace(marca, () => texto); };
const icono = readFileSync('public/favicon.svg').toString('base64');
html = html.replace(/<link[^>]*(?:preconnect|fonts\.googleapis|rel="preload"|rel="stylesheet")[^>]*>/g, '').replace(/<script type="module"[^>]*src=[^>]*><\/script>/g, '').replace(/href="[^"]*favicon\.svg"/, `href="data:image/svg+xml;base64,${icono}"`);
pon('</head>', `<style>${letras}\n${estilos}</style>\n</head>`);
pon('</body>', `<script type="application/json" id="fotos">${JSON.stringify(fotos)}</script>\n<script>${puente}</script>\n<script>${codigo}</script>\n</body>`);
writeFileSync('compartir/DelaCrem.html', html);
console.log('compartir/DelaCrem.html', (statSync('compartir/DelaCrem.html').size / 1e6).toFixed(1), 'MB,', Object.keys(fotos).length, 'imágenes');
