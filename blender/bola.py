# Bola de helado: se esculpe en Blender con la forma de la foto del cliente y se renderiza SIN color, en capas.
# La web le pone el color de cada sabor (ver src/components/armadores/helado3d.js).
# Uso: blender -b --factory-startup -P blender/bola.py -- [muestras]
import bpy, numpy as np, os, sys, math
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI)
SAL = os.path.join(AQUI, 'salida'); os.makedirs(SAL, exist_ok=True)
sys.path.insert(0, AQUI)
from comun import *
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
MUESTRAS = int(arg[0]) if arg else 256

# ── Molde (mascara.py): luz de la foto "helado 1 bolita", con y sin trozos ──
M = np.load(os.path.join(SAL, 'molde.npz')); K = 1312 / 544; MARGEN = 14
H, W = M['lu'].shape; m = M['bola']; alfa = M['alfa']; idG, idC = M['G'], M['C']
def blurm(a, s): return blur(a * m, s) / np.maximum(blur(m.astype(float), s), 1e-3)
def prep(l): l = np.maximum(l, -3); return np.where(m, l, blurm(l, 12))
lg = prep(M['limpio']); lgT = prep(M['lu'])
X, Y = np.meshgrid((np.arange(W) + .5 - MARGEN) / K, (np.arange(H) + .5 - MARGEN) / K)   # 544 = ancho de la bola

# ── Volumen grande: cúpula + falda ──
cx, cy, R = 270., 212., 214.
d = np.hypot(X - cx, Y - cy) / R
cup = np.sqrt(np.clip(1 - np.minimum(d, .999) ** 2, 0, 1)) * R
# surco entre cúpula y falda (elipse de abajo)
ex, ey, rx, ry = 270., 208., 216., 160.
e = np.hypot((X - ex) / rx, (Y - ey) / ry)
th = np.arctan2((Y - ey) / ry, (X - ex) / rx)
seno = np.clip(np.sin(th), -.3, 1)
dist = distancia(m) / K                       # px hasta la silueta
afuera = (e - 1) * np.hypot(rx * np.cos(th), ry * np.sin(th))   # px desde el surco hacia afuera
t = afuera / np.maximum(afuera + dist, 1)
tubo = np.sqrt(np.clip(1 - (2 * np.clip(t, 0, 1) - 1) ** 2, 0, 1))
falda = R * (.70 * np.clip(seno, 0, 1) + .02) + tubo * 46 
mez = suave(-3, 5, afuera) * suave(-.25, .02, np.sin(th))
cup_b = np.where(d < 1, cup, 0)
macro = cup_b * (1 - mez) + falda * mez
macro = macro - 16 * np.exp(-(afuera / 5.) ** 2) * suave(0, .3, np.sin(th))
macro = np.where(m, macro, 0); macro = blurm(macro, 3.0)
# el canto se redondea hacia atrás
macro -= 46 * (1 - np.sqrt(np.clip(1 - (1 - np.clip(dist / 22, 0, 1)) ** 2, 0, 1)))
# ── Relieve fino desde la foto: lo oscuro está hundido ──
enfalda = suave(0, 8, afuera) * suave(-.2, .1, np.sin(th))
rng = np.random.default_rng(4)
grano = blur(rng.standard_normal((H, W)), 1.5); grano /= grano.std()
def altura(l):
    b1, b2, b3, b4 = (blurm(l, s) for s in (1.4, 6, 19, 48))
    rel = (l - b1) * 8 + (b1 - b2) * 34 + (b2 - b3) * (42 + 22 * enfalda) + (b3 - b4) * (24 + 30 * enfalda)
    return np.clip(rel, -20, 12)
z = macro + altura(lg) + grano * .18 * m
hay = (idG > 0) | (idC > 0); hs = blur(hay.astype(float), 2.5)
lomo = np.clip(blur((idG > 0).astype(float), 7), 0, 1) * 5 + np.clip(blur((idC > 0).astype(float), 3), 0, 1) * 1.2
zT = macro + altura(lgT) * (1 - .75 * hs) + lomo + grano * .18 * m * (1 - hs)
z = np.where(m, z, -60); zT = np.where(m, zT, -60)
cav = lg - blurm(lg, 60)
# dentro de un trozo la luz se mide contra su propio tono medio
cavT = lgT - blurm(lgT, 60)
for ids in (idG, idC):
    for k in np.unique(ids[ids > 0]): q = ids == k; cavT = np.where(q, lgT - np.median(lgT[q]), cavT)
np.savez_compressed(os.path.join(SAL, 'bola.npz'), z=z, alfa=alfa, macro=macro, cav=cav, cavT=cavT, idG=idG, idC=idC, K=K)

# ── Render ──
esc = escena(W, H, MUESTRAS, max(W, H) / K / U)
luces(esc)
def malla(nombre, zz):
    return relieve(nombre, np.where(m, zz, np.nan), K)
mat = material('Helado', (.80, .80, .80), sss=.012, rug=.5, esp=0.)
for nom, zz in (('liso', z), ('trozos', zT)):
    ob = malla('Bola ' + nom, zz); ob.data.materials.append(mat)
    poner(mat, color=(.80,) * 3, sss=.012, esp=0.); render(esc, os.path.join(SAL, f'bola-{nom}-luz.exr'))
    poner(mat, color=(0, 0, 0), sss=0, esp=.5);    render(esc, os.path.join(SAL, f'bola-{nom}-brillo.exr'))
    ob.hide_render = ob.hide_viewport = nom == 'liso'
poner(mat, color=(.55, .62, .22), sss=.012, esp=.5)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'helado.blend'), compress=True)
