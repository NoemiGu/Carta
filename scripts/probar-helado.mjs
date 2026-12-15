// Capturas por etapas de la página de prueba del helado (con el servidor de Vite encendido).
// Uso: node scripts/probar-helado.mjs capturas/helado
import { chromium, devices } from 'playwright';
const S = process.argv[2];
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto('http://localhost:5173/prueba-helado.html');
await p.waitForSelector('canvas');
const foto = async (n) => {
  const c = await p.locator('.escena-helado').boundingBox();
  await p.screenshot({ path: `${S}/p-${n}.png`, clip: c });
};
const t0 = Date.now();
for (const t of [200, 700, 860, 900, 960, 1100, 1500, 1900, 2000, 2600]) { await p.waitForTimeout(Math.max(0, t - (Date.now() - t0))); await foto(`intro-${t}`); }
await p.waitForTimeout(800);
await foto('reposo2');
await p.getByRole('radio', { name: /^3 bolitas/ }).click();
const t1 = Date.now();
for (const t of [300, 700, 800, 1000, 1600]) { await p.waitForTimeout(Math.max(0, t - (Date.now() - t1))); await foto(`tres-${t}`); }
await p.locator('button[aria-pressed]', { hasText: /^Chocolate$/ }).click();
await p.waitForTimeout(700); await foto('salsa-medio');
await p.waitForTimeout(1500); await foto('salsa');
await p.locator('button[aria-pressed]', { hasText: /^Mostacillas$/ }).click();
await p.waitForTimeout(1200); await foto('mostacillas');
await p.locator('button[aria-pressed]', { hasText: /^Nueces$/ }).click();
await p.locator('button[aria-pressed]', { hasText: /^Chocolate blanco y frambuesa$/ }).click();
await p.waitForTimeout(1200); await foto('toppings');
await p.screenshot({ path: `${S}/p-pagina.png`, fullPage: true });
console.log('errores', errs);
await b.close();
