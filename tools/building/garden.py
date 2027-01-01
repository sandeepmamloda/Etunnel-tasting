# The ground in front of the building and everything that grows there. Places are read off the approved picture.
from lines import *
import green, looks
M = looks.M
CAM = ((-38, -46.2, 1.4), math.radians(32), 2100, 887, 628)      # the picture's camera: place, turn, focal length and middle in its pixels


def spot(u, v, z=0.):
    """The place on the ground (or at height z) that the picture shows at pixel u, v"""
    (x, y, e), a, f, cx, y0 = CAM; d = f * (z - e) / (y0 - v); l = (u - cx) * d / f; return V(x + d * math.sin(a) + l * math.cos(a), y + d * math.cos(a) - l * math.sin(a), z)


def bed(name, pts, born, curb=.24, high=.16, lawn='lawn', slope=0.):
    """A lawn inside a stone edge"""
    line = resample([*spline([*pts, pts[0]], .5)], .5)[:-1]; outline = [(p.x, p.y) for p in line]; put('11_Landscaping', name + ' lawn', prism(outline, .02, high - .03), M(lawn), born, .6, grow=(1, 1, .02))
    put('11_Landscaping', name + ' curb', sweep([V(p.x, p.y, high / 2 + .005) for p in line], rrect(curb, high, .03, 2), outward(line, sum((Vector(p) for p in line), V(0, 0, 0)) / len(line)), closed=True), M('curb'), born - .2, .6, draw=True)


def plants():
    """Each plant once, out of sight of the camera; `again` sets them out"""
    P = {}
    def add(k, me, born): o = put('11_Landscaping', k, me, [M('leaf'), M('bark')], born, .7, grow=(.02, .02, .02), pivot=(0, 0, 0), smooth=0); o['model'] = 1; P[k] = o
    for i in range(3): add(f'Tree {i + 1}', green.tree(f'Tree {i + 1}', 3 + i, 5, 6400, (.14, .24)), 6.2)
    add('Far tree 1', green.tree('Far tree 1', 8, 5, 2200, (.26, .42)), 6)
    for i in range(2): add(f'Small tree {i + 1}', green.tree(f'Small tree {i + 1}', 21 + i, 2.1, 1900, (.09, .16), 2, 1.15), 6.3)
    for i in range(3): add(f'Shrub {i + 1}', green.shrub(f'Shrub {i + 1}', 40 + i), 6.5)
    for i in range(2): add(f'Broad plant {i + 1}', green.pot_plant(f'Broad plant {i + 1}', 60 + i), 6.4)
    add('Grass tuft', green.grass_tuft('Grass tuft', 70), 6.6); return P


