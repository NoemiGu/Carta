# Modelos de la copa de la portada: vidrio, bolas, frutas, frutos secos y salsa.
# Mundo: Z hacia arriba, la cámara mira desde -Y. 1 unidad = radio del borde de la copa; la mesa está en z = 0.
import os, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from comun import *
import bmesh
from mathutils import Vector, Matrix, noise

BORDE, FONDO = 1.47, .64           # altura del borde y del fondo de la copa
lin = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2
mez = lambda a, b, t: a * (1 - t) + b * t

def nodos(m):
    try: m.use_nodes = True
    except Exception: pass
    return m.node_tree

def mat(nombre, color=(.8, .8, .8), attr=False, **k):
    m = bpy.data.materials.new(nombre); t = nodos(m); b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    if attr:
        a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; t.links.new(a.outputs['Color'], b.inputs['Base Color'])
    nom = dict(sss='Subsurface Weight', esc='Subsurface Scale', rug='Roughness', esp='Specular IOR Level', capa='Coat Weight', crug='Coat Roughness', trans='Transmission Weight', ior='IOR')
    for x, v in k.items():
        if x in nom: b.inputs[nom[x]].default_value = v
    if 'rad' in k: b.inputs['Subsurface Radius'].default_value = k['rad']
    if 'grano' in k:
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = k['grano'][0]; n.inputs['Detail'].default_value = 5
        u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = k['grano'][1]; u.inputs['Distance'].default_value = .01
        c = t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'], n.inputs['Vector'])
        t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    return m

def malla(nombre, v, caras, material, col=None, suave_=True):
    v = np.asarray(v, np.float32); caras = np.asarray(caras, np.int32); n = caras.shape[1]
    me = bpy.data.meshes.new(nombre); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    me.loops.add(caras.size); me.loops.foreach_set('vertex_index', caras.ravel())
    me.polygons.add(len(caras)); me.polygons.foreach_set('loop_start', np.arange(0, caras.size, n, dtype=np.int32))
    me.update(calc_edges=True); me.validate()
    if suave_: me.shade_smooth()
    if col is not None: pinta(me, col)
    me.materials.append(material)
    return me

def pinta(me, col):
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(me.vertices), 4), np.float32); c[:, :3] = col
    a.data.foreach_set('color', c.ravel())

def objeto(nombre, me, padre=None):
    o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o); o.parent = padre; return o

def rejilla(nu, nv, cerrada=False, des=0):
    i, j = np.meshgrid(np.arange(nu if cerrada else nu - 1), np.arange(nv - 1), indexing='ij'); k = (i + 1) % nu
    return np.stack([i * nv + j, k * nv + j, k * nv + j + 1, i * nv + j + 1], 2).reshape(-1, 4) + des

def ruido(p, s, o=0.): return np.array([noise.noise(Vector((x[0] * s + o, x[1] * s - o * 2.1, x[2] * s + o * .7))) for x in p])

# ─── Copa de vidrio tallado ───────────────────────────────────
def interior(z):
    # radio interior de la copa a la altura z
    t = np.clip((np.asarray(z, float) - (FONDO + .035)) / (BORDE - FONDO - .035), 0, 1)
    return .965 * np.sin(np.arccos(np.clip(1 - t, 0, 1)) ** .98 * 1.0) ** .92 * (.93 + .07 * t)

