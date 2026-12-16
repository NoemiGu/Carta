# Cafés: cinco tazas sobre una mesa de mármol giratoria. Al elegir uno en la web, la mesa gira y lo trae al frente.
# Uso: bash blender/b.sh blender/cafes.py cuadros 0-319[/64] 110 [escala %]  (desde-hasta/salto, muestras)
#                                         iconos 200 | guardar
# Mundo: Z hacia arriba, la cámara mira desde -Y. 1 unidad = radio del borde del vaso.
import sys, os; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from ingredientes import *
from mathutils.bvhtree import BVHTree
arg = sys.argv[sys.argv.index('--') + 1:]; MODO = arg[0]
SAL = os.path.join(AQUI, 'salida/cafes'); os.makedirs(SAL, exist_ok=True)
PASO = 64; N = 5 * PASO; R = 4.5; PX = 1040; MX = 2.36                       # cuadros por café, radio de la mesa, px, medio ancho del encuadre
TAU = 2 * math.pi

s = escena(PX, PX, 128); s.render.film_transparent = False; s.view_settings.view_transform = 'Khronos PBR Neutral'
s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'; s.frame_start, s.frame_end = 0, N - 1
c = s.cycles; c.max_bounces = 16; c.transmission_bounces = 14; c.transparent_max_bounces = 16; c.glossy_bounces = 6; c.diffuse_bounces = 4; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6; c.seed = 5; s.render.use_persistent_data = True
EL = math.radians(17); DIS = 15.; foco = Vector((0, 0, 1.66)); cam = s.camera; cam.data.type = 'PERSP'; d = Vector((0, -math.cos(EL), math.sin(EL)))
cam.location = foco + d * DIS; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = cam.data.sensor_width * DIS / (2 * MX); cam.data.clip_end = 200
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = DIS - .75; cam.data.dof.aperture_fstop = max(.1, cam.data.lens / 1000 / (2 * .16))

# ─── Utilidades de modelado ───
def prin(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
def giro(P, n, nombre, material, col=None):
    r, z = np.array(P, float).T; a = np.linspace(0, TAU, n, endpoint=False); A, R_ = np.meshgrid(a, r, indexing='ij')
    v = np.stack([R_ * np.cos(A), R_ * np.sin(A), np.repeat(z[None], n, 0)], 2).reshape(-1, 3); return malla(nombre, v, rejilla(n, len(P), True)[:, ::-1], material, col)
def tubo(P, r, k=16, plano=1.):
    # tubo con puntas cerradas a lo largo de P (n,3); r: radio por punto
    P = np.asarray(P, float); n = len(P); r = np.broadcast_to(np.asarray(r, float), (n,)).copy(); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
    u = np.cross(T[0], [0, 0, 1.]); u = u if np.linalg.norm(u) > .1 else np.cross(T[0], [1., 0, 0]); u /= np.linalg.norm(u); V = []
    for i in range(n):
        u = u - T[i] * u.dot(T[i]); u /= np.linalg.norm(u); w = np.cross(T[i], u); a = np.linspace(0, TAU, k, endpoint=False); V.append(P[i] + r[i] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w * plano))
    v = np.stack(V, 1).reshape(-1, 3); m = len(v); v = np.concatenate([v, P[:1], P[-1:]]); q = rejilla(k, n, True); f = [tuple(x) for x in q]
    for i in range(k): j = (i + 1) % k; f += [(m, j * n, i * n), (m + 1, i * n + n - 1, j * n + n - 1)]
    return v, f
def junta(piezas):
    V, F, n = [], [], 0
    for v, f in piezas: V.append(v); F += [tuple(int(i) + n for i in x) for x in f]; n += len(v)
    me = bpy.data.meshes.new('j'); me.from_pydata(np.concatenate(V).tolist(), [], F); return me
def bola_v(p, r, sub=3):
    b = ico(sub, r); v = np.array([q.co[:] for q in b.verts]) * np.array([1, 1, .8]) + np.array(p); f = [tuple(q.index for q in g.verts) for g in b.faces]; b.free(); return v, f
def funde(me, vox, vueltas=4, fac=.5):
    # une todo en una sola piel y la suaviza
    o = objeto('tmp', me); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = vueltas; m.factor = fac
    r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); r.shade_smooth(); r.materials.clear(); return r
