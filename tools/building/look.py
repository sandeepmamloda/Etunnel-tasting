# Takes a picture of the building:
#   blender -b --factory-startup --python-exit-code 1 -P look.py -- <out, % is the view> <view,view> [width] [samples] [finish 0..1] [lights 0..1] [evening 0..1] [time in the film]
# Needs TEX (folder of the textures) and SKY (the .hdr) in the environment.
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import house, hall, looks
from kit import *
a = sys.argv[sys.argv.index('--') + 1:] + [None] * 8; out, view = a[:2]; wide, samples, finish, lit, evening = (type_(v or d) for v, d, type_ in zip(a[2:7], (888, 16, 1, 1, 1), (int, int, float, float, float))); T = time.time()
house.build(); hall.build(); sc = bpy.context.scene; print('BUILT', len(bpy.data.objects), 'parts', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'faces', round(time.time() - T, 1), 's')
VIEWS = {'hero': dict(at=(-38, -46.2, 1.4), turn=32, mm=42.6, size=(1774, 887), rise=628 / 887), 'right': dict(at=(56, -40, 9), turn=-42, mm=38, size=(1600, 900), rise=.42), 'high': dict(at=(-46, -52, 26), turn=35, tip=-18, mm=36, size=(1600, 900), rise=.5), 'left': dict(at=(-68, -22, 2), turn=72, mm=38, size=(1600, 900), rise=.66),
         'come': dict(at=(-14.84, -25.43, 1.62), turn=18.7, mm=32.5, size=(1920, 950), rise=.53), 'front': dict(at=(-4.59, -14.33, 1.84), turn=8.3, mm=25.5, size=(1920, 950), rise=.5), 'corner': dict(at=(-38, -30, 2), turn=24, mm=60, size=(1200, 1200), rise=.36),
         'door': dict(at=(-2, -13, 1.9), turn=3, mm=24, size=(1600, 900), rise=.55), 'aisle': dict(at=(0, .6, 1.95), turn=0, mm=20, size=(1600, 800), rise=.5), 'above': dict(at=(-6.6, 1.2, 7.1), turn=24, tip=-17, mm=20, size=(1600, 900), rise=.5), 'lobby': dict(at=(3.5, 1, 1.9), turn=-48, mm=20, size=(1600, 800), rise=.45), 'lounge': dict(at=(-8.6, 1.4, 1.75), turn=-52, mm=22, size=(1600, 800), rise=.5), 'east': dict(at=(6.5, 1, 1.9), turn=42, mm=22, size=(1600, 800), rise=.5), 'meeting': dict(at=(9.2, 9.6, 1.9), turn=58, mm=19, size=(1600, 800), rise=.5), 'west': dict(at=(-1, 12.5, 1.9), turn=-50, mm=22, size=(1600, 800), rise=.5), 'desk1': dict(at=(-2.9, 4.6, 1.95), turn=-32, tip=-8, mm=34, size=(1600, 800), rise=.5), 'desk6': dict(at=(3.3, 14.9, 1.95), turn=24, tip=-8, mm=34, size=(1600, 800), rise=.5), 'plan': dict(at=(-3, 12, 90), turn=0, tip=-90, mm=42, size=(1600, 1100), rise=.5),
         # the building from all sides without perspective, all at one scale: `metres` across the picture. sky: turned with the camera, so that each side gets the light of the front
         'side front': dict(at=(-3.4, -100, 11.5), turn=0, metres=60, size=(1920, 1080), rise=.5), 'side rear': dict(at=(-3.4, 120, 11.5), turn=180, sky=180, metres=60, size=(1920, 1080), rise=.5), 'side left': dict(at=(-110, 11.5, 11.5), turn=90, sky=90, metres=60, size=(1920, 1080), rise=.5), 'side right': dict(at=(110, 11.5, 11.5), turn=-90, sky=-90, metres=60, size=(1920, 1080), rise=.5),
         'side top': dict(at=(-3.4, 12, 90), turn=0, tip=-90, metres=72, size=(1920, 1080), rise=.5), 'plan lower': dict(at=(-3.4, 12, 90), turn=0, tip=-90, metres=64, size=(1920, 1080), rise=.5), 'plan upper': dict(at=(-3.4, 12, 90), turn=0, tip=-90, metres=64, size=(1920, 1080), rise=.5),
         'aerial': dict(at=(-52, -56, 44), turn=37, tip=-27, mm=38, size=(1920, 1080), rise=.5), 'aerial rear': dict(at=(44, 84, 40), turn=-147, sky=180, tip=-25, mm=38, size=(1920, 1080), rise=.5), 'behind': dict(at=(24, 66, 1.7), turn=-145, sky=180, mm=30, size=(1920, 1080), rise=.62)}
c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o; c.sensor_width = 36; c.clip_end = 900
if view.startswith('plan'):                          # cut open: nothing above the ceiling of that floor
    for q in bpy.data.collections['04_Roof'].objects: q.hide_render = True
    for q in bpy.data.objects:
        if q.type == 'MESH' and min((q.matrix_world @ Vector(p)).z for p in q.bound_box) > (8.6 if 'upper' in view else 4): q.hide_render = True
if view.startswith('side') or view == 'behind':      # trees between the camera and the building
    for q in bpy.data.objects:
        x, y, z = q.matrix_world.translation
        if q.name.startswith('Far tree') and not q.get('model') and (('rear' in view or view == 'behind') and y > 30 or 'left' in view and x < -27 or 'right' in view and x > 21): q.hide_render = True
        if q.name.startswith(('Hills', 'Garden wall', 'Near branch')) and (view.startswith('side') or 'behind' in view): q.hide_render = True
for q in bpy.data.objects:
    if q.get('model'): q.hide_render = True
looks.show(finish); looks.lights(lit)
r = sc.render; r.engine = 'CYCLES'; r.threads_mode = 'FIXED'; r.threads = 4; C = sc.cycles; C.samples = samples; C.use_denoising = True; C.max_bounces = 7; C.diffuse_bounces = 3; C.transparent_max_bounces = 16; C.sample_clamp_indirect = 6; r.resolution_percentage = 100; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = float(os.environ.get('EXPOSURE', .45)); r.image_settings.file_format = 'PNG'
for name in view.split(','):
    v = VIEWS[name]; r.film_transparent = 'metres' in v and 'top' not in name and 'plan' not in name; looks.sky(evening, float(os.environ.get('TURN', 90)) + v.get('sky', 0), float(os.environ.get('POWER', .8))); w, h = v['size']; o.location = v['at']; o.rotation_euler = (math.radians(90 + v.get('tip', 0)), 0, -math.radians(v['turn'])); c.type = 'ORTHO' if 'metres' in v else 'PERSP'; c.ortho_scale = v.get('metres', 1); c.lens = v.get('mm', 50); c.shift_y = (v['rise'] - .5) * h / w; r.resolution_x, r.resolution_y = wide, round(wide * h / w); r.filepath = out.replace('%', name)
    bpy.ops.render.render(write_still=True); print('DONE', name, round(time.time() - T, 1), 's', flush=True)