def copa(material):
    N = 720
    ti = np.linspace(0, 1, 90) ** 1.5; zi = FONDO + .035 + ti * (BORDE - FONDO - .035); ri = interior(zi)
    # perfil exterior (de arriba hacia abajo): borde redondo, cuenco, nudo, tallo y pie
    a = np.linspace(0, math.pi, 12)[1:-1]; borde = [(ri[-1] + .021 - .021 * math.cos(x), BORDE + .021 * math.sin(x)) for x in a]
    to = np.linspace(1, .0, 110) ** 1.5; zo = FONDO + .035 + to * (BORDE - FONDO - .035); ro = interior(zo) + .042 + .03 * (1 - to) ** 3
    cuenco = [(r, z - .045 * (1 - t) ** 2) for r, z, t in zip(ro, zo, to) if r > .2]
    def curva(P, n):
        P = np.array(P); t = np.linspace(0, len(P) - 1, n); o = []
        for x in t:
            i = min(int(x), len(P) - 2); f = x - i; p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
            o.append(.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
        return [tuple(q) for q in o]
    tallo = curva([(.2, cuenco[-1][1] - .012), (.155, .565), (.118, .545), (.112, .525), (.15, .49), (.158, .44), (.142, .385), (.105, .345), (.112, .31), (.18, .235), (.33, .145), (.52, .085), (.64, .062), (.672, .045), (.675, .025), (.655, .006), (.60, .002)], 130)
    abajo = [(.45, .010), (.25, .030), (.08, .042), (.0005, .044)]
    dentro = list(zip(ri, zi)); dentro[0] = (.0005, zi[0])
    P = dentro + borde + cuenco + tallo + abajo; r, z = np.array(P).T; nv = len(P); n_in = len(dentro) + len(borde); n_cu = len(cuenco)
    th = np.linspace(0, 2 * math.pi, N, endpoint=False)
    T, Rr = np.meshgrid(th, r, indexing='ij'); Z = np.repeat(z[None], N, 0).copy()
    # tallado del cuenco: gajos abajo y rombos cruzados más arriba; el pie lleva facetas suaves
    idx = np.arange(nv); cu = (idx >= n_in) & (idx < n_in + n_cu); h = np.clip((z - FONDO) / (BORDE - FONDO), 0, 1)
    g1 = np.abs(np.sin(T * 18)) ** .8; tw = 1.35 * np.sqrt(np.clip(h, 0, 1))[None]
    d1 = np.abs(np.sin((T + tw) * 15)); d2 = np.abs(np.sin((T - tw) * 15)); rombo = np.minimum(d1, d2) ** .7
    corte = g1 * suave(.46, .22, h)[None] * .034 + (1 - rombo) * -.026 * (suave(.2, .34, h) * suave(.72, .58, h))[None]
    pie = (z < .30) & (z > .07); corte2 = (np.abs(np.cos(T * 8)) ** .6 - .6) * .022 * np.where(pie, np.sin(np.clip((z - .07) / .23, 0, 1) * math.pi), 0)[None]
    Rr = Rr + np.where(cu[None], corte, 0) + corte2
    v = np.stack([Rr * np.cos(T), Rr * np.sin(T), Z], 2).reshape(-1, 3)
    return objeto('Copa', malla('Copa', v, rejilla(N, nv, True)[:, ::-1], material))

def vidrio():
    m = bpy.data.materials.new('Vidrio'); t = nodos(m); t.nodes.clear(); L = t.links.new; n = t.nodes.new
    g = n('ShaderNodeBsdfGlass'); g.inputs['IOR'].default_value = 1.47; g.inputs['Roughness'].default_value = 0; g.inputs['Color'].default_value = (1, 1, 1, 1)
    tr = n('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.97, .975, .97, 1)
    lp = n('ShaderNodeLightPath'); mx = n('ShaderNodeMath'); mx.operation = 'MAXIMUM'; L(lp.outputs['Is Shadow Ray'], mx.inputs[0]); L(lp.outputs['Is Diffuse Ray'], mx.inputs[1])
    s = n('ShaderNodeMixShader'); L(mx.outputs[0], s.inputs[0]); L(g.outputs[0], s.inputs[1]); L(tr.outputs[0], s.inputs[2])
    o = n('ShaderNodeOutputMaterial'); L(s.outputs[0], o.inputs[0]); return m

def cabe(v, holgura=.022):
    # el helado blando se amolda a la copa: nada atraviesa el vidrio
    z = v[:, 2]; r = np.hypot(v[:, 0], v[:, 1]); lim = np.where(z < BORDE, interior(np.maximum(z, FONDO + .05)) - holgura, 9)
    k = np.minimum(1, lim / np.maximum(r, 1e-6)); v = v.copy(); v[:, 0] *= k; v[:, 1] *= k; v[:, 2] = np.maximum(z, FONDO + .06); return v

# ─── Bolas: el relieve de la foto (bola.npz) ──────────────────
class Molde:
    def __init__(s):
        E = np.load(os.path.join(AQUI, 'salida/bola.npz')); s.z, s.cav, s.alfa, s.K = E['z'], E['cav'], E['alfa'], float(E['K'])
        s.H, s.W = s.z.shape; m = s.alfa > .5; s.lisa = blur(np.where(m, s.z, 0), 20) / np.maximum(blur(m * 1., 20), .03); s.m = m

class Bola:
    # pos: centro de la cúpula. radio: de la cúpula. giro: en el plano de la cámara. espejo: voltea el relieve
    def __init__(s, molde, pos, radio, giro=0., espejo=False, inclina=0.):
        s.M = molde; s.pos = np.array(pos); s.e = radio / 214; s.g = math.radians(giro); s.f = -1 if espejo else 1; s.inc = math.radians(inclina); s.radio = radio
    def a_mundo(s, x, y, z):
        # x, y en unidades de la foto (544 de ancho, y hacia abajo); z hacia la cámara
        X = (x - 270) * s.e * s.f; Z = -(y - 212) * s.e; D = z * s.e
        X, Z = X * math.cos(s.g) - Z * math.sin(s.g), X * math.sin(s.g) + Z * math.cos(s.g)
        Z, D = Z * math.cos(s.inc) + D * math.sin(s.inc), -Z * math.sin(s.inc) + D * math.cos(s.inc)
        return np.stack([X + s.pos[0], s.pos[1] - D, Z + s.pos[2]], -1)
    def crear(s, nombre, color, material, paso=2):
        M = s.M; m = M.m[::paso, ::paso]; h, w = m.shape; x = (np.arange(w) * paso + .5 - 14) / M.K; y = (np.arange(h) * paso + .5 - 14) / M.K; X, Y = np.meshgrid(x, y)
        zz = M.z[::paso, ::paso]; ind = np.full((h, w), -1); ind[m] = np.arange(m.sum()); v = s.a_mundo(X[m], Y[m], zz[m])
        q = m[:-1, :-1] & m[1:, :-1] & m[1:, 1:] & m[:-1, 1:]; c = np.stack([ind[:-1, :-1][q], ind[1:, :-1][q], ind[1:, 1:][q], ind[:-1, 1:][q]], 1)
        if s.f < 0: c = c[:, ::-1]
        cav = M.cav[::paso, ::paso][m]; f = lin(color); hon = np.clip(-cav, 0, 1.2)[:, None]
        col = np.clip(f ** (1 + .75 * hon) * np.exp(np.clip(cav, -1.2, .35) * .55)[:, None], 0, 1)
        # respaldo: media esfera por detrás para que tenga cuerpo
        nu, nv = 96, 40; a, b = np.meshgrid(np.linspace(0, 2 * math.pi, nu, endpoint=False), np.linspace(0, math.pi / 2, nv), indexing='ij')
        rr = 208; esp = s.a_mundo(270 + rr * np.cos(a) * np.cos(b), 216 + rr * np.sin(a) * np.cos(b) * 1.02, -rr * np.sin(b) + 8).reshape(-1, 3)
        v2 = np.concatenate([v, esp]); c2 = np.concatenate([c, rejilla(nu, nv, True, len(v))]); col2 = np.concatenate([col, np.repeat(f[None], len(esp), 0)])
        me = malla(nombre, cabe(v2) - s.pos, c2, material, col2); o = objeto(nombre, me); o.location = s.pos; return o

# ─── Salsa: mapas de grosor y recorrido sobre el relieve ──────
class Salsa:
    def __init__(s, bola, fila, mapas, grosor=24., espejo=False, gota=None, giro=0.):
        import copy
        s.b = copy.copy(bola); s.b.g = math.radians(giro); s.b.f = -1 if espejo else 1; s.gr = grosor; m = mapas[fila * 354:(fila + 1) * 354]; s.a, s.T = m[..., 0], m[..., 1] * 1.15
        n = 2; h, w = 354 * n, 402 * n; X, Y = np.meshgrid((np.arange(w) + .5) / n - .5, (np.arange(h) + .5) / n - .5)
        s.a = blur(muestra(s.a, X, Y), 1.6); s.T = blur(muestra(s.T, X, Y), 2); e = 1340 / 402
        s.x = ((X + .5) * e - 14) / (1312 / 544); s.y = ((Y + .5 - 20) * e - 14) / (1312 / 544)
        # la salsa no gira con la bola: se busca el relieve que le queda debajo
        M = bola.M; dg = s.b.g - bola.g; yy = np.maximum(s.y, 6); X, Z = (s.x - 270) * s.b.f, 212 - yy; X, Z = X * math.cos(dg) - Z * math.sin(dg), X * math.sin(dg) + Z * math.cos(dg)
        zz = muestra(M.lisa, (270 + X * bola.f) * M.K + 14, (212 - Z) * M.K + 14); r = np.hypot(s.x - 270, yy - 212); cup = np.sqrt(np.clip(214 ** 2 - r ** 2, 0, None)) * .97
        s.zs = blur(np.where(r < 206, np.maximum(zz, cup * .8), zz), 4) - np.maximum(0, 6 - s.y) * 2.5
        s.gota = gota; s.nombre = 'Salsa'; s.ob = None
    def grosor(s, p, t=0., mov=1.):
        T = s.T + .05 * (1 - s.a); d = (p * 1.16 - T) / .06; fr = suave(0, 1, d)
        h = s.a * fr * (1 + .45 * mov * np.exp(-((d - 1.1) / 1.1) ** 2) + .07 * mov * np.sin(T * 40 - t) * suave(1, 5, d))
        if s.gota is not None:
            gx, gy, gr, al = s.gota; h = np.maximum(h, al * suave(0, .12, p) * np.exp(-(((s.x - gx) ** 2 + ((s.y - gy) * 1.5) ** 2) / gr ** 2) ** 1.5))
        return blur(h, 2.2)
    def malla(s, p, t, mov, material):
        h = s.grosor(p, t, mov); m = h > .035
        if m.sum() < 60: return None
        M = m.copy(); z = s.zs + h * s.gr - 2.2; H, W = m.shape; ind = np.full((H, W), -1); ind[M] = np.arange(M.sum())
        v = s.b.a_mundo(s.x[M], s.y[M], z[M]); q = M[:-1, :-1] & M[1:, :-1] & M[1:, 1:] & M[:-1, 1:]
        c = np.stack([ind[:-1, :-1][q], ind[1:, :-1][q], ind[1:, 1:][q], ind[:-1, 1:][q]], 1)
        if s.b.f < 0: c = c[:, ::-1]
        k = np.clip(h[M] * .95, 0, 1)[:, None]; col = mez(lin('#E08A26'), lin('#A44E0E'), k)
        return malla('Salsa', cabe(v, .018), c, material, col)

def chorro(x, y, z0, z1, r0, r1, t, material, pie=.0):
    # hilo de caramelo entre z1 (arriba) y z0 (abajo); se adelgaza al caer y se abre al tocar
    n, k = 160, 28; s = np.linspace(0, 1, n); z = z1 + (z0 - z1) * s; r = r1 + (r0 - r1) * np.sqrt(s); r = r * (1 + .05 * np.sin(z * 7 + t * .9))
    if pie: r = r + pie * 1.25 * np.exp(-(z - z0) / .035) + pie * .45 * np.exp(-(z - z0) / .14)
    else: r = np.where(z - z0 < .06, np.sqrt(np.clip((z - z0) / .06, .0005, 1)) * r * (1.35 - .35 * (z - z0) / .06), r)
    cx = x + .006 * np.sin(z * 2.2 + t * .35) * np.clip((z - z0) / .6, 0, 1); a = np.linspace(0, 2 * math.pi, k, endpoint=False)
    A, R_ = np.meshgrid(a, r, indexing='ij'); v = np.stack([cx[None] + R_ * np.cos(A), y + R_ * np.sin(A), np.repeat(z[None], k, 0)], 2).reshape(-1, 3)
    col = np.repeat(mez(lin('#F0A93C'), lin('#C9701A'), np.clip(np.repeat(r[None], k, 0).reshape(-1) / .09, 0, 1)[:, None]), 1, 0)
    return malla('Chorro', v, rejilla(k, n, True), material, col)

# ─── Base cremosa que llena la copa ───────────────────────────
def base(color, material):
    nu, nv = 360, 150; a = np.linspace(0, 2 * math.pi, nu, endpoint=False); s = np.linspace(0, 1, nv); tope = 1.19; v = []
    for th in a:
        z = np.where(s < .6, FONDO + .06 + (tope - FONDO - .06) * (s / .6), tope); f = np.clip((s - .6) / .4, 0, 1); r = np.where(s < .6, interior(z) + .008, (interior(tope) + .008) * (1 - f)); z = z + .07 * f
        v.append(np.stack([r * math.cos(th), r * math.sin(th), z], 1))
    v = np.concatenate(v); n1 = ruido(v, 3.2) * .05 + ruido(v, 8., 3) * .03 + ruido(v, 21., 5) * .012; arriba = np.tile(suave(.5, .68, s), nu)
    r = np.hypot(v[:, 0], v[:, 1]); k = 1 - np.clip(-n1 * .25 - .006, 0, .012) * (1 - arriba); v[:, 0] *= k; v[:, 1] *= k; v[:, 2] += n1 * arriba
    f = lin(color); col = np.clip(f * np.exp(np.clip(n1, -.06, .02) * 5)[:, None], 0, 1); lleno = v.copy()
    # forma inicial: un poco de crema en el fondo, que sube cuando la bola se aplasta
    z0 = FONDO + .06; zc = z0 + (v[:, 2] - z0) * .16; bola = v.copy(); kk = (interior(np.maximum(zc, FONDO + .05)) + .004) / (interior(np.minimum(np.maximum(v[:, 2], FONDO + .05), tope)) + .004); bola[:, 0] *= kk; bola[:, 1] *= kk; bola[:, 2] = zc
    me = malla('Base', bola, rejilla(nu, nv, True), material, col); o = objeto('Base', me); o.shape_key_add(name='bola'); k = o.shape_key_add(name='llena'); k.data.foreach_set('co', lleno.astype(np.float32).ravel()); return o

# ─── Frutas y frutos secos ────────────────────────────────────
def ico(n, r=1.): b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=n, radius=r); return b
def de_bm(nombre, b, material, color=None, ang=None):
    me = bpy.data.meshes.new(nombre); b.to_mesh(me); b.free(); me.shade_smooth()
    if ang: me.set_sharp_from_angle(angle=math.radians(ang))
    if color is not None: pinta(me, np.array([color(v.co) for v in me.vertices]))
    me.materials.append(material); return me

def frambuesa(material, sem=0, escala=.2):
    # una sola piel: cuerpo cónico con el hueco arriba (+Z) y granitos apretados, separados solo por surcos finos
    r = np.random.default_rng(sem)
    P = np.array([(0, .08), (.13, .10), (.22, .21), (.28, .40), (.34, .58), (.44, .72), (.58, .77), (.73, .69), (.84, .48), (.89, .18), (.86, -.16), (.77, -.52), (.62, -.84), (.42, -1.08), (.20, -1.20), (0, -1.23)])
    fino = []
    for x in np.linspace(0, len(P) - 1, 1500):
        i = min(int(x), len(P) - 2); t = x - i; p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        fino.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    fino = np.array(fino); fino[:, 0] = np.maximum(fino[:, 0], 0); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fino, axis=0), axis=1))]); tot = L[-1]
    nu, nv = 520, 420; ls = np.linspace(0, tot, nv); pr, pz = np.interp(ls, L, fino[:, 0]), np.interp(ls, L, fino[:, 1]); a = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    tr, tz = np.gradient(pr, ls), np.gradient(pz, ls); nn = np.hypot(tr, tz); nr, nz = -tz / nn, tr / nn
    if nr[nv // 2] < 0: nr, nz = -nr, -nz
    A_, I = np.meshgrid(a, np.arange(nv), indexing='ij'); R_, Z, NR, NZ, LL = pr[I], pz[I], nr[I], nz[I], ls[I]
    borde = np.interp(.77, np.maximum.accumulate(fino[:, 1][:700]), L[:700]); h = np.zeros(A_.shape); dueno = np.zeros(A_.shape, int); n = 0; tono = []
    l0 = borde + .015; j = 0
    while l0 < tot + .02:
        rr = max(np.interp(l0, L, fino[:, 0]), .0); paso = .292 if j else .262; k = max(1, round(2 * math.pi * rr / paso)); fase = r.uniform(0, .15)
        for i in range(k):
            aa = (i + .5 * (j % 2) + fase) / k * 2 * math.pi + r.normal(0, .035); lc = l0 + r.normal(0, .02); rad = .192 * (1 + r.normal(0, .05)); rc = np.interp(lc, L, fino[:, 0])
            da = (A_ - aa + math.pi) % (2 * math.pi) - math.pi; dl = LL - lc
            # los del borde se alargan hacia adentro del hueco
            est = np.where(dl < 0, .50, .82) if j == 0 else .93
            dx = 2 * np.sqrt(np.maximum(R_ * rc, 1e-6)) * np.sin(da / 2); d2 = dx ** 2 + (dl * est) ** 2
            q = np.sqrt(np.clip(rad ** 2 - d2, 0, None)); m = q > h; h[m] = q[m]; dueno[m] = n; n += 1; tono.append(r.normal(0, .10))
        l0 += .228; j += 1
    h = np.sqrt(h ** 2 + .034 ** 2)          # surco redondeado, no un corte
    hueco = suave(borde - .12, borde - .42, LL); h = h * (1 - hueco) + (.052 + .010 * np.sin(A_ * 17 + 2)) * hueco
    v = np.stack([(R_ + NR * (h - .10)) * np.cos(A_), (R_ + NR * (h - .10)) * np.sin(A_), Z + NZ * (h - .10)], 2)
    v[:, 0] = v[:, 0].mean(0); v[:, -1] = v[:, -1].mean(0)
    # leve deformación para que ninguna sea perfecta
    w = v.reshape(-1, 3); w = w * (1 + .035 * ruido(w, 1.1, sem * 3.1)[:, None]) * np.array([1.03, .97, 1])
    alto = np.clip((h - .05) / .12, 0, 1)[..., None]; col = mez(lin('#8E0A1E'), lin('#C8152D'), alto ** .6); col = col * (1 + np.array(tono)[dueno])[..., None]
    col = mez(col, lin('#D51C30'), hueco[..., None]); col = mez(col, lin('#EE4A5E'), (np.exp(-((LL - borde) / .10) ** 2) * .22)[..., None])
    c = rejilla(nu, nv, True)
    me = malla('Frambuesa', w * escala, c, material, np.clip(col.reshape(-1, 3), 0, 1)); b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); return me