def co(me): a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(float)
def bvh(me): return BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices[:] for p in me.polygons])
def cr(P, n):
    P = np.array(P, float); o = []
    for x in np.linspace(0, len(P) - 1, n):
        i = min(int(x), len(P) - 2); f = x - i; p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]; o.append(.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    return np.array(o)

# ─── Materiales ───
M_vid = vidrio(); M_liq = mat('Liquido', attr=True, sss=.45, esc=.09, rad=(1, .6, .35), rug=.3, esp=.4)
M_cre = mat('Crema batida', tuple(lin('#FAEDDA')), sss=.35, esc=.05, rad=(1, .8, .6), rug=.5, esp=.3, grano=(34, .10))
def jarabe(n, color, **k): return mat(n, tuple(lin(color)), rug=.10, esp=.6, capa=1., crug=.03, **k)
M_car = jarabe('Caramelo', '#8E430A', sss=.5, esc=.05, rad=(1, .42, .1)); M_cho = jarabe('Salsa chocolate', '#3A1A0D', sss=.1, esc=.02)
M_seco = mat('Seco', attr=True, sss=.2, esc=.03, rad=(1, .7, .4), rug=.45, esp=.4, grano=(26, .25)); M_cub = mat('Cubo', attr=True, sss=.3, esc=.06, rad=(1, .45, .12), rug=.36, esp=.45, capa=.12, crug=.3, grano=(12, .35))
M_choc = mat('Chocolate', attr=True, sss=.08, esc=.02, rad=(1, .5, .3), rug=.34, esp=.45, grano=(16, .12)); M_gra = mat('Grano', attr=True, rug=.33, esp=.5, capa=.18, crug=.25, grano=(22, .25))
M_cer = mat('Loza', tuple(lin('#EFEAE2')), sss=.15, esc=.05, rad=(1, .9, .8), rug=.16, esp=.5, capa=.6, crug=.05); M_cap = mat('Capuchino', attr=True, sss=.3, esc=.04, rad=(1, .6, .35), rug=.28, esp=.45, grano=(70, .05))
M_pet = mat('Petalo', attr=True, sss=.5, esc=.06, rad=(1, .9, .5), rug=.45, esp=.3, grano=(14, .12)); M_vai = mat('Vaina', attr=True, rug=.32, esp=.5, grano=(20, .5))

def marmol(nombre, base_, veta, esc, rug, fuerza=.5):
    m = mat(nombre, (1, 1, 1), rug=rug, esp=.5, capa=.15, crug=.12); t = m.node_tree; L = t.links.new; n = t.nodes.new; tc = n('ShaderNodeTexCoord'); mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (esc,) * 3; L(tc.outputs['Object'], mp.inputs[0])
    def vena(e, dist, a, b, s_):
        w = n('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = e; w.inputs['Detail'].default_value = 9; w.inputs['Distortion'].default_value = dist; L(mp.outputs[0], w.inputs['Vector']); x = n('ShaderNodeMath'); x.operation = 'SUBTRACT'; x.inputs[1].default_value = .5; L(w.outputs[0], x.inputs[0])
        y = n('ShaderNodeMath'); y.operation = 'ABSOLUTE'; L(x.outputs[0], y.inputs[0]); r_ = n('ShaderNodeMapRange'); r_.inputs['From Min'].default_value = a; r_.inputs['From Max'].default_value = b; r_.inputs['To Min'].default_value = s_; r_.inputs['To Max'].default_value = 0; L(y.outputs[0], r_.inputs[0]); return r_.outputs[0]
    f = None; nube = n('ShaderNodeTexNoise'); nube.inputs['Scale'].default_value = 1.1; nube.inputs['Detail'].default_value = 6; L(mp.outputs[0], nube.inputs['Vector'])
    for v in (vena(.55, .55, 0, .022, fuerza), vena(1.5, .4, 0, .016, fuerza * .45)):
        if f is None: f = v
        else: q = n('ShaderNodeMath'); q.operation = 'MAXIMUM'; L(f, q.inputs[0]); L(v, q.inputs[1]); f = q.outputs[0]
    g = n('ShaderNodeMath'); g.operation = 'MULTIPLY_ADD'; L(nube.outputs[0], g.inputs[0]); g.inputs[1].default_value = .55; L(f, g.inputs[2]); ra = n('ShaderNodeValToRGB'); ra.color_ramp.elements[0].position = .15; ra.color_ramp.elements[0].color = (*lin(base_), 1); ra.color_ramp.elements[1].position = 1.; ra.color_ramp.elements[1].color = (*lin(veta), 1); L(g.outputs[0], ra.inputs[0]); L(ra.outputs[0], prin(m).inputs['Base Color']); return m
M_mar = marmol('Marmol', '#DCCFC4', '#A08C7E', .34, .26, .42); M_pie = marmol('Piedra', '#A8927A', '#6B5744', 1.1, .36, .45)

# ─── Vasos ───
Z0 = .20                                                                   # altura del posavasos de piedra
def r_in(z, B, T, rb, rt, pot=.8): return rb + (rt - rb) * np.clip((np.asarray(z, float) - B) / (T - B), 0, 1) ** pot
class Vaso:
    def __init__(s, alto=2.05, rb=.66, rt=.95, fondo=.20, asa=False, facetas=0, pot=.8):
        s.B, s.T, s.rb, s.rt, s.pot = Z0 + fondo, Z0 + alto, rb, rt, pot; zi = np.linspace(s.B, s.T, 60); g = .05; ri = r_in(zi, s.B, s.T, rb, rt, pot)
        k = np.linspace(0, math.pi / 2, 9); esq = [(rb - .10 + .10 * math.sin(x), s.B + .10 - .10 * math.cos(x)) for x in k]
        dentro = [(.0005, s.B), (rb * .5, s.B)] + esq + [(r, z) for r, z in zip(ri, zi) if z > s.B + .11]; a = np.linspace(0, math.pi, 11)[1:-1]; borde = [(rt + g / 2 - g / 2 * math.cos(x), s.T + g / 2 * math.sin(x)) for x in a]
        zo = np.linspace(s.T, Z0 + .06, 70); ro = r_in(np.maximum(zo, s.B), s.B, s.T, rb, rt, pot) + g + .02 * np.clip((s.B + .25 - zo) / .4, 0, 1); rf = ro[-1]
        base_ = [(rf - .05 + .05 * math.cos(x), Z0 + .055 - .05 * math.sin(x)) for x in np.linspace(.2, math.pi / 2, 7)] + [(rf * .72, Z0 + .008), (rf * .6, Z0 + .035), (.0005, Z0 + .045)]
        P = dentro + borde + list(zip(ro, zo)) + base_; s.me = giro(P, 192, 'Vaso', M_vid)
        if facetas:
            v = co(s.me); an = np.arctan2(v[:, 1], v[:, 0]); rr = np.hypot(v[:, 0], v[:, 1]); lim = r_in(np.maximum(v[:, 2], s.B), s.B, s.T, rb, rt, pot) + .03; f = (rr > lim) * suave(s.T - .25, s.T - .6, v[:, 2]) * suave(Z0, Z0 + .2, v[:, 2]); kx = 1 + f * .035 * np.abs(np.cos(an * facetas / 2)); v[:, 0] *= kx; v[:, 1] *= kx; s.me.vertices.foreach_set('co', v.astype(np.float32).ravel()); s.me.update()
        if asa:
            o = objeto('Vaso', s.me); y = lambda z: float(r_in(z, s.B, s.T, rb, rt, pot)) + .035; h = s.T - Z0; z1, z2 = Z0 + h * .80, Z0 + h * .25
            c_ = cr([(y(z1), 0, z1 - .02), (y(z1) + .20, 0, z1 + .05), (y(z1) + .47, 0, z1 - .06), (y(z1) + .56, 0, z1 - .38), (y(z1) + .42, 0, (z1 + z2) / 2 - .12), (y(z2) + .24, 0, z2 + .10), (y(z2), 0, z2 + .02)], 90)
            t = np.linspace(0, 1, 90); rr = .078 + .05 * np.exp(-(t / .06) ** 2) + .05 * np.exp(-((1 - t) / .06) ** 2); v, f = tubo(c_, rr, 28, 1.25); me = junta([(v, f)]); me.materials.append(M_vid); b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); h_ = objeto('Asa', me)
            b = bmesh.new(); b.from_mesh(s.me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.0015); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(s.me); b.free()
            m = o.modifiers.new('u', 'BOOLEAN'); m.operation = 'UNION'; m.solver = 'EXACT'; m.object = h_; r_ = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bpy.data.objects.remove(h_); r_.shade_smooth(); r_.set_sharp_from_angle(angle=math.radians(50)); s.me = r_
    def liquido(s, hasta, color):
        # color(a, t, n): ángulo, altura 0..1 y ruido → color
        nu, nv = 640, 420; zt = np.linspace(s.B + .003, hasta, nv - 40); r1 = r_in(zt, s.B, s.T, s.rb, s.rt, s.pot) + .006; r1 = np.where(zt < s.B + .10, s.rb - .10 + np.sqrt(np.clip(.01 - (s.B + .10 - zt) ** 2, 0, 1)) + .006, r1)
        r = np.concatenate([r1, np.linspace(r1[-1], .0005, 40)]); z = np.concatenate([zt, np.full(40, hasta)]); z[0] = s.B + .003; a = np.linspace(0, TAU, nu, endpoint=False); A, I = np.meshgrid(a, np.arange(nv), indexing='ij'); R_, Z = r[I], z[I]
        v = np.stack([R_ * np.cos(A), R_ * np.sin(A), Z], 2); t = (Z - s.B) / (hasta - s.B); return malla('Liquido', v.reshape(-1, 3), rejilla(nu, nv, True), M_liq, np.clip(color(A, t, v), 0, 1).reshape(-1, 3))
def ru(v, e, o=0., z=1.):
    q = v[::4, ::4]; w = q.reshape(-1, 3) * np.array([1, 1, z]); n = ruido(w, e, o).reshape(q.shape[:2]); H, W = v.shape[:2]; n = np.concatenate([n, n[:1]]); Y, X = np.meshgrid(np.arange(H) / 4, np.arange(W) / 4, indexing='ij'); return muestra(n, np.minimum(X, n.shape[1] - 1.01), Y)
def rampa(t, pasos):
    x = [p for p, _ in pasos]; cs = np.array([lin(k) for _, k in pasos]); return np.stack([np.interp(t, x, cs[:, i]) for i in range(3)], -1)
def chorreo(A, sem, n, largo):
    # borde que escurre: gotas redondas de distinto largo alrededor del vaso (0..1 hacia abajo)
    r_ = np.random.default_rng(sem); o = np.zeros(A.shape)
    for i in range(n):
        a = (i + r_.uniform(-.45, .45)) / n * TAU; w = r_.uniform(.035, .12); l = largo * r_.uniform(.12, 1.) ** 1.3; da = np.abs((A - a + math.pi) % TAU - math.pi); o = np.maximum(o, l * np.sqrt(np.clip(1 - (da / w) ** 2, 0, 1)) ** .7 * 1.) if l > .05 else o
    return o

# ─── Crema batida con boquilla estrella ───
def crema(radio, z, vueltas=3.15, alto=1.12, sem=0, puntas=7):
    n, k = 900, 112; t = np.linspace(0, 1, n); ph = t * vueltas * TAU + sem; r_ = np.random.default_rng(sem); grueso = .34 * radio / .9 * (1 - .50 * t ** 1.3) ; grueso = grueso * np.sqrt(np.clip((1 - t) / .10, .0004, 1)) ; rc = (radio - .34 * radio / .9) * (1 - t ** 1.15) ** .92
    zc = z + .20 + (alto - .28) * t ** 1.12 + .10 * suave(.90, 1, t); rc = rc * (1 + .035 * np.sin(ph * 1.37 + sem)); P = np.stack([rc * np.cos(ph), rc * np.sin(ph), zc], 1); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    fuera = np.stack([np.cos(ph), np.sin(ph), np.full(n, .35)], 1); fuera = fuera - T * (fuera * T).sum(1)[:, None]; fuera /= np.linalg.norm(fuera, axis=1)[:, None]; otro = np.cross(T, fuera); a = np.linspace(0, TAU, k, endpoint=False); V = []
    onda = (np.abs(np.cos(a[:, None] * puntas / 2 + ph[None] * 1.5)) ** .8 - .60) * .66; rr = grueso[None] * (1 + onda) * (1 + .03 * np.sin(ph * 5.3 + a[:, None] * 2))
    v = P[None] + (rr * np.cos(a)[:, None])[..., None] * fuera[None] + (rr * np.sin(a)[:, None])[..., None] * otro[None]; f = [tuple(x) for x in rejilla(k, n, True)]; m = k * n; v = np.concatenate([v.reshape(-1, 3), P[:1], P[-1:]])
    for i in range(k): j = (i + 1) % k; f += [(m, j * n, i * n), (m + 1, i * n + n - 1, j * n + n - 1)]
    punta = tubo(cr([P[-40], P[-8] + [0, 0, .04], P[-1] + [.012, -.01, .13], P[-1] + [.05, -.02, .20]], 40), np.linspace(.10, .004, 40), 20)
    rell = [bola_v((0, 0, z + .16), radio * .72, 4), bola_v((0, 0, z + .50), radio * .42, 4), punta]
    # base: se apoya en el líquido y toca el vidrio
    q = np.linspace(0, 1, 12); pb = [(radio * math.sin(x * math.pi / 2) ** .5 if x else .0005, z - .12 + .30 * (1 - x) ** .6) for x in q]; bb = giro([(.0005, z - .16)] + [(radio * .985, z - .16)] + [(r, h) for r, h in pb[::-1]], 96, 'b', M_cre); rell.append((co(bb), [p.vertices[:] for p in bb.polygons]))
    me = funde(junta([(v, f)] + rell), .0115, 2, .5); me.materials.append(M_cre); return me

def salsa(arbol, hilos, material, vox=.011, gotas=()):
    # hilos: caminos (x, y) vistos desde arriba; cada uno se deja caer sobre la crema y se hunde un poco en ella
    P = []
    for h in hilos:
        xy = np.array(h['p'], float); xy = cr(xy, max(40, int(np.linalg.norm(np.diff(xy, axis=0), axis=1).sum() / .012))); z = []
        for x, y in xy:
            q = arbol.ray_cast(Vector((x, y, 9)), Vector((0, 0, -1))); z.append(q[0].z if q[0] else np.nan)
        z = np.array(z); ok = ~np.isnan(z)
        if ok.sum() < 8: continue
        xy, z = xy[ok], z[ok]; w = 5; zm = np.array([z[max(0, i - w):i + w + 1].max() for i in range(len(z))]); zz = np.convolve(np.pad(zm, 4, mode='edge'), np.ones(9) / 9, 'valid'); zz = np.maximum(zz * .6 + z * .4, z); t = np.linspace(0, 1, len(z)); r = h['r'] * (1 + .22 * np.sin(t * h.get('f', 23) + h['p'][0][0] * 9)) * np.sqrt(np.clip(np.minimum(t, 1 - t) / .03, .15, 1))
        P.append(tubo(np.c_[xy, zz + r * .25], r, 14))
        if h.get('gota'): P.append(bola_v((xy[-1][0], xy[-1][1], zz[-1] + .005), h['r'] * h['gota']))
    me = funde(junta(P), vox, 7, .5); me.materials.append(material); return me
def escurre(ang, r0, r1, g, onda=.05, gota=1.7, sem=0):
    t = np.linspace(0, 1, 7); return dict(p=[((r0 + (r1 - r0) * x) * math.cos(ang + onda * math.sin(x * 5 + sem)), (r0 + (r1 - r0) * x) * math.sin(ang + onda * math.sin(x * 5 + sem))) for x in t], r=g, gota=gota)
def zigzag(n, ancho, g, sem=0, incl=.35):
    r_ = np.random.default_rng(sem); p = []
    for i in range(n):
        y = -ancho + 2 * ancho * i / (n - 1); x = math.sqrt(max(.02, ancho ** 2 * 1.12 - y * y)) * (1 if i % 2 else -1) * r_.uniform(.82, 1); ca, sa = math.cos(incl), math.sin(incl); p.append((x * ca - y * sa, x * sa + y * ca))
    return dict(p=p, r=g, f=31)

# ─── Detalles ───
def pon(me, padre, pos, rot=(0, 0, 0), esc=1.):
    o = objeto(me.name, me, padre); o.location = pos; o.rotation_euler = rot; o.scale = (esc,) * 3; return o
def repinta(me, A, B, sem=0, e=2.5):
    v = co(me); e = e / max(1e-6, np.abs(v).max()); q = ruido(v, e, sem)[:, None]; a = me.color_attributes['Col']; k = np.ones((len(v), 4), np.float32); k[:, :3] = np.clip(mez(lin(A), lin(B), .5 + q), 0, 1); a.data.foreach_set('color', k.ravel()); return me
def miga(A, B, e, sem, m=None): me = repinta(migaja(m or M_seco, e, sem), A, B, sem); return me
def espolvorea(arbol, padre, piezas, n, rmax, sem, centro=(0, 0), tam=(.025, .06), hunde=.2):
    r_ = np.random.default_rng(sem)
    for i in range(n):
        rr = rmax * math.sqrt(r_.random()); a = r_.uniform(0, TAU); x, y = centro[0] + rr * math.cos(a), centro[1] + rr * math.sin(a); q = arbol.ray_cast(Vector((x, y, 9)), Vector((0, 0, -1)))
        if q[0] is None or q[1].z < .25: continue
        e = r_.uniform(*tam); p = q[0] + q[1] * e * (1 - hunde) * .6; pon(piezas[i % len(piezas)], padre, p, tuple(r_.uniform(-2, 2, 3)), e)
def grano(sem=0, tostado=('#5A3320', '#2E170D')):
    b = ico(5); r_ = np.random.default_rng(sem)
    for v in b.verts:
        p = v.co.copy(); x, y, z = p.x * 1.0, p.y * .74, p.z; z = z * .52 if z > 0 else z * .20
        if p.z < .1: z += .22 * math.exp(-((p.y - .10 * math.sin(p.x * 3.2)) / .085) ** 2) * (1 - abs(p.x) ** 6) * min(1, (.1 - p.z) * 3)
        v.co = Vector((x, y, z)) * (1 + .03 * noise.noise(p * 1.6 + Vector((sem, 0, 0))))
    A, B = map(lin, tostado); f = lambda p: np.clip(mez(A, B, .5 + .9 * noise.noise(p * 2 + Vector((sem, 5, 1)))) * (1 - .6 * math.exp(-((p.y - .10 * math.sin(p.x * 3.2)) / .09) ** 2) * (p.z < .05)), 0, 1); return de_bm('Grano', b, M_gra, f)
def avellana(sem=0):
    b = ico(5)
    for v in b.verts:
        p = v.co.copy(); a = math.atan2(p.y, p.x); k = 1 + .010 * math.sin(a * 24 + 3 * noise.noise(p * 2)) + .03 * noise.noise(p * 1.3 + Vector((sem, 0, 0))); v.co = Vector((p.x * k, p.y * k, p.z * .95 + (.26 * max(0, p.z) ** 6))) if p.z > -.62 else Vector((p.x * k, p.y * k, -.62 + (p.z + .62) * .25))
    def f(p): a = math.atan2(p.y, p.x); q = .5 + .5 * math.sin(a * 24 + 3 * noise.noise(p * 2)); x = mez(lin('#8A4A22'), lin('#B5763D'), q * .28 + .30 + .55 * noise.noise(p * 3)); return np.clip(mez(x, lin('#E2BE8C'), 1. if p.z < -.60 else .55 * max(0, p.z - .85) / .3), 0, 1)
    return de_bm('Avellana', b, M_seco, f)
def media_avellana(sem=0):
    b = ico(5); r_ = np.random.default_rng(sem)
    for v in b.verts: p = v.co.copy(); v.co = Vector((p.x, p.y, p.z * .8 if p.z < 0 else (.03 - .10 * math.exp(-(p.x ** 2 + p.y ** 2) * 9)) * 1.)) * (1 + .03 * noise.noise(p * 2 + Vector((sem, 0, 0))))
    return de_bm('Media', b, M_seco, lambda p: np.clip(mez(lin('#F3DDB2'), lin('#D9B478'), .5 + noise.noise(p * 3)) if p.z > -.05 else lin('#A8622E'), 0, 1))
def cubo(sem=0, A='#A5692F', B='#7C4318', mt=None, f=(1, 1, .86), bisel=.15):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=2); bmesh.ops.bevel(b, geom=b.edges[:] + b.verts[:], offset=bisel * 2, segments=5, profile=.6, affect='EDGES'); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.subdivide_edges(b, edges=b.edges, cuts=3, use_grid_fill=True)
    for v in b.verts: p = v.co.copy(); q = Vector((sem * 1.7, 2, sem)); v.co = Vector((p.x * f[0], p.y * f[1], p.z * f[2])) * (1 + .11 * noise.noise(p * .8 + q) + .022 * noise.noise(p * 3 + q))
    return de_bm('Cubo', b, mt or M_cub, lambda p: np.clip(mez(lin(A), lin(B), .5 + noise.noise(p * .9 + Vector((sem, 0, 0)))), 0, 1))
