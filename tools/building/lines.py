# The lines the whole building hangs on, in metres: x to the right, y into the building, z up. The entrance is at x = 0, y = -1.
# Taken from the approved picture: its camera stands at -38, -46.2, 1.4, looks 32 degrees to the right, 42.6 mm.
from kit import *

F0, C0, F1, C1 = .45, 4.4, 5.2, 9.42                 # ground floor, its ceiling, upper floor, ceiling of the left wing
DRUM, R = (1, .9), 6.3                               # the glass atrium on the upper floor
VOID = (.4, 4.6, 5.3, 3.3)                           # the opening under it: middle and half sizes
WEST, EDGE, FRONT, NORTH = -26.2, -19, -4, 9.4       # the left wing: its left side, the right edge of the stone wall, its front and its back
BODY, EAST, BACK = -14.2, 19.4, 29                   # the main part behind it

# One band runs from the ground beside the stone wall over the canopy, up the right end and back along the main roof
LOW = [(-21.6, -4.55, -.05), (-20.85, -4.55, 1.35), (-20.1, -4.55, 2.75), (-19.3, -4.6, 3.95), (-18.2, -4.8, 4.72), (-16.7, -5.25, 5.08), (-14.5, -5.95, 5.25), (-10, -7.1, 5.36), (-5, -7.5, 5.36), (0, -6.95, 5.28), (5, -5.7, 5.15), (10, -4.6, 5.04), (14.5, -3.8, 4.98), (18, -3.3, 4.95)]
SIDE = [(19.1, -3.2, 5.2), (19.7, -3.2, 6.1), (20.15, -3.2, 7.6), (20.65, -3.2, 9.2), (20.78, -3.2, 9.85), (20.3, -3.25, 10.3)]
HIGH = [(19.3, -3.4, 10.52), (16, -3.95, 10.95), (8, -5.5, 12.15), (0, -7.2, 13.3), (-2.2, -7.5, 13.52), (-3.9, -7.05, 13.42), (-5.2, -6.1, 13.1), (-10, -2, 11.85), (-13.6, 1.1, 10.95), (-14.7, 2.4, 10.72), (-15.2, 4.2, 10.6), (-15.2, 14, 10.5), (-15.2, 27, 10.5)]
BAND = spline(LOW + SIDE + HIGH, .3)
nearest = lambda line, p: min(range(len(line)), key=lambda i: (line[i] - Vector(p)).length)
I1, I2 = nearest(BAND, LOW[-1]), nearest(BAND, HIGH[0])
HB = .95                                             # height of the band


def outward(line, middle=(1, 12)):
    """For each point of a line the level direction that leads away from the building; (0, -1) where the line climbs"""
    out = []
    for i, p in enumerate(line):
        T = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized(); n = V(T.y, -T.x, 0); k = clamp((n.length - .25) / .35)
        if n.length > 1e-6: n.normalize()
        if n.dot(V(p.x - middle[0], p.y - middle[1], 0)) < 0: n = -n
        out.append((V(0, -1, 0) * (1 - k) + n * k).normalized())
    return out


OUT = outward(BAND)
canopy_y, canopy_z = along_x(BAND[nearest(BAND, LOW[3]):I1 + 1], 1), along_x(BAND[nearest(BAND, LOW[3]):I1 + 1], 2)
i3 = nearest(BAND, HIGH[-3]); roof_y, roof_z = along_x(BAND[I2 - 6:i3 + 1], 1), along_x(BAND[I2 - 6:i3 + 1], 2)
soffit = lambda x: roof_z(x) - .42                   # underside of the main roof
GLASS = spline([(-20.6, .3, 0), (-15, -.4, 0), (-8, -.95, 0), (0, -1.05, 0), (5, -.8, 0), (8, -.5, 0)], .25)
glass_y = along_x(GLASS, 1)
# The roof of the left wing: straight edges, round corners, thin at its right tip
LEFT = resample([V(x, y, 9.8) for x, y in fillet([(-27.4, 10.9), (-27.4, -6.4), (-8.6, -2.5), (-11.4, 10.9)], (1.2, 2.6, .8, 0), 14)], .25)
