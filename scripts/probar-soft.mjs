// Prueba del armador soft: clics rápidos entre sabores y capturas de la transición.
// Uso (con Vite encendido): node scripts/probar-soft.mjs <carpeta> [url]
import { chromium, devices } from 'playwright';
const [S, URL = 'http://localhost:5173/'] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(URL);
await p.getByRole('button', { name: 'Desliza para ver la carta' }).click();
await p.waitForSelector('#sec-soft');
await p.evaluate(() => document.getElementById('sec-soft').scrollIntoView());
await p.waitForTimeout(1500);
const caja = async () => p.locator('.cono-soft').first().locator('..').locator('..').boundingBox();
const foto = async (n) => p.screenshot({ path: `${S}/soft-${n}.png`, clip: await caja() });
const visibles = () => p.evaluate(() => [...document.querySelectorAll('.cono-soft')].filter((i) => +getComputedStyle(i).opacity > 0.01).map((i) => i.dataset.sabor + ':' + (+getComputedStyle(i).opacity).toFixed(2)));
const elegir = (n) => p.getByRole('radio', { name: new RegExp('^' + n) }).click({ force: true });
let fallos = 0;
const espera = async (sabor) => { await p.waitForTimeout(900); const v = await visibles(); const ok = v.length === 1 && v[0] === sabor + ':1.00'; if (!ok) fallos++; console.log(ok ? 'ok ' : 'MAL', sabor, v); };
await foto('0-inicial');
await elegir('Mixto'); await p.waitForTimeout(150); await foto('1-medio'); await espera('mixto'); await foto('2-mixto');
await elegir('Chocolate'); await espera('chocolate'); await foto('3-chocolate');
// Clics rápidos: el último gana.
for (const seq of [['Mixto', 'Vainilla'], ['Mixto', 'Chocolate', 'Mixto', 'Vainilla'], ['Chocolate', 'Mixto', 'Chocolate']]) {
  for (const s of seq) { await elegir(s); await p.waitForTimeout(60); }
  await espera(seq.at(-1).toLowerCase());
}
for (let i = 0; i < 20; i++) { await elegir(['Vainilla', 'Chocolate', 'Mixto'][i % 3]); await p.waitForTimeout(i * 7); }
await espera('chocolate');
await foto('4-final');
console.log('fallos', fallos, 'errores', errs);
await b.close();
