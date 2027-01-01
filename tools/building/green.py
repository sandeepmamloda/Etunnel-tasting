# Trees, shrubs, pot plants and grasses with real leaves, light enough for the website. Each maker gives one mesh that is used many times.
import numpy as np
from kit import *


def blades(rows, wide, droop=.3, fold=.28, steps=1):
    """rows: (place, direction, up, length, tone). With steps = 1 a leaf is two triangles folded along its middle, else a drooping blade"""
    P, D, U, S, T = (np.array(v, float) for v in zip(*rows)); n = len(P); D /= np.linalg.norm(D, axis=1)[:, None]; S_ = np.cross(D, U); S_ /= np.linalg.norm(S_, axis=1)[:, None] + 1e-9; U = np.cross(S_, D); L = S[:, None]
    if steps == 1:
        V_ = np.stack([P, P + L * (.5 * D + S_ * wide / 2 + U * (wide * fold - droop * .12)), P + L * (D - U * droop * .5), P + L * (.5 * D - S_ * wide / 2 + U * (wide * fold - droop * .12))], 1); F = np.array([(0, 1, 2), (0, 2, 3)]); return V_.reshape(-1, 3), (F[None] + np.arange(n)[:, None, None] * 4).reshape(-1, 3), np.repeat(T, 4)
    t = np.linspace(0, 1, steps + 1); w = wide * np.sin(np.pi * np.clip(t * .93 + .06, 0, 1)) ** .8 * (1 - t * .35); w[-1] = .004; rows_ = []
    for i in range(steps + 1):
        for s in (-1, 0, 1): rows_.append(P + L * (D * (t[i] * (1 - droop * .25 * t[i])) + S_ * (s * w[i] / 2) + U * (abs(s) * w[i] * fold - droop * t[i] ** 2 * .5)))
    V_ = np.stack(rows_, 1); k = V_.shape[1]; F = np.array([q for i in range(steps) for s in (0, 1) for a in [i * 3 + s] for q in ((a, a + 1, a + 4), (a, a + 4, a + 3))]); return V_.reshape(-1, 3), (F[None] + np.arange(n)[:, None, None] * k).reshape(-1, 3), np.repeat(T, k)


def tubes(runs):
    """runs: lists of (point, radius); thin ones get fewer sides"""
    V_, F = [], []
    for run in runs:
        base = len(V_); sides = 7 if run[0][1] > .03 else 5 if run[0][1] > .012 else 3
        for i, (p, r) in enumerate(run):
            d = (run[min(i + 1, len(run) - 1)][0] - run[max(i - 1, 0)][0]).normalized(); a = d.cross(V(.31, .95, .1)).normalized(); b = d.cross(a)
            for k in range(sides): q = 2 * math.pi * k / sides; V_.append(p + (a * math.cos(q) + b * math.sin(q)) * r)
        for i in range(len(run) - 1):
            for k in range(sides): x, y = base + i * sides, base + (i + 1) * sides; F += [(x + k, x + (k + 1) % sides, y + (k + 1) % sides), (x + k, y + (k + 1) % sides, y + k)]
    return np.array([tuple(v) for v in V_]).reshape(-1, 3), np.array(F).reshape(-1, 3), np.zeros(len(V_))


def plant(name, leaves, wood):
    """One mesh: leaves first, then wood; `tone` tells the leaves apart"""
    (A, F, T), (B, G, W) = leaves, wood; me = bpy.data.meshes.new(name); me.from_pydata(np.vstack([A, B]).tolist(), [], np.vstack([F, G + len(A)]).tolist()); me.attributes.new('tone', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate([T, W]).astype('f4'))
    me.polygons.foreach_set('material_index', np.concatenate([np.zeros(len(F), 'i4'), np.ones(len(G), 'i4')])); me.polygons.foreach_set('use_smooth', np.ones(len(F) + len(G), bool)); me.update(); return me


def way(up=0.): return V(random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1) + up).normalized()