def perfil_f(t): return np.sin(np.clip(t, 0, 1) ** .62 * math.pi) ** .72 * (1 - .28 * t) * .70
def frutilla(mats, media=True, escala=.3, sem=0):
    # cuerpo: eje Z (hojas arriba en +Z, punta en -Z). media: corte plano mirando a -Y
    o = bpy.data.objects.new('Frutilla', None); bpy.context.scene.collection.objects.link(o); L = 1.85; z_ = lambda t: .85 - t * L; rojo, osc = lin('#D30F1B'), lin('#9E0712')
    nu, nv = 200, 130; a = np.linspace(0, math.pi if media else 2 * math.pi, nu, endpoint=media); t = np.linspace(.002, .998, nv); A, T = np.meshgrid(a, t, indexing='ij'); R_ = perfil_f(T) * 1.25
    R_ = R_ * (1 + .03 * np.sin(A * 3 + 1) * np.sin(T * 5)); v = np.stack([R_ * np.cos(A), R_ * np.sin(A) * (.9 if media else 1), z_(T)], 2).reshape(-1, 3)
    pal = mez(rojo, lin('#E9A38A'), (suave(.14, .0, T.reshape(-1)) * .7)[:, None]); pal = mez(pal, osc, (suave(.6, 1, T.reshape(-1)) * .4)[:, None])
    objeto('Piel', malla('Piel', v * escala, rejilla(nu, nv, not media), mats['piel'], pal), o)
    # semillas
    b = ico(2); bv = np.array([p.co[:] for p in b.verts]); bf = np.array([[p.index for p in f.verts] for f in b.faces]); b.free(); V, F = [], []; n = 0; k = 0
    for i, tt in enumerate(np.linspace(.07, .95, 15)):
        m = max(3, int(perfil_f(tt) * 1.25 * 2 * math.pi / .27))
        for j in range(m):
            aa = (j + .5 * (i % 2)) / m * 2 * math.pi
            if media and not (.05 < aa < math.pi - .05): continue
            rr = perfil_f(tt) * 1.25; p = bv * np.array([.022, .03, .05]); ca, sa = math.cos(aa - math.pi / 2), math.sin(aa - math.pi / 2); p = np.stack([p[:, 0] * ca - p[:, 1] * sa, p[:, 0] * sa + p[:, 1] * ca, p[:, 2]], 1)
            V.append(p + np.array([rr * math.cos(aa), rr * math.sin(aa) * (.9 if media else 1), z_(tt)])); F.append(bf + n); n += len(bv)
    objeto('Semillas', malla('Semillas', np.concatenate(V) * escala, np.concatenate(F), mats['semilla']), o)
    if media:
        nu, nv = 420, 420; s, T = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(.004, .996, nv), indexing='ij'); R_ = perfil_f(T) * 1.25; x = s * R_; z = z_(T); e = np.abs(s)
        # pulpa: borde rojo, rayos claros desde el corazón y corazón pálido con una grieta
        cz = .10; ang = np.arctan2(x, z - cz); dist = np.hypot(x, (z - cz) * .62) ; P = np.stack([x.ravel(), np.zeros(x.size), z.ravel()], 1); rn = ruido(P, 4.).reshape(x.shape); rf = ruido(np.stack([np.cos(ang).ravel() * 1.6, np.sin(ang).ravel() * 1.6, dist.ravel() * .5], 1), 4.5, 7).reshape(x.shape); rayo = (.5 + .5 * np.sin(ang * 26 + 5 * rf)) ** 2 * np.clip(.55 + 1.3 * rf, 0, 1)
        c = mez(lin('#F0583F'), lin('#D81E1E'), suave(.35, .9, e + .25 * rn)[..., None]); c = mez(c, lin('#FFC3A6'), (rayo * suave(.12, .3, dist) * suave(.95, .5, e) * .62)[..., None])
        cor = suave(.26, .06, np.abs(x) * 1.25 + np.abs(z - cz) * .30 + .05 * rn); c = mez(c, lin('#FFE0CC'), (cor * .8)[..., None])
        gr = suave(.055, .015, np.abs(x + .03 * np.sin(z * 6))) * suave(.5, .25, np.abs(z - .02)); c = mez(c, lin('#B3201F'), (gr * .8)[..., None]); c = mez(c, lin('#C20D18'), suave(.93, .985, e)[..., None])
        y = -.05 * np.sqrt(np.clip(1 - e ** 6, 0, 1)) + gr * .05 - .012 * rayo * suave(.2, .5, dist) * suave(1, .8, e) + rn * .012
        objeto('Pulpa', malla('Pulpa', np.stack([x, y, z], 2).reshape(-1, 3) * escala, rejilla(nu, nv), mats['pulpa'], np.clip(c.reshape(-1, 3), 0, 1)), o)
    # hojitas
    r = np.random.default_rng(sem + 2); V, F, C = [], [], []; n = 0; nl = 7
    for i in range(nl):
        a0 = i / nl * 2 * math.pi + r.normal(0, .12); largo = r.uniform(.85, 1.2); nu, nv = 9, 22; s, t = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv), indexing='ij')
        an = .27 * np.sin(np.clip(t * .93 + .07, 0, 1) ** .75 * math.pi) ** .8; sube = r.uniform(.25, .8); rad = .05 + t * largo * .85; z = .80 + sube * np.sin(t * 2.0) * largo * .75 - t ** 2 * .12 + .07 * s ** 2 + .02 * np.sin(t * 12) * s
        x = rad; y = s * an; V.append(np.stack([x * math.cos(a0) - y * math.sin(a0), x * math.sin(a0) + y * math.cos(a0), z], 2).reshape(-1, 3)); F.append(rejilla(nu, nv, False, n)); n += nu * nv
        C.append(mez(lin('#2F5F1B'), lin('#7F9E48'), (np.exp(-(s * 5) ** 2) * .6 + .25 * t).reshape(-1)[:, None]))
    h = objeto('Hojas', malla('Hojas', np.concatenate(V) * escala, np.concatenate(F), mats['hoja'], np.concatenate(C)), o); g = h.modifiers.new('g', 'SOLIDIFY'); g.thickness = .012 * escala * 3
    return o

