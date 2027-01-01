# Makes the building light enough for the website: its shape, its light baked in, its plants, what shines on it.
#   WEB=1 blender -b --factory-startup --python-exit-code 1 -P web.py -- <out folder> <jobs> [quality 0..1]
# jobs: shape (geometry and numbers; needs small, green)  atlas_a atlas_b floor ground (pictures of the light)  small (or small_a, small_b) green (light in the corners)
#       env_out env_in back (what shines in from around, and the sky with its hills behind the building)
# Every surface is grey while the light is baked, the sky shines red, the warm lamps green, the cool lines blue: one picture then holds
# three lights, and the website switches them on one after another. A fourth one is the sky's light from before: on the bare structure,
# without the roof and the walls, and on everything else without the garden and the letters. Light is written as sqrt(light / RANGE) in 8 bits.
import sys, os, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); os.environ['WEB'] = '1'
import numpy as np
import house, hall, looks, garden
from kit import *
from lines import F0, F1
from bpy_extras.bmesh_utils import bmesh_linked_uv_islands
ARGS = sys.argv[sys.argv.index('--') + 1:]; OUT = os.path.abspath(ARGS[0]); JOBS = ARGS[1].split(','); Q = float(ARGS[2]) if len(ARGS) > 2 else 1.; os.makedirs(OUT, exist_ok=True); RANGE = (1.6, 14., 6., 1.6)
T = time.time(); say = lambda *a: print('WEB', round(time.time() - T, 1), *a, flush=True)
house.build(); hall.build(); bpy.context.view_layer.update(); sc = bpy.context.scene; C = sc.cycles; sc.render.engine = 'CYCLES'; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 4)); C.use_adaptive_sampling = False; C.max_bounces = 8; C.diffuse_bounces = 5; C.transparent_max_bounces = 16; C.sample_clamp_indirect = 4
lum = lambda c: .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
COOL = ('cool line', 'floor line', 'daylight', 'wave screen', 'product screen'); SMALL = {'walnut', 'silver', 'dark metal', 'letters', 'emblem', 'cloth', 'dark cloth', 'leather', 'brass', 'rock', 'ribbed', 'black'}; GROUND = ('drive', 'lawn', 'road paint')
PLAN = {'floor': (-26.5, -5.2, 46.5, 34.6), 'ground': (-75, -60, 130, 80)}; SIZES = {'atlas_a': (2048, 2048, 64), 'atlas_b': (2048, 2048, 80), 'floor': (2048, 1524, 72), 'ground': (1024, 630, 96)}
mat = lambda o: o.data.materials[0].name
parts = [o for o in bpy.data.objects if o.type == 'MESH']; far = [o for o in parts if o.name.startswith('Far tree')]; models = [o for o in parts if o.get('model') and o not in far]; placed = [o for o in parts if o.get('model') == 0 and o not in far]; own = [o for o in parts if mat(o) in looks.LEAF and o.get('model') is None]; rest = [o for o in parts if o not in models and o not in placed and o not in own and o not in far and mat(o) not in looks.HAZE]

BARE = [o for o in rest if o['born'] + o['dur'] <= 2.3]
# Where visitors see all this from: before the building, on the way in, in the hall, and the same from below the stone that mirrors it
WAY = [V(-38, -46.2, 1.4), V(-29, -38, 1.5), V(-21, -31, 1.55), V(-14, -24, 1.65), V(-7, -17.5, 1.75), V(-3, -12, 1.9), V(-.5, -7, 2.05), V(0, -3, 2.07)]; HALL = (V(-4.5, -.5, .8), V(4.5, 26.5, 2.5))
EYES = np.array([(*p[:2], z) for p in WAY for z in (p.z, -p.z)] + [(x, y, z) for x in (-6.5, 6.5) for y in (-.6, 27) for z in (.7, 2.6, 2 * F0 - .7, 2 * F0 - 2.6)], 'f4')


