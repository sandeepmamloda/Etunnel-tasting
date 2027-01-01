# Helpers for the showroom building: collections, parts with their moment in the construction, shapes, materials.
import bpy, bmesh, math, os, random, re
from mathutils import Matrix, Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
WEB = bool(os.environ.get('WEB'))                     # lighter plants for the website
LAYERS = ['01_Foundation', '02_Structure', '03_Floors', '04_Roof', '05_Facade', '06_Glazing', '07_Interior', '08_Furniture', '09_Display_Stations', '10_Biometric_Products', '11_Landscaping', '12_Lighting']
V = lambda *a: Vector(a)
clamp = lambda x, a=0., b=1.: min(b, max(a, x))
lerp = lambda a, b, k: a + (b - a) * k


def empty_file():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n in LAYERS: bpy.context.scene.collection.children.link(bpy.data.collections.new(n))


def lin(c):
    """'#rrggbb' to linear rgb"""
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)


# ---------------------------------------------------------------- curves
def spline(pts, step=.3):
    """A smooth line through the points, cut into pieces of about `step` metres"""
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1], *P, P[-1] * 2 - P[-2]]; fine = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]; t0 = 0; t1 = t0 + (b - a).length ** .5; t2 = t1 + (c - b).length ** .5; t3 = t2 + (d - c).length ** .5
        for k in range(24):
            t = t1 + (t2 - t1) * k / 24; A = a * ((t1 - t) / (t1 - t0)) + b * ((t - t0) / (t1 - t0)); B = b * ((t2 - t) / (t2 - t1)) + c * ((t - t1) / (t2 - t1)); C = c * ((t3 - t) / (t3 - t2)) + d * ((t - t2) / (t3 - t2))
            D = A * ((t2 - t) / (t2 - t0)) + B * ((t - t0) / (t2 - t0)); E = B * ((t3 - t) / (t3 - t1)) + C * ((t - t1) / (t3 - t1)); fine.append(D * ((t2 - t) / (t2 - t1)) + E * ((t - t1) / (t2 - t1)))
    return resample(fine + [P[-2]], step)


def resample(line, step):
    far = [0]
    for a, b in zip(line, line[1:]): far.append(far[-1] + (b - a).length)
    n = max(1, round(far[-1] / step)); out = []; j = 0
    for i in range(n + 1):
        s = far[-1] * i / n
        while j < len(line) - 2 and far[j + 1] < s: j += 1
        out.append(line[j].lerp(line[j + 1], clamp((s - far[j]) / max(far[j + 1] - far[j], 1e-9))))
    return out


def along_x(line, k):
    """Coordinate k (1 = y, 2 = z) of a line as a function of x; the line has to run one way in x"""
    L = sorted(line, key=lambda p: p.x)
    def f(x):
        if x <= L[0].x: return L[0][k]
        for a, b in zip(L, L[1:]):
            if x <= b.x: return lerp(a[k], b[k], (x - a.x) / max(b.x - a.x, 1e-9))
        return L[-1][k]
    return f


def rrect(w, h, r, n=6, cx=0, cy=0):
    """Rounded rectangle, counter-clockwise; r may be four radii from the top right on, counter-clockwise"""
    r = r if isinstance(r, (tuple, list)) else (r,) * 4; out = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        q = max(r[i], 1e-5); m = n if r[i] > 0 else 0
        for j in range(m + 1): a = math.pi / 2 * (i + (j / m if m else .5)); out.append((cx + sx * (w / 2 - q) + q * math.cos(a) * (1 if r[i] > 0 else 0) + (0 if r[i] > 0 else sx * q), cy + sy * (h / 2 - q) + q * math.sin(a) * (1 if r[i] > 0 else 0) + (0 if r[i] > 0 else sy * q)))
    return out


def fillet(pts, r, n=8):
    """Round the corners of a polygon; r is one radius or one per corner"""
    r = r if isinstance(r, (tuple, list)) else (r,) * len(pts); out = []; P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        a, b = (P[i - 1] - p), (P[(i + 1) % len(P)] - p)
        if r[i] <= 0: out.append(tuple(p)); continue
        half = a.angle(b) / 2; d = min(r[i] / math.tan(half), a.length * .49, b.length * .49); q = d * math.tan(half)
        A, B = p + a.normalized() * d, p + b.normalized() * d; C = p + (a.normalized() + b.normalized()).normalized() * (q / math.sin(half))
        u, v = A - C, B - C; t = u.angle(v)
        for j in range(n + 1): s = j / n; out.append(tuple(C + (u * math.sin((1 - s) * t) + v * math.sin(s * t)) / math.sin(t)))
    return out


