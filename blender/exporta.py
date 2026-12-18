# Junta los renders en las texturas de la web y mide los tonos reales de cada sabor en las fotos del cliente.
# Salida: public/img/helado3d/*.png (luego `node scripts/helado3d.mjs` las pasa a webp) y src/data/tonosHelado.json
import sys, os, json; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from comun import *
SAL = os.path.join(AQUI, 'salida'); os.makedirs(SAL, exist_ok=True); L = lambda n: leer(os.path.join(SAL, n))
E = np.load(os.path.join(SAL, 'bola.npz')); A = E['alfa']; ok = A > .97; H, W = A.shape; K = float(E['K'])
def D(n, cav):
    l = np.maximum(L(f'bola-{n}-luz.exr')[..., 0], .01)
    return np.log(l) * .62 + cav * 1.05
dl, dt = D('liso', E['cav']), D('trozos', E['cavT'])
# V: luz ordenada de 0 a 1 (cuántos puntos de la bola son más oscuros). Los tonos de cada sabor se leen con ella.
q = np.linspace(0, 1, 257); cor = np.quantile(dl[ok], q)
V = {'liso': np.interp(dl, cor, q), 'trozos': np.interp(dt, cor, q)}
br = {n: np.clip(L(f'bola-{n}-brillo.exr')[..., 0] * 6, 0, 1) for n in V}
def ext(ids):
    o = ids.copy()
    for _ in range(8):
        v = np.max([np.roll(o, d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0))], 0); o = np.where(o > 0, o, v)
    return o
covG, covC = (blur((E[n] > 0).astype(float), 1.1) for n in ('idG', 'idC')); iG, iC = ext(E['idG']), ext(E['idC'])
# ── Tonos: en cada foto, el color en los mismos puestos de oscuro a claro ──
Q = [.02, .12, .35, .65, .9, .99]
SAB = ['pistacho', 'frutilla', 'arandano', 'manjar-nuez', 'cola-de-mono', 'chirimoya-naranja', 'pina', 'melon', 'selva-negra', 'yogurt-frambuesa']
tonos = {}
for s in SAB:
    f = leer(os.path.join(AQUI, f'../public/img/bolas/{s}.webp')); c = f[f[..., 3] > .98][:, :3]
    if s == 'pistacho':   # la foto grande es la mejor referencia de este sabor
        g = leer(os.path.join(AQUI, '../_apoyo/referencias/helado 1 bolita.png'))[358 - 14:358 + 1100, 228 - 14:228 + 1312 + 14, :3]; c = g[ok & (E['idG'] == 0) & (E['idC'] == 0)][::5]
    l = c @ np.array([.3, .59, .11]); sat = np.log(np.maximum(c[:, 0], .02) / np.maximum(c[:, 1], .02)); med = np.median(sat)
    keep = np.abs(sat - med) < .24 + .06 * (s in ('yogurt-frambuesa', 'frutilla', 'arandano')); c, l = c[keep], l[keep]
    r = np.argsort(np.argsort(l)) / len(l)
    tonos[s] = [np.median(c[np.abs(r - x) < .015], 0) for x in Q]
T = np.array([tonos[s] for s in SAB])                       # sabor, puesto, rgb
base = T[:, 3]                                              # color "visto" del sabor
# Regla general: tono = base^a * b en cada puesto; sirve para inventar un sabor desde un solo color
regla = []
for i in range(len(Q)):
    x = np.log(base).ravel(); y = np.log(T[:, i]).ravel(); a, b = np.polyfit(x, y, 1); regla.append([round(float(a), 4), round(float(np.exp(b)), 4)])
hx = lambda c: '#%02X%02X%02X' % tuple(int(round(float(v) * 255)) for v in np.clip(c, 0, 1))
json.dump({'puestos': Q, 'regla': regla, 'sabores': {s: [hx(c) for c in tonos[s]] for s in SAB}}, open(os.path.join(AQUI, '../src/data/tonosHelado.json'), 'w'), indent=1)
print(regla)
# ── Texturas ──
DST = os.path.join(AQUI, 'salida/web'); os.makedirs(DST, exist_ok=True); w = 804; h = round(H * w / W)
gx, gy = np.meshgrid((np.arange(w) + .5) * W / w - .5, (np.arange(h) + .5) * H / h - .5)
red = lambda a: muestra(blur(a, .75), gx, gy); nn = lambda a: a[np.round(gy).astype(int), np.round(gx).astype(int)]
guardar_png(f'{DST}/luz.png', np.vstack([red(V['liso']), red(V['trozos']), red(br['liso']), red(br['trozos'])]))
guardar_png(f'{DST}/forma.png', np.vstack([np.stack([red(A), red(covG), red(covC)], 2), np.stack([nn(iG), nn(iG), nn(iC)], 2)]))
# relieve suave para salsas y toppings (alto en px de 544, 0..260)
mm = A > .5; zs = np.where(mm, E['z'], 0); zs = blur(zs, 5) / np.maximum(blur(mm.astype(float), 5), .02)
gx, gy = np.meshgrid((np.arange(268) + .5) * 5 - .5, (np.arange(round(268 * H / W)) + .5) * 5 - .5); zz = np.clip(muestra(zs, gx, gy) / 260, 0, 1)
a16 = np.round(zz * 65535).astype(int); guardar_png(f'{DST}/alto.png', np.stack([(a16 >> 8) / 255, (a16 & 255) / 255, zz * 0], 2)); print('alto', zz.shape, 'bola', w, h)
# ── Vista de control ──
def pinta(t, trozo=None, n=1., chico=None, regl=None):
    k = 'trozos' if trozo or chico else 'liso'
    def ramp(t): return np.stack([np.interp(V[k], Q, [c[i] for c in t]) for i in range(3)], 2)
    def de(hexa): c = np.array([int(hexa[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return [np.clip(c ** a * b, 0, 1) for a, b in regla]
    r = ramp(t)
    if chico: r = r * (1 - covC[..., None]) + ramp(de(chico)) * covC[..., None]
    if trozo: m = (covG * (iG <= n))[..., None]; r = r * (1 - m) + ramp(de(trozo)) * m; r = r + br[k][..., None] * m * .3
    return np.clip(r + br[k][..., None] * .05, 0, 1)
S = [('pina', None, 0, None), ('frutilla', None, 0, '#B32236'), ('arandano', '#2B2440', .5, '#3A2340'), ('selva-negra', '#2A1512', .5, None), ('pistacho', '#C9A94E', 1, '#7A3B4C'), ('manjar-nuez', '#C9A377', .5, None)]
fil = []; a = A[..., None]
for id, t, n, ch in S:
    f = leer(os.path.join(AQUI, f'../public/img/bolas/{id}.webp')); g = np.full((466, 560, 3), .53); y, x = f.shape[:2]; g[:y, :x] = f[..., :3] * f[..., 3:] + .53 * (1 - f[..., 3:])
    p = pinta(tonos[id], t, n, ch) * a + .53 * (1 - a); p = np.stack([blur(p[..., i], 1.0) for i in range(3)], 2)
    x, y = np.meshgrid(np.arange(560) * K, np.arange(466) * K); fil.append(np.hstack([g, muestra(p, x, y)]))
guardar_png(sys.argv[-1], np.vstack([np.hstack(fil[i:i + 2]) for i in (0, 2, 4)]))