def unseen(me, off):
    """1 for the faces of a closed body that look away from all those places, for no one will ever see them;
    2 for the same on a thin sheet: it is seen from behind and has to be turned round"""
    n = len(me.polygons); edges = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('edge_index', edges)
    closed = (np.bincount(edges, minlength=len(me.edges)) == 2).all()
    N, P = np.empty(n * 3, 'f4'), np.empty(n * 3, 'f4'); me.polygons.foreach_get('normal', N); me.polygons.foreach_get('center', P); N, P = N.reshape(-1, 3), P.reshape(-1, 3); to = np.concatenate([EYES, EYES[:1] - np.array(off, 'f4')])[None] - P[:, None]
    return (np.einsum('ni,nki->nk', N, to) < -.01 * np.linalg.norm(to, axis=2)).all(1) * (1 if closed else 2)


def group(o):
    m, stage = mat(o), 'b' if o.users_collection[0].name[:2] in ('07', '08', '09') else 'a'
    if m in looks.GLOW: return 'glow'
    if m in looks.SCREENS: return 'screen'
    if m in looks.GLASS: return 'glass'
    if m in GROUND: return 'ground'
    lo, hi = bounds(o.data); return stage + ('_small' if m in SMALL or max(hi - lo) < .9 else '_atlas')


def join(name, objs, faces=None):
    """One mesh of many parts. Each corner keeps the number of its part, and how far along the part it lies"""
    bm = bmesh.new(); far = bm.verts.layers.float.new('along'); num = bm.verts.layers.float.new('part')
    for o in objs:
        me = o.data.copy(); me.transform(o.matrix_world); [me.uv_layers.remove(u) for u in list(me.uv_layers)]; a = me.attributes.new('part', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.full(len(me.vertices), ID[o.name], 'f4')); a = me.attributes.new('unseen', 'INT', 'FACE'); a.data.foreach_set('value', unseen(me, o['off']).astype('i4'))
        if o.get('sweep'): x = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', x); x = x[::3]; (me.attributes.get('along') or me.attributes.new('along', 'FLOAT', 'POINT')).data.foreach_set('value', (x - x.min()) / (x.max() - x.min()))
        for p in me.polygons: p.material_index = 0
        bm.from_mesh(me); bpy.data.meshes.remove(me)
    k = bm.faces.layers.int['unseen']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[k] == 1 or faces and not faces(f)], context='FACES'); bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if f[k] == 2])
    if name.endswith('small'):                       # long thin pieces get corners on the way, for their light
        for most, cuts in ((2.7, 3), (1.35, 1)):
            e = [e for e in bm.edges if e.calc_length() > most]
            if e: bmesh.ops.subdivide_edges(bm, edges=e, cuts=cuts, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(GREY); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(32)); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o


def value(me, name): a = np.zeros(len(me.vertices), 'f4'); me.attributes[name].data.foreach_get('value', a); return a
def loops(me): a = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', a); return a
def coords(me): a = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def normals(me): a = np.empty(len(me.loops) * 3, 'f4'); me.corner_normals.foreach_get('vector', a); return a.reshape(-1, 3)
def uv(me, name, a): u = me.uv_layers.get(name) or me.uv_layers.new(name=name); u.data.foreach_set('uv', np.asarray(a, 'f4').ravel()); return u
def part_uv(me): i = loops(me); uv(me, 'Part', np.stack([value(me, 'part')[i], value(me, 'along')[i] * 1000], 1))


def only(o):
    for q in bpy.context.view_layer.objects: q.select_set(False)
    o.hide_set(False); o.select_set(True); bpy.context.view_layer.objects.active = o


