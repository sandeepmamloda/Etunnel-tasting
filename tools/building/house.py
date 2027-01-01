# The showroom building. Every part is an object in one of the twelve layers and knows when it comes in the film (kit.put).
from lines import *
import garden, looks
M = looks.M


def sm(a, b, x): x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x)
def left_to_right(x, a, b): return lerp(a, b, clamp((x + 27) / 48))


ROUND = [(WEST, -.55), (-26.02, -.6), (-26.02, -1.6), (-25.75, -2.7), (-25.2, -3.45), (-24.7, FRONT + .4)]       # the round corner of the left wing: the slabs end within its wall


# ---------------------------------------------------------------- 01
def foundation():
    """The platform with the steps in front of the doors"""
    main = [(EDGE - .2, NORTH), (EDGE - .2, FRONT + .1), (-17.4, -3.2), (-7.4, -3.2), (7.4, -3.2), (12, -2.6), (EAST + .2, -2), (EAST + .2, BACK), (BODY - .2, BACK), (BODY - .2, NORTH)]
    put('01_Foundation', 'Base platform', soft(prism(main, .02, F0 - .06), .03), M('concrete'), -1, .3); put('01_Foundation', 'Wing platform', soft(prism([(-26.4, -.7), (-26.28, -1.9), (-25.95, -2.95), (-25.2, -3.72), (-24.4, FRONT + .1), (EDGE - .2, FRONT + .1), (EDGE - .2, NORTH), (-26.4, NORTH)], .02, F0 - .06), .03), M('concrete'), -.9, .3)
    for k in range(3): put('01_Foundation', f'Step {k + 1}', soft(box(-7.4, 7.4, -3.2 - .5 * (3 - k), -3.1, .15 * k, .15 * (k + 1) - .002), .015), M('paving'), .1 + .12 * k, .45, off=(0, -1.2, 0))


