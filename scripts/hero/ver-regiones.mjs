import sharp from 'sharp';
import { svgRegiones } from './regiones.mjs';
const svg = svgRegiones(0, '#f00').replace('<svg ', '<svg opacity="0.45" ');
await sharp('image/hero-helado-caramelo.png').composite([{ input: Buffer.from(svg) }]).png().toFile(process.argv[2]);
