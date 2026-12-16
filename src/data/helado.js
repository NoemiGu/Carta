// Tonos del helado: de la sombra a la luz, en 6 pasos.
// Los sabores fotografiados usan los tonos medidos en su foto; uno nuevo los calcula desde un solo color
// con la regla que siguen las 10 fotos (ver blender/exporta.py).
import medidos from './tonosHelado.json';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const desdeColor = (hex) => medidos.regla.map(([a, b]) => rgb(hex).map((c) => Math.min(1, Math.max(c, 0.02) ** a * b)));

export const puestos = medidos.puestos;
export const aRgb = rgb;
export const tonosDeColor = desdeColor;
export const tonosDe = (s) => (s.color ? desdeColor(s.color) : (medidos.sabores[s.id] ?? ['#EEE6D8']).map(rgb));

const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
// Circulito del botón: usa s.tono si existe; si no, sale del color del sabor.
export const esferaCss = (s) => {
  const t = s.tono ?? [1, 3, 5].map((i) => css(tonosDe(s)[i]));
  return `radial-gradient(circle at 35% 30%, ${t[2]}, ${t[1]} 55%, ${t[0]})`;
};
