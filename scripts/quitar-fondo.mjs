// Quita el fondo de una imagen ya recortada. No importar sharp aquí (choca con el sharp interno de imgly).
// Uso: node scripts/quitar-fondo.mjs <entrada.png> <salida.png>
import { readFileSync, writeFileSync } from 'node:fs';
import { removeBackground } from '@imgly/background-removal-node';
const [inp, out] = process.argv.slice(2);
const blob = await removeBackground(new Blob([readFileSync(inp)], { type: 'image/png' }), { model: 'medium', output: { format: 'image/png' } });
writeFileSync(out, Buffer.from(await blob.arrayBuffer()));
console.log('ok', out);