def trozo(sem=0): # chocolate partido
    b = ico(6); r_ = np.random.default_rng(sem); pl = [(Vector(x), d_) for x, d_ in (((0, 0, 1), .42), ((0, 0, -1), .42), ((1, .1, 0), .8), ((-1, .25, .1), .75), ((.1, 1, .08), .62), ((.2, -1, .15), .66), ((.7, .7, .1), .82), ((-.6, -.8, 0), .85))]
    pl = [(n.normalized(), d_ * r_.uniform(.9, 1.1)) for n, d_ in pl]
    for v in b.verts: p = v.co.normalized(); v.co = p * min(d_ / p.dot(n) for n, d_ in pl if p.dot(n) > .02) * (1 + .015 * noise.noise(p * 5))
    return de_bm('Trozo', b, M_choc, lambda p: np.clip(mez(lin('#4A2415'), lin('#34170C'), .5 + noise.noise(p * 2)), 0, 1), 30)
def rizo(sem=0):
    r_ = np.random.default_rng(sem); nu, nv = 90, 14; vu = r_.uniform(.55, 1.3); a, w = np.meshgrid(np.linspace(0, vu * TAU, nu), np.linspace(-1, 1, nv), indexing='ij'); k = .32 + .05 * a / TAU * 2; an = .40 * np.sin(np.clip(a / (vu * TAU) * .9 + .06, 0, 1) * math.pi) ** .5
    v = np.stack([k * np.cos(a), w * an + a * .05, k * np.sin(a)], 2) ; v += .02 * np.sin(w * 8 + a * 3)[..., None]; v = v.reshape(-1, 3); me = malla('Rizo', v, rejilla(nu, nv), M_choc, np.clip(mez(lin('#5E3220'), lin('#3A1A0E'), (.5 + .5 * np.sin(w * 9)).reshape(-1)[:, None]), 0, 1))
    o = objeto('x', me); g = o.modifiers.new('g', 'SOLIDIFY'); g.thickness = .035; r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); r.shade_smooth(); r.set_sharp_from_angle(angle=math.radians(50)); return r