def set_out(P):
    random.seed(5); count = {}
    def at(kind, p, size=1., z=0., born=None):
        k = kind if kind in P else f'{kind} {random.choice([n for n in P if n.startswith(kind)])[-1]}'; count[k] = count.get(k, 0) + 1; o = P[k]; M4 = Matrix.Translation((p[0], p[1], z)) @ Matrix.Rotation(random.uniform(0, 6.28), 4, 'Z') @ Matrix.Scale(size * random.uniform(.92, 1.08), 4)
        return again(o, M4, f'{k} no {count[k]}', born=(o['born'] + random.uniform(-.1, .5)) if born is None else born, model=0)
    # the bed along the stone wall with its two trees, the sign's island, the right island, the planters
    at('Tree', (-25.9, -6.2), .98); at('Tree', (-31.5, 2.5), 1.25); at('Tree', (-34, 9), 1.5); at('Tree', (-36.5, -3), 1.1); at('Tree', (-41, 6), 1.5)
    for i in range(17): at('Shrub', (random.uniform(-27.3, -20.3), random.uniform(-6.4, -4.9)), random.uniform(.8, 1.5), .1)
    for i in range(13): at('Shrub', (random.uniform(-33, -28), random.uniform(-8, 8)), random.uniform(1, 1.9), .05)
    for u, v, s in ((40, 720, 1.5), (18, 690, 1.7), (70, 790, 1.1), (300, 782, .9), (20, 800, 1.3), (655, 742, 1.15), (690, 735, 1.05), (745, 728, 1.2), (770, 718, 1.25), (715, 750, .8), (640, 755, .9), (800, 722, .8)): at('Shrub', spot(u, v, .13), s, .1)
    for u, v, s in ((110, 800, 1), (62, 770, 1.2), (660, 760, .9), (700, 752, .8), (350, 792, .8), (30, 830, 1)): at('Grass tuft', spot(u, v, .13), s, .1)
    for u, v, s in ((1700, 712, .9), (1745, 705, 1.1), (1765, 716, .9), (1725, 702, .8), (1650, 716, .6)): at('Shrub', spot(u, v, .13), s, .1)
    for x in [-16.4 + 1.02 * i for i in range(9)]: at('Shrub', (x + random.uniform(-.2, .2), -3.72 + random.uniform(-.12, .12)), random.uniform(.75, 1.2), .5)
    for x in (-9.3, -14.4): at('Small tree', (x, -3.75), .62, .5)
    for x in [8.2 + .9 * i for i in range(5)]: at('Shrub', (x, -3.5 + random.uniform(-.1, .1)), random.uniform(.8, 1.2), .5)
    at('Small tree', (8.9, -3.5), .62, .5)
    for i in range(12): at('Shrub', (random.uniform(13, 21.5), random.uniform(-4.6, -3.2)), random.uniform(.8, 1.4), .1)
    for p, s in (((23.6, -3.4), 1.02), ((27, 2), 1.3), ((31, 8), 1.6), ((26, 12), 1.5), ((35, 1), 1.4)): at('Tree', p, s)
    for i in range(10): at('Shrub', (random.uniform(21.5, 28), random.uniform(-4.5, 0)), random.uniform(1, 1.8), .05)
    for x, y in ((-16.9, -3.1), (8.8, -2.2)): at('Small tree', (x, y), 1, F1 + .5)
    for i in range(9): at('Shrub', (-18.2 + .5 * i, -1.5 + .12 * i + random.uniform(-.2, .2)), random.uniform(1, 1.6), 10.1)
    at('Small tree', (-17, -.6), .8, 10.1); at('Small tree', (-15.3, -.3), .7, 10.1)
    for i in range(46): x = -75 + 3.9 * i; at('Far tree', (x + random.uniform(-1, 1), (26 if x < -18 or x > 24 else 40) + random.uniform(0, 16)), random.uniform(1.25, 2))      # the wood behind


def grass(name, outline, count, high=.13):
    """Single blades on the part of a lawn that is close to the picture's camera, fewer and fewer further off"""
    random.seed(17); eye = V(*CAM[0]); X, Y = [p.x for p in outline], [p.y for p in outline]; rows = []; n = len(outline)
    def within(x, y): return sum((Y[i] > y) != (Y[i - 1] > y) and x < (X[i - 1] - X[i]) * (y - Y[i]) / (Y[i - 1] - Y[i]) + X[i] for i in range(n)) % 2 == 1
    if WEB: count = round(count * .55)
    while len(rows) < count:
        d = 6.5 / (1 - random.random() * .78); a = math.radians(random.uniform(-3, 58)); p = V(eye.x + d * math.sin(a), eye.y + d * math.cos(a), high)
        if within(p.x, p.y): k = d / 14; rows.append((p, V(random.gauss(0, .45), random.gauss(0, .45), 1), (random.gauss(0, 1), random.gauss(0, 1), .1), random.uniform(.05, .12) * max(1, k ** .5), random.random()))
    o = put('11_Landscaping', name, green.plant(name, green.blades(rows, .11, droop=.5), green.tubes([[(V(0, 0, -.3), .001), (V(0, 0, -.31), .001)]])), [M('grass'), M('bark')], 6.4, .6, grow=(1, 1, .02), pivot=(-30, -25, high - .02), smooth=0); return o