def tree(name, seed, height=5, count=3400, leaf=(.13, .21), stems=3, spread=1., steps=1):
    if WEB: count, leaf = round(count * .4), [1.55 * k for k in leaf]
    random.seed(seed); runs, tips = [], []
    def grow(p, d, length, r, level):
        run = [(p, r)]; n = 5 if level < 2 else 3
        for i in range(n): d = (d + way(.3) * (.1 + .07 * level)).normalized(); p = p + d * length / n; run.append((p, r * (1 - .5 * (i + 1) / n)))
        runs.append(run)
        if level >= 2: tips.extend(q for q, _ in run[1:])
        if level == 3: return
        for i in range((4, 4, 4)[level]): q, qr = run[-1 - (i % 3 if level else 0)]; e = (d * (.7 if level else 1.) + way(.12) * (.8 + .1 * level) * spread).normalized(); grow(q, e, length * random.uniform(.58, .8), qr * .62, level + 1)
    for i in range(stems): a = i * 2.1 + random.random(); grow(V(math.cos(a) * .05, math.sin(a) * .05, -.05) * height / 5, V(math.cos(a) * .17, math.sin(a) * .17, 1).normalized(), height * .36, .011 * height, 0)
    rows = []; runs = [r for r in runs if not WEB or r[0][1] > .0032 * height]
    for i in range(count): q = random.choice(tips) + way() * abs(random.gauss(0, .035 * height)); rows.append((q, way(-.1), (random.gauss(0, .5), random.gauss(0, .5), 1), random.uniform(*leaf), clamp(random.gauss(.5, .22) + .25 * (q.z / height - .75))))
    return plant(name, blades(rows, .55, steps=steps), tubes(runs))


def shrub(name, seed, count=420, r=.45, tall=.6, leaf=(.1, .19)):
    if WEB: count, leaf = round(count * .5), [1.4 * k for k in leaf]
    random.seed(seed); rows = []
    for i in range(count): d = way(.5); d.z = abs(d.z); q = V(d.x * r, d.y * r, d.z * tall) * random.uniform(.5, 1.05); rows.append((q, d + way(.3) * .7, (random.gauss(0, .4), random.gauss(0, .4), 1), random.uniform(*leaf), clamp(.25 + .6 * q.z / tall + random.gauss(0, .15))))
    return plant(name, blades(rows, .5), tubes([[(V(0, 0, 0), .02), (V(0, 0, tall * .5), .01)]]))


def pot_plant(name, seed, stems=13, tall=.9, spread=.5, size=.42, each=5):
    """Broad pointed leaves on upright stems, as in the big planters of the pictures"""
    random.seed(seed); rows, runs = [], []
    for i in range(stems):
        a = 2.4 * i + random.uniform(-.3, .3); q = ((i + .5) / stems) ** .5; out = V(math.cos(a), math.sin(a), 0); h = tall * random.uniform(.7, 1.05) * (1.1 - .45 * q); run = [(out * spread * (.12 + .7 * q * (k / 4) ** 2) + V(0, 0, h * k / 4), .012 * (1 - .15 * k)) for k in range(5)]; runs.append(run)
        for k in range(each): t = .35 + .65 * k / max(1, each - 1); j = min(int(t * 4), 3); p = run[j][0].lerp(run[j + 1][0], t * 4 - j); b = a + (k - each / 2) * 1.15; rows.append((p, V(math.cos(b), math.sin(b), .5 + .9 * t), (0, 0, 1), size * random.uniform(.75, 1.1), random.random() * .6 + .35 * t))
    return plant(name, blades(rows, .3, droop=.6, fold=.2, steps=3 if WEB else 5), tubes(runs))


def grass_tuft(name, seed, count=60, tall=.6):
    random.seed(seed); rows = []
    for i in range(count): a = random.uniform(0, 6.283); q = random.random() ** .5 * .12; rows.append((V(math.cos(a) * q, math.sin(a) * q, 0), V(math.cos(a) * (.25 + 2.2 * q), math.sin(a) * (.25 + 2.2 * q), 1), (-math.cos(a), -math.sin(a), .2), tall * random.uniform(.6, 1.05), random.random()))
    return plant(name, blades(rows, .045, droop=.45, steps=3), tubes([[(V(0, 0, -.02), .01), (V(0, 0, .02), .01)]]))


def rock(name, seed, size=(1, .7, .55)):
    random.seed(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); cuts = [(way(.1), random.uniform(.62, .9)) for _ in range(16)]
    for v in bm.verts:
        for n, d in cuts:
            k = v.co.dot(n)
            if k > d: v.co -= n * (k - d)
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z = max(v.co.z * size[2], -.12)
    return bm