def vaina(p, g=.045):
    v, f = tubo(cr(p, 160), g * (1 - .75 * np.abs(np.linspace(-1, 1, 160)) ** 7) * (1 + .12 * np.sin(np.linspace(0, 40, 160))), 22, .8); me = junta([(v, f)]); me.shade_smooth(); q = ruido(v, 7.); pinta(me, np.clip(mez(lin('#3B2114'), lin('#1C0E08'), .5 + q[:, None]), 0, 1)); me.materials.append(M_vai); me.name = 'Vaina'; return me
def flor(padre, pos, rot, e):
    o = bpy.data.objects.new('Flor', None); s.collection.objects.link(o); o.parent = padre; o.location = pos; o.rotation_euler = rot; o.scale = (e,) * 3
    for i in range(6):
        ch = i % 2; nu, nv = 25, 60; x, t = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv), indexing='ij'); an = (.15 if ch else .20) * np.sin(np.clip(t * .94 + .05, 0, 1) ** .85 * math.pi) ** .7; L_ = 1.12 if ch else 1.0; a = i / 6 * TAU + .1 * math.sin(i * 5)
        z = .10 + .42 * t - .62 * t ** 2.1 + .10 * x ** 2 + .03 * np.sin(t * 9 + x * 5 + i) * t + (-.05 if ch else .02); X, Y = .08 + t * L_, x * an; v = np.stack([X * math.cos(a) - Y * math.sin(a), X * math.sin(a) + Y * math.cos(a), z], 2).reshape(-1, 3); cc = mez(lin('#F8F1D2'), lin('#DDD596'), (np.exp(-(t / .28) ** 2) * .8 + .12 * np.exp(-(x / .12) ** 2)).reshape(-1)[:, None]); m = objeto('P', malla('P', v, rejilla(nu, nv), M_pet, np.clip(cc, 0, 1)), o); g = m.modifiers.new('g', 'SOLIDIFY'); g.thickness = .018
    nu, nv = 120, 40; a, t = np.meshgrid(np.linspace(0, TAU, nu, endpoint=False), np.linspace(0, 1, nv), indexing='ij'); r_ = (.07 + .12 * t ** .7 + .12 * t ** 5); z = .05 + .42 * t - .06 * t ** 6; on = .035 * np.sin(a * 11) * t ** 5; v = np.stack([(r_ + on) * np.cos(a), (r_ + on) * np.sin(a), z + on], 2).reshape(-1, 3)
    m = objeto('T', malla('T', v, rejilla(nu, nv, True), M_pet, np.clip(mez(lin('#FFF6C9'), lin('#EFD98A'), (t ** 3).reshape(-1)[:, None]), 0, 1)), o); g = m.modifiers.new('g', 'SOLIDIFY'); g.thickness = .018; return o