def ground():
    put('11_Landscaping', 'Drive', mesh_of([(x, y, 0) for y in (-80, -60, 20, 120) for x in (-120, -75, 55, 140)], [(k, k + 1, k + 5, k + 4) for k in (0, 1, 2, 4, 5, 6, 8, 9, 10)]), M('drive'), -2, .1, smooth=0)
    left = [spot(u, v, .1) for u, v in ((935, 750), (850, 771), (700, 794), (480, 826), (230, 856), (-60, 892), (-420, 930))]; bed('Sign island', [*left, V(-41, -38, 0), V(-45, -28, 0), V(-43, -18, 0), V(-36, -14.5, 0), V(-28, -15.2, 0), V(-22.5, -17.6, 0), spot(880, 722, .1), spot(928, 734, .1)], 6); grass('Lawn grass', resample(spline([*left, V(-41, -38, 0), V(-45, -28, 0), V(-43, -18, 0), V(-36, -14.5, 0), V(-28, -15.2, 0), V(-22.5, -17.6, 0), spot(880, 722, .1), spot(928, 734, .1), left[0]], .5), .5), 15000)
    bed('Wall bed', [V(-28.6, -4.4, 0), V(-28, -6.4, 0), V(-26, -7.3, 0), V(-22, -7.2, 0), V(-19, -6.3, 0), V(-17.9, -5, 0), V(-19.2, -4.5, 0), V(-24, -4.2, 0)], 6.1); bed('West bed', [V(-28.2, -3.6, 0), V(-27.6, 2, 0), V(-27.6, 12, 0), V(-33, 14, 0), V(-35, 8, 0), V(-34, -2, 0), V(-31, -5, 0)], 6.2)
    bed('Right island', [spot(1578, 718, .1), spot(1600, 733, .1), spot(1690, 747, .1), spot(1830, 760, .1), V(4, -30, 0), V(9, -24, 0), V(3, -19.5, 0), V(-3, -20.3, 0)], 6.2)
    bed('East bed', [V(11.8, -3.3, 0), V(13, -5.2, 0), V(19, -5.6, 0), V(26, -5.4, 0), V(30, -2, 0), V(29, 14, 0), V(21, 14, 0), V(20.4, -1, 0), V(16, -2.9, 0)], 6.3)
    for n, x0, x1, y in (('left', -17, -7.6, -3.9), ('right', 7.6, 12.2, -3.7)):         # the two long planters beside the steps
        put('11_Landscaping', f'Planter {n}', soft(both(box(x0, x1, y - .42, y - .3, 0, .56), box(x0, x1, y + .5, y + .62, 0, .56), box(x0, x0 + .12, y - .3, y + .5, 0, .56), box(x1 - .12, x1, y - .3, y + .5, 0, .56)), .015, 1), M('curb'), 6, .5, grow=(1, 1, .02)); put('11_Landscaping', f'Planter {n} earth', box(x0 + .1, x1 - .1, y - .32, y + .52, .4, .5), M('earth'), 6.1, .4, grow=(1, 1, .02))
    for n, x, y in (('terrace', -16.9, -3.1), ('balcony', 8.8, -2.2)): put('11_Landscaping', f'Pot {n}', lathe([(0, 0), (.3, 0), (.36, .08), (.42, .5), (.38, .5), (.36, .42), (0, .42)], 28, (x, y, F1)), M('white'), 6.1, .4, grow=(1, 1, .02))
    for n, (u, v), s in (('1', (225, 792), (1.15, .7, .62)), ('2', (120, 822), (.62, .45, .3)), ('3', (348, 800), (.38, .3, .2)), ('4', (1668, 722), (.5, .4, .25))): p = spot(u, v, .1); put('11_Landscaping', f'Rock {n}', moved(green.rock(n, int(n) + 4, s), p), M('rock'), 6.3, .5, grow=(.02, .02, .02))
    for n, (u, v) in (('1', (827, 756)), ('2', (1715, 730))): bollard(n, spot(u, v, .12))
    for n, p in (('3', V(-29.5, -7.2, .1)), ('4', V(13.4, -5.6, .1)), ('5', V(25, -5.6, .1))): bollard(n, p)
    # white lines on the drive
    line = spline([spot(u, v, 0) for u, v in ((1060, 887), (1200, 868), (1310, 846), (1385, 820), (1392, 800), (1340, 782), (1260, 769), (1190, 762))], .3); put('11_Landscaping', 'Drive line', strip([p + V(0, 0, .006) for p in line], [p + V(0, .16, .006) for p in line]), M('road paint'), 6.2, .8, draw=True)
    for s, x0, x1 in ((1, -80, -41), (2, 21, 90)): put('11_Landscaping', f'Garden wall {s}', box(x0, x1, 15, 15.3, 0, 2.1), M('concrete'), 6, .5, grow=(1, 1, .02))


def moved(bm, p): bm.transform(Matrix.Translation(p)); return bm


def bollard(n, p):
    put('11_Landscaping', f'Bollard {n}', both(lathe([(0, 0), (.095, 0), (.095, .42), (0, .42)], 20, p), lathe([(0, .78), (.1, .78), (.1, .84), (0, .84)], 20, p)), M('dark metal'), 6.3, .4, grow=(1, 1, .02)); put('12_Lighting', f'Bollard light {n}', lathe([(0, .42), (.085, .42), (.085, .78), (0, .78)], 20, p), M('warm lamp'), 7.3, .5)


