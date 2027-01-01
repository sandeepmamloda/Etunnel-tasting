# The colours of the screen for light, exactly as Blender shows it (AgX, its look "Punchy", exposure 0.6): a cube of colours that the website looks up
#   blender -b --factory-startup --python-exit-code 1 -P grade.py -- <out folder>
import bpy, os, sys
import numpy as np
N, TOP, BEND, WIDE = 48, 24, 300, 8                                       # the same numbers as in lib/scene/grade.js; the slices of blue lie side by side, eight in a row
light = ((BEND * TOP + 1) ** (np.arange(N) / (N - 1)) - 1) / BEND; px = np.ones((N // WIDE * N, WIDE * N, 4), np.float32)
for b in range(N):
    y, x = divmod(b, WIDE); tile = px[y * N:y * N + N, x * N:x * N + N]; tile[..., 0], tile[..., 1], tile[..., 2] = light[None, :], light[:, None], light[b]
sc = bpy.context.scene; s, v = sc.render.image_settings, sc.view_settings; s.file_format, s.color_mode, s.color_depth = 'PNG', 'RGB', '8'; sc.render.dither_intensity = 0; v.view_transform, v.look, v.exposure = 'AgX', 'AgX - Punchy', .6
im = bpy.data.images.new('light', px.shape[1], px.shape[0], float_buffer=True, alpha=False); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(px[::-1].ravel()); im.update()
im.save_render(os.path.join(os.path.abspath(sys.argv[sys.argv.index('--') + 1]), 'grade.png'), scene=sc); print('WEB grade done')