# ─── Mesa giratoria ───
mesa = bpy.data.objects.new('Mesa', None); s.collection.objects.link(mesa); mesa.location = (0, R, 0)
RM = R + 3.6; k = np.linspace(0, math.pi / 2, 10); pm = [(.0005, 0), (RM * .5, 0)] + [(RM - .08 + .08 * math.sin(x), -.08 + .08 * math.cos(x)) for x in k] + [(RM, -.5), (.001, -.5)]; me = giro(pm[::-1], 360, 'Tablero', M_mar); objeto('Tablero', me, mesa)
puestos = []
for i in range(5):
    e = bpy.data.objects.new(f'Puesto {i}', None); s.collection.objects.link(e); e.parent = mesa; a = i * TAU / 5; e.location = (R * math.sin(a), -R * math.cos(a), 0); e.rotation_euler = (0, 0, a); puestos.append(e)
def posavasos(p, r=1.22, dx=0):
    k = np.linspace(0, math.pi / 2, 7); P = [(.0005, .002), (r - .02, .002), (r, .03)] + [(r - .05 + .05 * math.cos(x), Z0 - .052 + .05 * math.sin(x)) for x in k] + [(.0005, Z0 - .002)]; pon(giro(P, 220, 'Piedra', M_pie), p, (dx, 0, 0))
granos = [grano(i) for i in range(4)]
def suelta_granos(p, L, e=.17):
    r_ = np.random.default_rng(len(L) * 7 + int(L[0][0] * 10) % 9)
    for i, (x, y) in enumerate(L): vu = r_.random() < .55; pon(granos[i % 4], p, (x, y, e * (.20 if not vu else .50)), (math.pi * vu + r_.uniform(-.15, .15), r_.uniform(-.15, .15), r_.uniform(0, 6)), e * r_.uniform(.92, 1.08))