# ---------------------------------------------------------------- 02
GX, GY = (-25.6, -19.4, -13.9, -8.4, 8.4, 13.8, 18.9), (1.6, 8.8, 15.6, 22.4, 28.4)
UNDER = F1 - .27                                     # the underside of the upper slab lies above the ceiling of the canopy
built = lambda i, j: i > 1 or j < 2                  # the left wing is not as deep as the rest
def structure():
    w = .22
    for i, x in enumerate(GX):
        for j, y in enumerate(GY):
            if not built(i, j): continue
            t = left_to_right(x, -.85, .35) + .05 * j
            put('02_Structure', f'Column G{i + 1}{j + 1}', soft(box(x - w, x + w, y - w, y + w, F0, UNDER), .02, 1), M('plaster'), t, .6, grow=(1, 1, .02))
            top = C1 if x < -15 else soffit(x) - .1
            put('02_Structure', f'Column U{i + 1}{j + 1}', soft(box(x - w, x + w, y - w, y + w, F1, top), .02, 1), M('plaster'), left_to_right(x, .62, 1.32) + .03 * j, .45, grow=(1, 1, .02))
    for j, y in enumerate(GY):                        # beams across, and the curved ones under the main roof
        for i, (a, b) in enumerate(zip(GX, GX[1:])):
            if not built(i, j): continue
            put('02_Structure', f'Beam G{j + 1}{i + 1}', box(a + w, b - w, y - .15, y + .15, F1 - .75, UNDER), M('concrete'), left_to_right(a, -.2, .75) + .03 * j, .4, grow=(.02, 1, 1), pivot=(a, y, F1 - .7))
            n = 10; xs = [a + w + (b - a - 2 * w) * k / n for k in range(n + 1)]; z = (lambda x: C1 - .02) if b < -13 else (lambda x: soffit(x) - .05)
            put('02_Structure', f'Roof beam {j + 1}{i + 1}', wall([(x, z(x) - .5) for x in xs] + [(x, z(x)) for x in xs[::-1]], y - .14, y + .14), M('concrete'), left_to_right(a, 1., 1.66) + .03 * j, .3, grow=(.02, 1, 1), pivot=(a, y, z(a)))
    for i, x in enumerate(GX):
        for j, (a, b) in enumerate(zip(GY, GY[1:])):
            if built(i, j + 1): put('02_Structure', f'Long beam {i + 1}{j + 1}', box(x - .14, x + .14, a + w, b - w, F1 - .74, UNDER), M('concrete'), left_to_right(x, 0, .8) + .03 * j, .4, grow=(1, .02, 1), pivot=(x, a, F1))
    # leaning supports of the canopy, all at the slope of the band's foot
    for k, (x, y, z) in enumerate(((-10.3, -3.5, 4.86), (5.3, -3.3, 4.72))):
        d = 1.05; w0, w1 = .36, .5; P = [(x - w0, F0 if k else F0), (x + w0, F0), (x + d + w1, z), (x + d - w1, z)]
        put('02_Structure', f'Leaning support {k + 1}', soft(wall(P, y - .3, y + .3), .1, 3), M('white'), .3 + .25 * k, .5, grow=(1, 1, .02))
    # the core with its walls, still raw
    for n, (x0, x1, y0, y1) in enumerate(((9, 14.6, 27.9, 28.2), (9, 9.3, 22.6, 27.9), (14.3, 14.6, 22.6, 27.9))):
        put('02_Structure', f'Core wall {n + 1}', box(x0, x1, y0, y1, F0, 10.6), M('concrete'), .7 + .08 * n, .8, grow=(1, 1, .02))
    put('02_Structure', 'Wing wall', wall([(x + .25, z) for x, z in stone_outline(.25)], -4, -3.72), M('concrete'), .75, .9, grow=(1, 1, .02))
    put('02_Structure', 'End wall', box(14.4, 18.6, -1.9, -1.65, F1, 9.9), M('concrete'), 1.35, .5, grow=(1, 1, .02))
    # stairs, step by step
    n = 24; x0, y0, run, rise = -11.2, 11, .3, (F1 - F0) / 24
    for k in range(n): put('02_Structure', f'Stair {k + 1:02d}', box(x0 - 1.5, x0 + .1, y0 + run * k, y0 + run * (k + 1) + .04, F0 + rise * k - (.16 if k else 0), F0 + rise * (k + 1)), M('concrete'), 1.05 + .032 * k, .25, off=(0, 0, -.5), grow=(.02, 1, 1))


def stone_outline(inset=0):
    """The stone wall of the left wing in x, z: the band cuts its lower right corner, the metal fins its upper left one"""
    foot = [(p.x, p.z) for p in BAND if p.z < 4.7 and p.x < -18.4 and p.z > 0]; Rr = EDGE
    cut = spline([(-24.7, 0, 4.1), (-24.55, 0, 5), (-23.9, 0, 6.6), (-23.1, 0, 8.3), (-22.6, 0, C1)], .4)
    return [(-24.7 + inset, 0), *[(x - .1, z) for x, z in foot if x < Rr - .02], (Rr, foot[-1][1]), (Rr, C1), *[(p.x + inset, p.z) for p in cut[::-1]]]


# ---------------------------------------------------------------- 03
def plate(outline, holes, z0, z1):
    """A flat slab with openings"""
    bm = bmesh.new(); loops = []
    for pts in [outline, *holes]: v = [bm.verts.new((x, y, z0)) for x, y in pts]; loops.append([bm.edges.new((v[i], v[(i + 1) % len(v)])) for i in range(len(v))])
    bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=[e for l in loops for e in l]); bm.normal_update()
    if z1 > z0: r = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces)); bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, z1 - z0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm


def opening(grow=0, n=64):
    x, y, a, b = VOID; return [(x + (a + grow) * math.copysign(abs(math.cos(t)) ** .8, math.cos(t)), y + (b + grow) * math.copysign(abs(math.sin(t)) ** .8, math.sin(t))) for t in [2 * math.pi * i / n for i in range(n)]]


