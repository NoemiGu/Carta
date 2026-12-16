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


// Portada: cuadro de la copa que se ve (0 = copa vacía, 171 = copa lista con salsa)
const ULTIMO = 171;
const cuadro = (page) => page.evaluate(() => Number(document.querySelector('.copa-lienzo').dataset.cuadro ?? -1));
const PAUSAS = [0, 24, 38, 51, 73, 116, ULTIMO];
const reposo = (page) => page.waitForFunction(() => document.querySelector('.copa-escenario').dataset.reposo === 'true', null, { timeout: 15000 });
// un deslizamiento real con el dedo: px hacia arriba (positivos bajan) en ms
const dedo = async (page, cdp, px, ms = 200) => {
  const pasos = Math.max(3, Math.round(ms / 16)); const y0 = px > 0 ? 740 : 120; const punto = (y) => [{ x: 195, y }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(y0) });
  for (let i = 1; i <= pasos; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punto(y0 - (px * i) / pasos) }); await page.waitForTimeout(ms / pasos); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const armar = async (page, cdp, hasta = ULTIMO) => { for (let i = 0; i < 12 && (await cuadro(page)) < hasta; i++) { await dedo(page, cdp, 300); await page.waitForTimeout(200); await reposo(page); } };
const cargada = (page, n) => page.waitForFunction((n) => Number(document.querySelector('.copa-escenario')?.dataset.cargados) >= n, n, { timeout: 60000 });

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
  await page.waitForSelector('.copa-lienzo[data-cuadro]', { state: 'attached' });

  if (modo === 'reduce') {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/${tag}-1-hero.png` });
    const alto = await page.evaluate(() => document.querySelector('section').offsetHeight / innerHeight);
    ok((await cuadro(page)) === ULTIMO && alto < 1.05, `[${tag}] copa terminada y quieta, sin scroll extra`);
  } else {
    ok((await cuadro(page)) === 0, `[${tag}] al entrar, la copa está vacía`);
    await cargada(page, ULTIMO + 1);
    const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(() => {
      const c = document.querySelector('.copa-lienzo'); const r = (window.__r = { vistos: new Set([0]), salto: 0, n: 0, t0: performance.now() }); let antes = 0;
      const f = () => { const q = Number(c.dataset.cuadro); r.vistos.add(q); r.salto = Math.max(r.salto, Math.abs(q - antes)); antes = q; r.n++; if (!r.fin) requestAnimationFrame(f); }; f();
    });
    const paradas = [0]; const t0 = Date.now();
    for (let i = 0; i < 12 && paradas.at(-1) < ULTIMO; i++) {
      await dedo(page, cdp, 600, 50); await page.waitForTimeout(250); await reposo(page); paradas.push(await cuadro(page)); // lo más rápido posible
      await page.screenshot({ path: `${OUT}/${tag}-2-parada-${paradas.at(-1)}.png` });
    }
    const r = await page.evaluate(() => { const r = window.__r; r.fin = true; return { fps: Math.round((r.n * 1000) / (performance.now() - r.t0)), distintos: r.vistos.size, salto: r.salto }; });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    ok(paradas.at(-1) === ULTIMO && paradas.length >= 4 && paradas.every((q) => PAUSAS.includes(q)), `[${tag}] con deslizamientos muy rápidos nadie se salta la copa, y nunca queda algo en el aire (paradas ${paradas.join(', ')})`);
    ok(r.fps >= 40 && r.distintos >= 150 && r.salto <= 4, `[${tag}] con CPU 4x más lenta: ${r.fps} fps, ${r.distintos} de 172 cuadros vistos, salto máximo ${r.salto}`);
    ok((await page.evaluate(() => scrollY)) === 0, `[${tag}] la página no se mueve mientras se arma`);
    await dedo(page, cdp, -300); await page.waitForTimeout(250); await reposo(page);
    ok((await cuadro(page)) < ULTIMO, `[${tag}] al deslizar hacia arriba, la copa vuelve atrás (cuadro ${await cuadro(page)})`);
    await armar(page, cdp); await dedo(page, cdp, 500, 120); await page.waitForTimeout(1200);
    ok((await page.evaluate(() => scrollY)) > 150, `[${tag}] con la copa lista, el siguiente deslizamiento baja a la carta`);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
  }

  const box = await page.getByText('Desliza para ver la carta').boundingBox();
  ok(box.y + box.height <= 844 && !(await page.locator('section[aria-label="Presentación"] button').count()), `[${tag}] "Desliza para ver la carta" visible y solo como texto`);
  ok(!(await page.locator('[role="marquee"]').count()), `[${tag}] sin cinta en movimiento`);

  // Carta
  await page.evaluate(() => document.getElementById('carta').scrollIntoView());
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${tag}-5-carta.png` });
  const fondo = await page.evaluate(() => getComputedStyle(document.getElementById('carta')).backgroundColor);
  ok(fondo === 'rgb(255, 255, 255)', `[${tag}] "Nuestra carta" con fondo blanco`);
  const secciones = await page.locator('#carta h2[id^="t-"]').allInnerTexts();
  ok(secciones.join('|') === 'Helado soft|Helado artesanal|Cafés|Arma tu waffle|Batidos|Donas|Tortas', `[${tag}] secciones: ${secciones.join(', ')}`);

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
  await page.getByRole('radio', { name: /^3 porciones/ }).tap();
  await page.waitForTimeout(400);
  ok(!(await page.getByRole('radio', { name: 'Melón' }).count()), `[${tag}] artesanal: los sabores van en un desplegable por porción`);
  const orden = await page.getByRole('combobox').evaluateAll((cs) => cs.map((c) => c.getAttribute('aria-label')));
  ok(orden.map((x) => x.slice(0, 10)).join() === 'Porción 3:,Porción 2:,Porción 1:', `[${tag}] artesanal: casillas en el mismo orden del cono (${orden.join(', ')})`);
  // lo que se abre nunca queda debajo del helado ni cortado, parta donde parta la página
  const tapados = [];
  for (const [que, abre, ve] of [['Salsa', /^Salsa:/, '#art-salsas li'], ['Toppings', /^Toppings:/, '#art-toppings li'], ['Porción 3', null, '[role=option]:first-child'], ['Porción 1', null, '[role=option]:first-child']]) {
    const b = abre ? page.getByRole('button', { name: abre }) : page.getByRole('combobox', { name: que });
    for (const y of [330, 420, 560, 700, 800]) {
      await b.evaluate((e, y) => window.scrollBy(0, e.getBoundingClientRect().top - y), y); await page.waitForTimeout(120);
      await b.evaluate((e) => e.click()); await page.waitForTimeout(800);
      const bien = await page.evaluate(([ve, abre]) => {
        const f = document.querySelector('[data-helado-fijo]').getBoundingClientRect().bottom - 12;
        const r = (abre ? [...document.querySelectorAll(ve)] : [document.querySelector('[role=listbox]')]).map((e) => e.getBoundingClientRect());
        return r.length > 0 && r.every((x) => x.top >= f && x.bottom <= innerHeight);
      }, [ve, !!abre]);
      if (!bien) tapados.push(`${que}@${y}`);
      if (y === 330) await page.screenshot({ path: `${OUT}/${tag}-8-abierto-${que}.png` });
      await b.evaluate((e) => e.click()); await page.waitForTimeout(400);
    }
  }
  ok(!tapados.length, `[${tag}] artesanal: salsas, toppings y sabores se abren a la vista, nunca debajo del helado ${tapados.join(' ')}`);
  await page.getByRole('combobox', { name: 'Porción 3' }).tap();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${tag}-8-desplegable.png` });
  await page.getByRole('option', { name: 'Melón' }).tap();
  await page.getByRole('button', { name: /^Salsa:/ }).tap();
  await page.getByRole('button', { name: 'Chocolate', exact: true }).tap();
  await page.getByRole('button', { name: /^Toppings:/ }).tap();
  await page.getByRole('button', { name: 'Mostacillas' }).tap();
  await page.waitForTimeout(1800);
  await page.waitForTimeout(3200);
  const art = await page.evaluate(() => ({ ...document.querySelector('.escena-helado canvas').dataset }));
  ok(art.bolas === '3' && art.sabores.split(',')[2] === 'melon' && art.salsa === 'salsa-chocolate' && (art.toppings || '').split(',').includes('mostacillas'), `[${tag}] artesanal: 3 bolas en el cono, la de arriba de melón, con salsa de chocolate (${art.sabores} · ${art.salsa})`);
  await page.screenshot({ path: `${OUT}/${tag}-8-artesanal.png` });
  await page.getByRole('button', { name: /^Pedir 3 porciones/ }).tap();
  ok((await wa()).includes('3 porciones (pistacho, frutilla y melón), con salsa de chocolate y mostacillas'), `[${tag}] artesanal: pedido "${(await wa()).split(': ')[1]}"`);
  await page.getByRole('radio', { name: /^1 porción/ }).tap();
  await page.waitForTimeout(900);
  await page.waitForTimeout(600);
  const una = await page.evaluate(() => Number(document.querySelector('.escena-helado canvas').dataset.bolas));
  ok(una === 1, `[${tag}] artesanal: al elegir 1 porción queda una sola`);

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

  // Cafés: la mesa gira y trae al frente la taza elegida
  await page.evaluate(() => document.getElementById('sec-cafes').scrollIntoView());
  const mesa = page.locator('#sec-cafes canvas');
  await page.waitForFunction((n) => +document.querySelector('#sec-cafes canvas').dataset.cargados >= n, tag === 'reducido' ? 5 : 320, { timeout: 30000 });
  const quieta = (c) => page.waitForFunction((c) => { const d = document.querySelector('#sec-cafes canvas').dataset; return d.girando === 'no' && +d.cuadro === c; }, c, { timeout: 5000 }).then(() => true, () => false);
  const datosCafe = () => page.locator('#sec-cafes').evaluate((e) => ({ sel: e.querySelector('[role=radio][aria-checked=true]').textContent.trim(), h: [...e.querySelectorAll('h3')].at(-1).textContent }));
  ok(await quieta(128) && (await datosCafe()).h === 'Café caramelo', `[${tag}] cafés: parte con caramelo al frente`);
  await page.screenshot({ path: `${OUT}/${tag}-9-cafes.png` });
  for (const [n, h, c] of [['Vainilla', 'Café vainilla', 256], ['Clásico', 'Café clásico', 0], ['Mocaccino', 'Mocaccino', 64], ['Avellana', 'Café avellana', 192]]) {
    await page.locator('#sec-cafes').getByRole('radio', { name: n }).tap(); const bien = await quieta(c); await page.waitForTimeout(500);
    ok(bien && (await datosCafe()).h === h, `[${tag}] cafés: ${n} trae su taza, nombre y descripción (cuadro ${await mesa.getAttribute('data-cuadro')})`);
  }
  for (const n of ['Clásico', 'Vainilla', 'Mocaccino', 'Caramelo']) { await page.locator('#sec-cafes').getByRole('radio', { name: n }).tap({ force: true }); await page.waitForTimeout(120); }
  ok(await quieta(128) && (await datosCafe()).sel === 'Caramelo', `[${tag}] cafés: con toques muy seguidos queda el último elegido`);
  await page.getByRole('button', { name: 'Café siguiente' }).tap(); ok(await quieta(192), `[${tag}] cafés: la flecha pasa al siguiente`); await page.waitForTimeout(400);
  await page.getByRole('button', { name: /^Pedir café avellana/ }).tap(); ok((await wa()).includes('1 café avellana.'), `[${tag}] cafés: pedido "${(await wa()).split(': ')[1]}"`);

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
      precioPegado: /(^|[^$])(\d{1,3}(\.\d{3})*( pesos)?|Precio a consultar)$/.test(ultimo.textContent) && !ultimo.textContent.includes('$') && ultimo.lastElementChild?.hasAttribute('data-precio'),
      precioPx: parseFloat(getComputedStyle(a.querySelector('[data-precio]')).fontSize), nombrePx: parseFloat(getComputedStyle(a.querySelector('h3')).fontSize),
    };
  }));
  ok(tarjetas.every((t) => t.img && t.nombre && t.desc), `[${tag}] ${tarjetas.length} productos fijos, todos con foto, nombre y descripción`);
  ok(tarjetas.every((t) => t.precioPegado && t.precioPx >= 12 && t.precioPx < t.nombrePx), `[${tag}] el precio va discreto y sin $, pegado al final de la descripción`);
  ok(!(await page.locator('#carta .skeleton').count()), `[${tag}] sin skeleton pegado`);

  // Navegación fija
  await page.getByRole('navigation', { name: 'Secciones de la carta' }).getByRole('button', { name: 'Tortas' }).tap();
  await page.waitForTimeout(1300);
  const visible = await page.evaluate(() => { const r = document.getElementById('sec-tortas').getBoundingClientRect(); return r.top < 200 && r.bottom > 0; });
  ok(visible, `[${tag}] el botón "Tortas" lleva a su sección`);
  await page.screenshot({ path: `${OUT}/${tag}-10-tortas.png` });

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
  for (const sec of ['soft', 'artesanal', 'cafes', 'waffles']) {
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
await cargada(page, ULTIMO + 1);
await page.waitForTimeout(800); await page.mouse.move(900, 400);
const giros = [0];
for (let i = 0; i < 12 && giros.at(-1) < ULTIMO; i++) {
  await page.screenshot({ path: `${OUT}/escritorio-portada-${giros.at(-1)}.png` });
  await page.mouse.wheel(0, 100); await page.waitForTimeout(250); await reposo(page); giros.push(await cuadro(page));
}
await page.screenshot({ path: `${OUT}/escritorio-portada-${giros.at(-1)}.png` });
ok(giros.join() === PAUSAS.join(), `[PC] cada giro de la rueda deja caer un ingrediente completo (${giros.join(', ')})`);
await page.waitForTimeout(300); await page.mouse.wheel(0, 100); await page.waitForTimeout(1800);
ok(await page.evaluate(() => Math.abs(document.getElementById('carta').getBoundingClientRect().top) < 5), '[PC] con la copa lista, el siguiente giro lleva a la carta');
for (const sec of ['soft', 'artesanal', 'cafes', 'waffles', 'batidos', 'donas', 'tortas']) {
  await page.evaluate((id) => document.getElementById(`sec-${id}`).scrollIntoView(), sec);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/escritorio-${sec}.png` });
}
await browser.close();
console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo OK');
process.exit(fallas ? 1 : 0);
