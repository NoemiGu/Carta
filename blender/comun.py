# Piezas comunes: imágenes con numpy, escena, luces y materiales. Mundo: 1 unidad = 100 px de la foto; cámara desde +Z.
import bpy, numpy as np, math, os
U = 100.
def leer(ruta):
    i = bpy.data.images.load(ruta); i.colorspace_settings.name = 'Non-Color'; i.alpha_mode = 'CHANNEL_PACKED'
    a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a)
    a = a.reshape(i.size[1], i.size[0], 4)[::-1].astype(float); bpy.data.images.remove(i); return a
def guardar_png(ruta, a):
    a = np.clip(a, 0, 1); a = a if a.ndim == 3 else np.repeat(a[..., None], 3, 2)
    h, w = a.shape[:2]; o = np.ones((h, w, 4), np.float32); o[..., :a.shape[2]] = a
    i = bpy.data.images.new('s', w, h); i.colorspace_settings.name = 'Non-Color'
    i.pixels.foreach_set(o[::-1].ravel()); i.filepath_raw = ruta; i.file_format = 'PNG'; i.save(); bpy.data.images.remove(i)
def blur(a, s):
    p = int(s * 3) + 2; b = np.pad(a, p, mode='edge'); h, w = b.shape
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.rfftfreq(w)[None]
    g = np.exp(-2 * (math.pi * s) ** 2 * (fx ** 2 + fy ** 2))
    return np.fft.irfft2(np.fft.rfft2(b) * g, b.shape)[p:-p, p:-p]
def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def muestra(a, x, y):
    h, w = a.shape[:2]; x = np.clip(x, 0, w - 1.001); y = np.clip(y, 0, h - 1.001)
    i, j = x.astype(int), y.astype(int); f, g = x - i, y - j
    if a.ndim == 3: f, g = f[..., None], g[..., None]
    return (a[j, i] * (1 - f) + a[j, i + 1] * f) * (1 - g) + (a[j + 1, i] * (1 - f) + a[j + 1, i + 1] * f) * g
def ampliar(a, k):
    h, w = a.shape[:2]; x, y = np.meshgrid((np.arange(w * k) + .5) / k - .5, (np.arange(h * k) + .5) / k - .5)
    r = muestra(a, x, y); return np.stack([blur(r[..., c], .7 * k / 2) for c in range(r.shape[2])], 2)
def distancia(m):
    # distancia al borde (px) por propagación de semillas
    h, w = m.shape; X, Y = np.meshgrid(np.arange(w), np.arange(h)); p = 2
    M = np.pad(m, p); H, W = M.shape; X, Y = np.meshgrid(np.arange(W), np.arange(H))
    sx = np.where(M, -10000, X); sy = np.where(M, -10000, Y); D = np.hypot(X - sx, Y - sy); s = 512
    for s in (256, 128, 64, 32, 16, 8, 4, 2, 1, 1):
        for dy in (-s, 0, s):
            for dx in (-s, 0, s):
                if not (dx or dy): continue
                a = np.roll(sx, (dy, dx), (0, 1)); b = np.roll(sy, (dy, dx), (0, 1)); n = np.hypot(X - a, Y - b); c = n < D
                D = np.where(c, n, D); sx = np.where(c, a, sx); sy = np.where(c, b, sy)
    return D[p:-p, p:-p]

def escena(w, h, muestras, orto=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = d.type == 'OPTIX'
        s.cycles.device = 'GPU'
    except Exception as e: print('sin GPU', e)
    s.cycles.samples = muestras; s.cycles.use_denoising = True; s.cycles.max_bounces = 8
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.film_transparent = True
    s.view_settings.view_transform = 'Raw'
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'
    c = bpy.data.objects.new('Camara', bpy.data.cameras.new('Camara')); s.collection.objects.link(c); s.camera = c
    c.data.type = 'ORTHO'; c.data.ortho_scale = orto or max(w, h) / 2 / U; c.location = (0, 0, 20); c.data.clip_end = 60
    return s
def luces(s):
    # Estudio de la foto: ventana suave arriba a la izquierda, relleno a la derecha y cielo claro.
    w = bpy.data.worlds.new('Estudio'); s.world = w
    try: w.use_nodes = True
    except Exception: pass
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = .30
    from mathutils import Vector
    for n, pos, tam, pot in (('Ventana', (-4.5, 7.5, 6.5), 3.4, 560), ('Relleno', (7, 1, 6), 5, 40), ('Canto', (3.5, 7, -2), 3, 90)):
        l = bpy.data.lights.new(n, 'AREA'); l.size = tam; l.energy = pot
        o = bpy.data.objects.new(n, l); s.collection.objects.link(o); o.location = pos
        o.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
def material(nombre, color, sss=0., rug=.5, esp=.5):
    m = bpy.data.materials.new(nombre)
    try: m.use_nodes = True
    except Exception: pass
    poner(m, color=color, sss=sss, rug=rug, esp=esp); return m
def poner(m, color=None, sss=None, rug=None, esp=None):
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs
    if color is not None: b['Base Color'].default_value = (*color, 1)
    if sss is not None: b['Subsurface Weight'].default_value = 1. if sss else 0.; b['Subsurface Scale'].default_value = sss; b['Subsurface Radius'].default_value = (1, 1, 1)
    if rug is not None: b['Roughness'].default_value = rug
    if esp is not None: b['Specular IOR Level'].default_value = esp
def relieve(nombre, z, K):
    # malla desde un mapa de altura en px (nan = vacío)
    h, w = z.shape; ok = ~np.isnan(z); X, Y = np.meshgrid((np.arange(w) + .5 - w / 2) / K / U, -(np.arange(h) + .5 - h / 2) / K / U)
    ind = np.full((h, w), -1); ind[ok] = np.arange(ok.sum())
    v = np.stack([X[ok], Y[ok], z[ok] / U], 1).astype(np.float32)
    q = ok[:-1, :-1] & ok[1:, :-1] & ok[1:, 1:] & ok[:-1, 1:]
    c = np.stack([ind[:-1, :-1][q], ind[1:, :-1][q], ind[1:, 1:][q], ind[:-1, 1:][q]], 1).astype(np.int32)
    me = bpy.data.meshes.new(nombre); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    me.loops.add(c.size); me.loops.foreach_set('vertex_index', c.ravel())
    me.polygons.add(len(c)); me.polygons.foreach_set('loop_start', np.arange(0, c.size, 4, dtype=np.int32))
    me.update(calc_edges=True); me.shade_smooth()
    o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o); return o
def render(s, ruta):
    s.render.filepath = ruta; bpy.ops.render.render(write_still=True)