# ---------------------------------------------------------------- shapes, all as bmesh in world metres
def mesh_of(V_, F):
    bm = bmesh.new(); v = [bm.verts.new(p) for p in V_]
    for f in F:
        f = list(dict.fromkeys(f))
        if len(f) > 2: bm.faces.new([v[i] for i in f])
    return bm


def box(x0, x1, y0, y1, z0, z1, M=None):
    return prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, M)


def slat(x0, x1, back, front, z0, z1, M=None, top=False):
    """An upright piece on a wall: only its front and its two sides, and its top where one can look down on it"""
    p = [(x0, back), (x0, front), (x1, front), (x1, back)]; p = p if front < back else p[::-1]; bm = bmesh.new(); a, b = ([bm.verts.new((x, y, z)) for x, y in p] for z in (z0, z1))
    for i in range(3): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    if top: bm.faces.new(b)
    if M: bm.transform(M)
    return bm


def prism(pts, lo, hi, M=None):
    """An outline in x, y raised from lo to hi"""
    bm = bmesh.new(); a = [bm.verts.new((x, y, lo)) for x, y in pts]; b = [bm.verts.new((x, y, hi)) for x, y in pts]; n = len(pts)
    bm.faces.new(a[::-1]); bm.faces.new(b)
    for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if M: bm.transform(M)
    return bm


def wall(pts, y0, y1):
    """An outline in x, z (seen from the front) as thick as y0 to y1"""
    return prism([(x, z) for x, z in pts], -y1, -y0, Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))


def sweep(path, section, out, size=None, ends=True, closed=False):
    """A section (outward, across) pulled along a path; `out` gives the outward direction at each point, `size` scales it there.
    Faces look away from the middle of the section. Gives each corner how far along it lies (0..1)."""
    bm = bmesh.new(); n = len(path); m = len(section); rows = []; far = bm.verts.layers.float.new('along')
    for i, p in enumerate(path):
        a, b = path[max(i - 1, 0)], path[min(i + 1, n - 1)]
        if closed: a, b = path[i - 1], path[(i + 1) % n]
        T = (b - a).normalized(); O = Vector(out(i) if callable(out) else out[i] if isinstance(out, list) else out); O = (O - T * O.dot(T)).normalized(); U = O.cross(T); k = size(i) if size else (1, 1); row = []
        for u, v in section: q = bm.verts.new(p + O * u * k[0] + U * v * k[1]); q[far] = i / (n - 1); row.append(q)
        rows.append(row)
    for i in range(n if closed else n - 1):
        for j in range(m): a, b = rows[i], rows[(i + 1) % n]; bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
    if ends and not closed: bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm


def strip(A, B, n=1, flip=False, far=True):
    """The surface between two lines with the same number of points, n faces across"""
    bm = bmesh.new(); k = bm.verts.layers.float.new('along'); rows = []
    for i, (a, b) in enumerate(zip(A, B)):
        row = [bm.verts.new(Vector(a).lerp(Vector(b), j / n)) for j in range(n + 1)]; rows.append(row)
        for q in row: q[k] = i / (len(A) - 1) if far else 0
    for p, q in zip(rows, rows[1:]):
        for j in range(n): f = (p[j], q[j], q[j + 1], p[j + 1]); bm.faces.new(f[::-1] if flip else f)
    return bm


def thick(bm, d):
    """Gives a surface a thickness, away from its faces"""
    bm.normal_update(); bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=d); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm


def ring(r0, r1, lo, hi, n=96, at=(0, 0), a0=0, a1=2 * math.pi, sx=1, sy=1):
    bm = bmesh.new(); rows = []; whole = a1 - a0 > 6.28; k = bm.verts.layers.float.new('along')
    for i in range(n if whole else n + 1):
        a = a0 + (a1 - a0) * i / n; c, s = math.cos(a), math.sin(a); row = [bm.verts.new((at[0] + r * c * sx, at[1] + r * s * sy, z)) for r, z in ((r0, lo), (r1, lo), (r1, hi), (r0, hi))]; rows.append(row)
        for q in row: q[k] = i / n
    for i in range(n):
        if i + 1 == len(rows) and not whole: break
        a, b = rows[i], rows[(i + 1) % len(rows)]
        for j in range(4): bm.faces.new((a[j], b[j], b[(j + 1) % 4], a[(j + 1) % 4]))
    if not whole: bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm


def lathe(profile, n=48, at=(0, 0, 0), sx=1, sy=1):
    """(radius, z) points turned about z; radius 0 closes the end"""
    bm = bmesh.new(); rows = [[bm.verts.new((at[0] + r * math.cos(2 * math.pi * i / n) * sx, at[1] + r * math.sin(2 * math.pi * i / n) * sy, at[2] + z)) for i in range(n)] if r > 0 else [bm.verts.new((at[0], at[1], at[2] + z))] for r, z in profile]
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n; f = list(dict.fromkeys([a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]))
            if len(f) > 2: bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm


