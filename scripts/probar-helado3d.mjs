// Prueba del helado artesanal: cambia sabores, salsas y toppings, revisa el estado y saca capturas en tira.
// Uso (con Vite encendido): node scripts/probar-helado3d.mjs <carpeta> [url] [escritorio|celular]
import { chromium, devices } from 'playwright';
import sharp from 'sharp';
const [S, URL = 'http://localhost:5173/', modo = 'escritorio'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage(modo === 'celular' ? { ...devices['iPhone 13'] } : { viewport: { width: 1380, height: 900 }, deviceScaleFactor: 1.5 });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|preloaded using link preload/.test(m.text()) && errs.push(m.text()));
await p.goto(URL);
await p.waitForSelector('#sec-artesanal');
await p.evaluate(() => document.querySelector('.escena-helado').scrollIntoView({ block: 'center' }));
await p.waitForTimeout(3200);
const datos = () => p.evaluate(() => ({ ...document.querySelector('.escena-helado canvas').dataset }));
const foto = async () => p.screenshot({ clip: await p.locator('.escena-helado').boundingBox() });
const tira = async (nombre, tiempos) => {
  const t0 = Date.now(), im = [];
  for (const t of tiempos) { await p.waitForTimeout(Math.max(0, t - (Date.now() - t0))); im.push(await foto()); }
  const r = await Promise.all(im.map((x) => sharp(x).resize({ height: 620 }).toBuffer({ resolveWithObject: true })));
  const w = r[0].info.width;
  await sharp({ create: { width: w * r.length, height: 620, channels: 3, background: '#fff' } }).composite(r.map((x, i) => ({ input: x.data, left: i * w, top: 0 }))).png().toFile(`${S}/h3-${nombre}.png`);
};
const ver = (n) => p.locator('button', { hasText: n }).filter({ visible: true });
const bolitas = (n) => p.getByRole('radio', { name: new RegExp(`^${n} porci`) }).click();
// cambia el sabor de la bolita de arriba con su desplegable
const sabor = async (n) => { await p.getByRole('combobox').first().click(); await p.getByRole('option', { name: n, exact: true }).click(); };
const extra = (n, i = 0) => p.locator('#art-toppings button').filter({ hasText: new RegExp(`^${n}$`) }).nth(i).click({ force: true });
let fallos = 0;
const espera = async (que, f, ms = 6000) => {
  const t = Date.now();
  let d;
  do { d = await datos(); if (f(d)) break; await p.waitForTimeout(80); } while (Date.now() - t < ms);
  const ok = f(d);
  if (!ok) fallos++;
  console.log(ok ? 'ok ' : 'MAL', que, JSON.stringify(d));
};
const enSalsas = (n) => p.locator('#art-salsas button', { hasText: n }).click();
if (modo === 'celular') for (const n of ['Salsa', 'Toppings']) await p.getByRole('button', { name: new RegExp(`^${n}:`) }).click();
await espera('empieza con 2 bolas', (d) => d.motor === 'blender' && d.bolas === '2');
await tira('0-inicio', [0]);
await bolitas(3);
await tira('1-tercera', [250, 520, 640, 1500]);
await espera('3 bolas', (d) => d.bolas === '3');
await sabor('Arándano');
await tira('2-sabor', [150, 400, 600, 1300]);
await espera('cambia a arándano en su lugar', (d) => d.sabores?.endsWith('arandano'));
for (const s of ['Melón', 'Selva negra', 'Piña', 'Frutilla']) { await sabor(s); await p.waitForTimeout(90); }
await espera('cambios rápidos: gana el último', (d) => d.bolas === '3' && d.sabores?.endsWith('frutilla'));
await enSalsas('Chocolate');
await tira('3-salsa', [300, 800, 1400, 2800]);
await espera('salsa de chocolate', (d) => d.salsa === 'salsa-chocolate');
await enSalsas('Manjar');
await tira('4-otra-salsa', [400, 900, 1500, 2800]);
await espera('cambia a manjar', (d) => d.salsa === 'salsa-manjar');
await sabor('Piña'); await p.waitForTimeout(1200);
await extra('Nueces');
await tira('5-nueces', [450, 750, 1100, 2000]);
await extra('Nueces'); await tira('6-sale', [150, 350, 1200]);
await extra('Mostacillas'); await p.waitForTimeout(2000); await tira('7-mostacillas', [0]);
await extra('Mostacillas'); await extra('Chocolate blanco y frambuesa'); await enSalsas('Frutilla'); await p.waitForTimeout(3800); await tira('8-blanco', [0]);
await espera('solo chocolate blanco', (d) => d.toppings === 'chocolate-blanco' && d.salsa === 'salsa-frutilla');
await bolitas(1);
await espera('1 bola con sus extras', (d) => d.bolas === '1' && d.salsa === 'salsa-frutilla' && d.toppings === 'chocolate-blanco');
await p.waitForTimeout(3000); await tira('9-una', [0]);
for (const n of [3, 1, 2, 3, 2]) { await bolitas(n); await p.waitForTimeout(170); }
await espera('cantidad rápida: gana la última', (d) => d.bolas === '2' && d.salsa === 'salsa-frutilla');
// Elegir una salsa en cualquier momento de la caída: siempre tiene que aparecer
for (const ms of [100, 600, 900, 1100, 1300, 1500]) {
  await enSalsas('Frutilla'); // la quita
  await bolitas(1); await p.waitForTimeout(1100);
  await bolitas(3); await p.waitForTimeout(ms);
  await enSalsas('Frutilla');
  await espera(`salsa elegida a los ${ms} ms de la caída`, (d) => d.bolas === '3' && d.salsa === 'salsa-frutilla');
}
const fps = await p.evaluate(() => new Promise((ok) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 1500 ? requestAnimationFrame(f) : ok(Math.round((n / (performance.now() - t)) * 1000)); }; f(); }));
await p.screenshot({ path: `${S}/h3-pagina.png` });
console.log('fallos', fallos, 'fps', fps, 'errores', errs);
await b.close();
process.exitCode = fallos || errs.length ? 1 : 0;
