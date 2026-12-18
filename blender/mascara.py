# Prepara el molde desde "helado 1 bolita.png": separa la bola del cono y encuentra los trozos.
import sys, os; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from comun import *
f = leer(os.path.join(AQUI, '../_apoyo/referencias/helado 1 bolita.png'))[358 - 14:358 + 1100, 228 - 14:228 + 1312 + 14]
H, W = f.shape[:2]; a = f[..., 3]; rgb = np.maximum(f[..., :3], .004)
rg = np.log(rgb[..., 0] / rgb[..., 1]); bg = np.log(rgb[..., 2] / rgb[..., 1]); lu = np.log(rgb @ np.array([.3, .59, .11]))
Y, X = np.mgrid[0:H, 0:W]
def region(m, semilla):
    # componente conexa que contiene la semilla
    r = np.zeros_like(m); r[semilla] = m[semilla]
    while True:
        n = r.sum()
        for _ in range(40):
            r = (r | np.roll(r, 1, 0) | np.roll(r, -1, 0) | np.roll(r, 1, 1) | np.roll(r, -1, 1)) & m
        if r.sum() == n: return r
w = blur((a > .5).astype(float), 3)
s_rg = blur(rg * (a > .5), 3) / np.maximum(w, .01)
hel = (a > .5) & ((s_rg < .16) | (Y < 700))
hel = region(hel, (500, 600))
fuera = region(~hel, (2, 2)) | ((Y > 900) & ~hel & False)
hel2 = ~region(~hel, (2, 2))            # rellena huecos (trozos)
suav = blur(hel2.astype(float), 2.2)
bola = region(suav > .5, (500, 600))
borde = np.clip((blur(bola.astype(float), 1.3) - .25) / .5, 0, 1) * np.where(Y < 620, np.clip(a * 1.0, 0, 1), 1)
# trozos: tono distinto al helado de alrededor
def blm(v, m, s): return blur(v * m, s) / np.maximum(blur(m.astype(float), s), 1e-3)
m = bola.copy()
for _ in range(3):
    base = blm(rg, m, 40); base2 = blm(bg, m, 40); m = bola & (np.abs(rg - base) < .07)
dr = blur(np.abs(rg - base), 1.6) + .5 * np.clip(blur(base2 - bg, 2.), 0, 1)
# Trozos marcados a mano sobre la foto (x, y, rx, ry, giro) en px/2; el color solo afina el contorno.
GRANDES = [(194,76,23,12,-35),(417,68,19,10,30),(485,182,15,30,-20),(147,274,19,31,8),(219,207,15,13,0),(487,316,20,17,-30),(523,353,12,28,20),(477,424,27,20,10),(202,445,20,12,-12),(357,492,25,25,0),(347,144,13,7,35),(420,145,8,18,-8),(302,237,18,9,-15),(328,347,23,10,-8)]
CHICOS = [(123,161,6,18,25),(266,29,10,4,-8),(402,29,8,4,20),(477,78,8,4,40),(552,184,4,8,0),(541,250,7,15,15),(415,363,9,17,0),(232,367,13,9,45),(178,356,5,9,0),(288,385,7,5,0),(48,275,11,18,30),(46,372,9,8,0),(62,385,6,11,30),(637,306,9,13,-20),(228,95,9,5,-30),(190,123,8,6,-30),(230,183,9,5,20),(145,314,4,8,0)]
rng = np.random.default_rng(3)
def marca(L):
    ids = np.zeros((H, W), int); orden = rng.permutation(len(L)) + 1
    for k, (x, y, rx, ry, g) in enumerate(L):
        g = math.radians(g); u = (X / 2 - x) * math.cos(g) + (Y / 2 - y) * math.sin(g); v = -(X / 2 - x) * math.sin(g) + (Y / 2 - y) * math.cos(g)
        e = np.hypot(u / rx, v / ry); ids[((e < .9) | ((e < 1.12) & (dr > .11))) & bola] = orden[k]
    return ids
def limpia(ids):
    o = np.zeros_like(ids)
    for k in range(1, ids.max() + 1):
        o[blur((ids == k).astype(float), 4) > .5] = k
    return o
G = limpia(marca(GRANDES)); C = limpia(marca(CHICOS)); C[G > 0] = 0
# Bola limpia: donde había un trozo (y su orilla) se clona helado cercano
hay = blur(((G > 0) | (C > 0)).astype(float), 7) > .07
baja = blm(lu, bola & ~hay, 16); alta = lu - blm(lu, bola, 16); limpio = lu.copy(); falta = hay & bola
for dx, dy in ((0, 74), (90, 10), (-95, 14), (0, -80), (150, 40), (-150, -40), (60, 120), (-60, -130)):
    sirve = np.roll(bola & ~hay, (dy, dx), (0, 1)) & falta
    limpio[sirve] = (baja + np.roll(alta, (dy, dx), (0, 1)))[sirve]; falta &= ~sirve
limpio[falta] = baja[falta]
p = suave(.15, .85, blur(hay.astype(float), 6)); limpio = lu * (1 - p) + limpio * p
os.makedirs(os.path.join(AQUI, 'salida'), exist_ok=True)
np.savez_compressed(os.path.join(AQUI, 'salida/molde.npz'), lu=lu, limpio=limpio, alfa=borde, bola=bola, G=G / G.max(), C=C / C.max())
v = rgb * borde[..., None] + .5 * (1 - borde[..., None]); c = v.copy(); c[G > 0] = c[G > 0] * .4 + np.array([1, 0, .6]) * .6; c[C > 0] = c[C > 0] * .4 + np.array([0, .3, 1]) * .6
n = np.repeat(np.exp(limpio)[..., None], 3, 2) * borde[..., None] + .5 * (1 - borde[..., None])
guardar_png(sys.argv[-1], np.hstack([c, n])[::2, ::2])