def clasico(p):
    posavasos(p, 1.42); B, T = Z0 + .20, Z0 + 1.28; RT = 1.10
    def perfil(t): return .40 + (RT - .40) * np.sin(np.clip(t, 0, 1) * math.pi / 2) ** .62
    t = np.linspace(0, 1, 70); g = .06; dentro = [(.0005, B)] + [(float(perfil(x)) * (1 if x > .001 else .9), B + (T - B) * x ** 1.25) for x in t]; a = np.linspace(0, math.pi, 10)[1:-1]; borde = [(RT + g / 2 - g / 2 * math.cos(x), T + g / 2 * math.sin(x)) for x in a]
    fuera = [(float(perfil(x)) + g + .02 * (1 - x), B + (T - B) * x ** 1.25 - .05 * (1 - x) ** 2) for x in t[::-1]]; pie = [(.46, B - .07), (.47, Z0 + .04), (.45, Z0 + .012), (.40, Z0 + .012), (.38, Z0 + .05), (.0005, Z0 + .06)]
    pl = [(.0005, Z0 + .03), (.5, Z0 + .03), (.62, Z0 + .045), (1.0, Z0 + .12), (1.30, Z0 + .20), (1.335, Z0 + .20), (1.33, Z0 + .175), (1.0, Z0 + .075), (.6, Z0 + .004), (.0005, Z0 + .004)]
    pon(giro(cr(pl[::-1], 120), 220, 'Plato', M_cer), p, (0, 0, 0)); sube = .03; taza = pon(giro(dentro + borde + fuera + pie, 220, 'Taza', M_cer), p, (0, 0, sube))
    z1, z2 = Z0 + 1.02, Z0 + .42; ca = cr([(1.06, 0, z1), (1.30, 0, z1 + .10), (1.56, 0, z1 + .02), (1.62, 0, z1 - .24), (1.42, 0, z2 + .06), (1.14, 0, z2 - .02), (.95, 0, z2 + .03)], 90); tt = np.linspace(0, 1, 90); v, f = tubo(ca, .07 + .04 * np.exp(-(tt / .07) ** 2) + .04 * np.exp(-((1 - tt) / .07) ** 2), 26, 1.35); me = junta([(v, f)]); me.shade_smooth(); me.materials.append(M_cer); pon(me, p, (0, 0, sube), (0, 0, math.radians(-14)))
    # superficie con arte latte: corazones apilados
    zs = T - .075 + sube; rs = float(perfil(((T - .075 - B) / (T - B)) ** .8)) + .01; nu, nv = 900, 420; A, Q = np.meshgrid(np.linspace(0, TAU, nu, endpoint=False), np.linspace(1, 0, nv), indexing='ij'); x, y = Q * np.cos(A), Q * np.sin(A)
    v = np.stack([x * rs, y * rs, zs + .03 * Q ** 14 * 1. + 0 * x], 2); nn = ru(v, 2.2, 3.); n2 = ru(v, 9., 1.); X = x * 1.12 + .035 * nn; Y = (y + .02) * 1.12 + .03 * nn; blanco = np.zeros(x.shape)
    def corazon(cx, cy, e, est=1.):
        u, w = (X - cx) / e / est, (Y - cy) / e; return (u * u + w * w - .42) ** 3 - 1.5 * u * u * w ** 3 * 1.0
    def forma(cx, cy, e, est=1., afila=.06): q = corazon(cx, cy, e, est); return suave(afila * .25, -afila * .25, q)
    for cy, e, est in ((-.02, 1.12, 1.18), (.10, .90, 1.16), (.22, .70, 1.14), (.34, .52, 1.1), (.46, .33, 1.)):
        f1 = forma(0, cy, e, est); f2 = forma(0, cy + .035, e * .90, est); blanco = np.where(f1 > 0, blanco * (1 - f1) + f1, blanco); blanco = blanco * (1 - f2 * (.93 if e > .34 else 0))
    blanco = np.maximum(blanco, forma(0, .46, .30)); blanco = blanco * (1 - 0 * suave(.014, .004, np.abs(X + .004 * np.sin(Y * 5))) * suave(-.75, -.6, Y) * suave(.50, .42, Y) * .5)
    cafe = mez(lin('#B06A34'), lin('#7A3F1B'), np.clip(suave(.55, 1., Q) * .9 + .35 * n2 + .25 * nn, 0, 1)[..., None]); col = mez(cafe, lin('#FBEEDB'), np.clip(blanco, 0, 1)[..., None]); col = mez(col, lin('#8A4C22'), (suave(.965, .995, Q) * .7)[..., None])
    o = pon(malla('Cafe', v.reshape(-1, 3), rejilla(nu, nv, True), M_cap, np.clip(col.reshape(-1, 3), 0, 1)), p, (0, 0, 0)); o.rotation_euler = (0, 0, math.radians(12))
    suelta_granos(p, [(-1.75, -.75), (-1.45, -1.12), (-1.92, -.35), (1.55, -1.25), (1.86, -.92), (-.55, -1.75), (.1, -1.85), (2.05, -.2)])

def con_crema(p, v, color, dx=0, hasta=-.16, alto=1.12, sem=0, vueltas=3.15):
    posavasos(p); pon(v.me, p, (0, 0, 0)); pon(v.liquido(v.T + hasta, color), p, (0, 0, 0)); cm = crema(v.rt * .985, v.T - .04, vueltas, alto, sem); pon(cm, p, (0, 0, 0)); return bvh(cm)

def mocaccino(p):
    def color(A, t, v):
        n1 = ru(v, 1.6, 2.); n2 = ru(v, 5., 4., .5); base_ = rampa(t + .07 * n1 + .03 * n2, [(0, '#2A120A'), (.22, '#3F1E12'), (.5, '#6B3C26'), (.80, '#8E5B3D'), (.88, '#C79A74'), (1, '#E6CBA9')]); n3 = ru(v, 3., 8., .6); h = chorreo(A + .10 * n3 + .05 * n2, 4, 17, .74); m = suave(-.015, .05, h - (1 - t) + .05 * n2) * suave(.05, .4, h + .25); return mez(base_, lin('#3B190A'), (np.clip(m, 0, 1) * .88)[..., None])
    ar = con_crema(p, Vaso(2.0, .68, .93, facetas=10), color, sem=1)
    pon(salsa(ar, [zigzag(7, .62, .036, 3, .3)] + [escurre(a, .25, .86, .034, .06, 1.3, a) for a in (-2.3, -1.45, -.75, .3, 2.6)], M_cho), p, (0, 0, 0))
    rz = [rizo(i) for i in range(4)]; espolvorea(ar, p, rz, 26, .62, 5, tam=(.13, .22), hunde=.5); espolvorea(ar, p, [miga('#4A2415', '#2B120A', 1., i, M_choc) for i in range(3)], 70, .84, 6, tam=(.012, .035))
    tr = [trozo(i) for i in range(3)]; pon(tr[0], p, (-1.60, -.95, .16), (.05, .04, .5), .36); pon(tr[1], p, (-1.22, -1.42, .13), (.0, .1, 2.1), .30); pon(tr[2], p, (-1.50, -1.05, .40), (.35, .2, 1.2), .27); pon(tr[1], p, (1.62, -1.15, .12), (.05, 0, .9), .27); pon(tr[0], p, (1.95, -.75, .08), (0, .1, 2.6), .17)
    r_ = np.random.default_rng(3)
    for i in range(9): pon(rz[i % 4], p, (r_.uniform(-2., 1.9), r_.uniform(-1.9, -1.35), .035), (math.pi / 2 * 0 + .2, .1, r_.uniform(0, 6)), r_.uniform(.10, .18))
    suelta_granos(p, [(-.45, -1.7), (.75, -1.65), (1.2, -1.9)])
