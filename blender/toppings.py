# Piezas 3D de los toppings. Cada molde se modela aquí una vez; la web lo repite, lo gira y (si quiere) lo tiñe.
import sys, os, json, random; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from comun import *
import bmesh
from mathutils import Vector, noise
DST = os.path.join(AQUI, 'salida/web'); os.makedirs(DST, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
srgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.
def ico(n): b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=n, radius=1); return b
def ru(p, s, o=0): return noise.noise(Vector(p) * s + Vector((o * 7.3, o * 3.1, o * 5.7)))
def corta(b, n, d):
    r = bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=Vector(n).normalized() * d, plane_no=Vector(n), clear_outer=True)
    e = [x for x in r['geom_cut'] if isinstance(x, bmesh.types.BMEdge)]; f = bmesh.ops.contextual_create(b, geom=e)['faces']
    if f:
        bmesh.ops.triangulate(b, faces=f); return
moldes = {}
def fin(n, b, color, ang=35):
    # color(co, normal_de_cara) -> rgb
    b.normal_update(); me = bpy.data.meshes.new(n); bmesh.ops.triangulate(b, faces=b.faces[:]); b.to_mesh(me); b.free()
    c = np.array([v.co[:] for v in me.vertices]); mid = (c.max(0) + c.min(0)) / 2; r = np.linalg.norm(c - mid, axis=1).max()
    orig = c.copy(); 
    for v, p in zip(me.vertices, (c - mid) / r): v.co = p
    me.set_sharp_from_angle(angle=math.radians(ang)); cn = np.array([x.vector[:] for x in me.corner_normals])
    ver, idx, mapa = [], [], {}
    for p in me.polygons:
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index; rgb = color(Vector(orig[vi]), p.normal)
            k = (vi, *np.round(cn[li] * 40).astype(int), *np.round(np.array(rgb) * 60).astype(int))
            if k not in mapa: mapa[k] = len(ver); ver.append((*me.vertices[vi].co, *cn[li], *rgb))
            idx.append(mapa[k])
    moldes[n] = (np.array(ver), np.array(idx)); o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); o.location.x = len(moldes) * 2.4; print(n, len(ver), len(idx) // 3)
mix = lambda a, b, t: a * (1 - t) + b * t
cl = lambda x: max(0., min(1., x))
def fruto(n, cortes, piel, carne, veta, sem):
    b = ico(4)
    for v in b.verts:
        p = v.co.copy(); t = .5 + .5 * p.x; v.co = Vector((p.x * 1.5, p.y * (.62 + .38 * t), p.z * .55)) * (1 + .03 * ru(p, 3, sem) + .018 * math.sin(math.atan2(p.z, p.y) * 16 + 3 * ru(p, 2)))
    for c, d in cortes: corta(b, c, d)
    bmesh.ops.subdivide_edges(b, edges=[e for e in b.edges if e.calc_length() > .28], cuts=2, use_grid_fill=True); bmesh.ops.triangulate(b, faces=b.faces[:])
    ns = [Vector(c).normalized() for c, d in cortes]; P, C, VE = srgb(piel), srgb(carne), srgb(veta)
    for v in b.verts:
        if any(abs(v.co.dot(k) - d) < .02 for k, (c, d) in zip(ns, cortes)): v.co += Vector((ru(v.co, 5, 1), ru(v.co, 5, 2), ru(v.co, 5, 3))) * .05
    def col(p, nn):
        if any(nn.dot(k) > .8 for k in ns): return np.clip(mix(C, VE, cl(.35 + ru(p, 3.2, sem) * .9)) * (1 + .12 * ru(p, 9)), 0, 1)
        return np.clip(P * (.95 + .4 * ru((p.x * .4, p.y * 3, p.z * 3), 2.5, sem)), 0, 1)
    fin(n, b, col, 32)
fruto('almendra', [((1, .25, .3), .35), ((-.3, .1, 1), .22)], '#9A5A2C', '#F3DDB4', '#DDB57C', 1)
fruto('almendra2', [((.9, -.5, .1), .2), ((-1, -.2, .35), .55)], '#8C4C22', '#F6E3BE', '#E0BC86', 2)
fruto('pistacho', [((.2, .1, 1), .12), ((1, .3, 0), .7)], '#7E8B32', '#DCCB62', '#A9AF3C', 3)
def miga(n, am, esc, colores, sem, apl=(1, .8, .7), planos=4, sub=3, ang=50):
    b = ico(sub); R = random.Random(sem); pl = [(Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1))).normalized(), R.uniform(.5, .74)) for _ in range(planos)]
    for v in b.verts:
        p = v.co.normalized(); r = 1.
        for k, d in pl:
            c = p.dot(k)
            if c > .05: r = min(r, d / c)
        v.co = Vector((p.x * apl[0], p.y * apl[1], p.z * apl[2])) * r * (1 + am * ru(p, esc, sem) + am * .5 * ru(p, esc * 2.3, sem + 1))
    cs = [srgb(x) for x in colores]
    def col(p, nn):
        q = p.normalized(); t = cl(.5 + 1.1 * ru(q, esc, sem)); e = cl(.5 + .9 * ru(q, 2, sem + 4)); return np.clip(mix(mix(cs[0], cs[1], t), cs[2], e * .45), 0, 1)
    fin(n, b, col, ang)