def floors():
    G = [(p.x, p.y) for p in GLASS]; cuts = (EDGE, -8.6, 8, EAST)
    for k, (a, b) in enumerate(zip(cuts, cuts[1:])): put('03_Floors', f'Ground slab {k + 1}', prism([(a, glass_y(a) if k < 2 else -.6), *([p for p in G if a < p[0] < b] if k < 2 else []), (b, glass_y(b) if k < 2 else -.6), (b, BACK), *([(BODY, BACK), (BODY, NORTH)] if k == 0 else []), (a, BACK if k else NORTH)], F0 - .06, F0), M('floor'), .15 + .15 * k, .5, grow=(1, .02, 1), pivot=(0, BACK, F0))
    put('03_Floors', 'Wing slab', prism([*ROUND, (EDGE, FRONT + .4), (EDGE, NORTH), (WEST, NORTH)], F0 - .06, F0), M('floor'), .1, .5, grow=(1, .02, 1), pivot=(0, NORTH, F0)); put('03_Floors', 'Terrace paving', prism([(EDGE + .6, -3.2), (EAST, -2), (EAST, -.6), (8, -.6), *[p for p in G if p[0] > EDGE + .6][::-1]], F0 - .06, F0 - .01), M('paving'), .3, .5, grow=(.02, 1, 1))
    edge = [(x, canopy_y(x) + .22) for x in [-18.6 + .5 * i for i in range(78)]]
    put('03_Floors', 'Upper slab', plate([*ROUND, (EDGE + .05, FRONT + .4), *edge, (EAST - .3, -2.9), (EAST - .3, BACK), (BODY, BACK), (BODY, NORTH), (WEST, NORTH)], [opening()], UNDER, F1), M('floor'), .55, .7, sweep=1)