def caramelo(p):
    def color(A, t, v):
        n1 = ru(v, 1.5, 6.); n2 = ru(v, 4.5, 2., .5); base_ = rampa(t + .035 * n1 + .02 * n2, [(0, '#B26A24'), (.16, '#C07A30'), (.27, '#E2B57B'), (.42, '#F0D3A4'), (.72, '#EBC48C'), (.90, '#F3DDB6'), (1, '#FBEED6')]); n3 = ru(v, 3., 8., .6); h = chorreo(A + .10 * n3 + .05 * n2, 9, 15, .44); m = suave(-.03, .06, h + .07 + .05 * n1 - (.90 - t)) * suave(1., .86, t + .05 * n1); hon = suave(.9, .5, t); return mez(base_, mez(lin('#A9560F'), lin('#CE8230'), hon[..., None]), (np.clip(m, 0, 1) * .78)[..., None])
    ar = con_crema(p, Vaso(2.05, .66, .95, asa=True), color, sem=0)
    pon(salsa(ar, [zigzag(6, .58, .040, 1, .35)] + [escurre(a, .2, r_, .042, .07, 1.3, a) for a, r_ in ((-2.5, .84), (-1.95, .78), (-1.35, .88), (-.8, .80), (-.2, .86), (.7, .8), (1.7, .8), (2.7, .85))], M_car), p, (0, 0, 0))
    espolvorea(ar, p, [miga(*k, 1., i) for i, k in enumerate((('#D08A35', '#A85E18'), ('#E3AE62', '#C07C2E'), ('#C47A28', '#8F4C12')))], 150, .62, 2, tam=(.022, .062))
    cb = [cubo(i) for i in range(3)]; pon(cb[0], p, (-1.52, -1.02, .27), (0, 0, .35), .30); pon(cb[1], p, (-1.02, -1.42, .25), (0, 0, -.25), .28); pon(cb[2], p, (-1.26, -1.10, .76), (.04, .03, .9), .26)
    suelta_granos(p, [(-2.0, -.45), (-1.75, -1.75), (.15, -1.75), (.5, -1.95), (1.5, -1.3), (1.85, -1.05)])
def avellanas(p):
    def color(A, t, v):
        n1 = ru(v, 1.4, 9.); n2 = ru(v, 5., 7., .5); return rampa(t + .10 * n1 + .035 * n2, [(0, '#F0DCBC'), (.25, '#E8CBA0'), (.45, '#CFA271'), (.66, '#A8713F'), (.80, '#96602F'), (.86, '#D9B286'), (1, '#F3E1C4')])
    ar = con_crema(p, Vaso(1.95, .70, .93, facetas=12), color, sem=2); pon(salsa(ar, [zigzag(6, .55, .026, 8, -.5)] + [escurre(a, .25, .78, .026, .06, 1.3, a) for a in (-2.2, -1.2, -.5, 1.)], jarabe('Praline', '#8A4A18', sss=.3, esc=.04, rad=(1, .5, .2))), p, (0, 0, 0))
    me_ = [media_avellana(i) for i in range(2)]; mg = [miga('#F0D6A4', '#CC9A5C', 1., 1), miga('#E6C088', '#B87C40', 1., 2), miga('#B87440', '#8A4E22', 1., 3)]; espolvorea(ar, p, mg, 130, .70, 4, tam=(.03, .085)); espolvorea(ar, p, me_, 7, .50, 14, tam=(.12, .14), hunde=.6)
    av = [avellana(i) for i in range(3)]; 
    for i, (x, y, z, r_, e) in enumerate(((-1.55, -.95, .235, (1.3, .2, .3), .25), (-1.12, -1.35, .225, (-1.2, .4, 1.), .24), (-1.68, -1.45, .22, (.4, 1.3, 2.), .23), (1.58, -1.12, .235, (1.5, -.5, .6), .25), (1.95, -.72, .22, (.5, -1.4, 3.), .23))): pon(av[i % 3], p, (x, y, z), r_, e)
    pon(me_[0], p, (-.55, -1.72, .16), (.1, .05, 0), .20); pon(me_[1], p, (1.15, -1.65, .16), (.15, -.2, 1), .20); espolvorea(bvh(giro([(.001, 0), (3, 0)][::-1], 24, 'x', M_mar)), p, mg, 0, 1, 1); r_ = np.random.default_rng(8)
    for i in range(14): pon(mg[i % 3], p, (r_.uniform(-2, 2), r_.uniform(-2, -1.4), .03), tuple(r_.uniform(-2, 2, 3)), r_.uniform(.03, .07))
def vainilla(p):
    def color(A, t, v):
        n1 = ru(v, 1.5, 12.); n2 = ru(v, 5., 11., .5); return rampa(t + .08 * n1 + .03 * n2, [(0, '#FBEED4'), (.35, '#F5E0BA'), (.6, '#E8C794'), (.78, '#D3A56C'), (.85, '#EBD2A8'), (1, '#FBF0DA')])
    ar = con_crema(p, Vaso(2.05, .66, .92, facetas=0, pot=.9), color, sem=4, alto=1.18); mg = [miga('#F0D9A8', '#D8B070', 1., 5), miga('#3A2114', '#1C0E08', 1., 6, M_vai)]
    espolvorea(ar, p, mg[:1], 60, .6, 3, tam=(.02, .05)); espolvorea(ar, p, mg[1:], 90, .85, 9, tam=(.007, .014))
    q = ar.ray_cast(Vector((.42, -.42, 9)), Vector((0, 0, -1)))[0]; flor(p, (q.x, q.y, q.z + .0), (.75, .30, .2), .34)
    flor(p, (-1.42, -1.28, .12), (.42, -.12, .4), .60); pon(vaina([(-2.3, -1.25, .05), (-1.6, -1.55, .06), (-.8, -1.60, .05), (.1, -1.78, .05), (.5, -1.72, .07)]), p, (0, 0, 0)); pon(vaina([(-2.1, -1.72, .05), (-1.5, -1.42, .10), (-.7, -1.75, .11), (.0, -1.60, .06), (.35, -1.50, .05)]), p, (0, 0, 0)); suelta_granos(p, [(1.45, -1.32), (1.8, -1.0), (1.3, -1.7)])
for f, p in zip((clasico, mocaccino, caramelo, avellanas, vainilla), puestos): f(p); print('modelo', f.__name__, flush=True)

