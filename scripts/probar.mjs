// Prueba en vista de celular (360, 390 y 430 px), versión normal y con "reducir movimiento".
// Uso: (con `npm run dev` corriendo) node scripts/probar.mjs [carpeta-capturas]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const URL = process.env.URL || 'http://localhost:5173/';
const OUT = process.argv[2] || 'capturas';
mkdirSync(OUT, { recursive: true });

// Con la GPU del equipo, como en un teléfono (sin ella Chrome dibuja WebGL por software).
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fallas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✔' : '✘'} ${msg}`); if (!cond) fallas++; };

const fps = (page, ms = 3000) => page.evaluate((ms) => new Promise((res) => {
  let n = 0; const t0 = performance.now();
  const f = () => { n++; performance.now() - t0 < ms ? requestAnimationFrame(f) : res(Math.round((n * 1000) / (performance.now() - t0))); };
  requestAnimationFrame(f);
}), ms);

const estado = (page) => page.evaluate(() => {
  const t = (s) => { const e = document.querySelector(s); return e ? getComputedStyle(e).transform : ''; };
  const c = document.querySelector('canvas.hero-salsa');
  return {
    vertido: c ? parseFloat(c.dataset.vertido ?? '-1') : -1, // 0 = sin salsa, 1 = toda la salsa
    t: c?.dataset.t,
    flota: t('.flota'),
  };
});
// Huella de los píxeles de la salsa (para saber si se mueve)
const huella = async (page) => {
  const b = await page.screenshot({ clip: { x: 150, y: 180, width: 120, height: 420 } });
  let h = 0; for (let i = 0; i < b.length; i += 7) h = (h * 31 + b[i]) >>> 0; return h;
};