# ---------------------------------------------------------------- 04
LINE = .09                                           # the light lines are this high
def band_section(w=.6, h=HB, r=.24): return rrect(w, h, (r, .02, .02, r), 4)
def roof():
    n = len(BAND); cut = [0, I1 // 2, I1, I2, I2 + (n - I2) // 3, n - 1]
    put('04_Roof', 'Band', sweep(BAND, band_section(), OUT), M('white'), 2.1, 1.5, draw=True)
    low = range(nearest(BAND, LOW[4]), I1 + 1); hi = range(I2 - 4, nearest(BAND, HIGH[-2]) + 1)
    inner = lambda i, s: BAND[i] - OUT[i] * .12 + OUT[i].cross((BAND[min(i + 1, n - 1)] - BAND[i - 1]).normalized()) * s * HB / 2
    gy = lambda x: glass_y(x) if x < 8 else -.6
    put('04_Roof', 'Canopy soffit', strip([V(EDGE - .1, -4.7, 4.2), *[inner(i, -1) for i in low]], [V(EDGE - .1, glass_y(EDGE) + .1, C0), *[V(BAND[i].x, gy(BAND[i].x) + .1, C0) for i in low]], 6, flip=True), M('soffit'), 2.5, .9, draw=True)
    xs = [-15 + .4 * i for i in range(89)]; front = lambda x: roof_y(x) + .1
    for name, dz, mat, flip in (('Main roof soffit', -.42, 'soffit', True), ('Main roof top', .3, 'gravel', False)):
        put('04_Roof', name, strip([V(x, front(x), roof_z(x) + dz) for x in xs], [V(x, 28.2, roof_z(x) + dz) for x in xs], 14, flip=not flip), M(mat), 2.3, .9, draw=True)
    put('04_Roof', 'Left roof edge', sweep(LEFT, rrect(.55, .8, (.24, .02, .02, .24), 4), LOUT, lambda i: (1, LTALL[i])), M('white'), 2, 1, draw=True)
    L = [(p.x - LOUT[i].x * .1, p.y - LOUT[i].y * .1) for i, p in enumerate(LEFT)]
    put('04_Roof', 'Left roof soffit', plate(L, [], C1 + .02, C1 + .02), M('soffit'), 2.15, .8, off=(0, 0, 2.5))
    put('04_Roof', 'Left roof top', plate(L, [], 10.02, 10.02), M('gravel'), 2.2, .8, off=(0, 0, 3))
    put('04_Roof', 'Roof house', box(-22.5, -14.5, 3.4, 10.4, 10, 12.7), M('ribbed'), 2.6, .7, off=(0, 0, 3))


LOUT = outward(LEFT, (-18, 5))
LTALL = [lerp(1, .55, sm(-21, -9, p.x) * (1 - sm(3, 10, p.y))) for p in LEFT]


# ---------------------------------------------------------------- 05
def facade():
    put('05_Facade', 'Stone wall', wall(stone_outline(), -4.32, -4), M('stone'), 2.7, .8, off=(0, -1.5, 0))
    # upright metal fins round the left corner of the wing
    run = spline([(-22.6, -4.3, 0), (-24.3, -4.25, 0), (-25.3, -3.95, 0), (-26.1, -3.1, 0), (-26.45, -1.9, 0), (-26.5, -.7, 0)], .36)
    for i, p in enumerate(run):
        a, b = run[max(i - 1, 0)], run[min(i + 1, len(run) - 1)]; d = (b - a).normalized(); lo = 4.1 + (p.x + 24.7) * 2.45 if p.x > -24.6 else .3
        M4 = Matrix.Translation(p) @ Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z'); put('05_Facade', f'Corner fin {i + 1:02d}', soft(box(-.05, .05, -.2, .2, lo, C1, M4), .02, 1), M('silver'), 2.8 + .03 * i, .5, off=(0, 0, 1.2), grow=(1, 1, .05))
    put('05_Facade', 'Corner wall', prism([(-24.7, -3.95), (-25.3, -3.6), (-25.9, -2.8), (-26.15, -1.6), (-26.15, -.6), (-25.9, -.6), (-25.9, -1.6), (-25.6, -2.6), (-25.1, -3.3), (-24.7, -3.6)], F0, C1), M('white'), 2.6, .6, grow=(1, 1, .02))
    put('05_Facade', 'Left side band', sweep(resample([V(WEST - .5, NORTH + .6, 4.9), V(WEST - .5, -.4, 4.9)], .8), rrect(.6, .8, (.15, .02, .02, .15), 3), V(-1, 0, 0)), M('white'), 2.5, .8, draw=True)
    for x0, x1, y0, y1, z1, n in ((BODY, EAST, BACK - .25, BACK, 10, 'Back wall'), (EAST - .25, EAST, -1.6, BACK, 10, 'Right wall'), (BODY, BODY + .25, NORTH, BACK, 10, 'Left wall'), (WEST, BODY, NORTH - .25, NORTH, C1, 'Wing back wall'))[0 if WEB else 3:]: put('05_Facade', n, box(x0, x1, y0, y1, F0, z1), M('white'), 2.5, .8, grow=(1, 1, .02))
    # the stone panel in the frame of the right end
    put('05_Facade', 'End panel', wall([(13.9, F1 + .1), (19.3, F1 + .1), (20.2, 9.9), (13.9, 10.1)], -2.35, -2), M('stone'), 3, .7, off=(0, -1.5, 0))
    put('05_Facade', 'Pier', soft(box(8, 10, -1.6, 1.2, F0, C0 + .1), .04), M('white'), 2.6, .6, grow=(1, 1, .02))
    for s, (a0, a1) in enumerate(((176, 197), (343, 364))):       # dark fins on both sides of the drum
        for k in range(8): a = math.radians(a0 + (a1 - a0) * (k + .5) / 8); x, y = DRUM[0] + (R + .05) * math.cos(a), DRUM[1] + (R + .05) * math.sin(a); put('05_Facade', f'Drum fin {s + 1}{k + 1}', box(-.18, .18, -.04, .04, F1, soffit(x), Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z')), M('dark metal'), 3.1 + .04 * k, .5, grow=(1, 1, .02))
    for k in range(6): x = 12.5 + .24 * k; put('05_Facade', f'End fin {k + 1}', box(x - .04, x + .04, -2.2, -1.85, F1, soffit(x)), M('dark metal'), 3.3 + .04 * k, .5, grow=(1, 1, .02))


# ---------------------------------------------------------------- 06
def pane(a, b, z0, z1a, z1b, name, t, away, mull=.05, deep=.13, slide=0):
    """One sheet of glass from a to b with a dark upright at a; its top may slope. slide: which way a door opens"""
    d = (b - a).normalized(); nrm = V(d.y, -d.x, 0); off = [*(nrm * away)]
    g = strip([V(a.x, a.y, z0), V(a.x, a.y, z1a)], [V(b.x, b.y, z0), V(b.x, b.y, z1b)]); put('06_Glazing', name, g, M('glass'), t, .55, off=off, smooth=0, slide=slide)
    put('06_Glazing', name + ' upright', box(-mull / 2, mull / 2, -deep / 2, deep / 2, z0, z1a, Matrix.Translation((a.x, a.y, 0)) @ Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z')), M('dark metal'), t - .25, .45, grow=(1, 1, .02), slide=slide)


def glazing():
    def run(line, wide, z0, top, name, t0, t1, away=1.4, skip=None):
        P = resample(line, wide)
        for i, (a, b) in enumerate(zip(P, P[1:])):
            if skip and skip((a + b) / 2): continue
            pane(a, b, z0, top(a), top(b), f'{name} {i + 1:02d}', lerp(t0, t1, i / max(1, len(P) - 2)), away)
    run([p for p in GLASS if p.x < -1.95], 1.55, F0, lambda p: C0 + .05, 'Hall glass left', 3.1, 3.7); run([p for p in GLASS if p.x > 1.95], 1.55, F0, lambda p: C0 + .05, 'Hall glass right', 3.3, 3.8)
    run([V(10, -.6, 0), V(19.2, -.6, 0)], 1.45, F0, lambda p: C0 + .05, 'Right wing glass', 3.3, 3.9)
    a0, a1 = math.radians(197), math.radians(343); arc = [V(DRUM[0] + R * math.cos(a0 + (a1 - a0) * i / 120), DRUM[1] + R * math.sin(a0 + (a1 - a0) * i / 120), 0) for i in range(121)]
    run(arc, 1.32, F1, lambda p: soffit(p.x), 'Drum glass', 3.2, 3.9)
    run([V(EDGE, 2.4, 0), V(-5.5, 2.4, 0)], 1.6, F1, lambda p: C1, 'Terrace glass', 3.3, 3.7); run([V(-14, 2.4, 0), V(-5.5, 2.4, 0)], 1.3, 10.02, lambda p: soffit(p.x), 'Clerestory glass', 3.5, 3.8)
    run([V(7.2, .2, 0), V(13.9, .2, 0)], 1.5, F1, lambda p: soffit(p.x), 'Upper right glass', 3.4, 4)
    for z0, z1, n in ((F0, 4.5, 'low'), (F1 + .1, C1, 'high')): run([V(WEST, NORTH, 0), V(WEST, -.6, 0)], 1.65, z0, lambda p: z1, f'Side glass {n}', 3, 3.6)
    # the sliding doors
    y = glass_y(0); put('06_Glazing', 'Door head', box(-1.98, 1.98, y - .12, y + .12, 2.95, 3.15), M('dark metal'), 3.6, .4, off=(0, 0, 1)); pane(V(-1.95, y, 0), V(1.95, y, 0), 3.15, C0 + .05, C0 + .05, 'Door light', 3.7, 1)
    for k in range(4): pane(V(-1.95 + .975 * k, y + (.06 if k in (1, 2) else 0), 0), V(-1.95 + .975 * (k + 1), y + (.06 if k in (1, 2) else 0), 0), F0, 2.95, 2.95, f'Door {k + 1}', 3.8 + .05 * k, 1, mull=.07, slide=(0, -1, 1, 0)[k])
    # the glass railing of the terrace
    i0, i1 = nearest(BAND, (-18, -4.85, 4.75)), nearest(BAND, (13.9, -3.9, 4.98)); rail = resample([BAND[i] - OUT[i] * .12 + V(0, 0, .4) for i in range(i0, i1 + 1)], .75)
    put('06_Glazing', 'Railing glass', strip(rail, [p + V(0, 0, .98) for p in rail]), M('rail glass'), 3.9, .5, off=(0, 0, .0), draw=True)
    put('06_Glazing', 'Railing top', sweep([p + V(0, 0, 1) for p in rail], rrect(.05, .045, .01, 1), outward(rail)), M('silver'), 4, .5, draw=True)


# ---------------------------------------------------------------- 12
def lights():
    n = len(BAND); up = lambda i: OUT[i].cross((BAND[min(i + 1, n - 1)] - BAND[max(i - 1, 0)]).normalized())
    def under(ids, side, name, t, line=BAND, out=OUT, tall=[1] * 9999, u=up, h=HB, w=.1): put('12_Lighting', name, sweep([line[i] + u(i) * side * (h / 2 * tall[i] + LINE / 2) + out[i] * .1 for i in ids], rrect(w, LINE, 0, 0), [out[i] for i in ids]), M('warm line'), t, 1, draw=True)
    under(range(2, I1 + 3), -1, 'Canopy line', 7.1); under(range(I1 + 4, nearest(BAND, HIGH[-2])), 1, 'Roof line', 7)
    m = len(LEFT); under(range(0, m), -1, 'Left roof line', 7, LEFT, LOUT, LTALL, lambda i: V(0, 0, 1), .8)
    put('12_Lighting', 'Atrium ring', ring(4.3, 4.6, 9.7, 9.84, 128, (DRUM[0], DRUM[1] + .4)), M('ring light'), 7.4, .8, draw=True)


def fingerprint():
    """The emblem: the ridges of a finger print as raised metal lines, about 1.9 x 2.1 m round the origin"""
    bm = None; s = .152; legs = [(.42, .42), (.62, .3), (.38, .8), (.88, .52), (.55, .95), (.84, .3), (.26, .66)]; gaps = {2: (52, 74), 3: (104, 124), 4: (30, 44), 5: (128, 146), 6: (72, 86)}
    for k, (left, right) in enumerate(legs):
        r = s * k; bend = lambda y: r * (1 - .2 * (y / 1.05) ** 2); runs = []
        if k == 0: runs = [[V(0, 0, .05 - .47 * i / 5) for i in range(6)]]
        else:
            a = [V(-bend(y), 0, y) for y in [-left + left * i / 7 for i in range(7)]]; b = [V(bend(y), 0, y) for y in [-right * i / 7 for i in range(1, 8)]]; n = 10 + 4 * k; top = [(180 - 180 * i / n) for i in range(n + 1)]; at = lambda t: V(r * math.cos(math.radians(t)), 0, r * 1.06 * math.sin(math.radians(t)))
            if k in gaps: g0, g1 = gaps[k]; runs = [a + [at(t) for t in top if t > g1], [at(t) for t in top if t < g0] + b]
            else: runs = [a + [at(t) for t in top] + b]
        for pts in runs: q = sweep([p + V(0, 0, .02) for p in pts], rrect(.055, .088, (.025, .01, .01, .025), 2), V(0, -1, 0)); bm = both(bm, q) if bm else q
    return bm


def details():
    """What makes the shell a finished front: emblem, words, small lamps, the rooms of the upper floor"""
    b = fingerprint(); b.transform(Matrix.Translation((-22.05, -4.39, 7.62))); put('05_Facade', 'Emblem', b, M('emblem'), 3.9, .5, off=(0, -.6, 0))
    for i, t in enumerate(('Biometric', 'Product', 'Showroom')): put('05_Facade', f'Words {i + 1}', words(t, .93, .05, face_to((-23.25, -4.325, 5.8 - .66 * i), (1, 0, 0), (0, 0, 1))), M('letters'), 4 + .08 * i, .4, off=(0, -.5, 0))
    put('12_Lighting', 'Wall line', box(-23.25, -20.55, -4.36, -4.32, 4.2, 4.245), M('warm line'), 7.3, .6, grow=(.02, 1, 1))
    put('05_Facade', 'End panel logo', logo(.95, .05, face_to((16.9, -2.36, 7.9), (1, 0, 0), (0, 0, 1)), mark=True), M('letters'), 4.1, .4, off=(0, -.5, 0))
    for k in range(3): put('12_Lighting', f'Step line {k + 1}', box(-7.35, 7.35, -3.2 - .5 * (3 - k) - .012, -3.2 - .5 * (3 - k) + .01, .15 * (k + 1) - .05, .15 * (k + 1) - .02), M('warm line'), 7.2 + .1 * k, .5, grow=(.02, 1, 1))
    for k, (x, y, z) in enumerate(((-10.3, -3.5, 4.86), (5.3, -3.3, 4.72))): put('12_Lighting', f'Support line {k + 1}', wall([(x + .40, F0 + .02), (x + .45, F0 + .02), (x + 1.05 + .55, z - .05), (x + 1.05 + .5, z - .05)], y - .33, y - .28), M('warm line'), 7.4, .5, grow=(1, 1, .02))
    lamp = lambda n, x, y, z, t: put('12_Lighting', n, lathe([(0, 0), (.07, 0), (.07, .03), (0, .03)], 14, (x, y, z - .035)), M('down light'), t, .3)
    for i in range(11): x = -16.5 + 3.1 * i; y = lerp(canopy_y(x), glass_y(x) if x < 8 else -.6, .42); lamp(f'Canopy lamp {i + 1}', x, y, lerp(canopy_z(x) - HB / 2, C0, .48), 7.3 + .03 * i)
    for i in range(9): x = -9 + 3.2 * i; lamp(f'Roof lamp {i + 1}', x, roof_y(x) + 2, soffit(x), 7.4 + .03 * i)
    # the upper floor as it shows through the glass
    up = '07_Interior'; put(up, 'Upper back wall', box(-18.9, EAST - .4, 9.2, 9.4, F1, 9.4), M('white'), 1.3, .6, grow=(1, 1, .02))
    for i, (x0, x1) in enumerate(((-17, -12.5), (-4.4, -1), (9.5, 13))): slats(up, f'Upper slats {i + 1}', x0, x1, 9.12, F1, 9.4, 4.9)
    put(up, 'Upper marble', box(-11.8, -6.2, 9.1, 9.2, F1, 9.4), M('marble'), 4.9, .5); arc = [V(DRUM[0] + 5 * math.cos(a), DRUM[1] + .6 + 5 * math.sin(a), 0) for a in [math.radians(22 + 3 * i) for i in range(19)]]
    put(up, 'Atrium screen', strip([p + V(0, 0, F1 + .45) for p in arc], [p + V(0, 0, 9.4) for p in arc], flip=True), M('wave screen'), 5.6, .6, grow=(1, 1, .02)); put(up, 'Atrium screen back', strip([p * 1.012 + V(0, 0, F1) for p in arc], [p * 1.012 + V(0, 0, 9.5) for p in arc]), M('anthracite'), 5.4, .6, grow=(1, 1, .02))
    for i, (x0, x1) in enumerate(((-18, -6), (7.6, 18))): put('12_Lighting', f'Upper ceiling line {i + 1}', box(x0, x1, 5.2, 5.28, 9.3 if i == 0 else 10.2, 9.36 if i == 0 else 10.26), M('warm line'), 7.5, .6, grow=(.02, 1, 1))


def slats(layer, name, x0, x1, y, z0, z1, t, step=.115, wide=.06, deep=.07, turn=None, mat='walnut'):
    """Upright wooden slats before a wall that looks to -y (or turned about z by `turn` = (x, y, angle))"""
    bm = None; n = max(1, round((x1 - x0) / step))
    for i in range(n): x = x0 + (x1 - x0) * (i + .5) / n; b = slat(x - wide / 2, x + wide / 2, y, y - deep, z0, z1); bm = both(bm, b) if bm else b
    if turn: bm.transform(Matrix.Translation((turn[0], turn[1], 0)) @ Matrix.Rotation(turn[2], 4, 'Z') @ Matrix.Translation((-x0, -y, 0)))
    return put(layer, name, bm, M(mat), t, .6, grow=(1, 1, .02))


def build():
    empty_file(); foundation(); structure(); floors(); roof(); facade(); glazing(); lights(); details(); garden.build()
    if not WEB: import rear; rear.build()          # the other sides, for the Blender file