# ─── Luz y fondo ───
w = bpy.data.worlds.new('Cafe'); s.world = w; nodos(w); bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.62, .66, .64, 1); bg.inputs[1].default_value = .34
def luz(n, pos, mira, tx, ty, pot, col=(1, 1, 1)):
    l = bpy.data.lights.new(n, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = tx, ty; l.energy = pot; l.color = col; o = bpy.data.objects.new(n, l); s.collection.objects.link(o); o.location = pos; o.rotation_euler = (Vector(mira) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
luz('Ventana', (-6., -3.2, 6.6), (0, .3, 1.2), 3.0, 4.2, 640, (1, .95, .87)); luz('Contra', (4.6, 5.2, 6.2), (0, 0, 1.6), 2.4, 3., 400, (1, .92, .80)); luz('Relleno', (6, -5, 3.4), (0, 0, 1.4), 2.4, 4., 110, (.95, .98, 1)); luz('Tira', (-3.4, -5.6, 2.2), (0, 0, 1.6), .25, 3.2, 90)
decor = []
if MODO != 'iconos':
    pared = mat('Pared', tuple(lin('#2E6F6B')), rug=.8, esp=.2, grano=(2, .3)); decor.append(objeto('Pared', malla('Pared', [(-30, 24, -12), (30, 24, -12), (30, 24, 26), (-30, 24, 26)], [(0, 1, 2, 3)], pared))); luz('Pared luz', (-8, 12, 14), (-.5, 24, -2), 4, 4, 3600, (1, .95, .86))
    # frasco con granos y plantas, desenfocados por la cámara, detrás de la mesa
    rep = mat('Repisa', tuple(lin('#8A5A34')), rug=.5, esp=.3, grano=(3, .3)); b = bmesh.new(); bmesh.ops.create_cube(b, size=1); me = bpy.data.meshes.new('Repisa'); b.to_mesh(me); b.free(); me.materials.append(rep); o = objeto('Repisa', me); o.scale = (40, 5, .6); o.location = (0, 18, -1.6)
    def frasco(x, y, e):
        o = bpy.data.objects.new('Frasco', None); s.collection.objects.link(o); o.location = (x, y, -1.3); o.scale = (e,) * 3; P = [(.0005, .1), (.9, .1), (1, .22), (1, 2.5), (.78, 2.85), (.78, 3.05), (.84, 3.05), (.84, 2.85), (1.06, 2.5), (1.06, .1), (1., 0), (.0005, 0)]; objeto('V', giro(P, 64, 'V', M_vid), o); r_ = np.random.default_rng(4)
        for i in range(640):
            a = r_.uniform(0, TAU); rr = .97 - .17 * r_.random(); z = r_.uniform(.2, 2.7)
            if i > 560: rr = .85 * math.sqrt(r_.random()); z = 2.68
            pon(granos[i % 4], o, (rr * math.cos(a), rr * math.sin(a), z), tuple(r_.uniform(0, 6, 3)), .17)
        objeto('N', giro([(.0005, .12), (.8, .12), (.8, 2.6), (.0005, 2.6)][::-1], 40, 'N', M_gra, lin('#2A150C')), o); objeto('Tapa', giro([(.0005, 3.0), (.9, 3.0), (.92, 3.05), (.92, 3.4), (.88, 3.45), (.0005, 3.45)][::-1], 48, 'Tapa', mat('Corcho', tuple(lin('#B98A58')), rug=.8)), o)
    frasco(3.75, 17, .92)
    M_hoj = mat('Hoja planta', attr=True, sss=.2, esc=.05, rad=(.5, 1, .2), rug=.45, esp=.4); r_ = np.random.default_rng(11)
    def rama(x, y, z, n, e, sent):
        for i in range(n):
            nu, nv = 13, 30; q, t = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv), indexing='ij'); an = .30 * np.sin(np.clip(t * .95 + .03, 0, 1) ** .8 * math.pi) ** .8; v = np.stack([t * 1.5, q * an, .12 * q ** 2 - .55 * t ** 2 + .05 * np.sin(t * 14) * q], 2).reshape(-1, 3); k = r_.random(); me = malla('H', v, rejilla(nu, nv), M_hoj, np.clip(mez(lin('#2F6B3A'), lin('#6E9A4C'), (k * .7 + .3 * np.exp(-(q * 6) ** 2)).reshape(-1)[:, None]), 0, 1)); o = objeto('H', me); o.location = (x + sent * r_.uniform(0, 1.9), y + r_.uniform(-.8, .8), z + r_.uniform(-1.6, 1.5)); o.rotation_euler = (r_.uniform(-.8, .8), r_.uniform(-.7, .7), (0 if sent > 0 else math.pi) + r_.uniform(-.9, .9)); o.scale = (e * r_.uniform(.8, 1.25),) * 3
    rama(-5.6, 16, 1.3, 30, 1.25, 1); luz('Frasco luz', (1.5, 11, 5), (3.75, 17, 0), 2, 2, 260, (1, .88, .7)); luz('Planta luz', (-1.5, 11, 6), (-4.2, 16, .8), 2, 2, 260, (1, .97, .85))

def visible(p, si):
    for h in p.children_recursive: h.hide_render = not si
def a_cuadro(f):
    # los cuadros van repartidos en el tiempo, no en el ángulo: muchos al partir y al frenar (la misma curva de mesaCafes.js)
    k, t = divmod(f, PASO); t /= PASO; y = t * t * (3 - 2 * t); g = (k + y) * TAU / 5; mesa.rotation_euler = (0, 0, -g)
    # el foco sigue a la taza más cercana: nunca se ve borrosa al moverse
    cam.data.dof.focus_distance = DIS - .75 + R * (1 - math.cos(min(y, 1 - y) * TAU / 5)) * math.cos(EL)
    for i, p in enumerate(puestos): x = (i * TAU / 5 - g + math.pi) % TAU - math.pi; visible(p, abs(x) < math.radians(92))

import time
if MODO == 'guardar': a_cuadro(60); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'cafes.blend'), compress=True); sys.exit()
if MODO == 'iconos':
    # cada taza sola, con fondo transparente
    s.render.film_transparent = True; s.cycles.film_transparent_glass = True; s.render.image_settings.color_mode = 'RGBA'; s.cycles.samples = int(arg[1]); cam.data.dof.use_dof = False; s.render.resolution_x = s.render.resolution_y = 520; bg.inputs[1].default_value = .9; EL = math.radians(24); d = Vector((0, -math.cos(EL), math.sin(EL)))
    for o in bpy.data.objects:
        if o.name.startswith('Tablero'): o.hide_render = True
    for i, p in enumerate(puestos):
        a_cuadro(i * PASO)
        for j, q in enumerate(puestos): visible(q, i == j)
        bpy.context.view_layer.update(); inv = p.matrix_world.inverted()
        for h in p.children_recursive:      # fuera lo que está suelto sobre la mesa
            l = inv @ (h.parent if h.parent.name.startswith('Flor') else h).matrix_world.translation
            if h.name.startswith('Piedra') or h.name.startswith('Vaina') or math.hypot(l.x, l.y) > 1.3: h.hide_render = True
        bpy.context.view_layer.update(); z = .95 if i == 0 else 1.75; an = 1.85 if i == 0 else 2.05; f_ = Vector((.12 if i in (0, 2) else 0, 0, z)); cam.location = f_ + d * DIS; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = cam.data.sensor_width * DIS / (2 * an)
        s.render.filepath = os.path.join(SAL, f'icono{i}.png'); bpy.ops.render.render(write_still=True)
    sys.exit()
r = arg[1]; salto = 1
if '/' in r: r, salto = r.split('/'); salto = int(salto)
a, b = (list(map(int, r.split('-'))) * 2)[:2]; s.cycles.samples = int(arg[2]); s.render.resolution_percentage = int(arg[3]) if len(arg) > 3 else 100; pre = 'p' if len(arg) > 3 else 'c'
for f in range(a, b + 1, salto):
    ruta = os.path.join(SAL, f'{pre}{f:03d}.png')
    if pre == 'c' and os.path.exists(ruta): continue       # para poder seguir donde quedó
    t0 = time.time(); a_cuadro(f); s.render.filepath = ruta; bpy.ops.render.render(write_still=True); print('cuadro', f, round(time.time() - t0, 1), 's', flush=True)