def sign():
    """The dark stone with the company's name beside the drive"""
    M4 = face_to((-33.8, -24.5, .05), (6.4, 1.2, 0), (0, 0, 1)); put('11_Landscaping', 'Sign', soft(prism([(-.35, .16), (6.7, .16), (6.55, 1.15), (.25, 1.72)], -.42, 0, M4), .025), M('sign stone'), 6, .6, grow=(1, 1, .02)); put('11_Landscaping', 'Sign foot', prism([(-.1, 0), (6.5, 0), (6.5, .17), (-.1, .17)], -.36, -.08, M4), M('dark metal'), 5.9, .5, grow=(1, 1, .02))
    put('11_Landscaping', 'Sign logo', logo(2.05, .03, M4 @ Matrix.Translation((2.15, .82, .005))), M('white'), 6.5, .4, grow=(1, 1, 1), off=(0, -.3, 0)); put('11_Landscaping', 'Sign divider', prism([(3.72, .5), (3.735, .5), (3.735, 1.12), (3.72, 1.12)], .004, .02, M4), M('white'), 6.6, .3, grow=(1, 1, .02))
    put('11_Landscaping', 'Sign words', words('Biometric\nTechnology Solutions', .27, .012, M4 @ Matrix.Translation((3.98, .9, .005)), space=.98), M('white'), 6.6, .4, off=(0, -.3, 0)); put('12_Lighting', 'Sign line', prism([(.05, .1), (6.45, .1), (6.45, .155), (.05, .155)], -.06, .01, M4), M('warm line'), 7.1, .7, grow=(.02, 1, 1))


def hills():
    """Two far ranges, in the colour of the evening haze, with one peak to the right of the building as in the picture"""
    random.seed(9); peak = lambda a, at, wide, h: h * max(0, 1 - abs(a - math.radians(at)) / math.radians(wide)) ** 1.3
    for k, (d, h, n) in enumerate(((430, 74, 70), (310, 40, 90))):
        a0, a1 = math.radians(-80), math.radians(110); top = []; x = 0.
        for i in range(n + 1): a = lerp(a0, a1, i / n); s = sum(math.sin(a * f * 3.1 + f * f + k) / f for f in (1, 2, 3.3, 5.1, 9)) * .33 + random.uniform(-.03, .03); top.append((a, h * (.55 + .5 * s) + (peak(a, 51.5, 13, 42) + peak(a, 8, 9, 20) if k == 0 else 0)))
        put('11_Landscaping', f'Hills {k + 1}', strip([V(d * math.sin(a), d * math.cos(a), -2) for a, z in top], [V(d * math.sin(a), d * math.cos(a), max(2, z)) for a, z in top]), M(f'hill {k + 1}'), -2, .1)


def branch():
    """Leaves at the upper left edge of the picture, close to the camera"""
    random.seed(12); rows, runs = [], []; (x, y, e), a, f, cx, y0 = CAM
    def place(u, v, d): l = (u - cx) * d / f; return V(x + d * math.sin(a) + l * math.cos(a), y + d * math.cos(a) - l * math.sin(a), e + d * (y0 - v) / f)
    def limb(pts, r): run = [(p, r * (1 - .75 * i / len(pts))) for i, p in enumerate(pts)]; runs.append(run); return pts
    main = limb(spline([place(-60, 240, 7), place(10, 170, 7), place(60, 60, 7.1), place(150, 5, 7.2), place(260, -40, 7.3)], .12), .035); sides = [limb(spline([place(*p) for p in q], .1), .012) for q in (((40, 110, 7.1), (110, 120, 7), (165, 150, 6.9)), ((60, 60, 7.1), (170, 60, 7), (270, 95, 6.9), (400, 90, 6.9)), ((150, 5, 7.2), (290, 20, 7.1), (420, -5, 7), (590, 12, 7)), ((10, 170, 7), (60, 185, 6.9), (130, 205, 6.9)))]
    for line in sides:
        for i in range(0, len(line) * 9): p = random.choice(line) + way_() * .07; rows.append((p, way_(-.25), (random.gauss(0, .5), random.gauss(0, .5), 1), random.uniform(.07, .125), random.random()))
    put('11_Landscaping', 'Near branch', green.plant('Near branch', green.blades(rows, .55, steps=2), green.tubes(runs)), [M('leaf'), M('bark')], 6.6, 1, off=(-1.5, 0, 1.2), smooth=0)


way_ = lambda up=0.: green.way(up)
def build(): ground(); sign(); hills(); set_out(plants()); branch()
