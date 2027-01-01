# Draws the stone, floor, marble, paving, grass and cloth of the showroom as pictures that repeat without a seam.
#   blender -b --factory-startup --python-exit-code 1 -P textures.py -- <folder>     then: node textures.mjs <folder> <where to>
import json, os, sys
import numpy as np
D = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(D, exist_ok=True); R = np.random.default_rng(11); sizes = {}
def lin(c): v = np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055)
def save(name, a, alpha=None):
    a = srgb(a); a = a if alpha is None else np.dstack([a, alpha]); a = np.clip(np.round(a * 255), 0, 255).astype('u1'); a.tofile(os.path.join(D, name + '.raw')); sizes[name] = [a.shape[1], a.shape[0], a.shape[2]]
def cloud(w, h, W, H, fx, fy=None, octaves=8, rough=.5, warp=0):
    """Smooth noise that repeats, 0..1 with its middle at .5; W x H metres in w x h points, fx and fy features a metre"""
    fy = fy or fx; out = np.zeros((h, w)); amp = 1; total = 0; x, y = np.meshgrid(np.arange(w) / w, np.arange(h) / h)
    if warp: u, v = cloud(w, h, W, H, fx, fy, 3) - .5, cloud(w, h, W, H, fx, fy, 3) - .5; x, y = x + warp * u / max(1, fx * W), y + warp * v / max(1, fy * H)
    for _ in range(octaves):
        nx, ny = max(1, round(fx * W)), max(1, round(fy * H))
        if nx > w / 2 and ny > h / 2: break
        nx, ny = min(nx, w // 2), min(ny, h // 2); g = R.random((ny, nx)); px, py = (x * nx) % nx, (y * ny) % ny; i, j = px.astype(int), py.astype(int); s, t = px - i, py - j; s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t); i, j = i % nx, j % ny; i2, j2 = (i + 1) % nx, (j + 1) % ny
        out += amp * ((g[j, i] * (1 - s) + g[j, i2] * s) * (1 - t) + (g[j2, i] * (1 - s) + g[j2, i2] * s) * t - .5); total += amp; amp *= rough; fx *= 2; fy *= 2
    return np.clip(.5 + out / total * 1.15, 0, 1)
mix = lambda a, b, k: a * (1 - k[..., None]) + b * k[..., None]
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def vein(w, W, f, wide, warp=2.2, octaves=5): n = cloud(w, w, W, W, f, None, octaves, .5, warp); return np.clip(1 - np.abs(n - .5) / wide, 0, 1) ** 1.6
def panels(w, h, W, H, pw, ph, shift, joint):
    """Which panel a point lies in (as a random number) and how near it is to a joint (1 = in it)"""
    x, y = np.meshgrid((np.arange(w) + .5) / w * W, (np.arange(h) + .5) / h * H); row = np.floor(y / ph).astype(int); sx = (x + shift * pw * (row % 2)) % W; col = np.floor(sx / pw).astype(int); tone = R.random((64, 64))[row % 64, col % 64]
    ex, ey = np.minimum(sx % pw, pw - sx % pw), np.minimum(y % ph, ph - y % ph); return tone, np.clip(1 - (np.minimum(ex, ey) - joint) / (joint * 1.1), 0, 1)

# pale wall stone in large sheets, 2.9 x 3 m
w = 1024; tone, j = panels(w, w, 2.9, 3, 1.45, .75, .5, .0045); n = cloud(w, w, 2.9, 3, 1.4, 1.1, 8, .55, 1.2); a = mix(lin('#d3cec5'), lin('#eeebe5'), step(.3, .7, n)); a = a * (.96 + .08 * tone + .07 * (cloud(w, w, 2.9, 3, 45, 45, 4) - .5))[..., None]
pores = step(.69, .8, cloud(w, w, 2.9, 3, 60, 60, 2)); a = mix(a, lin('#b5aea2'), pores * .5); save('limestone', mix(a, lin('#9d978c'), j * .85))
# polished floor of the hall, sheets of 1.2 m, 4.8 m square; the fourth channel is how dull it is
w = 2048; tone, j = panels(w, w, 4.8, 4.8, 1.2, 1.2, 0, .0016); n = cloud(w, w, 4.8, 4.8, .9, None, 8, .55, 1.6); a = mix(lin('#a19f9b'), lin('#bfbdb8'), step(.28, .72, n)); a = a * (.95 + .1 * tone)[..., None]
v = np.maximum(vein(w, 4.8, .55, .012), .55 * vein(w, 4.8, 1.3, .009)) * step(.42, .62, cloud(w, w, 4.8, 4.8, .8, None, 3)); a = mix(a, lin('#dedcd6'), v * .55); a = mix(a, lin('#85837f'), step(.6, .8, cloud(w, w, 4.8, 4.8, 14, None, 5)) * .16); save('polished', mix(a, lin('#7c7a76'), j * .8), np.clip(.35 + .5 * (cloud(w, w, 4.8, 4.8, 3, None, 6) - .5) + .6 * j, 0, 1))
# black marble with pale and golden veins, 3 m square
w = 1024; n = cloud(w, w, 3, 3, 1.1, None, 8, .55, 1.8); a = mix(lin('#1f2226'), lin('#33373c'), step(.3, .7, n)); v = vein(w, 3, .7, .011, 3); a = mix(a, lin('#c9b9a2'), v * step(.45, .65, cloud(w, w, 3, 3, .9, None, 3)) * .75); a = mix(a, lin('#8f949a'), vein(w, 3, 1.7, .012, 2.6) * .3); save('marble', a)
# wet paving of the drive, 6 m square; the fourth channel is how wet
w = 1024; n = cloud(w, w, 6, 6, 1.5, None, 9, .6, 1); a = mix(lin('#34373b'), lin('#4a4e53'), step(.25, .75, n)); a = a * (.8 + .4 * cloud(w, w, 6, 6, 80, None, 2))[..., None]; save('drive', a, step(.3, .68, cloud(w, w, 6, 6, .5, None, 5, .55, 1.4)))
# lawn 2 m, cloth .5 m, carpet 1 m, brushed metal .6 m
w = 1024; blades = np.zeros((w, w)); x, y = np.meshgrid(np.arange(w), np.arange(w))
n = cloud(w, w, 2, 2, 70, 22, 3, .6); m = cloud(w, w, 2, 2, 24, 75, 3, .6); a = mix(lin('#2f4a1b'), lin('#7f9c46'), step(.25, .8, np.maximum(n, m))); a = a * (.75 + .5 * cloud(w, w, 2, 2, 2, None, 4))[..., None]; save('lawn', a)
w = 512; n = np.maximum(cloud(w, w, .5, .5, 130, None, 2), cloud(w, w, .5, .5, 150, None, 2)); save('cloth', mix(lin('#a89f92'), lin('#e2dbd0'), step(.35, .8, n)))
n = np.maximum(cloud(w, w, 1, 1, 90, 30, 2), cloud(w, w, 1, 1, 28, 85, 2)); save('carpet', mix(lin('#6c6a68'), lin('#a5a29e'), step(.35, .8, n)))
w = 512; n = cloud(w, w, .6, .6, 1.7, 260, 2) * .6 + cloud(w, w, .6, .6, 4, 420, 1) * .4; save('brushed', mix(lin('#9aa0a7'), lin('#d9dde2'), step(.25, .75, n)))
json.dump(sizes, open(os.path.join(D, 'raw.json'), 'w')); print('TEXTURES', sizes)