def both(*bms):
    """Several shapes as one"""
    out = bms[0]
    for b in bms[1:]: me = bpy.data.meshes.new('x'); b.to_mesh(me); b.free(); out.from_mesh(me); bpy.data.meshes.remove(me)
    return out


def soft(bm, r, seg=2, angle=40):
    """Rounds the sharp edges"""
    bm.normal_update(); e = [x for x in bm.edges if len(x.link_faces) == 2 and x.calc_face_angle(0) > math.radians(angle)]
    bmesh.ops.bevel(bm, geom=e, offset=r, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True); return bm


# ---------------------------------------------------------------- parts
def put(layer, name, bm, material, born=0., dur=.5, off=(0, 0, 0), grow=(1, 1, 1), pivot=None, draw=False, smooth=32, **more):
    """Adds a part. It begins at `born` seconds of the film, `off` metres away and `grow` times its size (seen from pivot), and has come to
    rest `dur` seconds later. With `draw` it is not moved but drawn along its length."""
    me = bm if isinstance(bm, bpy.types.Mesh) else bpy.data.meshes.new(name)
    if bm is not me: bm.normal_update(); bm.to_mesh(me); bm.free()
    for m in (material if isinstance(material, (list, tuple)) else [material]): me.materials.append(m)
    if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth))
    o = bpy.data.objects.new(name, me); bpy.data.collections[layer].objects.link(o)
    lo, hi = bounds(me); pivot = pivot or ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)
    o['born'], o['dur'], o['off'], o['grow'], o['pivot'], o['draw'] = float(born), float(dur), [float(v) for v in off], [float(v) for v in grow], [float(v) for v in pivot], int(draw)
    for k, v in more.items(): o[k] = v
    return o


def bounds(me):
    X = [v.co for v in me.vertices]; return Vector([min(p[i] for p in X) for i in range(3)]), Vector([max(p[i] for p in X) for i in range(3)])


def again(o, M, name=None, **more):
    """The same mesh at another place"""
    q = bpy.data.objects.new(name or o.name, o.data); q.matrix_world = M; o.users_collection[0].objects.link(q)
    for k in ('born', 'dur', 'off', 'grow', 'draw'): q[k] = o[k]
    q['pivot'] = list(M @ Vector(o['pivot']))
    for k, v in more.items(): q[k] = v
    return q


# ---------------------------------------------------------------- logo and words, flat in x, y and seen from +z
def logo(width, depth=0, M=None, mark=False):
    """The company's own logo from public/logo.svg, centred; mark = only its first letter"""
    svg = open(os.path.join(ROOT, 'public', 'logo.svg'), encoding='utf-8').read(); shapes = []
    for p in re.findall(r'points="([^"]+)"', svg): v = [float(x) for x in p.split()]; shapes.append(list(zip(v[::2], v[1::2])))
    shapes = [s[:-1] if s[0] == s[-1] else s for s in shapes]; shapes.append([(18.6, 17.3), (45.6, 17.3), (45.6, 28.4), (18.6, 28.4)]); W = 45.6 if mark else 336.6
    if mark: shapes = [s for s in shapes if max(p[0] for p in s) < 46]
    bm = bmesh.new(); k = width / W
    for s in shapes:
        f = bm.faces.new([bm.verts.new(((x - W / 2) * k, (22.8 - y) * k, 0)) for x, y in s]); f.normal_update()
        if f.normal.z < 0: f.normal_flip()
    return raised(bm, depth, M)


def raised(bm, depth, M):
    if depth:
        r = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces)); bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, depth)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if M: bm.transform(M)
    return bm


FONTS = {}
def words(body, size, depth=0, M=None, align='LEFT', font='seguisb', space=1):
    c = bpy.data.curves.new('t', 'FONT'); c.body = body; c.size = size; c.align_x = align; c.extrude = depth / 2; c.resolution_u = 5; c.space_line = space
    if font not in FONTS: FONTS[font] = bpy.data.fonts.load(f'C:/Windows/Fonts/{font}.ttf')
    c.font = FONTS[font]; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bpy.data.curves.remove(c)
    bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me); bm.transform(Matrix.Translation((0, 0, depth / 2)))
    if M: bm.transform(M)
    return bm


def face_to(at, right, up):
    """A matrix that takes x to `right`, y to `up` and z to the outside of that face"""
    x = Vector(right).normalized(); y = Vector(up).normalized(); return Matrix.Translation(at) @ Matrix((x, y, x.cross(y))).transposed().to_4x4()
