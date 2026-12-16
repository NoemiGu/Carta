# Portada: la copa vacía recibe el helado, después las frutas y al final la salsa.
# Uso: blender -b --factory-startup -P blender/copa.py -- cuadros 0-171 128      (desde-hasta[/salto], muestras, escala %)
#                                                      -- fondo | decorado | guardar
import sys, os; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from ingredientes import *
arg = sys.argv[sys.argv.index('--') + 1:]; MODO = arg[0]
SAL = os.path.join(AQUI, 'salida/copa'); os.makedirs(SAL, exist_ok=True)
N = 172; PPR = 320                                   # cuadros; px por radio de copa
MX, ZB, ZT = 6.2, -.75, 5.65                         # encuadre completo: ±6.2 de ancho, de ZB a ZT de alto (en radios, sobre el plano de la copa)
REG = (-1.45, 1.45, -.45, 3.65)                      # zona animada: x0, x1, z0, z1

s = escena(round(2 * MX * PPR), round((ZT - ZB) * PPR), 64); s.render.film_transparent = False
s.view_settings.view_transform = 'Khronos PBR Neutral'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'
s.render.fps = 30; s.frame_start, s.frame_end = 0, N - 1; s.cycles.max_bounces = 16; s.cycles.transmission_bounces = 14; s.cycles.transparent_max_bounces = 16; s.cycles.glossy_bounces = 6; s.cycles.diffuse_bounces = 4
s.cycles.caustics_reflective = s.cycles.caustics_refractive = False; s.cycles.sample_clamp_indirect = 6; s.cycles.seed = 3; s.render.use_persistent_data = True
s.render.use_motion_blur = False   # nítido aunque se detenga a media caída

# ─── Cámara: teleobjetivo, apenas desde arriba ───
EL = math.radians(13); DIS = 11.; centro = Vector((0, 0, (ZB + ZT) / 2))
cam = s.camera; cam.data.type = 'PERSP'; cam.data.sensor_fit = 'HORIZONTAL'; foco = Vector((0, 0, 1.45)); d = Vector((0, -math.cos(EL), math.sin(EL)))
cam.location = foco + d * DIS; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = cam.data.sensor_width * DIS / (2 * MX); cam.data.clip_end = 100
cam.data.shift_y = (centro.z - foco.z) / (2 * MX)
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = DIS - .45; cam.data.dof.aperture_fstop = .0; cam.data.dof.aperture_fstop = max(.1, cam.data.lens / 1000 / (2 * .085))