def unwrap(o, size):
    only(o); u = o.data.uv_layers.new(name='Light'); o.data.uv_layers.active = u; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); weigh(o.data); bpy.ops.uv.pack_islands(margin_method='FRACTION', margin=1.7 / size, rotate=True, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')



def weigh(me):
    """What no one comes close to gets less room in the picture"""
    bm = bmesh.from_edit_mesh(me); u = bm.loops.layers.uv.active
    for island in bmesh_linked_uv_islands(bm, u):
        X = [v.co for f in island for v in f.verts]; lo, hi = V(*(min(p[i] for p in X) for i in range(3))), V(*(max(p[i] for p in X) for i in range(3)))
        gap = lambda a, b: V(*(max(0, lo[i] - b[i], a[i] - hi[i]) for i in range(3))).length
        k = clamp(5 / max(.1, min(gap(*HALL), *(gap(p, p) for p in WAY))), .36, 1); L = [l[u] for f in island for l in f.loops]; m = sum((l.uv for l in L), L[0].uv * 0) / len(L)
        for l in L: l.uv = m + (l.uv - m) * k
    bmesh.update_edit_mesh(me)


def spread(a, on):
    """The empty places between the islands take the light next to them, so that nothing dark runs in"""
    h, w = on.shape
    if min(h, w) < 4 or on.all(): return a
    b = np.zeros((h + h % 2, w + w % 2, a.shape[2] + 1), 'f4'); b[:h, :w, :-1] = a * on[..., None]; b[:h, :w, -1] = on; b = b[::2, ::2] + b[1::2, ::2] + b[::2, 1::2] + b[1::2, 1::2]; n = b[..., -1:]
    return np.where(on[..., None], a, spread(b[..., :-1] / np.maximum(n, 1), n[..., 0] > 0).repeat(2, 0).repeat(2, 1)[:h, :w])


def cleaned(a):
    """Takes the grain out of a picture of light, with the denoiser of the compositor"""
    h, w, _ = a.shape; s = bpy.data.scenes.new('clean'); im = bpy.data.images.new('grain', w, h, float_buffer=True, is_data=True); px = np.ones((h, w, 4), 'f4'); px[..., :3] = a; im.pixels.foreach_set(px.ravel()); im.update()
    g = bpy.data.node_groups.new('clean', 'CompositorNodeTree'); s.compositing_node_group = g; g.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor'); i, d, o = g.nodes.new('CompositorNodeImage'), g.nodes.new('CompositorNodeDenoise'), g.nodes.new('NodeGroupOutput'); i.image = im; g.links.new(i.outputs[0], d.inputs[0]); g.links.new(d.outputs[0], o.inputs[0])
    s.camera = bpy.data.objects.new('clean', bpy.data.cameras.new('clean')); s.collection.objects.link(s.camera); r = s.render; r.engine = 'CYCLES'; s.cycles.samples = 1; r.threads_mode = 'FIXED'; r.threads = sc.render.threads; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGB'; r.image_settings.color_depth = '32'; r.filepath = os.path.join(OUT, 'clean.exr')
    bpy.ops.render.render(write_still=True, scene=s.name); q = bpy.data.images.load(r.filepath); q.colorspace_settings.is_data = True; b = np.empty(w * h * 4, 'f4'); q.pixels.foreach_get(b); os.remove(r.filepath); [bpy.data.images.remove(x) for x in (im, q)]; bpy.data.scenes.remove(s); return np.maximum(b.reshape(h, w, 4)[..., :3], 0)


def flatten():
    """Grey surfaces, and each light in its own pure colour"""
    for m in list(bpy.data.materials):
        n = m.name; glow, kind = m.get('glow'), 'line' if n in looks.GLOW or n in looks.SCREENS else 'glass' if n in looks.GLASS else 'plain'; m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial')
        if kind == 'line':
            c = looks.GLOW[n][0] if n in looks.GLOW else '#8fd0ee'; b = t.nodes.new('ShaderNodeEmission'); b.inputs[0].default_value = (0, 0, 1, 1) if n in COOL else (0, 1, 0, 1); b.inputs[1].default_value = glow * lum(lin(c))
        elif kind == 'glass': b = t.nodes.new('ShaderNodeBsdfTransparent'); b.inputs[0].default_value = (.86, .86, .86, 1)
        else: g = min(.8, lum(lin(looks.LOOK[n][0]))) if n in looks.LOOK else .16; g = max(g, .45) if n in ('silver', 'brass', 'emblem') else g; b = t.nodes.new('ShaderNodeBsdfDiffuse'); b.inputs[0].default_value = (g, g, g, 1)
        t.links.new(b.outputs[0], out.inputs[0])
    for l in bpy.data.lights:
        if l.get('own'): l.energy = l['full'] * lum(l.color); l.color = (0, 1, 0)
    for o in bpy.data.objects:
        if o.type == 'MESH' and mat(o) in looks.HAZE: o.hide_render = True
    red_sky()


def red_sky():
    looks.sky(0); t = sc.world.node_tree; b = next(n for n in t.nodes if n.type == 'BACKGROUND' and not n.inputs[0].links[0].from_node.type == 'MIX'); ramp = b.inputs[0].links[0].from_node; w, c = t.nodes.new('ShaderNodeRGBToBW'), t.nodes.new('ShaderNodeCombineColor'); t.links.new(ramp.outputs[0], w.inputs[0]); t.links.new(w.outputs[0], c.inputs[0]); t.links.new(c.outputs[0], b.inputs[0])


def baked(o, samples, **k):
    only(o); C.samples = max(4, int(samples * Q)); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True, **k)


