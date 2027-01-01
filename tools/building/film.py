# The film of the construction: keyframes for every part, for the front of the materials, for the lights and the sky.
#   film.py -- <folder for the pictures> [width] [samples] [file.blend] [1,2,3,4 or none]     keeps the scene and renders these of the four states
# The website plays the same film from the same numbers (see web.py).
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import looks
from kit import *
FPS = 30
STATES = (('1 Framework', 1.95), ('2 Complete architecture, untextured', 4.55), ('3 Materials arrive', 5.75), ('4 Finished', 9.))
MATERIALS, EVENING, LIGHTS = (4.55, 6.7), (6.3, 8.3), {'warm line': (7, 7.9), 'ring light': (7.3, 8.1), 'cool line': (7.6, 8.4), 'floor line': (7.8, 8.5), 'lamps': (7.2, 8.4), 'other': (7.1, 8.1)}


def key(thing, path, steps, kind='LINEAR', easing='AUTO'):
    """Keyframes of one value: (seconds, value)"""
    for t, v in steps: setattr(thing, path, v); thing.keyframe_insert(path, frame=round(t * FPS))


def curves(block):
    """All curves of a data block (an action has layers and strips since Blender 5)"""
    a = block.animation_data and block.animation_data.action
    for l in (a.layers if a else ()):
        for s in l.strips:
            for b in s.channelbags: yield from b.fcurves


def part(o):
    born, dur = o['born'], o['dur']; P, off, grow = Vector(o['pivot']), Vector(o['off']), Vector(o['grow']); at, size = o.matrix_world.translation.copy(), o.matrix_world.to_scale(); a, b = round(born * FPS), round((born + dur) * FPS)
    if born > 0:
        for p in ('hide_render', 'hide_viewport'): setattr(o, p, True); o.keyframe_insert(p, frame=0); setattr(o, p, False); o.keyframe_insert(p, frame=max(a, 1))
    if b <= 0: return
    if o['draw']: m = o.modifiers.new('Drawn', 'BUILD'); m.frame_start = a; m.frame_duration = max(1, b - a); return
    if off.length < 1e-6 and min(grow) > .999: return
    for f, e in ((a, 0), (b, 1)): s = Vector([lerp(g, 1, e) for g in grow]); o.location = P + off * (1 - e) + Vector([s[i] * (at[i] - P[i]) for i in range(3)]); o.scale = [s[i] * size[i] for i in range(3)]; o.keyframe_insert('location', frame=f); o.keyframe_insert('scale', frame=f)


def keys():
    sc = bpy.context.scene; sc.render.fps = FPS; sc.frame_start, sc.frame_end = 0, 13 * FPS
    for o in list(bpy.data.objects):
        if o.get('model'): o.hide_render = o.hide_viewport = True
        elif o.get('born') is not None: part(o)
    v = looks.front().nodes['finish'].outputs[0]; key(v, 'default_value', ((0, 0), (MATERIALS[0], 0), (MATERIALS[1], 1)))
    for n in bpy.data.worlds['sky'].node_tree.nodes:
        if n.type == 'MIX_SHADER': key(n.inputs[0], 'default_value', ((0, 0), (EVENING[0], 0), (EVENING[1], 1)))
    for m in bpy.data.materials:
        if m.get('glow') is not None: a, b = LIGHTS.get(m.name, LIGHTS['other']); key(next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'], 'default_value', ((0, 0), (a, 0), (b, m['glow'])))
        if m.name in looks.HAZE: key(m.node_tree.nodes['evening'].outputs[0], 'default_value', ((0, 0), (EVENING[0], 0), (EVENING[1], 1)))
    for l in bpy.data.lights:
        if l.get('own'): key(l, 'energy', ((0, 0), (LIGHTS['lamps'][0], 0), (LIGHTS['lamps'][1], l['full'])))
    for block in [*bpy.data.objects, *bpy.data.lights, *bpy.data.node_groups, *[m.node_tree for m in bpy.data.materials if m.node_tree], *[w.node_tree for w in bpy.data.worlds if w.node_tree]]:
        for c in curves(block):
            if c.data_path in ('location', 'scale'):
                for k in c.keyframe_points: k.interpolation = 'CUBIC'; k.easing = 'EASE_OUT'
    for name, t in STATES: sc.timeline_markers.new(name, frame=round(t * FPS))


def camera():
    """The approved picture's camera, locked during the film; then it goes to the entrance and through the doors into the hall"""
    sc = bpy.context.scene; c = bpy.data.cameras.new('Camera'); o = bpy.data.objects.new('Camera', c); sc.collection.objects.link(o); sc.camera = o; c.sensor_width = 36; c.clip_end = 900
    for t, at, turn, mm, rise in ((0, (-38, -46.2, 1.4), 32, 42.6, .5 * (628 / 887 - .5)), (9, (-38, -46.2, 1.4), 32, 42.6, .5 * (628 / 887 - .5)), (11.2, (-6, -14, 1.7), 22, 32, .05), (13, (0, .6, 1.95), 0, 20, 0)):
        o.location = at; o.rotation_euler = (math.pi / 2, 0, -math.radians(turn)); c.lens = mm; c.shift_y = rise; f = round(t * FPS); o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f); c.keyframe_insert('lens', frame=f); c.keyframe_insert('shift_y', frame=f)
    sc.timeline_markers.new('Entrance', frame=round(11.2 * FPS)); sc.timeline_markers.new('Hall', frame=13 * FPS)