# ─── Estudio turquesa: ciclorama, ventanas de luz ───
w = bpy.data.worlds.new('Estudio'); s.world = w; nodos(w); bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.24, .36, .345, 1); bg.inputs[1].default_value = .55
def luz(n, pos, mira, tx, ty, pot, col=(1, 1, 1), ver=True):
    l = bpy.data.lights.new(n, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = tx, ty; l.energy = pot; l.color = col; o = bpy.data.objects.new(n, l); s.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector(mira) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
luz('Ventana', (-4.2, -4.2, 5.6), (0, 0, 1.5), 2.6, 3.4, 520, (1, .97, .92)); luz('Lateral', (4.8, -2.2, 3.2), (0, 0, 1.4), 1.2, 4., 190, (1, .98, .95))
luz('Canto izq', (-3.4, 3.6, 3.4), (0, 0, 1.5), 1., 3.6, 70); luz('Canto der', (3.4, 3.4, 4.2), (0, 0, 1.6), 1., 3.6, 75); luz('Frente', (0, -8, 2.6), (0, 0, 1.3), 5, 2.4, 150)
luz('Tira izq', (-3.2, -5, .9), (0, 0, 1.1), .22, 2.2, 45); luz('Tira der', (2.6, -5.4, 1.1), (0, 0, 1.1), .16, 2.2, 32)
luz('Halo', (1.2, 1.2, 6.5), (.6, 7.5, 2.6), 3., 3., 290, (.75, 1, .97))
t = np.linspace(0, 1, 60); py = np.concatenate([np.linspace(-9, 3.5, 30), 3.5 + 4.5 * np.sin(t[1:] * math.pi / 2), np.full(20, 8.)]); pz = np.concatenate([np.zeros(30), 4.5 * (1 - np.cos(t[1:] * math.pi / 2)), np.linspace(4.7, 22, 20)])
v = np.array([[x, y, z] for x in np.linspace(-26, 26, 14) for y, z in zip(py, pz)]); teal = mat('Turquesa', tuple(lin('#3A716C')), rug=.27, esp=.45, grano=(9, .06))
o_est = objeto('Estudio', malla('Estudio', v, rejilla(14, len(py))[:, ::-1], teal))
# la mesa brilla y la pared es mate; las luces de canto son solo para la copa y la de relleno solo para el fondo
br = suave(3.2, 1.2, v[:, 1]) * .45; a = o_est.data.attributes.new('Brillo', 'FLOAT', 'POINT'); a.data.foreach_set('value', br.astype(np.float32))
n_ = teal.node_tree.nodes.new('ShaderNodeAttribute'); n_.attribute_name = 'Brillo'; teal.node_tree.links.new(n_.outputs['Fac'], next(n for n in teal.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Specular IOR Level'])
rel = [luz('Relleno izq', (-5, -1, 8), (-6, 7, 2), 5, 5, 300, (.8, 1, .98)), luz('Relleno der', (5, -1, 8), (6, 7, 2), 5, 5, 240, (.8, 1, .98))]
def enlaza(luces, modo):
    c = bpy.data.collections.new('Enlace ' + modo); c.objects.link(o_est)
    c.collection_objects[0].light_linking.link_state = modo
    for l in luces: l.light_linking.receiver_collection = c
enlaza(rel, 'INCLUDE'); enlaza([o for o in bpy.data.objects if o.name.startswith(('Canto', 'Tira', 'Frente'))], 'EXCLUDE')

# ─── Materiales ───
hel = lambda n, e=.02: mat(n, attr=True, sss=.35, esc=e, rad=(1, .7, .45), rug=.52, esp=.35, grano=(60, .25))
M_piS, M_cho, M_vai = hel('Pistacho'), hel('Chocolate', .010), hel('Vainilla', .03)
M_sal = mat('Caramelo', attr=True, sss=.55, esc=.05, rad=(1, .42, .10), rug=.10, esp=.6, capa=1., crug=.02)
M_fra = mat('Frambuesa', attr=True, sss=.45, esc=.022, rad=(1, .14, .12), rug=.30, esp=.6, capa=.45, crug=.16, grano=(70, .14))
fp = next(n for n in M_fra.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); fp.inputs['Sheen Weight'].default_value = .08; fp.inputs['Sheen Roughness'].default_value = .4; fp.inputs['Sheen Tint'].default_value = (1, .6, .65, 1)   # pelusa de la piel
M_f = dict(piel=mat('Piel', attr=True, sss=.35, esc=.03, rad=(1, .2, .1), rug=.22, esp=.55, capa=.6, crug=.08), pulpa=mat('Pulpa', attr=True, sss=.5, esc=.035, rad=(1, .4, .3), rug=.2, esp=.5, capa=.5, crug=.1, grano=(40, .2)),
           semilla=mat('Semilla', tuple(lin('#E3B54A')), rug=.35, esp=.5), hoja=mat('Hoja', attr=True, sss=.2, esc=.02, rad=(.5, 1, .2), rug=.6, esp=.3))
M_nuez = mat('Fruto seco', attr=True, sss=.2, esc=.02, rad=(1, .7, .4), rug=.42, esp=.4, grano=(30, .25)); M_vid = vidrio()

# ─── Decorado suelto (desenfocado en la web) ───
if MODO == 'decorado':
    for o in list(bpy.data.objects):
        if o.name == 'Estudio': o.hide_render = True
    s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; s.render.use_motion_blur = False; cam.data.dof.use_dof = False; cam.data.shift_y = 0; cam.data.lens = cam.data.sensor_width * DIS / .9
    s.render.resolution_x = s.render.resolution_y = 420; s.cycles.samples = 128
    cosas = dict(almendra=lambda: objeto('x', almendra(M_nuez, .30, False)), almendra2=lambda: objeto('x', almendra(M_nuez, .30, True, 4)), pistacho=lambda: objeto('x', pistacho(M_nuez, .30, 2)), frambuesa=lambda: objeto('x', frambuesa(M_fra, 5, .30)), frutilla=lambda: frutilla(M_f, False, .28, 3))
    giros = dict(almendra=(.6, .5, .3), almendra2=(-.5, -.6, .2), pistacho=(.5, .4, -.2), frambuesa=(.9, .3, .4), frutilla=(.35, .45, .6))
    for n, f in cosas.items():
        o = f(); o.location = foco; o.rotation_euler = giros[n]; s.render.filepath = os.path.join(SAL, f'deco-{n}.png'); bpy.ops.render.render(write_still=True)
        for h in list(o.children): bpy.data.objects.remove(h)
        bpy.data.objects.remove(o)
    sys.exit()

# ─── Piezas fijas ───
copa(M_vid)
def suelta(me, pos, rot): o = objeto(me.name, me); o.location = pos; o.rotation_euler = rot; return o
if True:
    suelta(frambuesa(M_fra, 9, .185), (1.10, -.30, .168), (1.42, .10, -.80)); suelta(pistacho(M_nuez, .15, 7), (.90, -.62, .072), (.1, .06, .12))
if MODO == 'fondo':
    s.render.use_motion_blur = False; s.cycles.samples = 400; s.render.resolution_percentage = 34; s.render.filepath = os.path.join(SAL, 'fondo.png'); bpy.ops.render.render(write_still=True); sys.exit()

# ─── Helado ───
mo = Molde()
B_cho = Bola(mo, (-.40, -.20, 1.60), .43, -26); B_vai = Bola(mo, (.47, -.18, 1.55), .405, 24, True); B_pis = Bola(mo, (-.01, .04, 2.135), .50, 9)
M_cre = hel('Crema', .04); bc = next(n for n in M_cre.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); bc.inputs['Emission Color'].default_value = (1, .62, .36, 1); bc.inputs['Emission Strength'].default_value = .17   # luz cálida que rebota dentro del vidrio
o_base = base('#FFE3BC', M_cre); o_cho = B_cho.crear('Bola chocolate', '#83452F', M_cho); o_vai = B_vai.crear('Bola vainilla', '#FDE6B0', M_vai); o_pis = B_pis.crear('Bola pistacho', '#BCBC78', M_piS)

# ─── Movimiento: cada cosa cae, rebota y se asienta ───
def clave(o, f, loc=None, rot=None, esc=None):
    if loc is not None: o.location = loc; o.keyframe_insert('location', frame=f)
    if rot is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = rot; o.keyframe_insert('rotation_quaternion', frame=f)
    if esc is not None: o.scale = esc; o.keyframe_insert('scale', frame=f)
ALTO = 3.25
def cae_bola(o, f0, dura, abajo, golpes=()):
    # abajo: distancia del centro a la base (el aplastamiento se hace apoyado en la base)
    fin = np.array(o.location); imp = f0 + dura
    for f in range(N):
        if f < f0: z, e = ALTO, 1.
        elif f < imp: k = (f - f0) / dura; z, e = ALTO * (1 - k ** 2), 1 + .05 * k
        else:
            t_ = (f - imp) / 1.4; e = 1 - .13 * math.exp(-t_ / 3.2) * math.cos(t_ * .95); z = 0
            for g in golpes:
                if f >= g: e -= .045 * math.exp(-(f - g) / 4.2) * math.cos((f - g) * .7)
        clave(o, f, fin + np.array([0, 0, z - abajo * (1 - e)]), esc=(1 + (1 - e) * .45, 1 + (1 - e) * .45, e))
    return imp
CB = 14; F = dict(base=2, cho=19, vai=32, pis=46)
IMP = {k: v + CB for k, v in F.items()}
# la primera bola (vainilla) cae al fondo, se aplasta y se vuelve la crema que llena la copa
o_pri = Bola(mo, (0, 0, 4), .46, -8, True).crear('Primera', '#FFE3BC', M_cre)
for f in range(N):
    t_ = f - IMP['base']; k = min(max((f - F['base']) / CB, 0), 1); e = 1 - .74 * suave(0, 10, np.float64(t_)); z = 1.13 + ALTO * (1 - k ** 2) - .30 * (1 - e) - .0 * suave(0, 10, np.float64(t_))
    clave(o_pri, f, (0, 0, z), esc=(1 - (1 - e) * .42, 1 - (1 - e) * .42, e))
    v_ = 0 if t_ < 0 else 1 - math.exp(-t_ / 4.2) * math.cos(t_ * .30); kb = o_base.data.shape_keys.key_blocks['llena']; kb.value = max(0, min(1, v_)); kb.keyframe_insert('value', frame=f)
    o_base.hide_render = t_ < 0; o_base.keyframe_insert('hide_render', frame=f); o_pri.hide_render = t_ > 8; o_pri.keyframe_insert('hide_render', frame=f)
cae_bola(o_cho, F['cho'], CB, .42, [IMP['vai'] + 1, IMP['pis']]); cae_bola(o_vai, F['vai'], CB, .40, [IMP['pis']]); cae_bola(o_pis, F['pis'], CB, .50)

def cae(o, f0, dura, rot, giro, rebote=.10, desvio=(0, 0)):
    # fruta: cae girando, da un saltito y queda con la rotación final
    from mathutils import Quaternion, Euler
    fin = np.array(o.location); q = Euler(rot).to_quaternion(); eje = Vector((giro[0], giro[1], giro[2])).normalized(); imp = f0 + dura; r2 = 9
    for f in range(N):
        if f < f0: z, a, x = ALTO, giro[3], 1
        elif f < imp: k = (f - f0) / dura; z, a, x = ALTO * (1 - k ** 2) , giro[3] * (1 - k) + .28, 1 - k * .8
        elif f < imp + r2: k = (f - imp) / r2; z, a, x = rebote * 4 * k * (1 - k), .28 * (1 - k) ** 1.5, .2 * (1 - k)
        elif f < imp + r2 + 5: k = (f - imp - r2) / 5; z, a, x = rebote * .16 * 4 * k * (1 - k), 0, 0
        else: z = a = x = 0
        clave(o, f, fin + np.array([desvio[0] * x, desvio[1] * x, z]), Quaternion(eje, a) @ q)

# ─── Frutas ───
o = frutilla(M_f, True, .35, 1); o.location = (-.73, -.27, 2.13); cae(o, 70, 14, (.12, -.50, .12), (.4, 1, .2, 2.6), .12, (-.25, 0))
for p, r, sem, e, f0, g, dv in (((.64, -.22, 2.12), (.80, .12, .45), 2, .20, 78, (1, .3, .5, 3.1), (.2, 0)), ((.10, -.83, 1.50), (1.0, .05, .30), 4, .225, 85, (1, -.4, .2, 2.8), (-.1, 0))):
    o = objeto('Frambuesa', frambuesa(M_fra, sem, e)); o.location = p; cae(o, f0, 13, r, g, .10, dv)
secos = [(almendra, .145, (-.22, -.90, 1.475), (.9, -.28, .15), 91, 1), (almendra, .12, (-.50, -.78, 1.44), (.7, .4, .6), 95, 3), (pistacho, .105, (.37, -.86, 1.46), (.5, .3, -.6), 93, 2), (pistacho, .09, (.52, -.78, 1.46), (.8, -.5, .4), 97, 5), (almendra, .12, (-.86, -.30, 1.55), (.6, 1.0, .5), 89, 6), (pistacho, .085, (-.33, -.60, 2.06), (.4, .2, .5), 99, 8)]
for fn, e, p, r, f0, sem in secos:
    o = objeto('Seco', fn(M_nuez, e, sem=sem)); o.location = p; cae(o, f0, 12, r, (1, .5, .3 + sem * .1, 4 + sem % 3), .09, (.1 * (-1) ** sem, 0))

# ─── Salsa ───
mapas = leer(os.path.join(RAIZ := os.path.dirname(AQUI), 'public/img/helado3d/salsas.webp'))
S_pis = Salsa(B_pis, 2, mapas, 27, gota=(262, 12, 34, 1.15)); S_cho = Salsa(B_cho, 1, mapas, 22, gota=(262, 22, 46, 1.2)); S_vai = Salsa(B_vai, 0, mapas, 22, gota=(262, 20, 44, 1.1))
FS = 117; PUNTA = S_pis.b.a_mundo(np.array([262.]), np.array([8.]), np.array([60.]))[0]
# migas de pistacho: caen con la salsa y quedan pegadas a ella
rng = np.random.default_rng(12); MIG = []
for i in range(26):
    b_, n = (S_pis, 1) if i < 17 else (S_cho if i < 21 else S_vai, 2); hf = b_.grosor(1., 0, 0); ys, xs = np.nonzero((hf > .55) & (b_.y < 110) & (b_.y > 4)); k = rng.integers(len(ys)); q = (ys[k], xs[k])
    p = b_.b.a_mundo(b_.x[q], b_.y[q], b_.zs[q] + hf[q] * b_.gr); e = rng.uniform(.018, .048); o = objeto('Miga', migaja(M_nuez, e, i)); o.location = p + np.array([0, -e * .35, e * .25]); cae(o, int(138 + rng.random() * 14), 11, tuple(rng.uniform(-1, 1, 3)), (*rng.uniform(-1, 1, 3), 5), .03, (rng.uniform(-.1, .1), 0))

for a in bpy.data.actions:
    try: curvas = a.fcurves
    except AttributeError: curvas = [c for l in a.layers for st in l.strips for cb in st.channelbags for c in cb.fcurves]
    for c in curvas:
        for k in c.keyframe_points: k.interpolation = 'LINEAR'

def poner_salsa(f):
    for o in [o for o in bpy.data.objects if o.name.startswith('Liq')]: m = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
    if f < FS: return
    t_ = f - FS; LL = 8; z0 = PUNTA[2]
    if t_ < LL: k = (t_ + 1) / LL; me = chorro(PUNTA[0], PUNTA[1], z0 + 2.2 * (1 - k ** 1.6), 6.5, .034, .040, f, M_sal)
    else: me = chorro(PUNTA[0], PUNTA[1], z0 - .035, 6.5, .027 + .004 * math.sin(f * .7), .040, f, M_sal, .075)
    objeto('Liq chorro', me)
    for n, S, ini, dur in (('pis', S_pis, LL - 1, 34), ('vai', S_vai, LL + 18, 28), ('cho', S_cho, LL + 15, 29)):
        k = (t_ - ini) / dur
        if k <= 0: continue
        k = min(1, k); p = 1 - (1 - k) ** 1.7; me = S.malla(p, f * .55, 1 - suave(.7, 1, k), M_sal)
        if me: objeto('Liq ' + n, me)

if MODO == 'guardar':
    s.frame_set(N - 1); poner_salsa(N - 1); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'copa.blend'), compress=True); sys.exit()
r = arg[1]; salto = 1
if '/' in r: r, salto = r.split('/'); salto = int(salto)
a, b = (list(map(int, r.split('-'))) * 2)[:2] if '-' in r else (int(r), int(r)); s.cycles.samples = int(arg[2]); s.render.resolution_percentage = int(arg[3]) if len(arg) > 3 else 100
s.render.use_border = s.render.use_crop_to_border = True; s.render.border_min_x, s.render.border_max_x = (REG[0] + MX) / (2 * MX), (REG[1] + MX) / (2 * MX)
s.render.border_min_y, s.render.border_max_y = (REG[2] - ZB) / (ZT - ZB), (REG[3] - ZB) / (ZT - ZB)
import time
for f in range(a, b + 1, salto):
    if os.path.exists(os.path.join(SAL, f'c{f:03d}.png')) and a != b: continue   # para poder seguir donde quedó
    t0 = time.time(); s.frame_set(f); poner_salsa(f); s.render.filepath = os.path.join(SAL, f'c{f:03d}.png'); bpy.ops.render.render(write_still=True); print('cuadro', f, round(time.time() - t0, 1), 's', flush=True)
