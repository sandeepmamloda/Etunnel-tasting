# Inside: the display hall with its eight desks, and the rooms around it. Each comes from one of the interior pictures (named in brackets).
from lines import *
import json
import green, looks
from house import slats, plate, opening, sm
M = looks.M; OLD = looks.OLD
IN, FUR, DESK, LIT = '07_Interior', '08_Furniture', '09_Display_Stations', '12_Lighting'
ROWS, SIDE_X = (6.4, 11.6, 16.8, 22), 4.3             # four rows of desks, left and right of the aisle
STATIONS = [((-1 if i % 2 == 0 else 1) * SIDE_X, ROWS[i // 2]) for i in range(8)]      # 01 left, 02 right, 03 left, and so on
TOP = F0 + 1.02                                      # the height the products stand at


def turned(x, y, a): return Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z')
def moved(bm, M4): bm.transform(M4); return bm
def line(name, pts, t, mat='warm line', w=.05, h=.03, closed=False, up=V(0, 0, 1)):
    """A light line along points"""
    return put(LIT, name, sweep([Vector(p) for p in pts], rrect(h, w, 0, 0), up, closed=closed), M(mat), t, .8, draw=True)
def loop(pts): return [V(*p) for p in pts]
def arch(w, h, r, n=10):
    """A doorway outline with round upper corners in x, z, from the left foot to the right foot"""
    return [(-w / 2, 0), *[(-w / 2 + r - r * math.cos(a), h - r + r * math.sin(a)) for a in [math.pi / 2 * i / n for i in range(n + 1)]], *[(w / 2 - r + r * math.sin(a), h - r + r * math.cos(a)) for a in [math.pi / 2 * i / n for i in range(n + 1)]], (w / 2, 0)]


# ---------------------------------------------------------------- ceilings
def ceilings():
    """[3, 4, 5] white ceiling with a wide ring of light round a field of slats, a second ring, and the edge of the opening above the entrance"""
    z = C0; G = [(p.x, p.y) for p in GLASS if EDGE < p.x < 8]
    big, small = rrect(7.6, 7.2, 1.6, 10, 0, 13.4), rrect(5.2, 4.6, .9, 8, 0, 13.4); second = rrect(6.6, 4.6, 1.5, 10, 0, 22.6)
    put(IN, 'Hall ceiling', plate([(EDGE + .05, .4), *G, (8, -.45), (EAST - .3, -.45), (EAST - .3, BACK - .25), (BODY + .25, BACK - .25), (BODY + .25, NORTH), (EDGE + .05, NORTH)], [opening(.02), small, *[[(s * 5.75 - .09, a), (s * 5.75 + .09, a), (s * 5.75 + .09, b), (s * 5.75 - .09, b)] for s in (-1, 1) for a, b in ((9.2, 26),)]], z - .005, z + .03), M('soffit'), 4.9, .5)
    put(IN, 'Wing ceiling', box(WEST + .1, EDGE, FRONT + .5, NORTH - .3, z, z + .03), M('soffit'), 4.9, .5)
    put(IN, 'Slat field back', box(-2.7, 2.7, 11, 15.8, z + .26, z + .3), M('anthracite'), 4.9, .4); bm = None
    for i in range(44): x = -2.56 + 5.12 * i / 43; b = box(x - .03, x + .03, 11.1, 15.7, z + .03, z + .2); bm = both(bm, b) if bm else b
    put(IN, 'Ceiling slats', bm, M('walnut'), 5, .5)
    put(IN, 'Slat field edge', sweep(loop([(x, y, z + .13) for x, y in small]), rrect(.02, .3, 0, 0), outward(loop([(x, y, 0) for x, y in small]), (0, 13.4)), closed=True), M('white'), 5, .4)
    for n, pts, mat, w in (('Ring 1', big, 'warm line', .1), ('Ring 2', second, 'warm line', .08)): line(n, [(x, y, z - .02) for x, y in pts], 7.3, mat, w, .04, True)
    for s in (-1, 1):                                # the black slots with their spotlights, and the long light lines beside them
        put(IN, f'Lamp slot {s}', box(s * 5.75 - .09, s * 5.75 + .09, 9.2, 26, z + .1, z + .14), M('black'), 5, .4); line(f'Side line {s}', [(s * 7.35, 8.9, z - .012), (s * 7.35, 27.6, z - .012)], 7.2, 'warm line', .06, .025)
        for k in range(8): put(LIT, f'Slot lamp {s} {k + 1}', box(s * 5.75 - .05, s * 5.75 + .05, 10 + 2.1 * k - .14, 10 + 2.1 * k + .14, z + .06, z + .09), M('down light'), 7.5 + .03 * k, .3)
    # the edge of the opening: a white curved face with a light line, the railing above, the round lamp under the roof
    edge = loop([(x, y, 0) for x, y in opening(0, 96)]); O = [-n for n in outward(edge, VOID[:2])]
    put(IN, 'Opening edge', sweep([p + V(0, 0, (C0 + F1) / 2 + .1) for p in edge], rrect(.16, F1 - C0 + .34, (.06, .01, .01, .06), 2), O, closed=True), M('white'), 4.2, .6, draw=True)
    line('Opening line', [p + n * .1 + V(0, 0, C0 + .06) for p, n in zip(edge, O)], 7.2, 'warm line', .05, .04, True); rail = [p - n * .06 for p, n in zip(edge, O)]
    put('06_Glazing', 'Opening glass', strip([p + V(0, 0, F1 + .2) for p in [*rail, rail[0]]], [p + V(0, 0, F1 + 1.02) for p in [*rail, rail[0]]]), M('rail glass'), 4.1, .5, draw=True); put('06_Glazing', 'Opening rail', sweep([p + V(0, 0, F1 + 1.04) for p in rail], rrect(.05, .04, .01, 1), O, closed=True), M('silver'), 4.2, .5, draw=True)
    x, y = DRUM[0], DRUM[1] + 1.2; zt = soffit(x) - .05; put(IN, 'Round lamp', lathe([(2.9, 0), (3.1, -.1), (3.1, -.75), (2.95, -.85), (2.55, -.85), (2.5, -.7), (2.5, -.3)], 72, (x, y, zt)), M('white'), 5, .6, off=(0, 0, 1)); put(LIT, 'Round lamp disc', lathe([(0, 0), (2.52, 0)], 72, (x, y, zt - .55)), M('daylight'), 7.4, .6); put(LIT, 'Round lamp ring', ring(3.12, 3.2, zt - .5, zt - .42, 96, (x, y)), M('ring light'), 7.5, .6, draw=True)
    for i, (x, y) in enumerate([(s * a, b) for s in (-1, 1) for a, b in ((6.9, 1.2), (6.9, 4.6), (1.6, 9.2), (3.9, 18.6), (3.9, 26.4), (11.2, 2), (11.2, 5.6), (14.2, 3.4), (11.4, 11.6), (11.4, 15.2))]):
        if BODY + .5 < x or y < 9: put(LIT, f'Hall lamp {i + 1}', lathe([(0, 0), (.055, 0), (.055, .02), (0, .02)], 14, (x, y, z - .025)), M('down light'), 7.5 + .02 * i, .3)


# ---------------------------------------------------------------- the hall's sides
def piers():
    """[4, 5] the columns in the hall, dressed in white and pale stone, with a field of slats and a light line"""
    for s in (-1, 1):
        for j, y in enumerate((8.8, 15.6, 22.4)):
            x = s * 8.4; put(IN, f'Pier {s} {j + 1}', soft(box(x - .34, x + .34, y - .8, y + .8, F0, C0), .05, 2), M('stone' if j == 1 else 'white'), 4.9, .5, grow=(1, 1, .02))
            slats(IN, f'Pier slats {s} {j + 1}', 0, .66, 0, F0 + .02, C0 - .02, 5.1, .11, .06, .05, (x - .34, y - .8, 0)); line(f'Pier line {s} {j + 1}', [(x - s * .36, y - .84, F0 + .04), (x - s * .36, y - .84, C0 - .03)], 7.4, 'warm line', .035, .03, up=V(0, -1, 0))
    # the two wall lengths of the back wall beside the reception
    for s in (-1, 1):
        put(IN, f'Back panel {s}', box(min(s * 4.3, s * 8.4), max(s * 4.3, s * 8.4), 28.5, 28.72, F0, C0), M('stone'), 4.9, .5, grow=(1, 1, .02)); slats(IN, f'Back slats {s}', min(s * 4.7, s * 6.9), max(s * 4.7, s * 6.9), 28.5, F0 + .02, C0 - .02, 5.2, .125, .065, .07)
        for x in (4.6, 7): line(f'Back line {s} {x}', [(s * x, 28.44, F0 + .05), (s * x, 28.44, C0 - .05)], 7.4, 'warm line', .035, .03, up=V(0, -1, 0))


def reception():
    """[4, 6] stone wall with an ice-blue edge of light and the company's name, the curved counter before it"""
    put(IN, 'Reception back', box(-4.3, 4.3, 28.45, 28.72, F0, C0), M('stone'), 4.9, .5, grow=(1, 1, .02)); panel = rrect(6.6, 3, .5, 8, 0, F0 + 1.95); put(IN, 'Reception panel', soft(wall(panel, 28.28, 28.4), .02, 1), M('limestone slab'), 5.2, .5, off=(0, -.6, 0))
    line('Reception edge', [(x, 28.42, z) for x, z in rrect(6.72, 3.12, .55, 8, 0, F0 + 1.95)], 7.4, 'cool line', .09, .05, True, V(0, 1, 0)); put(IN, 'Reception name', logo(3.3, .05, face_to((0, 28.27, F0 + 2.25), (1, 0, 0), (0, 0, 1))), M('letters'), 5.5, .4, off=(0, -.3, 0))
    def body(w, d, r, z0, z1): return prism([(x, y) for x, y in rrect(w, d, r, 12, 0, 26.4)], z0, z1)
    put(FUR, 'Counter', soft(body(5.4, .95, .46, F0 + .1, F0 + 1.02), .02, 1), M('limestone slab'), 5.6, .6, grow=(1, 1, .02)); put(FUR, 'Counter foot', body(5.1, .7, .34, F0, F0 + .1), M('black'), 5.5, .4); put(FUR, 'Counter top', soft(body(5.5, 1.02, .5, F0 + 1.02, F0 + 1.08), .012, 1), M('desk top'), 5.9, .4, off=(0, 0, .3))
    wave = spline([(-2.15, 25.9, F0 + .2), (-1.2, 25.9, F0 + .24), (-.3, 25.9, F0 + .5), (.5, 25.9, F0 + .82), (1.5, 25.9, F0 + .88), (2.2, 25.9, F0 + .88)], .08); put(FUR, 'Counter inlay', wall([(p.x, p.z) for p in wave] + [(2.2, F0 + .99), (-2.15, F0 + .99)], 25.9, 25.93), M('silver'), 5.9, .4, off=(0, -.2, 0)); line('Counter line', [V(p.x, 25.895, p.z) for p in wave], 7.5, 'cool line', .035, .03, up=V(0, -1, 0)); line('Counter glow', [(x, y, F0 + .03) for x, y in rrect(5.14, .74, .36, 10, 0, 26.4)], 7.5, 'cool line', .03, .02, True)
    for x in (-1.1, 1.1): put(FUR, f'Monitor {x}', both(box(x - .28, x + .28, 26.5, 26.53, F0 + 1.2, F0 + 1.55), box(x - .03, x + .03, 26.5, 26.52, F0 + 1.08, F0 + 1.22), box(x - .1, x + .1, 26.43, 26.58, F0 + 1.08, F0 + 1.09)), M('black'), 6, .4, off=(0, 0, .4))


def portal(name, x0, y0, a, wide, holes, t=4.9, d=.34, mat='white', h=C0 - F0):
    """[3, 8, 11] a white wall with round-cornered openings, each edged by a light line. holes: (middle, width, height, corner radius)"""
    M4 = turned(x0, y0, a); cuts = []
    for c, w, hh, r in holes: cuts.append([(c + x, F0 + z if z > 0 else F0 - .01) for x, z in arch(w, hh, r)])
    line_ = [(0, F0)]; 
    for cut in cuts: line_ += [(cut[0][0], F0), *cut[1:-1], (cut[-1][0], F0)]
    bm = wall([*line_, (wide, F0), (wide, F0 + h), (0, F0 + h)], -d / 2, d / 2); put(IN, name, moved(bm, M4), M(mat), t, .6, grow=(1, 1, .02))
    for k, cut in enumerate(cuts):
        for s in (-1, 1): line(f'{name} line {k + 1} {s}', [M4 @ V(x + (.07 if i < len(cut) / 2 else -.07) * 0, s * (d / 2 + .012), z) for i, (x, z) in enumerate(cut)], 7.3, 'warm line', .045, .025, up=M4.to_3x3() @ V(0, s, 0))


def sides():
    H = math.pi / 2
    # left: the white wall with the sweeping opening to the stairs [3], then the presentation lounge [10]
    portal('Left portal', -8.4, 9.65, H, 5.1, [(2.5, 3.9, 3.3, 1.35)]); portal('Left portal 2', -8.4, 16.45, H, 5.1, [(2.55, 4.3, 3.35, .7)]); portal('Left portal 3', -8.4, 23.25, H, 5.2, [(2.5, 4.2, 3.35, .7)])
    put(IN, 'Stage', soft(prism(fillet([(BODY + .25, 18.9), (BODY + 1.6, 18.9), (BODY + 1.6, 27), (BODY + .25, 27)], (0, .5, .5, 0)), F0, F0 + .16), .01, 1), M('floor'), 5.2, .5, grow=(.02, 1, 1), pivot=(BODY, 23, F0)); line('Stage line', [(BODY + 1.1, 18.88, F0 + .03), (BODY + 1.62, 19.4, F0 + .03), (BODY + 1.62, 26.5, F0 + .03), (BODY + 1.1, 27.02, F0 + .03)], 7.4, 'warm line', .03, .03)
    R4 = face_to((BODY + .27, 22.95, F0 + 2.05), (0, 1, 0), (0, 0, 1)); put(IN, 'Screen wall', moved(prism(rrect(8.2, 3.5, .1, 2), 0, .05), face_to((BODY + .25, 22.95, F0 + 1.95), (0, 1, 0), (0, 0, 1))), M('soffit'), 5, .5); put(IN, 'Screen frame', moved(prism(rrect(5.7, 2.7, .35, 8), .05, .16), R4), M('black'), 5.4, .5); put(IN, 'Presentation screen', moved(flat_(rrect(5.1, 2.3, .06, 3)), R4 @ Matrix.Translation((0, 0, .165))), M('wave screen'), 5.6, .5); line('Screen edge', [R4 @ V(x, y, .08) for x, y in rrect(5.84, 2.84, .4, 8)], 7.5, 'warm line', .05, .04, True, V(1, 0, 0))
    for s in (-1, 1): slats(IN, f'Screen slats {s}', 0, 1.05, 0, F0, C0, 5.3, .12, .06, .07, (BODY + .32, 22.95 + s * 3.6 - .52, H))
    # right: the meeting room behind glass [9], the corridor [8], the store [11]
    for k in range(4):
        a, b = V(8.55, 9.75 + 1.24 * k, 0), V(8.55, 9.75 + 1.24 * (k + 1), 0); put('06_Glazing', f'Room glass {k + 1}', strip([a + V(0, 0, F0), a + V(0, 0, C0)], [b + V(0, 0, F0), b + V(0, 0, C0)]), M('inner glass'), 4.2, .4, off=(-.8, 0, 0), smooth=0); put('06_Glazing', f'Room frame {k + 1}', box(8.52, 8.58, a.y - .03, a.y + .03, F0, C0), M('dark metal'), 4, .4, grow=(1, 1, .02))
    put('06_Glazing', 'Room frame rails', both(box(8.52, 8.58, 9.7, 14.75, F0, F0 + .06), box(8.52, 8.58, 9.7, 14.75, C0 - .06, C0), box(8.52, 8.58, 14.68, 14.74, F0, C0)), M('dark metal'), 4, .5, grow=(1, .02, 1)); put(IN, 'Glass band', box(8.535, 8.565, 9.8, 14.7, F0 + 1.02, F0 + 1.2), M('frosted'), 5.4, .4)
    portal('Right portal', 8.4, 16.45, H, 5.1, [(2.55, 3.9, 3.3, 1.2)]); portal('Right portal 2', 8.4, 23.25, H, 5.2, [(2.4, 2.5, 3, 1.1)])
    for n, x0, x1, y0, y1, mat in (('Room wall south', 8.7, EAST - .25, 8.5, 8.6, 'white'), ('Room wall south 2', 8.7, EAST - .25, 9, 9.1, 'white'), ('Room wall north', 8.7, EAST - .25, 15.5, 15.65, 'white'), ('Store wall', 8.7, EAST - .25, 22.3, 22.45, 'white')): put(IN, n, box(x0, x1, y0, y1, F0, C0), M(mat), 1.4, .5, grow=(1, 1, .02))


def flat_(pts): return mesh_of([(x, y, 0) for x, y in pts], [tuple(range(len(pts)))])


# ---------------------------------------------------------------- the eight desks
def desk(i, x, y):
    """[3, 4, 5] stone top, white body with silver fins at the corner to the aisle, ice-blue light under the top and at the foot, a light outline on the floor"""
    s = 1 if x < 0 else -1; t = 5.5 + .1 * i; w, d = 3.1, 1.5; n = f'{i + 1:02d}'; at = lambda bm: moved(bm, Matrix.Translation((x, y, F0)))
    P = lambda w, d, r, z0, z1: at(prism(rrect(w, d, r, 7), z0, z1)); rise = dict(off=(0, 0, 0), grow=(1, 1, .02))
    put(DESK, f'Desk {n} foot', P(w - .3, d - .3, .22, 0, .09), M('black'), t, .5, **rise); put(DESK, f'Desk {n} body', soft(P(w - .1, d - .1, .3, .09, .9), .008, 1), M('white'), t + .05, .6, **rise)
    put(DESK, f'Desk {n} neck', P(w - .2, d - .2, .26, .9, .935), M('black'), t + .3, .3); put(DESK, f'Desk {n} top', soft(P(w, d, .32, .935, 1.02), .012, 2), M('desk top'), t + .4, .5, off=(0, 0, .5))
    bm = None; path = [V(*p, 0) for p in rrect(w - .1, d - .1, .3, 7)]; path = resample([*path, path[0]], .085); out = outward(path, (0, 0))      # the fins go round the corner that looks to the aisle and the entrance
    for p, o in zip(path, out):
        if s * p.x > .55 and p.y < .12: b = slat(-.027, .027, -.004, .028, .1, .895, Matrix.Translation((x + p.x, y + p.y, F0)) @ Matrix.Rotation(math.atan2(o.y, o.x) - math.pi / 2, 4, 'Z'), top=True); bm = both(bm, b) if bm else b
    put(DESK, f'Desk {n} fins', bm, M('silver'), t + .25, .4, **rise); ring_ = lambda w, d, r, z: [(x + p, y + q, F0 + z) for p, q in rrect(w, d, r, 7)]
    line(f'Desk {n} line', ring_(w - .07, d - .07, .31, .918), 7.6 + .05 * i, 'cool line', .016, .02, True, V(0, 0, 1)); line(f'Desk {n} glow', ring_(w - .26, d - .26, .24, .045), 7.6 + .05 * i, 'cool line', .035, .02, True); line(f'Desk {n} outline', ring_(w + 1.1, d + 1.1, .7, .004), 7.7 + .05 * i, 'floor line', .022, .006, True)
    # the product's low pedestal, between the white and the black products in tone, and a slim screen behind it
    put(DESK, f'Desk {n} pedestal', soft(at(moved(prism(rrect(.74, .58, .07, 4), 1.02, 1.05), Matrix.Translation((s * .45, -.2, 0)))), .006, 1), M('pad'), t + .7, .3, off=(0, 0, .2))
    M4 = Matrix.Translation((x - s * .78, y + .22, F0 + 1.02)) @ Matrix.Rotation(s * .3, 4, 'Z'); put(DESK, f'Desk {n} screen', moved(both(soft(box(-.27, .27, -.014, .014, .1, 1.02), .01, 1), box(-.05, .05, -.01, .012, 0, .12), soft(box(-.17, .17, -.11, .11, 0, .012), .003, 1)), M4), M('black'), t + .7, .4, off=(0, 0, .4)); put(DESK, f'Desk {n} picture', moved(mesh_of([(-.25, -.0155, .12), (.25, -.0155, .12), (.25, -.0155, 1), (-.25, -.0155, 1)], [(0, 1, 2, 3)]), M4), M('product screen'), 7.6 + .06 * i, .4, smooth=0, screen=i + 1)
    return Matrix.Translation((x + s * .45, y - .2, F0)) @ Matrix.Rotation(s * .35, 4, 'Z')        # the floor below the product, turned the way it looks


# ---------------------------------------------------------------- furniture of the rooms
def sofa(name, x, y, a, r, a0, a1, t, mat='cloth'):
    """[7] a curved sofa: seat and back round the same middle"""
    M4 = turned(x, y, a); seat = ring(r, r + .92, F0 + .1, F0 + .43, 40, (0, 0), a0, a1); back = ring(r + .66, r + .98, F0 + .4, F0 + .84, 40, (0, 0), a0 + .05, a1 - .05); put(FUR, name, moved(both(soft(seat, .09, 3, 50), soft(back, .1, 3, 50)), M4), M(mat), t, .5, off=(0, 0, .8)); put(FUR, name + ' foot', moved(ring(r + .1, r + .8, F0, F0 + .1, 40, (0, 0), a0 + .03, a1 - .03), M4), M('black'), t, .5, off=(0, 0, .8))


def armchair(name, x, y, a, t, mat='cloth'):
    """[6, 7, 10] a round armchair"""
    M4 = turned(x, y, a); shell = ring(.3, .44, F0 + .1, F0 + .74, 30, (0, 0), math.radians(-25), math.radians(205)); seat = lathe([(0, .12), (.33, .12), (.36, .2), (.36, .38), (.3, .44), (0, .45)], 30, (0, 0, F0))
    put(FUR, name, moved(both(soft(shell, .06, 3, 50), seat), M4), M(mat), t, .5, off=(0, 0, .8)); put(FUR, name + ' foot', moved(lathe([(0, 0), (.3, 0), (.34, .1), (0, .1)], 24, (0, 0, F0)), M4), M('black'), t, .5, off=(0, 0, .8))


def round_table(name, x, y, r, h, t, top='desk top', side='brass'):
    put(FUR, name, lathe([(0, .05), (r * .94, .05), (r * .94, h - .03), (0, h - .03)], 48, (x, y, F0)), M(side), t, .5, grow=(1, 1, .02)); put(FUR, name + ' top', soft(moved(prism([(r * math.cos(a), r * math.sin(a)) for a in [i * math.pi / 24 for i in range(48)]], F0 + h - .03, F0 + h), Matrix.Translation((x, y, 0))), .006, 1), M(top), t + .3, .4, off=(0, 0, .3))


def rooms():
    H = math.pi / 2
    # [7] the waiting lounge behind the left glass
    put(FUR, 'Lounge carpet', lathe([(0, .012), (3.1, .012), (3.1, 0)], 72, (-13.6, 4.2, F0)), M('carpet'), 5.5, .5, grow=(.02, .02, 1)); sofa('Lounge sofa', -13.8, 4.3, 0, 1.55, math.radians(75), math.radians(250), 5.7); round_table('Lounge table', -13.3, 4, .72, .36, 5.9); put(FUR, 'Lounge pouf', lathe([(0, .02), (.44, .02), (.52, .1), (.52, .32), (.45, .42), (0, .43)], 40, (-12, 2.5, F0)), M('cloth'), 6, .5, off=(0, 0, .8))
    armchair('Lounge chair 1', -11, 5.6, math.radians(-60) + H, 6, 'dark cloth'); armchair('Lounge chair 2', -11.7, 7.3, math.radians(-20) + H, 6.1, 'dark cloth')
    put(IN, 'Lounge marble', box(EDGE + .05, BODY + .1, NORTH - .32, NORTH - .24, F0, C0), M('marble'), 4.9, .5, grow=(1, 1, .02)); slats(IN, 'Lounge slats', EDGE + .2, EDGE + 1.7, NORTH - .32, F0, C0, 5.1); put(IN, 'Lounge trough', soft(box(-17, -14.4, NORTH - .85, NORTH - .33, F0, F0 + .42), .02, 1), M('white'), 5.3, .5, grow=(1, 1, .02)); line('Lounge trough line', [(-17, NORTH - .87, F0 + .02), (-14.4, NORTH - .87, F0 + .02)], 7.5, 'warm line', .03, .03); line('Lounge wall line', [(EDGE + 1.85, NORTH - .36, F0 + .05), (EDGE + 1.85, NORTH - .36, C0 - .03)], 7.4, 'warm line', .035, .03, up=V(0, -1, 0))
    portal('Lounge west wall', EDGE + .2, .3, H, 8.8, [(2.6, 3, 3.3, 1.2), (6.6, 2.2, 3, .9)])
    # [2] three niches with ice-blue light behind the right glass, a round planter with a small tree before them
    for k in range(3):
        x = 10.5 + 2.9 * k; y = 8.5; W = rrect(2.3, 3, .42, 8, x, F0 + 1.72); put(IN, f'Niche {k + 1}', moved(frame_(rrect(2.3, 3, .42, 8, x, F0 + 1.72), rrect(2, 2.72, .32, 8, x, F0 + 1.72), .5), Matrix.Translation((0, y - .5, 0))), M('silver'), 5, .5, off=(0, -.6, 0)); put(IN, f'Niche back {k + 1}', wall(rrect(2.04, 2.76, .32, 8, x, F0 + 1.72), y - .06, y - .02), M('frosted'), 5.2, .4); line(f'Niche light {k + 1}', [(p, y - .08, z) for p, z in rrect(1.9, 2.62, .28, 8, x, F0 + 1.72)], 7.4, 'cool line', .05, .05, True, V(0, -1, 0)); line(f'Niche edge {k + 1}', [(p, y - .515, z) for p, z in W], 7.5, 'warm line', .035, .02, True, V(0, -1, 0))
        put(IN, f'Niche shelf {k + 1}', soft(box(x - 1, x + 1, y - .66, y - .08, F0 + .78, F0 + .86), .02, 1), M('desk top'), 5.4, .4)
    px, py = 12.6, 3.2; put(FUR, 'Round planter', lathe([(0, .5), (1.1, .5), (1.1, .58), (1.35, .58), (1.35, .54), (1.3, .52), (1.3, .08), (1.24, 0), (0, 0)], 72, (px, py, F0)), M('silver'), 5.6, .5, grow=(1, 1, .02)); put(FUR, 'Round planter top', lathe([(1.02, .585), (1.37, .585), (1.37, .62), (1.02, .62)], 72, (px, py, F0)), M('desk top'), 5.9, .4, off=(0, 0, .3)); line('Round planter line', [(px + 1.28 * math.cos(a), py + 1.28 * math.sin(a), F0 + .03) for a in [i * math.pi / 32 for i in range(64)]], 7.5, 'warm line', .03, .03, True); line('Round planter ring', [(px + 2.2 * math.cos(a), py + 2.2 * math.sin(a), F0 + .004) for a in [i * math.pi / 40 for i in range(80)]], 7.6, 'floor line', .04, .006, True)
    # [9] the meeting room
    cx, cy = 13.6, 12.2; put(FUR, 'Meeting carpet', moved(prism(rrect(6.2, 4.2, .5, 6), F0, F0 + .012), Matrix.Translation((cx, cy, 0))), M('carpet'), 5.5, .5, grow=(.02, 1, 1)); oval = lambda w, d, z0, z1: moved(prism([(w / 2 * math.copysign(abs(math.cos(a)) ** .7, math.cos(a)), d / 2 * math.copysign(abs(math.sin(a)) ** .8, math.sin(a))) for a in [i * math.pi / 30 for i in range(60)]], z0, z1), Matrix.Translation((cx, cy, 0)))
    put(FUR, 'Meeting foot', oval(2.3, .7, F0, F0 + .7), M('anthracite'), 5.6, .5, grow=(1, 1, .02)); put(FUR, 'Meeting table', soft(oval(3.9, 1.45, F0 + .7, F0 + .75), .015, 1), M('desk top'), 5.9, .4, off=(0, 0, .4))
    for k in range(8): a = (-1.25, -.42, .42, 1.25)[k % 4]; side = -1 if k < 4 else 1; chair(f'Meeting chair {k + 1}', cx + a, cy + side * 1.12, 0 if side < 0 else math.pi, 5.9 + .05 * k)
    lamp = [V(cx + p, cy + q, F0 + 2.35) for p, q in rrect(2.7, .8, .4, 10)]; put(FUR, 'Ring lamp', sweep(lamp, rrect(.05, .08, .01, 1), outward(lamp, (cx, cy)), closed=True), M('silver'), 6, .5, off=(0, 0, .6)); line('Ring lamp light', [p - V(0, 0, .05) for p in lamp], 7.5, 'ring light', .045, .02, True)
    for q in (-.9, .9): put(FUR, f'Ring lamp wire {q}', box(cx + q - .004, cx + q + .004, cy - .004, cy + .004, F0 + 2.4, C0), M('dark metal'), 6, .5)
    put(IN, 'Meeting marble', box(10.6, 16.2, 15.42, 15.5, F0, C0), M('marble'), 5, .5, grow=(1, 1, .02)); slats(IN, 'Meeting slats 1', 9.1, 10.5, 15.5, F0, C0, 5.2); slats(IN, 'Meeting slats 2', 16.3, 17.9, 15.5, F0, C0, 5.3); put(FUR, 'Sideboard', soft(moved(prism(rrect(3.4, .5, .2, 6), F0 + .08, F0 + .78), Matrix.Translation((13.4, 15.1, 0))), .01, 1), M('silver'), 5.8, .5, off=(0, 0, .6))
    # [8] the corridor behind the right portal, [11] cupboards and shelves of the store
    put(IN, 'Corridor marble', box(8.8, 12.4, 22.18, 22.3, F0, C0), M('limestone slab'), 5, .5, grow=(1, 1, .02)); slats(IN, 'Corridor slats', 12.5, 15.4, 22.3, F0, C0, 5.2); put(IN, 'Corridor trough', soft(moved(prism(fillet([(8.8, 21.2), (12.2, 21.2), (13, 21.7), (13, 22.2), (8.8, 22.2)], (0, .4, .2, 0, 0)), F0, F0 + .46), Matrix()), .015, 1), M('white'), 5.3, .5, grow=(1, 1, .02)); line('Corridor trough line', [(8.8, 21.18, F0 + .02), (12.1, 21.18, F0 + .02), (13.02, 21.75, F0 + .02)], 7.5, 'warm line', .03, .03)
    line('Corridor line', spline([(8.8, 17.2, C0 - .012), (11, 17.5, C0 - .012), (13.5, 18.4, C0 - .012), (16, 18.7, C0 - .012), (19, 18.5, C0 - .012)], .2), 7.4, 'warm line', .07, .025); put(IN, 'Cupboards', box(15.2, 15.8, 22.5, 28.6, F0, C0 - .3), M('anthracite'), 5.2, .5, grow=(1, 1, .02)); bm = None
    for k in range(5): z = F0 + .25 + .62 * k; b = box(11.2, 15.1, 28.1, 28.6, z, z + .03); bm = both(bm, b) if bm else b
    put(FUR, 'Shelves', bm, M('silver'), 5.5, .4); random.seed(3); bm = None
    for k in range(26): z = F0 + .28 + .62 * (k % 4); x = 11.4 + .36 * (k * 7 % 10) + random.uniform(-.03, .03); b = box(x, x + random.uniform(.24, .33), 28.15, 28.5, z, z + random.uniform(.2, .36)); bm = both(bm, b) if bm else b
    put(FUR, 'Boxes', bm, M('dark cloth'), 5.9, .4); line('Shelf light', [(11.2, 28.05, C0 - .2), (15.1, 28.05, C0 - .2)], 7.5, 'warm line', .04, .04)
    # [10] two seats before the presentation screen
    put(FUR, 'Lounge 2 carpet', lathe([(0, .012), (1.75, .012), (1.75, 0)], 56, (-10.7, 22.4, F0)), M('carpet'), 5.6, .5, grow=(.02, .02, 1)); armchair('Seat 1', -9.9, 21.3, math.radians(-120) + H, 6, 'cloth'); armchair('Seat 2', -9.8, 23.6, math.radians(-60) + H, 6.05, 'dark cloth'); round_table('Lounge 2 table', -10.9, 22.5, .48, .38, 6)
    for i, (x, y, a) in enumerate(((-16.2, .9 + 5.9, 0), (-9.9, .6, 1), (16.6, 2, 2))): pass


def chair(name, x, y, a, t):
    """[9] a pale office chair"""
    M4 = turned(x, y, a) @ Matrix.Translation((0, 0, F0)); put(FUR, name, moved(both(soft(box(-.25, .25, -.24, .24, .42, .5), .03, 2), soft(box(-.23, .23, -.3, -.24, .52, 1.08), .03, 2)), M4), M('leather'), t, .5, off=(0, 0, .7)); put(FUR, name + ' foot', moved(both(lathe([(0, .06), (.025, .06), (.025, .42), (0, .42)], 10), *[moved(box(0, .28, -.018, .018, .05, .08), Matrix.Rotation(k * 1.2566, 4, 'Z')) for k in range(5)]), M4), M('silver'), t, .5, off=(0, 0, .7))


def frame_(outer, inner, d):
    """A rim between two outlines (x, z), d deep along y"""
    n = len(outer); V_ = [(x, y, z) for pts in (outer, inner) for y in (0, d) for x, z in pts]; F = []
    for i in range(n): j = (i + 1) % n; F += [(i, j, n * 2 + j, n * 2 + i), (i, n + i, n + j, j), (n * 2 + i, n * 2 + j, n * 3 + j, n * 3 + i), (n + i, n * 3 + i, n * 3 + j, n + j)]
    bm = mesh_of(V_, F); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm


def plants():
    """Pots with broad plants beside the piers and in the rooms; greenery in the troughs"""
    L = '11_Landscaping'; P = []
    for i in range(3): o = put(L, f'Hall plant {i + 1}', green.pot_plant(f'Hall plant {i + 1}', 80 + i, 15, 1.05, .5, .46), [M('leaf'), M('bark')], 6.3, .6, grow=(.02, .02, .02), pivot=(0, 0, 0), smooth=0); o['model'] = 1; P.append(o)
    f = put(L, 'Low plant', green.pot_plant('Low plant', 90, 11, .42, .42, .34, 4), [M('leaf'), M('bark')], 6.3, .6, grow=(.02, .02, .02), pivot=(0, 0, 0), smooth=0); f['model'] = 1
    spots = [(-7.3, .95), (7.2, .95), (-7.45, 9.2), (7.45, 9.2), (-7.45, 16.1), (7.45, 16.1), (-7.45, 22.9), (7.45, 22.9), (-7.7, 27.8), (7.7, 27.8), (-17.9, 1.1), (-10.2, 8.5), (16.9, .9), (18.3, 7.6), (18.3, 9.9), (-13.3, 19.4), (-13.3, 26.9)]
    for i, (x, y) in enumerate(spots): put(FUR, f'Pot {i + 1}', lathe([(0, 0), (.2, 0), (.24, .03), (.27, .58), (.24, .6), (.22, .55), (0, .55)], 28, (x, y, F0)), M('white' if i % 3 else 'anthracite'), 5.9 + .03 * i, .4, grow=(1, 1, .02)); again(P[i % 3], Matrix.Translation((x, y, F0 + .5)) @ Matrix.Rotation(i * 1.9, 4, 'Z') @ Matrix.Scale(1 + .1 * (i % 3), 4), f'Hall plant at {i + 1}', born=6.2 + .03 * i, model=0)
    for i, (x, y) in enumerate([(-16.6 + .5 * k, NORTH - .6) for k in range(5)] + [(9.2 + .55 * k, 21.72) for k in range(7)] + [(12.6 + .62 * math.cos(a), 3.2 + .62 * math.sin(a)) for a in [k * 1.047 for k in range(6)]]): again(f, Matrix.Translation((x, y, F0 + .4)) @ Matrix.Rotation(i * 2.1, 4, 'Z'), f'Low plant at {i + 1}', born=6.4 + .02 * i, model=0)
    o = put(L, 'Hall tree', green.tree('Hall tree', 33, 1.7, 1500, (.08, .13), 2, 1.25), [M('leaf'), M('bark')], 6.5, .7, grow=(.02, .02, .02), smooth=0, off=(0, 0, 0)); o.matrix_world = Matrix.Translation((12.6, 3.2, F0 + .5)); o['pivot'] = [12.6, 3.2, F0 + .5]


def lamp(name, at, to, watt, colour, kind='AREA', size=(1, 1), **more):
    """A light that is only seen by what it shines on"""
    l = bpy.data.lights.new(name, kind); l.energy = watt; l.color = lin(colour); l['own'] = 1; l['full'] = float(watt); o = bpy.data.objects.new(name, l); bpy.data.collections[LIT].objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = o.visible_glossy = False
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = size
    for k, v in more.items(): setattr(l, k, v)
    return o


def washers():
    """Warm light from the ground on the stone wall and the trees, and from above on the emblem"""
    for i, (x, w) in enumerate(((-23.9, 130), (-22.2, 170), (-20.6, 120))): lamp(f'Wall light {i + 1}', (x, -6.4, .25), (x + .3, -4.3, 5.2), w * 2.6, '#ffcf9c', 'SPOT', spot_size=math.radians(78), spot_blend=1, shadow_soft_size=.06)
    lamp('Emblem light', (-22, -5.6, 9.3), (-22, -4.3, 7.2), 120, '#ffe0bd', 'SPOT', spot_size=math.radians(95), spot_blend=1, shadow_soft_size=.05); lamp('End panel light', (16.6, -4, 5.5), (16.6, -2.3, 8), 110, '#ffd9ad', 'SPOT', spot_size=math.radians(100), spot_blend=1, shadow_soft_size=.05)
    for i, (x, y, w) in enumerate(((-25.9, -6.2, 110), (-31.5, 2.5, 150), (-34, 9, 170), (23.6, -3.4, 130), (27, 2, 170), (-16.7, -3.7, 40), (8.9, -3.5, 40), (-36.5, -3, 130))): lamp(f'Tree light {i + 1}', (x - .5, y - .9, .2), (x, y, 3.2), w * 9, '#ffc98e', 'SPOT', spot_size=math.radians(85), spot_blend=1, shadow_soft_size=.06)
    for k in range(3): lamp(f'Canopy light {k + 1}', (-11 + 9 * k, -4.2, 4.7), (-11 + 9 * k, -4.2, 0), 190, '#ffdcb4', size=(8, 2.4))


def lamps():
    washers()
    """Soft light from the ceilings, and one spotlight for every product"""
    down = lambda n, x, y, z, w, d, watt, c='#fff1e0': lamp(n, (x, y, z), (x, y, 0), watt, c, size=(w, d))
    down('Hall light', 0, 13.5, C0 - .08, 13, 17, 620); down('Reception light', 0, 24.6, C0 - .08, 10, 4, 170); down('Entrance light', 0, 2.4, 9.6, 6, 6, 700, '#f2f6ff'); down('Lounge light', -13.6, 4.4, C0 - .08, 8, 7, 230); down('East light', 13.6, 4, C0 - .08, 9, 7, 250, '#f4f6ff'); down('Meeting light', 13.6, 12.2, C0 - .08, 8, 5, 400); down('Presentation light', -11.4, 21, C0 - .08, 4, 12, 230); down('Corridor light', 13.5, 19, C0 - .08, 9, 3, 130); down('Store light', 12, 25.5, C0 - .08, 5, 4, 90); down('Wing light', -22.6, 3, C0 - .08, 5, 9, 150)
    down('Upper left light', -12, 6, C1 - .1, 11, 5, 260); down('Upper right light', 13, 5, 10, 9, 7, 320); down('Atrium light', 1, 4, 10.6, 8, 8, 420, '#eef4ff'); lamp('Hall ceiling wash', (0, 13.5, 1.4), (0, 13.5, 9), 260, '#fff4e8', size=(3, 20)); lamp('Atrium ceiling wash', (1, 2, 7), (1, 2, 20), 260, '#fff4e8', size=(7, 7))
    for i, (x, y) in enumerate(STATIONS): s = 1 if x < 0 else -1; lamp(f'Product light {i + 1}', (x + s * .9, y - 1.9, C0 - .06), (x + s * .45, y - .2, TOP), 95, '#fff3e4', 'SPOT', spot_size=math.radians(44), spot_blend=.7, shadow_soft_size=.05)


def products():
    """The website's own eight products (public/showroom/goods.glb) on their desks. Their file has y upwards"""
    had = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(OLD, 'goods.glb')); new = [o for o in bpy.data.objects if o not in had]; bpy.context.view_layer.update(); info = json.load(open(os.path.join(OLD, 'goods.json'))); up = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); n = 0
    for o in new:
        q = o
        while q and '|' not in q.name: q = q.parent
        group = q.name.split('|')[0].split() if q else []
        if o.type != 'MESH' or len(group) < 2 or group[0] not in ('goods', 'moves'): continue
        i = int(group[1]); p = Matrix([info['bays'][i]['places'][0][k::4] for k in range(4)]); W = PLACES[i] @ up @ p @ up.inverted() @ o.matrix_world; c = bpy.data.objects.new(f"Product {i + 1:02d} {o.name.split('|')[-1]}", o.data); bpy.data.collections['10_Biometric_Products'].objects.link(c); c.matrix_world = W; n += 1
        c['born'], c['dur'], c['off'], c['grow'], c['pivot'], c['draw'], c['product'] = 6. + .1 * i, .6, [0., 0., .35], [1., 1., 1.], list(W.translation), 0, i + 1
    for o in new: bpy.data.objects.remove(o)
    return n


PLACES = []
def build():
    ceilings(); piers(); reception(); sides(); PLACES[:] = [desk(i, *s) for i, s in enumerate(STATIONS)]; rooms(); plants(); lamps()
    if not WEB: products()