def quality(samples, wide, high, exposure=.6):
    sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; r.threads_mode = 'FIXED'; r.threads = 4; C = sc.cycles; C.samples = samples; C.use_denoising = True; C.max_bounces = 7; C.diffuse_bounces = 3; C.transparent_max_bounces = 16; C.sample_clamp_indirect = 6; r.resolution_x, r.resolution_y, r.resolution_percentage = wide, high, 100
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = exposure; r.image_settings.file_format = 'PNG'


def quick_light():
    """Blender's quick view lets the sky shine through walls: on the way into the hall that light goes down. The finished pictures (Cycles) stay as they are"""
    T = bpy.data.worlds['sky'].node_tree; N = T.nodes.new; L = T.links.new; old = next(n for n in T.nodes if n.type == 'OUTPUT_WORLD'); old.target = 'CYCLES'
    e, m, b = N('ShaderNodeOutputWorld'), N('ShaderNodeMixShader'), N('ShaderNodeBackground'); e.target = 'EEVEE'; b.inputs[0].default_value = (1, .95, .9, 1); b.inputs[1].default_value = .3
    L(old.inputs[0].links[0].from_socket, m.inputs[1]); L(b.outputs[0], m.inputs[2]); L(m.outputs[0], e.inputs[0]); key(m.inputs[0], 'default_value', ((0, 0), (11.8, 0), (12.9, 1)))


def window():
    """How the kept file opens in Blender: the finished building through its camera. The tab "Animation" has a plain, coloured view that plays fast enough"""
    quick_light(); sc = bpy.context.scene; sc.sync_mode = 'FRAME_DROP'; sc.cycles.use_preview_denoising = True; sc.cycles.preview_samples = 64; plain = set(bpy.data.workspaces['Animation'].screens)
    for m in bpy.data.materials:
        n = m.name; c, a = (looks.LOOK[n][0], 1) if n in looks.LOOK else (looks.GLOW[n][0], 1) if n in looks.GLOW else (looks.LEAF[n][1], 1) if n in looks.LEAF else (looks.SCREENS[n][0][1], 1) if n in looks.SCREENS else (looks.HAZE[n], 1) if n in looks.HAZE else ('#cfe4f2', .28) if n in looks.GLASS else (None, 1)
        if c: m.diffuse_color = (*lin(c), a)
        if n in looks.LOOK: m.roughness, m.metallic = looks.LOOK[n][1], looks.LOOK[n][2] * .6
    for s in bpy.data.screens:
        for a in s.areas:
            for v in a.spaces:
                if v.type != 'VIEW_3D': continue
                v.clip_end = 900; v.overlay.show_overlays = False; v.show_gizmo = False; v.region_3d.view_perspective = 'CAMERA'; v.region_3d.view_camera_zoom = 28; h = v.shading
                h.type, h.color_type, h.light = 'SOLID' if s in plain else 'MATERIAL', 'MATERIAL', 'STUDIO'; h.use_scene_lights = h.use_scene_world = True; h.background_type = 'VIEWPORT'; h.background_color = (.62, .66, .7)
    sc.frame_set(round(STATES[3][1] * FPS))


if __name__ == '__main__':
    import house, hall
    a = sys.argv[sys.argv.index('--') + 1:] + [None] * 5; T = time.time(); house.build(); hall.build(); looks.sky(1, 90, .8); looks.lights(1); keys(); camera(); wide = int(a[1] or 1774); quality(int(a[2] or 48), wide, wide // 2); sc = bpy.context.scene; print('READY', round(time.time() - T, 1), 's', flush=True)
    if a[3]: window(); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=a[3], compress=True); print('KEPT', a[3], round(time.time() - T, 1), 's', flush=True)
    for i in [int(k) for k in (a[4] or '1,2,3,4').split(',') if k.isdigit()]: name, t = STATES[i - 1]; sc.frame_set(round(t * FPS)); sc.render.filepath = os.path.join(a[0], f'state_{i}.png'); bpy.ops.render.render(write_still=True); print('DONE', name, round(time.time() - T, 1), 's', flush=True)