def light(o, name):
    """The light on a mesh as a picture, and which of its points lie on the mesh"""
    w, h, samples = SIZES[name]; im = bpy.data.images.new(name, w, h, alpha=True, float_buffer=True, is_data=True); m = o.data.materials[0]; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n; C.use_denoising = False; sc.render.bake.margin_type = 'EXTEND'
    o.data.uv_layers.active = o.data.uv_layers['Light']; baked(o, samples, margin=3, target='IMAGE_TEXTURES'); a = np.empty(w * h * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(h, w, 4); m.node_tree.nodes.remove(n); bpy.data.images.remove(im); on = a[..., 3] > .5; say(name, 'filled', round(float(on.mean()), 2)); return cleaned(spread(a[..., :3], on)), on


class bare_structure:
    """Only the ground and the structure stand, under the open sky"""
    def __enter__(self):
        self.was = {o: o.hide_render for o in bpy.data.objects}; early = set(BARE)
        for o in self.was: o.hide_render = self.was[o] or o not in early
    def __exit__(self, *a):
        for o, v in self.was.items(): o.hide_render = v


class before_garden:
    """The building is there; what grows and stands around it is not, nor the letters on its walls"""
    def __enter__(self):
        self.was = {o: o.hide_render for o in parts}
        for o in parts: o.hide_render = self.was[o] or o.users_collection[0].name[:2] == '11' and mat(o) not in GROUND or mat(o) in ('letters', 'emblem')
    def __exit__(self, *a):
        for o, v in self.was.items(): o.hide_render = v


def first_faces(o):
    """A copy of a mesh with only the faces that belong to the bare structure"""
    q = bpy.data.objects.new(o.name + ' first', o.data.copy()); sc.collection.objects.link(q); bm = bmesh.new(); bm.from_mesh(q.data); k = bm.verts.layers.float['part']; early = {ID[b.name] for b in BARE}; bmesh.ops.delete(bm, geom=[f for f in bm.faces if round(f.verts[0][k]) not in early], context='FACES'); bm.to_mesh(q.data); bm.free(); return q if len(q.data.polygons) else None


def at_points(P, N, samples, r=.006):
    """The light that falls on small pieces of surface at P that look along N: three lights for each"""
    P, N = np.asarray(P, 'f4'), np.asarray(N, 'f4'); N = N / (np.linalg.norm(N, axis=1)[:, None] + 1e-9); A = np.cross(N, np.where(abs(N[:, 2:]) < .9, [[0, 0, 1]], [[1, 0, 0]])); A /= np.linalg.norm(A, axis=1)[:, None] + 1e-9; B = np.cross(N, A); n = len(P)
    V_ = np.stack([P + r * A, P + r * (-.5 * A + .87 * B), P + r * (-.5 * A - .87 * B)], 1).reshape(-1, 3); me = bpy.data.meshes.new('points'); me.from_pydata(V_.tolist(), [], np.arange(n * 3).reshape(-1, 3).tolist()); me.materials.append(GREY); o = bpy.data.objects.new('points', me); sc.collection.objects.link(o)
    for k in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'): setattr(o, 'visible_' + k, False)
    a = me.color_attributes.new('Light', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a; C.use_denoising = False; baked(o, samples, target='VERTEX_COLORS'); c = np.empty(n * 12, 'f4'); a.data.foreach_get('color', c); bpy.data.objects.remove(o); return c.reshape(n, 3, 4)[..., :3].mean(1)


def in_corners(o, samples, both_sides=False, lift=.004, only_for=None):
    """Light for every corner of a mesh, taken a little inside each face, the same for the corners that share a point and a direction"""
    me = o.data; i = loops(me); P, N = coords(me), normals(me); face = np.empty(len(me.loops), 'i4')
    for p in me.polygons: face[p.loop_start:p.loop_start + p.loop_total] = p.index
    mid = np.empty(len(me.polygons) * 3, 'f4'); me.polygons.foreach_get('center', mid); mid = mid.reshape(-1, 3)[face]; key = np.concatenate([i[:, None], np.round(N * 12).astype('i4')], 1); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); back = back.ravel()
    to = mid - P[i]; far = np.linalg.norm(to, axis=1)[:, None]; at = (P[i] + to / (far + 1e-9) * np.minimum(far * .3, .05))[first] + N[first] * lift
    if only_for is not None:
        w = only_for[first]; c = np.zeros((len(first), 3), 'f4')
        if w.any(): c[w] = at_points(at[w], N[first][w], samples)
        return c[back]
    c = at_points(at, N[first], samples)
    if both_sides: c = (c + at_points(at - 2 * lift * N[first], -N[first], samples)) / 2
    say(o.name, len(first), 'points, mean', c.mean(0).round(3)); return c[back]


def paint(me, c): a = me.color_attributes.new('Light', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = a; v = np.ones((len(me.loops), 4), 'f4'); k = c.shape[1]; v[:, :k] = np.sqrt(np.clip(c / np.array(RANGE[:k], 'f4'), 0, 1)); a.data.foreach_set('color', v.ravel())



def render(cam, w, h, samples, file):
    """The picture in linear light, as numbers"""
    r = sc.render; sc.camera = cam; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; C.samples = max(4, int(samples * Q)); C.use_denoising = True; r.film_transparent = False; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGB'; r.image_settings.color_depth = '32'; r.filepath = os.path.join(OUT, file + '.exr'); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath); im.colorspace_settings.is_data = True; a = np.empty(w * h * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]; np.save(os.path.join(OUT, file + '.npy'), a); say(file, 'mean', a.mean((0, 1)).round(3), 'max', round(float(a.max()), 1)); os.remove(r.filepath)


def around(place, turn, span=None):
    c = bpy.data.cameras.new('web'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.clip_start, c.clip_end = .05, 900
    if span: c.longitude_min, c.longitude_max, c.latitude_min, c.latitude_max = [math.radians(v) for v in span]
    o = bpy.data.objects.new('web', c); o.location = place; o.rotation_euler = (math.pi / 2, 0, -math.radians(turn)); sc.collection.objects.link(o); return o


# ---------------------------------------------------------------- with the real materials: what lies around
SPAN = (-62, 82, -4, 58)                             # degrees of the sky's picture, from the direction the camera looks (32 to the right)
if {'env_out', 'env_in', 'back'} & set(JOBS):
    looks.show(1); looks.sky(1, 90, .8); looks.lights(1); [setattr(o, 'hide_render', True) for o in models + far if o.get('model')]; building = [o for o in bpy.data.objects if o.users_collection[0].name[:2] not in ('11',)]
    if 'env_in' in JOBS: render(around((0, 11, 1.9), 90), 512, 256, 160, 'env_in')             # the middle of the picture looks to +x
    for o in building: o.hide_render = True
    if 'env_out' in JOBS: render(around((-6, -9, 3), 90), 1024, 512, 160, 'env_out')
    if 'back' in JOBS:
        for o in parts: o.hide_render = mat(o) not in looks.HAZE and not (o in far and not o.get('model'))      # the wood behind the building belongs to the picture
        render(around((-38, -46.2, 1.4), 32, SPAN), 4096, round(4096 * (SPAN[3] - SPAN[2]) / (SPAN[1] - SPAN[0])), 48, 'back')
    say('done'); sys.exit()

# ---------------------------------------------------------------- grey, with three lights
ID = {o.name: i for i, o in enumerate(rest + own + placed)}; groups = {}
for o in rest: groups.setdefault(group(o), []).append(o)
GREY = bpy.data.materials.new('grey'); looks.LOOK['grey'] = ('#bcbcbc', .5, 0); flatten(); [setattr(o, 'hide_render', True) for o in models + far if o.get('model')]
top = lambda z: (lambda f: f.normal.z > .9 and abs(f.calc_center_median().z - z) < .03); slabs = [o for o in groups['a_atlas'] if mat(o) in ('floor', 'paving') and o.users_collection[0].name[:2] in ('01', '03')]; on_floor = lambda f: f.normal.z > .9 and abs(f.calc_center_median().z - F0) < .03
made = {}
def whole(name, objs, faces=None):
    made[name] = o = join(name, objs, faces); part_uv(o.data); o.hide_render = True; say(name, len(objs), 'parts', len(o.data.polygons), 'faces'); return o
NAMES = [o.name for o in rest + own + placed]
def kept(name, job, objs, faces=None):
    """Blender never makes some of the parts twice in the same way, nor does it lay them out twice in the same way. So a bake
    keeps the mesh it has worked on, and the export takes that one"""
    f = os.path.join(OUT, name + '.blend')
    if job in JOBS or not os.path.exists(f): return whole(name, objs, faces), False
    with bpy.data.libraries.load(f) as (_, here): here.meshes = [name]
    me = here.meshes[0]; me.materials[0] = GREY; old = json.loads(me['names']); a = value(me, 'part').astype('i4')
    me.attributes['part'].data.foreach_set('value', np.array([ID.get(n, -1) for n in old], 'f4')[a]); part_uv(me); gone = {old[i] for i in set(a)} - set(NAMES)
    if gone: raise SystemExit(f'{name} has to be baked again: {sorted(gone)[:5]} are gone')
    made[name] = o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.hide_render = True; say(name, len(me.polygons), 'faces, as they were baked'); return o, True
def keep(o): o.data['names'] = json.dumps(NAMES); o.data.name = o.name; bpy.data.libraries.write(os.path.join(OUT, o.name + '.blend'), {o.data}, compress=True)
def laid(name, objs, faces=None):
    job = 'atlas_' + name[0]; o, old = kept(name, job, objs, faces)
    if not old: unwrap(o, 2048)
    if job in JOBS: keep(o)
    return o
NEED = set(JOBS) | ({'atlas_a', 'atlas_b', 'floor', 'ground', 'small', 'green'} if 'shape' in JOBS else set())
def planned(o, name): x, y, w, h = PLAN[name]; P = coords(o.data)[loops(o.data)]; uv(o.data, 'Light', np.stack([(P[:, 0] - x) / w, (P[:, 1] - y) / h], 1))
def bake(*both, name, objs):
    """The first of these meshes, baked in the place of the parts they are made of"""
    for q in objs: q.hide_render = True
    for q in both: q.hide_render = False
    a, on = light(both[0], name); first = a[..., :1].copy()
    if name == 'atlas_a':
        with before_garden(): first = light(both[0], name)[0][..., :1].copy()
    for q in both: q.hide_render = True
    both = [first_faces(q) for q in both]
    if both[0]:
        with bare_structure():
            for q in both: q.hide_render = False
            b, on = light(both[0], name); first[on] = b[on][:, :1]
    for q in both: q and bpy.data.objects.remove(q)
    a = np.concatenate([a, first], 2); np.save(os.path.join(OUT, name + '.npy'), a.astype('f2')); say(name, 'mean', a.mean((0, 1)).round(3), '99.8%', np.percentile(a.reshape(-1, 4), 99.8, axis=0).round(2))
    for q in objs: q.hide_render = False
if NEED & {'atlas_a', 'floor'}:
    o = laid('a_atlas', groups['a_atlas'], lambda f: not (on_floor(f) and f.calc_area() > 2)); q = whole('floor', slabs, lambda f: on_floor(f) and f.calc_area() > 2); planned(q, 'floor')
    if 'atlas_a' in JOBS: bake(o, q, name='atlas_a', objs=groups['a_atlas'])
    if 'floor' in JOBS: bake(q, o, name='floor', objs=groups['a_atlas'])
if 'atlas_b' in NEED: o = laid('b_atlas', groups['b_atlas']); 'atlas_b' in JOBS and bake(o, name='atlas_b', objs=groups['b_atlas'])
if 'ground' in NEED: o = whole('ground', groups['ground'], lambda f: f.normal.z > .5); planned(o, 'ground'); 'ground' in JOBS and bake(o, name='ground', objs=groups['ground'])

if any(j.startswith('small') for j in NEED):
    for k in 'ab':                                       # small_b: only what is inside
        job = 'small' if 'small' in JOBS else 'small_' + k; o, old = kept(k + '_small', job, groups[k + '_small'])
        if job in JOBS:
            c = in_corners(o, 260); first = c[:, 0]
            if k == 'a':
                with before_garden(): first = in_corners(o, 200)[:, 0]
            w = np.isin(value(o.data, 'part')[loops(o.data)].round().astype(int), [ID[b.name] for b in BARE])
            with bare_structure(): b = in_corners(o, 200, only_for=w)
            paint(o.data, np.concatenate([c, np.where(w, b[:, 0], first)[:, None]], 1)); keep(o)
if 'green' in NEED:
    # single plants in their real place; plants that stand in many places once, by themselves: sky from above (red), a lamp at the foot (green), lamps above (blue)
    f = os.path.join(OUT, 'green_light.npz'); found = dict(np.load(f)) if 'green' not in JOBS and os.path.exists(f) else {}
    def leafy(o, name):
        q = bpy.data.objects.new(name, o.data.copy()); q.matrix_world = o.matrix_world if o in own else Matrix(); sc.collection.objects.link(q); q.data.transform(q.matrix_world); q.matrix_world = Matrix(); made[name] = q; me = q.data; i = loops(me); bark = np.empty(len(me.polygons), 'i4'); me.polygons.foreach_get('material_index', bark); ln = np.empty(len(me.polygons), 'i4'); me.polygons.foreach_get('loop_total', ln)
        uv(me, 'Part', np.stack([value(me, 'tone')[i], np.repeat(bark, ln)], 1)); return q
    for o in own:
        q = leafy(o, 'own|' + o.name)
        if 'green' in JOBS: o.hide_render = False; q.hide_render = True; found[q.name] = in_corners(q, 90, True, .01)
        q.hide_render = True
    if 'green' in JOBS:
        where = []; P, N = [], []                       # how much of each light reaches every plant
        for o in placed: lo, hi = bounds(o.data); k = o.matrix_world.to_scale().x; p = o.matrix_world.translation; r, h = max(hi.x, hi.y) * k, hi.z * k; P += [(p.x, p.y, p.z + h * 1.04)] * 2 + [(p.x - r * .7, p.y - r * .8, p.z + .25 * h)]; N += [(0, 0, 1), (0, -.3, 1), (0, -.5, -1)]
        c = at_points(P, N, 320).reshape(-1, 3, 3); found['reach'] = np.stack([c[:, :2, 0].mean(1), c[:, 2, 1], c[:, :2, 1:].mean(1).sum(1)], 1)
        for o in parts: o.hide_render = True
        for o in bpy.data.objects:
            if o.type == 'LIGHT': o.hide_render = True
        lamps = [hall.lamp(f'foot {k}', (0, 0, 0), (0, 0, 1), 1, '#00ff00', 'SPOT', spot_size=math.radians(100), spot_blend=1, shadow_soft_size=.1) for k in range(4)]; over = hall.lamp('over', (0, 0, 9), (0, 0, 0), 900, '#0000ff', size=(8, 8))
        for o in models:
            q = leafy(o, 'model|' + o.name); o.hide_render = False; lo, hi = bounds(o.data); r, h = max(hi.x, hi.y), hi.z; o.matrix_world = Matrix(); bpy.context.view_layer.update(); q.hide_render = True
            for k, l in enumerate(lamps): a = k * math.pi / 2 + .6; at = V(math.cos(a) * r * 1.1, math.sin(a) * r * 1.1, .05 * h); l.location = at; l.rotation_euler = (V(0, 0, .65 * h) - at).to_track_quat('-Z', 'Y').to_euler(); l.data.energy = 60 * h * h
            over.location.z = h + 3; c = in_corners(q, 90, True, .004 * h); free = at_points([(0, 0, h * 1.04)] * 2 + [(-r * .7, -r * .8, .25 * h)], [(0, 0, 1), (0, -.3, 1), (0, -.5, -1)], 256); found[q.name] = c / np.maximum([free[:2, 0].mean(), max(free[2, 1], c[:, 1].mean() * .5), free[:2, 2].mean()], 1e-3); o.hide_render = True
        np.savez(f, **found)
    else:
        for o in models: leafy(o, 'model|' + o.name).hide_render = True
    for n, q in made.items():
        if n in found: paint(q.data, found[n])

if 'shape' in JOBS:
    from mathutils import Euler
    for n in ('glow', 'glass', 'screen'): whole(n, groups[n])
    me = made['screen'].data; kind = np.array([mat(o) == 'product screen' for o in rest + own + placed])[value(me, 'part')[loops(me)].astype(int)]; u = np.zeros((len(me.loops), 2), 'f4')
    for p in me.polygons:
        if kind[p.loop_start]: u[p.loop_start:p.loop_start + 4] = ((0, 0), (1, 0), (1, 1), (0, 1))
    uv(me, 'Picture', u)
    # the sky's light after sunset, measured against the neutral one
    for o in parts: o.hide_render = True
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = True
    D = [(0, 0, 1), (0, -1, .1), (-1, 0, .1), (1, 0, .1), (0, 1, .1)]; away = [(0, 0, 60)] * 5; plain = at_points(away, D, 512)[:, 0]; looks.sky(1, 90, .8); late = at_points(away, D, 512); say('sky, for up, front, left, right, back: neutral', plain.round(3), 'evening', late.round(3).tolist())
    L = list(looks.LOOK); num = lambda v: [round(float(x), 4) for x in v]; info = {'range': RANGE, 'plan': PLAN, 'span': SPAN, 'front': [*looks.FRONT_DIR, looks.FRONT_AT, looks.SOFT], 'open': num(plain), 'evening': [num(v) for v in late / plain[:, None]]}
    info['looks'] = {n: dict(color=num(lin(v[0])), rough=v[1], metal=v[2], **(dict(map=v[3][0], size=v[3][1:3], **({'tint': num(lin(v[3][3]))} if len(v[3]) > 3 else {})) if len(v) > 3 else {})) for n, v in looks.LOOK.items() if n != 'grey'}
    info['glows'] = {n: dict(color=num(lin(c)), power=k) for n, (c, k) in looks.GLOW.items()}; info['leaf'] = {n: [num(lin(c)) for c in v] for n, v in looks.LEAF.items()}; info['bark'] = num(lin(looks.LOOK['bark'][0]))
    info['parts'] = [[mat(o), o.users_collection[0].name[:2], *num((o['born'], o['dur'], *o['off'], *o['grow'], *o['pivot'])), 1 if o['draw'] or o.get('sweep') else 0, o.get('screen', 0), o.get('slide', 0)] for o in rest + own]
    reach = np.load(os.path.join(OUT, 'green_light.npz'))['reach'] if os.path.exists(os.path.join(OUT, 'green_light.npz')) else np.ones((len(placed), 3))
    P = np.array([o.matrix_world.translation for o in placed]); first = reach.copy()
    for i, p in enumerate(P):                         # measured at three points only: one of them may lie right at a lamp or within a wall, so the plants next to it have a say
        d = np.linalg.norm(P - p, axis=1); near = np.argsort(d)[:7]; m = np.median(first[near[d[near] < 5]], 0); reach[i] = np.clip(first[i], .55 * m, 1.6 * m)
    info['green'] = [[next(m.name for m in models if m.data == o.data), *num((*o.matrix_world.translation, o.matrix_world.to_euler().z, o.matrix_world.to_scale().x, o['born'], o['dur'])), *num(reach[i])] for i, o in enumerate(placed)]
    info['places'] = [num([v for row in M4 for v in row]) for M4 in hall.PLACES]; info['stations'] = [num(s) for s in hall.STATIONS]; json.dump(info, open(os.path.join(OUT, 'house.json'), 'w'), separators=(',', ':'))
    for file, names in (('house', ('a_atlas', 'a_small', 'floor', 'ground')), ('hall', ('b_atlas', 'b_small', 'glow', 'glass', 'screen')), ('green', [n for n in made if '|' in n])):
        for q in bpy.context.view_layer.objects: q.select_set(False)
        for n in names: made[n].hide_render = False; made[n].hide_set(False); made[n].select_set(True)
        for n in names:
            for k in ('along', 'part', 'tone', 'unseen'):
                if made[n].data.attributes.get(k): made[n].data.attributes.remove(made[n].data.attributes[k])
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, file + '.glb'), use_selection=True, export_animations=False, export_yup=True, export_image_format='NONE', export_materials='PLACEHOLDER', export_vertex_color='ACTIVE', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=16 if file != 'green' else 12, export_draco_texcoord_quantization=15, export_draco_normal_quantization=9, export_draco_color_quantization=9)
        say(file + '.glb', os.path.getsize(os.path.join(OUT, file + '.glb')) // 1000, 'kB', [(n, len(made[n].data.polygons)) for n in names])
say('done')
