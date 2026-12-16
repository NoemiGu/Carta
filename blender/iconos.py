# Íconos del armador artesanal, sin helado de fondo: la salsa sola (gris: la web le pone el color) y un montoncito de cada topping.
# Usa las mismas piezas de la web (public/img/helado3d/toppings.bin). Lo llama scripts/iconos.mjs, que le pasa los toppings en un JSON.
import sys, os, json; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from comun import *
from mathutils import Vector, Euler
SAL = os.path.join(AQUI, 'salida/iconos'); os.makedirs(SAL, exist_ok=True)
datos = json.load(open(sys.argv[sys.argv.index('--') + 1], encoding='utf8'))

def estudio(px):
    s = escena(px, px, 160, 2.24); s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; luces(s)
    next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND').inputs[1].default_value = .85
    return s

# ─── Salsa: hilos que escurren y terminan en gota ───
s = estudio(448); n = 900; X, Y = np.meshgrid((np.arange(n) + .5) / n, (np.arange(n) + .5) / n)
def hilo(p, r):
    t = np.linspace(0, 1, 90)[:, None]; p = np.array(p, float); q = (1 - t) ** 3 * p[0] + 3 * t * (1 - t) ** 2 * p[1] + 3 * t * t * (1 - t) * p[2] + t ** 3 * p[3]
    R = np.interp(t[:, 0], np.linspace(0, 1, len(r)), r); d = np.full((n, n), 9.)
    for (x, y), k in zip(q, R): d = np.minimum(d, np.hypot(X - x, Y - y) - k)
    return d
H = [hilo([(.09, .50), (.16, .20), (.50, .05), (.91, .23)], [.030, .048, .060, .052, .034]),
     hilo([(.40, .17), (.20, .28), (.17, .48), (.18, .66)], [.050, .042, .036, .032, .050]),
     hilo([(.58, .14), (.36, .30), (.33, .58), (.35, .84)], [.056, .050, .040, .034, .056]),
     hilo([(.74, .15), (.55, .32), (.52, .50), (.53, .69)], [.054, .046, .038, .033, .050]),
     hilo([(.89, .22), (.75, .33), (.71, .56), (.72, .80)], [.042, .044, .036, .032, .052])]
D = H[0]
for d in H[1:]: k = .045; h = np.clip(.5 + .5 * (d - D) / k, 0, 1); D = d * (1 - h) + D * h - k * h * (1 - h)
R = .062; alto = np.sqrt(np.clip(R ** 2 - (R + np.clip(D, -R, 0)) ** 2, 0, None)); alto = blur(alto, 3); z = np.where(D < .001, alto * 224 * .95, np.nan)
o = relieve('Salsa', z, n / 224); m = material('Salsa', (.30, .30, .30), 0, .13, .8); o.data.materials.append(m)
render(s, os.path.join(SAL, 'salsa.png'))

# ─── Toppings ───
P = os.path.join(AQUI, '..'); M = json.load(open(os.path.join(P, 'src/data/moldesToppings.json'))); B = open(os.path.join(P, 'public/img/helado3d/toppings.bin'), 'rb').read()
V = np.frombuffer(B, dtype=[('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4)], count=M['vertices']); I = np.frombuffer(B, '<u2', M['indices'], V.nbytes)
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.
def pieza(molde, tinte, mat):
    a, c = M['moldes'][molde]; i = I[a:a + c].astype(int); u, inv = np.unique(i, return_inverse=True); v = V['p'][u][:, :3] / 32000.; n_ = V['n'][u][:, :3] / 127.
    col = np.clip(V['c'][u][:, :3] / 255. * (hexa(tinte) if tinte else 1), 0, 1) ** 2.2
    me = bpy.data.meshes.new(molde); me.from_pydata(v.tolist(), [], inv.reshape(-1, 3).tolist()); me.shade_smooth(); me.normals_split_custom_set_from_vertices(n_.tolist())
    k = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); k.data.foreach_set('color', np.c_[col, np.ones(len(col))].astype(np.float32).ravel()); me.materials.append(mat); return me
for T in datos:
    s = estudio(448); r = np.random.default_rng(7); m = material('Pieza', (1, 1, 1), .03, .55 - .3 * T['brillo'], .5); t = m.node_tree; a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'
    t.links.new(a.outputs['Color'], next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
    ps = [p for p in T['piezas'] if max(p['tam']) >= 16]
    if any(p['molde'] == 'mostacilla' for p in ps): ps = [p for p in ps if p['molde'] == 'mostacilla'] # que se entienda de un vistazo
    cesta = [(p, p['n']) for p in ps]; w = np.array([k for _, k in cesta], float); w /= w.sum(); esc = T.get('escala', .0088); cache = {}
    puntos = []   # capas de abajo hacia arriba: un montoncito redondo
    for capa, (rad, cuantas) in enumerate(((.80, 120), (.72, 90), (.54, 46), (.30, 16))):
        k = int(cuantas * T.get('densidad', 1))
        for i in range(k): q = rad * math.sqrt((i + .5) / k); an = i * 2.39996 + capa; puntos.append((q * math.cos(an) + r.normal(0, .03), q * math.sin(an) + r.normal(0, .03), .10 + capa * .15 - q * q * .12))
    for x, y, z in puntos:
        p = cesta[r.choice(len(cesta), p=w)][0]; ti = p.get('tinte'); ti = {'#FBF0D2': '#FFE8B4'}.get(ti, ti) if isinstance(ti, str) else ti; ti = ti[r.integers(len(ti))] if isinstance(ti, list) else ti
        if (p['molde'], ti) not in cache: cache[(p['molde'], ti)] = pieza(p['molde'], ti, m)
        o = bpy.data.objects.new('p', cache[(p['molde'], ti)]); s.collection.objects.link(o); o.location = (x, y, z); e = r.uniform(*p['tam']) * esc * .5; o.scale = (e, e, e)
        o.rotation_euler = (r.normal(0, .5), r.normal(0, .45), r.uniform(0, 6.28)) if p['molde'] in ('mostacilla', 'lasca') else tuple(r.uniform(0, 6.28, 3))
    render(s, os.path.join(SAL, T['id'] + '.png'))