def almendra(material, escala=.13, pelada=True, sem=0):
    b = ico(5); A, B = (lin('#F0D29A'), lin('#D9AC66')) if pelada else (lin('#C68745'), lin('#8E5424'))
    for v in b.verts:
        p = v.co.copy(); t = p.x; an = (.60 - .14 * t) * (1 - .25 * max(0, t) ** 3); g = .34
        v.co = Vector((p.x * 1.08, p.y * an, p.z * g)) * (1 + .012 * noise.noise(p * 3 + Vector((sem, 0, 0)))); ang = math.atan2(p.z * 1.0, p.y); v.co *= 1 + (.004 if pelada else .012) * math.sin(ang * 22 + 2 * noise.noise(p * 2)) * (1 - abs(t))
    def col(p): q = noise.noise(Vector((p.x * .8, p.y * 9, p.z * 9)) + Vector((sem, 1, 2))); return np.clip(mez(A, B, .45 + .8 * q), 0, 1)
    me = de_bm('Almendra', b, material, col); me.transform(Matrix.Scale(escala, 4)); return me

def pistacho(material, escala=.1, sem=0):
    b = ico(5); V, A, P = lin('#98962E'), lin('#CBB348'), lin('#5E2230')
    for v in b.verts:
        p = v.co.copy(); v.co = Vector((p.x * 1.05, p.y * (.56 - .08 * p.x), p.z * .50)); v.co *= 1 + .035 * noise.noise(p * 2.3 + Vector((sem, 3, 1))) + .012 * noise.noise(p * 8); v.co.z -= .06 * math.exp(-(p.y * 7) ** 2) * (1 if p.z > 0 else 0)
    def col(p): q = noise.noise(Vector((p.x * 1.3 + sem, p.y * 5, p.z * 5))); m = max(0., min(1., 2.6 * (noise.noise(Vector((p.x * 1.1 + sem, p.y * 2.2, p.z * 2.2))) + .5 * noise.noise(Vector((p.x * 3, p.y * 14 + sem, p.z * 14))) + .02))); return np.clip(mez(mez(V, A, .5 + q), P, m * .85), 0, 1)
    me = de_bm('Pistacho', b, material, col); me.transform(Matrix.Scale(escala, 4)); return me

def migaja(material, escala=.04, sem=0):
    b = ico(3); r = np.random.default_rng(sem); pl = [(Vector(r.normal(size=3)).normalized(), r.uniform(.5, .75)) for _ in range(8)]
    for v in b.verts:
        p = v.co.normalized(); k = min([1.] + [d / p.dot(n) for n, d in pl if p.dot(n) > .05]); v.co = Vector((p.x, p.y * .8, p.z * .65)) * k
    A, B = lin('#C6BE4A'), lin('#8A8C30')
    me = de_bm('Migaja', b, material, lambda p: np.clip(mez(A, B, .5 + noise.noise(p * 2.5 + Vector((sem, 0, 0)))), 0, 1), 28); me.transform(Matrix.Scale(escala, 4)); return me
