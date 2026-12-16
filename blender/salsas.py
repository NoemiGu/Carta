# Salsas: del chorreado de cada foto salen dos mapas (grosor y recorrido); la web simula el líquido con ellos.
# También renderiza una esfera con las luces del estudio: de ahí salen los reflejos de salsas y toppings.
import sys, os, json, heapq; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from comun import *
ref = json.load(open(os.path.join(AQUI, '../scripts/constructores/escena-ref.json'))); DST = os.path.join(AQUI, 'salida/web'); os.makedirs(DST, exist_ok=True)
w, h = 402, 354; esc = 1340 / w; F = 1312 / 544      # mismo encuadre que la textura de la bola
filas = []
for n in ('salsa-chocolate', 'salsa-manjar', 'salsa-frutilla'):
    a = leer(os.path.join(AQUI, f'../public/img/capas/{n}.webp'))[..., 3]; p = ref['capas'][n]
    X, Y = np.meshgrid((np.arange(w) + .5) * esc - 14, (np.arange(h) + .5 - 20) * esc - 14)
    u = (X / 1312 - p['x']) / p['w'] * a.shape[1]; v = (Y / 1082 - p['y']) / p['h'] * a.shape[0]
    g = np.where((u > 0) & (v > 0) & (u < a.shape[1] - 1) & (v < a.shape[0] - 1), muestra(a, u, v), 0)
    g = blur(g, 1.5) > .42
    d = distancia(g)
    # lomo redondo: cada chorro es medio cilindro según su propio ancho; en la poza de arriba se aplana
    ancho = d.copy()
    for _ in range(14): ancho = np.where(g, np.max([np.roll(ancho, k, (0, 1)) for k in ((0, 0), (0, 1), (0, -1), (1, 0), (-1, 0))], 0), 0)
    ancho = np.clip(blur(ancho, 3) / np.maximum(blur(g * 1., 3), .05), 4, 15)
    alto = np.where(g, np.sqrt(np.clip(1 - (1 - np.clip(d / ancho, 0, 1)) ** 2, 0, 1)) * (.50 + .50 * ancho / 15), 0); alto = blur(alto, 1.1)
    # recorrido: cuánto demora en llegar el líquido desde arriba (rápido por lo ancho, lento por lo angosto, no sube)
    ys, xs = np.nonzero(g); c = np.argmin((xs - w * .5) ** 2 + 2 * (ys - (ys.min() + 16)) ** 2); s = (ys[c], xs[c])
    cost = np.where(g, 1 / (.3 + np.minimum(d, 9) / 9), 9); T = np.full((h, w), 1e9); T[s] = 0; q = [(0., *s)]
    while q:
        t, y, x = heapq.heappop(q)
        if t > T[y, x]: continue
        for dy, dx, l in ((0, 1, 1), (0, -1, 1), (1, 0, .85), (-1, 0, 1.5), (1, 1, 1.3), (1, -1, 1.3), (-1, 1, 1.8), (-1, -1, 1.8)):
            j, i = y + dy, x + dx
            if 0 <= j < h and 0 <= i < w:
                k = t + l * (cost[j, i] + cost[y, x]) / 2
                if k < T[j, i]: T[j, i] = k; heapq.heappush(q, (k, j, i))
    T = T / T[g].max(); T = np.clip(T, 0, 1.15) / 1.15; T = blur(T, 1.5)
    filas.append(np.stack([alto, T, g * 1.], 2)); print(n, g.sum(), s)
guardar_png(f'{DST}/salsas.png', np.vstack(filas))

# Esfera de luces
s = escena(256, 256, 512, 2.); luces(s)
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1); o = bpy.context.object; o.data.shade_smooth()
m = material('Esfera', (.8,) * 3, 0, .5, 0); o.data.materials.append(m); P = []
for col, rug, e in ((.8, .5, 0), (0, .07, .5), (0, .33, .5)):
    poner(m, color=(col,) * 3, rug=rug, esp=e); f = os.path.join(AQUI, 'salida/esfera.exr'); render(s, f); i = leer(f); a = np.maximum(i[..., 3], 1e-3); P.append(i[..., 0] / a)
print('max', [float(p.max()) for p in P]); E = np.stack([P[0] / 1.2, P[1] / 1.0, P[2] / .4], 2)
Y, X = np.mgrid[0:256, 0:256]; rr = np.hypot(X - 127.5, Y - 127.5); k = np.minimum(1, 122 / np.maximum(rr, 1)); E = muestra(E, 127.5 + (X - 127.5) * k, 127.5 + (Y - 127.5) * k)
guardar_png(f'{DST}/esfera.png', np.sqrt(np.clip(E, 0, 1)))