for (const modo of ['no-preference', 'reduce']) {
  const tag = modo === 'reduce' ? 'reducido' : 'normal';
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: modo,
  });
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
  page.on('pageerror', (e) => errores.push(e.message));

  await page.goto(URL);
  await page.screenshot({ path: `${OUT}/${tag}-0-carga.png` });
  await page.waitForSelector('canvas.hero-salsa[data-vertido]', { state: 'attached' });

  if (modo === 'reduce') {
    await page.waitForTimeout(1500);
    const m1 = await estado(page); await page.waitForTimeout(1500); const m2 = await estado(page);
    await page.screenshot({ path: `${OUT}/${tag}-1-hero.png` });
    const h1 = await huella(page); await page.waitForTimeout(800); const h2 = await huella(page);
    ok(m1.vertido === 1 && h1 === h2 && m1.flota === m2.flota, `[${tag}] foto con su salsa, quieta (sin vertido ni movimiento)`);
    ok(!(await page.getByRole('button', { name: /animación/ }).count()), `[${tag}] sin botón de pausa`);
  } else {
    await page.waitForTimeout(300);
    const m0 = await estado(page);
    await page.screenshot({ path: `${OUT}/${tag}-1-sin-salsa.png` });
    ok(m0.vertido === 0, `[${tag}] el helado aparece primero sin salsa (vertido ${m0.vertido}, t ${m0.t})`);
    await page.waitForTimeout(2600);
    const m1 = await estado(page);
    await page.screenshot({ path: `${OUT}/${tag}-2-cayendo.png` });
    ok(m1.vertido > 0.15 && m1.vertido < 0.95, `[${tag}] la salsa va cayendo (${Math.round(m1.vertido * 100)}%)`);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const f1 = await fps(page, 2500);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    ok(f1 >= 40, `[${tag}] fluidez del vertido con CPU 4x más lenta: ${f1} fps`);
    await page.waitForFunction(() => document.querySelector('canvas.hero-salsa').dataset.vertido === '1.000', null, { timeout: 20000 });
    const m2 = await estado(page);
    await page.screenshot({ path: `${OUT}/${tag}-3-con-salsa.png` });
    ok(m2.vertido === 1, `[${tag}] la salsa terminó de cubrir el helado`);
    await page.waitForTimeout(900);
    const m3 = await estado(page);
    const h1 = await huella(page); await page.waitForTimeout(250); const h2 = await huella(page);
    ok(h1 !== h2, `[${tag}] después, el caramelo sigue fluyendo y el chorro se mece`);
    ok(!(await page.locator('.flota').count()), `[${tag}] sin frambuesas borrosas de fondo`);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const f2 = await fps(page, 2500);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    ok(f2 >= 40, `[${tag}] fluidez del caramelo con CPU 4x más lenta: ${f2} fps`);
    const pausa = page.getByRole('button', { name: 'Pausar animación' });
    const pb = await pausa.boundingBox();
    ok(pb.width >= 44 && pb.height >= 44, `[${tag}] botón de pausa ${pb.width}×${pb.height} px`);
    await pausa.tap();
    await page.waitForTimeout(100);
    const a = await estado(page); const ha = await huella(page); await page.waitForTimeout(700); const b = await estado(page); const hb = await huella(page);
    ok(a.t === b.t && ha === hb && a.flota === b.flota, `[${tag}] el botón pausa el movimiento`);
    await page.getByRole('button', { name: 'Reanudar animación' }).tap();
  }

  const cue = page.getByRole('button', { name: 'Desliza para ver la carta' });
  const box = await cue.boundingBox();
  ok(box.height >= 44 && box.y + box.height <= 844, `[${tag}] "Desliza para ver la carta" visible, ${box.width.toFixed(0)}×${box.height.toFixed(0)} px`);
  ok(!(await page.locator('[role="marquee"]').count()), `[${tag}] sin cinta en movimiento`);

  // Carta
  await cue.tap();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${tag}-5-carta.png` });
  const fondo = await page.evaluate(() => getComputedStyle(document.getElementById('carta')).backgroundColor);
  ok(fondo === 'rgb(255, 255, 255)', `[${tag}] "Nuestra carta" con fondo blanco`);
  const secciones = await page.locator('#carta section > div > div > h2').allInnerTexts();
  ok(secciones.join('|') === 'Helado soft|Helado artesanal|Arma tu waffle|Copas y batidos|Tortas y pastelería|Bebidas', `[${tag}] secciones: ${secciones.join(', ')}`);

  // Sin la cuadrícula de fotos: solo la barra de secciones, que lleva directo a cada una
  ok(!(await page.getByRole('navigation', { name: 'Ir directo a' }).count()), `[${tag}] sin cuadrícula de fotos de accesos`);
  await page.getByRole('navigation', { name: 'Secciones de la carta' }).getByRole('button', { name: 'Waffles' }).tap();
  await page.waitForTimeout(1300);
  const enWaffle = await page.evaluate(() => { const r = document.getElementById('sec-waffles').getBoundingClientRect(); return r.top < 200 && r.top > -50; });
  ok(enWaffle, `[${tag}] la barra lleva directo a "Arma tu waffle"`);

  // WhatsApp: no abrir de verdad, solo leer la dirección
  await page.evaluate(() => { window.open = (u) => { window.__wa = u; }; });
  const wa = async () => decodeURIComponent((await page.evaluate(() => window.__wa)) || '');

  // Soft
  await page.evaluate(() => document.getElementById('sec-soft').scrollIntoView());
  await page.waitForTimeout(600);
  await page.getByRole('radio', { name: /^Mixto/ }).tap();
  await page.waitForTimeout(1200);
  const soft = await page.evaluate(() => [...document.querySelectorAll('.cono-soft')].filter((i) => getComputedStyle(i).opacity === '1').map((i) => i.dataset.sabor));
  ok(soft.join() === 'mixto', `[${tag}] soft: al elegir "Mixto" el cono cambia a mixto`);
  await page.screenshot({ path: `${OUT}/${tag}-7-soft.png` });
  await page.getByRole('button', { name: 'Pedir soft de mixto' }).tap();
  ok((await wa()).includes('wa.me/') && (await wa()).includes('1 helado soft de mixto'), `[${tag}] soft: WhatsApp con el pedido escrito`);

  // Artesanal
  await page.evaluate(() => document.getElementById('sec-artesanal').scrollIntoView());
  await page.waitForTimeout(600);
  await page.getByRole('radio', { name: /^3 bolitas/ }).tap();
  await page.waitForTimeout(400);
  await page.getByRole('radio', { name: 'Melón' }).tap();
  await page.getByRole('button', { name: 'Chocolate', exact: true }).tap();
  await page.getByRole('button', { name: 'Mostacillas' }).tap();
  await page.waitForTimeout(1800);
  await page.waitForTimeout(3200);
  const art = await page.evaluate(() => ({ ...document.querySelector('.escena-helado canvas').dataset }));
  ok(art.bolas === '3' && art.sabores.split(',')[2] === 'melon' && art.salsa === 'salsa-chocolate' && (art.toppings || '').split(',').includes('mostacillas'), `[${tag}] artesanal: 3 bolas en el cono, la de arriba de melón, con salsa de chocolate (${art.sabores} · ${art.salsa})`);
  await page.screenshot({ path: `${OUT}/${tag}-8-artesanal.png` });
  await page.getByRole('button', { name: /^Pedir 3 bolas/ }).tap();
  ok((await wa()).includes('3 bolas (pistacho, frutilla y melón), con salsa de chocolate y mostacillas'), `[${tag}] artesanal: pedido "${(await wa()).split(': ')[1]}"`);
  await page.getByRole('radio', { name: /^1 bolita/ }).tap();
  await page.waitForTimeout(900);
  await page.waitForTimeout(600);
  const una = await page.evaluate(() => Number(document.querySelector('.escena-helado canvas').dataset.bolas));
  ok(una === 1, `[${tag}] artesanal: al elegir 1 bolita queda una sola`);

  // Waffle
  await page.evaluate(() => document.getElementById('sec-waffles').scrollIntoView());
  await page.waitForTimeout(600);
  await page.getByRole('checkbox', { name: 'Frutilla' }).tap();
  await page.getByRole('radio', { name: 'Helado' }).tap();
  await page.waitForTimeout(1300);
  const waf = await page.evaluate(() => ({
    frutilla: getComputedStyle(document.querySelector('.capa-frutilla')).opacity,
    helado: getComputedStyle(document.querySelector('.capa-helado')).opacity,
    crema: getComputedStyle(document.querySelector('.capa-crema')).opacity,
  }));
  ok(waf.frutilla === '0' && waf.helado === '1' && waf.crema === '0', `[${tag}] waffle: cambia al quitar frutilla y elegir helado`);
  await page.screenshot({ path: `${OUT}/${tag}-9-waffle.png` });
  await page.getByRole('button', { name: /^Pedir waffle/ }).tap();
  ok((await wa()).includes('1 waffle en cono con plátano, helado, salsa de chocolate y mostacillas'), `[${tag}] waffle: pedido "${(await wa()).split(': ')[1]}"`);

  // Botones táctiles de 44 px o más
  const chicos = await page.locator('#carta button').evaluateAll((bs) => bs.filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect()).filter((r) => r.height < 44 || r.width < 44).length);
  ok(chicos === 0, `[${tag}] todos los botones de la carta miden 44 px o más (${chicos} chicos)`);

  // Recorrer toda la carta para que carguen las fotos
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < alto; y += 500) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(150); }
  await page.waitForTimeout(800);
  const tarjetas = await page.locator('#carta article').evaluateAll((arts) => arts.map((a) => {
    const cuerpo = a.querySelector('h3').parentElement;
    const ultimo = cuerpo.lastElementChild;
    return {
      img: !!a.querySelector('img')?.naturalWidth, nombre: a.querySelector('h3')?.textContent, desc: !!cuerpo.querySelector('p')?.textContent,
      precioUltimo: /precio|\$/.test(ultimo.textContent) && ultimo.getBoundingClientRect().top > a.querySelector('h3').getBoundingClientRect().top,
      precioPx: parseFloat(getComputedStyle(ultimo).fontSize), nombrePx: parseFloat(getComputedStyle(a.querySelector('h3')).fontSize),
    };
  }));
  ok(tarjetas.every((t) => t.img && t.nombre && t.desc), `[${tag}] ${tarjetas.length} productos fijos, todos con foto, nombre y descripción`);
  ok(tarjetas.every((t) => t.precioUltimo && t.precioPx >= 12 && t.precioPx < t.nombrePx), `[${tag}] el precio va al final de cada tarjeta, debajo de todo`);
  ok(!(await page.locator('#carta .skeleton').count()), `[${tag}] sin skeleton pegado`);

  // Navegación fija
  await page.getByRole('navigation', { name: 'Secciones de la carta' }).getByRole('button', { name: 'Bebidas' }).tap();
  await page.waitForTimeout(1300);
  const visible = await page.evaluate(() => { const r = document.getElementById('sec-bebidas').getBoundingClientRect(); return r.top < 200 && r.bottom > 0; });
  ok(visible, `[${tag}] el botón "Bebidas" lleva a su sección`);
  await page.screenshot({ path: `${OUT}/${tag}-10-bebidas.png` });

  ok(errores.length === 0, `[${tag}] sin errores en consola ${errores.length ? JSON.stringify(errores) : ''}`);
  await ctx.close();
}

// Anchos de celular: sin desborde horizontal
for (const w of [360, 390, 430]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/ancho-${w}.png` });
  const anchoDoc = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
  const dentro = await page.evaluate(() => { const h = document.querySelector('h1').getBoundingClientRect(); return h.left >= 0 && h.right <= innerWidth && h.top >= 0; });
  ok(anchoDoc <= w && dentro, `[${w}px] sin desborde horizontal (documento ${anchoDoc}px), logo completo`);
  for (const sec of ['soft', 'artesanal', 'waffles']) {
    await page.evaluate((id) => document.getElementById(`sec-${id}`).scrollIntoView(), sec);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/ancho-${w}-${sec}.png` });
  }
  const anchoDoc2 = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
  ok(anchoDoc2 <= w, `[${w}px] la carta tampoco se desborda (${anchoDoc2}px)`);
  await ctx.close();
}

const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
const page = await ctx.newPage();
await page.goto(URL);
await page.waitForTimeout(8500);
await page.screenshot({ path: `${OUT}/escritorio.png` });
for (const sec of ['soft', 'artesanal', 'waffles', 'copas']) {
  await page.evaluate((id) => document.getElementById(`sec-${id}`).scrollIntoView(), sec);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/escritorio-${sec}.png` });
}
await browser.close();
console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo OK');
process.exit(fallas ? 1 : 0);
