# The sides of the building that the film never shows: the rear, the right side, the part behind the left wing and the roof.
# After the rear, side and aerial pictures of the references, on the same footprint, floors and roof line as the front.
# Only the Blender file has them; the website would load them for nothing.
from lines import *
import looks
M = looks.M
SHELL, PANES, INSIDE, LAMPS = '05_Facade', '06_Glazing', '07_Interior', '12_Lighting'
# Each side in measures of its own: x to the right as one looks at it, y into the building, z up
REAR = Matrix.Translation((0, BACK, 0)) @ Matrix.Rotation(math.pi, 4, 'Z')
RIGHT = Matrix.Translation((EAST, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')
BEHIND = Matrix.Translation((BODY, 0, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z')
TOP = soffit(19.4)                                   # the roof's underside at its low right end


def moved(bm, R): bm.transform(R); return bm
def many(shapes):
    out = None
    for b in shapes: out = both(out, b) if out else b
    return out


def panes(name, R, x0, x1, z0, z1, t, mat='frosted', wide=1.5, rail=None, out=.1):
    """A row of panes in dark frames, standing a little before the wall"""
    n = max(1, round((x1 - x0) / wide)); xs = [lerp(x0, x1, i / n) for i in range(n + 1)]; top = z1 if callable(z1) else lambda x: z1
    w = R.to_3x3() @ V(0, -1, 0); put(PANES, name + ' panes', many([moved(strip([V(a, -out, z0), V(a, -out, top(a))], [V(b, -out, z0), V(b, -out, top(b))]), R) for a, b in zip(xs, xs[1:])]), M(mat), t, .6, off=[*(w * 1.2)], smooth=0)
    bars = [box(x - .03, x + .03, -out - .09, .02, z0, top(x), R) for x in xs]; bars += [box(x0, x1, -out - .07, .02, z - .04, z + .04, R) for z in ([z0 + .04] + ([rail] if rail else []) + ([] if callable(z1) else [z1 - .04]))]
    put(PANES, name + ' frame', many(bars), M('dark metal'), t - .3, .5, grow=(1, 1, .02))


def fins(name, R, x0, x1, z0, z1, t, step=.34):
    n = max(1, round((x1 - x0) / step)); put(SHELL, name, many([box(x - .045, x + .045, -.4, -.02, z0, z1, R) for x in [lerp(x0, x1, (i + .5) / n) for i in range(n)]]), M('silver'), t, .7, grow=(1, 1, .02))


def walls():
    """The white walls; that of the rear opens on the upper floor onto a lounge"""
    a, b = -8.8, 8.1                                  # the opening, as seen from behind: between the core and the left end
    roofline = lambda p, q, n=24: [(x, soffit(-x) + .05) for x in [lerp(p, q, i / n) for i in range(n + 1)]]
    def piece(name, p, q, z0, t): put(SHELL, name, moved(wall([(p, z0), (q, z0)] + roofline(p, q)[::-1], 0, .25), REAR), M('white'), t, .8, grow=(1, 1, .02))
    put(SHELL, 'Back wall', box(-EAST, -BODY, 0, .25, F0, F1 + .1, REAR), M('white'), 2.5, .8, grow=(1, 1, .02)); piece('Back wall left', -EAST, a, F1 + .1, 2.6); piece('Back wall right', b, -BODY, F1 + .1, 2.6)
    put(INSIDE, 'Rear lounge wall', moved(both(wall([(a - .1, F1), (b + .1, F1)] + roofline(a - .1, b + .1)[::-1], 4.4, 4.6), both(box(a - .2, a, .25, 4.5, F1, soffit(-a) + .05), box(b, b + .2, .25, 4.5, F1, soffit(-b) + .05))), REAR), M('white'), 2.4, .6, grow=(1, 1, .02))
    for i, (x0, x1) in enumerate(((-8.3, -5.5), (-1.9, 1.9), (4.7, 7.6))): put(INSIDE, f'Rear lounge slats {i + 1}', moved(many([box(x - .03, x + .03, 4.32, 4.4, F1, 9.5) for x in [lerp(x0, x1, (k + .5) / round((x1 - x0) / .13)) for k in range(round((x1 - x0) / .13))]]), REAR), M('walnut'), 4.9, .6, grow=(1, 1, .02))
    for i, (p, q, y) in enumerate(((-8.3, 7.6, 1.3), (-8.3, 7.6, 3.7))): put(LAMPS, f'Rear lounge line {i + 1}', box(p, q, y, y + .1, 9.55, 9.62, REAR), M('warm line'), 7.5, .6, grow=(.02, 1, 1))
    for i, (x, r) in enumerate(((-6.4, .8), (-.6, .9), (5, .8))):
        put('08_Furniture', f'Rear lounge table {i + 1}', moved(lathe([(0, .02), (.3, .02), (.3, .05), (.05, .08), (.05, .7), (r, .71), (r, .75), (0, .75)], 36, (x, 2.4, F1)), REAR), M('white'), 5.8, .5, off=(0, 0, .6))
        for k in range(4): c = math.pi / 2 * k + .6; put('08_Furniture', f'Rear lounge seat {i + 1}{k + 1}', moved(lathe([(0, 0), (.24, 0), (.3, .2), (.3, .42), (0, .46)], 24, (x + 1.25 * math.cos(c), 2.4 + 1.1 * math.sin(c), F1)), REAR), M('cloth'), 5.9 + .03 * k, .5, off=(0, 0, .6))
    for name, R, p, q in (('Right wall', RIGHT, -1.6, BACK), ('Left wall', BEHIND, -BACK, -NORTH)): put(SHELL, name, box(p, q, 0, .25, F0, TOP + .05, R), M('white'), 2.5, .8, grow=(1, 1, .02))


def bands():
    """The white edge of the roof and that of the upper floor go on round the building, each with its line of light"""
    zr = roof_z(19.6); z = lambda x: roof_z(clamp(x, -15, 19.6))
    edge = spline([(-15.2, 27, 10.5), (-15.2, 28.3, 10.5), (-14.9, 29.3, 10.52), (-13.9, 29.85, z(-13.9)), *[(x, 29.9, z(x)) for x in (-12, -10, -8, -6, -5, -4, -3, -2, -1, 0, 2, 4, 6, 8, 11, 14, 17)], (19, 29.85, z(19)), (20.1, 29.4, zr), (20.55, 28.3, zr), (20.6, 26, zr), (20.6, 12, zr), (20.6, -1.5, zr), (20.5, -2.9, zr)], .35)
    low = spline([(19.2, -3, 4.95), (19.75, -2.6, 4.95), (19.95, -1.4, 4.95), (19.95, 10, 4.95), (19.95, 27.6, 4.95), (19.7, 28.9, 4.95), (18.6, 29.55, 4.95), (10, 29.6, 4.95), (0, 29.6, 4.95), (-12.8, 29.6, 4.95), (-14.2, 29.2, 4.95), (-14.75, 28, 4.95), (-14.75, 20, 4.95), (-14.75, 10.1, 4.95)], .35)
    for name, line, high, t in (('roof', edge, HB, 2.2), ('floor', low, .8, 2.3)):
        out = outward(line, (2.6, 14)); put('04_Roof' if name == 'roof' else SHELL, f'Rear {name} band', sweep(line, band_section_(high), out), M('white'), t, 1.4, draw=True)
        put(LAMPS, f'Rear {name} line', sweep([p + out[i] * .1 - V(0, 0, high / 2 + .045) for i, p in enumerate(line)], rrect(.1, .09, 0, 0), out), M('warm line'), 7.1, 1, draw=True)
    put('04_Roof', 'Wing roof rear edge', sweep(resample([V(-27.3, 10.95, 9.8), V(-15.1, 10.95, 9.8)], .8), rrect(.55, .8, (.24, .02, .02, .24), 4), V(0, 1, 0)), M('white'), 2.4, .8, draw=True); put(LAMPS, 'Wing roof rear line', box(-27.2, -15.1, 11, 11.1, 9.31, 9.4), M('warm line'), 7.1, .8, grow=(.02, 1, 1))
    put(SHELL, 'Wing rear band', sweep(resample([V(WEST - .55, 9.85, 4.95), V(-15, 9.85, 4.95)], .8), band_section_(.8), V(0, 1, 0)), M('white'), 2.5, .8, draw=True)
    xs = [lerp(-15, 20.5, i / 88) for i in range(89)]                                # the roof over the rear wall
    for name, dz, mat, flip in (('soffit', -.42, 'soffit', True), ('top', .3, 'gravel', False)): put('04_Roof', f'Rear roof {name}', strip([V(x, 28.15, z(x) + dz) for x in xs], [V(x, 29.75, z(x) + dz) for x in xs], 2, flip=not flip), M(mat), 2.4, .8, draw=True)
    ys = [-2.6, 5, 12, 20, 28.2]
    for name, dz, mat, flip in (('soffit', -.42, 'soffit', True), ('top', .3, 'gravel', False)): put('04_Roof', f'Right roof {name}', strip([V(20.15, y, zr + dz) for y in ys], [V(20.55, y, zr + dz) for y in ys], 1, flip=flip), M(mat), 2.4, .8)


band_section_ = lambda h, w=.6, r=.2: rrect(w, h, (r, .02, .02, r), 4)


def rear():
    panes('Rear lounge', REAR, -8.8, 8.1, F1 + .1, lambda x: soffit(-x), 3.3, 'glass', 1.53, 8.1, -.1); panes('Rear core', REAR, -13.3, -8.8, F1 + .1, lambda x: soffit(-x), 3.2, 'frosted', 1.5, 8.1, .05)
    panes('Rear hall', REAR, -13, 8, F0 + .05, 4.5, 3.2, 'frosted', 1.5, 3.1)
    fins('Rear fins above', REAR, 8.3, 14, F1 + .15, TOP + .02, 2.9); fins('Rear fins below', REAR, 11.5, 14, F0, 4.5, 2.8)
    # the service door with its small roof
    put(SHELL, 'Service door', box(8.7, 10.9, -.06, .02, F0, F0 + 2.5, REAR), M('dark metal'), 3.5, .5, grow=(1, 1, .02)); put(SHELL, 'Service door leaves', both(box(8.78, 9.77, -.1, -.05, F0 + .04, F0 + 2.42, REAR), box(9.83, 10.82, -.1, -.05, F0 + .04, F0 + 2.42, REAR)), M('silver'), 3.6, .5, grow=(1, 1, .02))
    put(SHELL, 'Service roof', soft(box(8.4, 11.2, -1.5, .02, F0 + 2.75, F0 + 2.9, REAR), .03, 1), M('white'), 3.3, .5, off=(0, 1, 0)); put(LAMPS, 'Service line', box(8.6, 11, -1.4, -1.34, F0 + 2.7, F0 + 2.74, REAR), M('warm line'), 7.3, .5, grow=(.02, 1, 1)); put('01_Foundation', 'Service step', soft(box(8.4, 11.2, -1.6, .1, .02, F0 - .02, REAR), .02, 1), M('paving'), .2, .4)
    # the stone wall at the end, slanted as that of the front, with the company's name
    put(SHELL, 'Rear stone wall', moved(soft(wall([(-19.9, 0), (-15.6, 0), (-14.1, 4.1), (-13.5, 7.2), (-13.3, TOP + .02), (-19.9, TOP + .02)], -1.02, 0), .03, 1), REAR), M('stone'), 2.8, .8, off=(0, 1.5, 0))
    face = lambda x, z: REAR @ face_to((x, -1.025, z), (1, 0, 0), (0, 0, 1))
    put(SHELL, 'Rear logo', logo(3.7, .06, face(-16.9, 8.35)), M('letters'), 3.9, .4, off=(0, .6, 0))
    for i, t in enumerate(('Biometric', 'Product', 'Showroom')): put(SHELL, f'Rear words {i + 1}', words(t, .62, .05, face(-18.7, 7.15 - .46 * i)), M('letters'), 4 + .08 * i, .4, off=(0, .5, 0))
    put(LAMPS, 'Rear wall line', box(-18.7, -16.6, -1.06, -1.02, 5.78, 5.82, REAR), M('warm line'), 7.3, .6, grow=(.02, 1, 1))
    rail = [V(x, BACK + .72, 5.35) for x in [lerp(-8, 13.2, i / 28) for i in range(29)]]; put(PANES, 'Rear railing glass', strip(rail, [p + V(0, 0, .95) for p in rail]), M('rail glass'), 3.9, .5, draw=True); put(PANES, 'Rear railing top', sweep([p + V(0, 0, .97) for p in rail], rrect(.05, .045, .01, 1), V(0, 1, 0)), M('silver'), 4, .5, draw=True)


def sides():
    panes('Right side low', RIGHT, .4, 15.4, F0 + .05, 4.5, 3.2, 'frosted', 1.5, 3.1); panes('Right side high', RIGHT, 3, 18, F1 + .3, TOP - .3, 3.3, 'frosted', 1.5, 7.9); fins('Right fins low', RIGHT, 16, 22.4, F0, 4.5, 2.9); fins('Right fins high', RIGHT, 18.6, 24.5, F1 + .1, TOP, 3)
    panes('Behind low', BEHIND, -27.5, -18.5, F0 + .05, 4.5, 3.2, 'frosted', 1.5, 3.1); panes('Behind high', BEHIND, -27.5, -15.5, F1 + .3, TOP - .3, 3.3, 'frosted', 1.5, 7.9); fins('Behind fins', BEHIND, -14.8, -9.8, F1 + .1, TOP, 3); fins('Behind fins low', BEHIND, -17.6, -12.4, F0, 4.5, 2.9)
    W = Matrix.Translation((0, NORTH, 0)) @ Matrix.Rotation(math.pi, 4, 'Z'); panes('Wing rear', W, 15, 25.4, F1 + .3, C1 - .2, 3.2, 'frosted', 1.5, 7.9); panes('Wing rear low', W, 18, 25.4, F0 + .05, 4.5, 3.2, 'frosted', 1.5, 3.1)


def on_roof(): 
    """A long roof light with its edge of light, two planters, and the machines at the rear"""
    at = lambda x, y, up: V(x, y, roof_z(x) + .3 + up); frame = [(p[0], p[1]) for p in resample([V(x, y, 0) for x, y in [*rrect(11, 5.4, 1.6, 8, 7.6, 11.5)] + [rrect(11, 5.4, 1.6, 8, 7.6, 11.5)[0]]], .35)[:-1]]
    line = [at(x, y, .2) for x, y in frame]; out = outward(line, (7.6, 11.5)); put('04_Roof', 'Roof light edge', sweep(line, rrect(.34, .5, .08, 3), out, closed=True), M('white'), 2.9, .8, draw=True); put(LAMPS, 'Roof light line', sweep([p - out[i] * .23 + V(0, 0, .2) for i, p in enumerate(line)], rrect(.06, .07, 0, 0), out, closed=True), M('warm line'), 7.4, .8, draw=True)
    half = lambda x: 2.55 - (max(0, abs(x - 7.6) - 3.85) ** 2 / 3.3 if abs(x - 7.6) > 3.85 else 0); xs = [lerp(2.3, 12.9, i / 20) for i in range(21)]
    put(PANES, 'Roof light panes', strip([at(x, 11.5 - half(x), .12) for x in xs], [at(x, 11.5 + half(x), .12) for x in xs]), M('frosted'), 3.3, .6, smooth=0); put('04_Roof', 'Roof light blades', many([box(x - .05, x + .05, 11.5 - half(x), 11.5 + half(x), roof_z(x) + .5, roof_z(x) + .68) for x in [lerp(2.6, 12.6, i / 24) for i in range(25)]]), M('dark metal'), 3.4, .6, grow=(1, .02, 1))
    for i, (x, y, w, d) in enumerate(((-10.2, 20, 5.2, 3), (15.8, 23.6, 5, 3.2))):
        z = roof_z(x) - .15; put('04_Roof', f'Roof planter {i + 1}', soft(prism(rrect(w, d, .7, 6, x, y), z, z + .95), .03, 1), M('white'), 3, .6, grow=(1, 1, .02)); put('11_Landscaping', f'Roof earth {i + 1}', prism(rrect(w - .3, d - .3, .6, 6, x, y), z + .9, z + .97), M('earth'), 6, .4)
    for i, (x, y) in enumerate(((1.5, 22), (4.6, 22), (7.7, 22))): z = roof_z(x) - .2; put('04_Roof', f'Machine {i + 1}', soft(box(x - 1.2, x + 1.2, y - 1, y + 1, z, z + 1.75), .05, 1), M('ribbed'), 3.1 + .05 * i, .5, grow=(1, 1, .02)); put('04_Roof', f'Machine fan {i + 1}', lathe([(0, 0), (.72, 0), (.72, .12), (.6, .12), (.6, .04), (0, .04)], 36, (x, y, z + 1.75)), M('dark metal'), 3.3, .4)


def garden_():
    """A lawn to the wood, with a bed along the wall"""
    random.seed(23); kinds = {k: [o for o in bpy.data.objects if o.get('model') and o.name.startswith(k)] for k in ('Shrub', 'Tree', 'Small tree', 'Grass tuft')}; n = 0
    def at(kind, x, y, size, z=.08):
        nonlocal n; o = random.choice(kinds[kind]); n += 1; again(o, Matrix.Translation((x, y, z)) @ Matrix.Rotation(random.uniform(0, 6.28), 4, 'Z') @ Matrix.Scale(size * random.uniform(.9, 1.1), 4), f'Rear {kind.lower()} {n}', born=o['born'] + random.uniform(-.1, .5), model=0)
    lawn = lambda name, pts, r, lo, hi: put('11_Landscaping', name, prism(fillet(pts, r, 10), lo, hi), M('lawn'), 6, .6, grow=(1, 1, .02))
    lawn('Rear lawn', [(-34, 34.6), (34, 34.6), (34, 62), (-34, 62)], 3, .01, .1); lawn('Right lawn', [(40, -8), (74, -8), (74, 62), (40, 62)], 3, .01, .1); lawn('Left lawn', [(-78, -6), (-46, -6), (-46, 62), (-78, 62)], 3, .01, .1); lawn('Front lawn', [(-78, -92), (74, -92), (74, -64), (-78, -64)], 3, .01, .1)
    lawn('Rear bed', [(-8.2, 30.5), (13.4, 30.5), (13.4, 32.3), (-8.2, 32.3)], .8, .01, .14); lawn('Right bed', [(21.6, 14.4), (23.6, 14.4), (23.6, 28.5), (21.6, 28.5)], .8, .01, .14)
    for i in range(30): at('Shrub', lerp(-7.6, 12.8, (i + .5) / 30) + random.uniform(-.2, .2), random.uniform(31, 31.9), random.uniform(.7, 1.3), .1)
    for i in range(16): at('Shrub', random.uniform(22.1, 23.1), lerp(15, 28, (i + .5) / 16), random.uniform(.8, 1.4), .1)
    for x, y, s in ((-6.6, 31.5, .85), (2.6, 31.5, .8), (11.6, 31.5, .85), (-20, 37, 1.3), (-27, 41, 1.6), (18.5, 37, 1.2), (26, 39, 1.5)): at('Tree', x, y, s)
    for x, y in ((-10.2, 20), (15.8, 23.6)):
        for i in range(9): at('Shrub', x + random.uniform(-1.9, 1.9), y + random.uniform(-.9, .9), random.uniform(.8, 1.4), roof_z(x) + .75)
        at('Small tree', x + random.uniform(-.8, .8), y, .9, roof_z(x) + .75)
    for i, x in enumerate((-17, -7.5, 2.5, 12.5, 21)):
        p = (x, 33.4, 0); put('11_Landscaping', f'Rear bollard {i + 1}', both(lathe([(0, 0), (.095, 0), (.095, .42), (0, .42)], 20, p), lathe([(0, .78), (.1, .78), (.1, .84), (0, .84)], 20, p)), M('dark metal'), 6.3, .4, grow=(1, 1, .02)); put(LAMPS, f'Rear bollard light {i + 1}', lathe([(0, .42), (.085, .42), (.085, .78), (0, .78)], 20, p), M('warm lamp'), 7.3, .5)


def lamps():
    """Warm light in the lounge, under the edges, on the stone wall and in the trees"""
    from hall import lamp
    lamp('Rear lounge light', (.4, 26.6, 9.5), (.4, 26.6, 0), 900, '#ffe4c4', size=(15, 3)); lamp('Rear band light', (2.5, 29.5, 4.45), (2.5, 29.15, 0), 420, '#ffdcb4', size=(21, .15)); lamp('Rear roof light', (-10.8, 29.6, 9.9), (-10.8, 29.1, 5), 130, '#ffdcb4', size=(5, .15))
    lamp('Right band light', (19.8, 11, 4.45), (19.5, 11, 0), 380, '#ffdcb4', size=(.15, 22)); lamp('Right roof light', (20.3, 13.5, 9.8), (19.5, 13.5, 5), 300, '#ffdcb4', size=(.15, 21)); lamp('Behind band light', (-14.6, 20, 4.45), (-14.3, 20, 0), 260, '#ffdcb4', size=(.15, 16)); lamp('Behind roof light', (-14.9, 20, 9.8), (-14.3, 20, 5), 220, '#ffdcb4', size=(.15, 16))
    lamp('Wing rear light', (-21, 10.6, 9.25), (-21, 9.5, 5), 160, '#ffdcb4', size=(10, .15)); lamp('Wing rear light low', (-21, 9.8, 4.45), (-21, 9.5, 0), 120, '#ffdcb4', size=(9, .15))
    for i, x in enumerate((15.6, 17.4, 19)): lamp(f'Rear wall light {i + 1}', (x, 32.4, .25), (x, 30.1, 5.2), 330, '#ffcf9c', 'SPOT', spot_size=math.radians(78), spot_blend=1, shadow_soft_size=.06)
    for i, (x, y) in enumerate(((-6.6, 31.5), (2.6, 31.5), (11.6, 31.5), (-20, 37), (18.5, 37))): lamp(f'Rear tree light {i + 1}', (x + .4, y + 1, .2), (x, y, 3), 900, '#ffc98e', 'SPOT', spot_size=math.radians(85), spot_blend=1, shadow_soft_size=.06)


def build(): walls(); bands(); rear(); sides(); on_roof(); garden_(); lamps()
