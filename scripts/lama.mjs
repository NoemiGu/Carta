// Relleno con LaMa (ONNX, local) de una imagen pequeña: se escala a 512×512, se rellena lo marcado
// en la máscara y solo esos píxeles vuelven a la imagen original.
// Modelo: https://huggingface.co/Carve/LaMa-ONNX (lama_fp32.onnx). Ruta en LAMA_ONNX.
import sharp from 'sharp';
import ort from 'onnxruntime-node';
let ses;
export async function rellenar(rgb, mascara, W, H) {
  ses ??= await ort.InferenceSession.create(process.env.LAMA_ONNX);
  const T = 512;
  const im = await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).resize(T, T, { fit: 'fill' }).raw().toBuffer();
  const mk = await sharp(mascara, { raw: { width: W, height: H, channels: 1 } }).resize(T, T, { fit: 'fill' }).raw().toBuffer();
  const a = new Float32Array(3 * T * T), b = new Float32Array(T * T);
  for (let i = 0; i < T * T; i++) {
    const m = mk[i] > 60 ? 1 : 0; b[i] = m;
    for (let c = 0; c < 3; c++) a[c * T * T + i] = m ? 0 : im[i * 3 + c] / 255;
  }
  const r = await ses.run({ image: new ort.Tensor('float32', a, [1, 3, T, T]), mask: new ort.Tensor('float32', b, [1, 1, T, T]) });
  const o = r.output.data, esc = Math.max(...o.slice(0, 2000)) > 2 ? 1 : 255;
  const sal = Buffer.alloc(T * T * 3);
  for (let i = 0; i < T * T; i++) for (let c = 0; c < 3; c++) sal[i * 3 + c] = Math.max(0, Math.min(255, o[c * T * T + i] * esc));
  const vuelta = await sharp(sal, { raw: { width: T, height: T, channels: 3 } }).resize(W, H, { fit: 'fill' }).raw().toBuffer();
  const res = Buffer.from(rgb);
  for (let i = 0; i < W * H; i++) if (mascara[i] > 60) for (let c = 0; c < 3; c++) res[i * 3 + c] = vuelta[i * 3 + c];
  return res;
}
export function hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, mx ? d / mx : 0, mx];
}