miga('nuez', .07, 2.2, ['#B9803F', '#F0D29A', '#DDAE6A'], 5, (1, .8, .62), 9, 3, 24)
miga('nuez2', .05, 1.8, ['#CE9C58', '#F6DFB2', '#E6C283'], 9, (1, .72, .7), 8, 3, 24)
miga('galleta', .34, 3.4, ['#A9672A', '#E3AD66', '#C98942'], 12, (1, .8, .42), 4)
miga('caramelizada', .3, 2.6, ['#7A3413', '#C9782F', '#E5AE63'], 17, (1, .85, .75), 3)
miga('lasca', .10, 2.2, ['#E8E8E8', '#FFFFFF', '#F4F4F4'], 23, (1, .62, .16), 5, 3)
# mostacilla: cápsula blanca, se tiñe en la web
b = ico(3)
for v in b.verts: p = v.co; v.co = Vector((p.x + (2.1 if p.x > 0 else -2.1) * (1 if abs(p.x) > 1e-4 else 0), p.y, p.z)) * (1 + .025 * ru(p, 1.5))
fin('mostacilla', b, lambda p, n: np.array([1, 1, 1.]), 80)
# rizo de chocolate: lámina enrollada
def rizo(n, vueltas, largo, sem):
    b = bmesh.new(); NU, NV = 34, 7; cara = []
    for s in (0, 1):
        g = []
        for i in range(NU):
            u = i / (NU - 1); a = u * vueltas * 2 * math.pi; f = []
            for j in range(NV):
                v = j / (NV - 1) * 2 - 1; r = .42 + .30 * u + (.05 if s else -.05) * (1 - .6 * u ** 6) + .03 * ru((u * 4, v, 0), 1.7, sem)
                z = v * largo * (1 - .2 * u ** 3) * (1 + .12 * ru((u * 6, v * .2, 3), 1.5, sem)) + .25 * u
                f.append(b.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
            g.append(f)
        cara.append(g)
        for i in range(NU - 1):
            for j in range(NV - 1):
                q = (g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]); b.faces.new(q if not s else q)
    A, B = cara
    for i in range(NU - 1):
        for j in (0, NV - 1): b.faces.new((A[i][j], A[i + 1][j], B[i + 1][j], B[i][j]))
    for j in range(NV - 1):
        for i in (0, NU - 1): b.faces.new((A[i][j], A[i][j + 1], B[i][j + 1], B[i][j]))
    bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
    fin(n, b, lambda p, nn: np.ones(3) * (.97 if nn.dot(Vector((p.x, p.y, 0))) > 0 else .62) * (1 + .05 * ru((p.x * .3, p.y * .3, p.z * 6), 2)) / 1.05, 50)
rizo('rizo', 1.25, .85, 2); rizo('rizo2', .8, .6, 6)
# frambuesa: granitos sobre un cono redondeado
b = bmesh.new(); N = 40; cen = []
for i in range(N):
    y = 1 - 2 * (i + .5) / N; a = i * 2.39996; r = math.sqrt(1 - y * y); k = .82 - .12 * y; c = Vector((math.cos(a) * r * k, y * .92, math.sin(a) * r * k)); cen.append(c)
    t = bmesh.ops.create_icosphere(b, subdivisions=2, radius=.27)['verts']
    for v in t: v.co += c
Rj = srgb('#C4203F'); Os = srgb('#5E0718')
fin('frambuesa', b, lambda p, n: mix(Os, Rj, cl((min((p - c).length * 0 + (p.length - .78) for c in cen[:1])) / .32)), 80)
nom = {}; V = []; I = []; v0 = i0 = 0
for n, (v, i) in moldes.items():
    nom[n] = [i0, len(i)]; a = np.zeros(len(v), dtype=[('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4)])
    a['p'][:, :3] = np.round(v[:, :3] * 32000); a['n'][:, :3] = np.round(v[:, 3:6] * 127); a['c'][:, :3] = np.round(np.clip(v[:, 6:9], 0, 1) * 255); V.append(a); I.append((i + v0).astype('<u2')); v0 += len(v); i0 += len(i)
V = np.concatenate(V); I = np.concatenate(I); assert v0 < 65536
os.makedirs(os.path.join(AQUI, '../public/img/helado3d'), exist_ok=True)
open(os.path.join(AQUI, '../public/img/helado3d/toppings.bin'), 'wb').write(V.tobytes() + I.tobytes())
json.dump({'vertices': v0, 'indices': i0, 'moldes': nom}, open(os.path.join(AQUI, '../src/data/moldesToppings.json'), 'w')); print('total', v0, i0, len(V.tobytes() + I.tobytes()))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'toppings.blend'), compress=True)
