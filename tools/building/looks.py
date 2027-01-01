# The materials of the building. Each is a mix of raw clay and its finished look: `show(finish)` runs a soft front over the building,
# from 0 (all clay) to 1 (all finished). The website does the same in its shader, with the same front.
from kit import *

TEX = os.environ.get('TEX', ''); OLD = os.path.join(ROOT, 'public', 'showroom')
CLAY = '#cfcdc9'
# name: colour, roughness, metal, picture (file, metres wide, metres high, how strongly it tints)
LOOK = {
    'concrete': ('#a9a7a3', .8, 0, ('concrete', 2, 2)), 'paving': ('#a8abb0', .3, 0, ('polished', 4.8, 4.8)), 'floor': ('#b9b8b4', .12, 0, ('polished', 4.8, 4.8)), 'white': ('#e4e6e9', .32, 0), 'soffit': ('#d9dbde', .5, 0), 'gravel': ('#8f9194', .9, 0), 'ribbed': ('#83888e', .45, .3),
    'stone': ('#e3dfd8', .5, 0, ('limestone', 2.9, 3)), 'silver': ('#c3c8ce', .28, 1, ('brushed', .6, .6)), 'dark metal': ('#24282d', .35, .7), 'sign stone': ('#50545a', .45, 0, ('concrete', 2, 2, '#7d8188')), 'drive': ('#3c4045', .1, 0, ('drive', 6, 6, '#8b929c')), 'plaster': ('#dedfe2', .6, 0), 'curb': ('#a5a6a7', .6, 0, ('concrete', 2, 2)),
    'lawn': ('#4f7030', .9, 0, ('lawn', 2, 2, '#c9c68a')), 'earth': ('#3a3029', .95, 0), 'rock': ('#a3a3a2', .8, 0, ('concrete', 1.2, 1.2)), 'road paint': ('#d6d8da', .4, 0), 'letters': ('#3d444d', .35, .6), 'emblem': ('#8e959e', .25, 1), 'bark': ('#5d4a3a', .85, 0),
    'marble': ('#2b2f33', .22, 0, ('marble', 3, 3)), 'walnut': ('#6f5139', .5, 0, ('walnut', 1, 4)), 'anthracite': ('#34383d', .42, .2), 'desk top': ('#d9d4cb', .2, 0, ('pedestal', 1, 1)), 'pad': ('#9a9da1', .4, 0, ('pedestal', 1, 1, '#aeb2b7')), 'cloth': ('#cdc5b9', .95, 0, ('cloth', .5, .5)), 'dark cloth': ('#55585c', .95, 0, ('cloth', .5, .5, '#6b6f74')), 'carpet': ('#8b8986', 1, 0, ('carpet', 1, 1)), 'brass': ('#9a8467', .3, 1), 'frosted': ('#c9dcea', .35, 0), 'leather': ('#cfcac2', .45, 0), 'black': ('#0b0d10', .15, 0), 'limestone slab': ('#dcd8d1', .3, 0, ('polished', 4.8, 4.8, '#ffffff')),
}
LEAF = {'leaf': ('#2c5a1e', '#97c04c'), 'grass': ('#3b5f22', '#9fb455')}
GLOW = {'warm line': ('#ffca94', 11), 'ring light': ('#fff0dc', 9), 'warm lamp': ('#ffd7a6', 7), 'cool line': ('#63d2ff', 9), 'daylight': ('#eef5ff', 5), 'down light': ('#ffe3c2', 26), 'floor line': ('#dff2ff', 2.2)}
GLASS = {'glass': ((.86, .93, .97), 1.), 'rail glass': ((.9, .96, .98), .8), 'inner glass': ((.95, .97, .98), .6)}
HAZE = {'hill 1': '#86a3c6', 'hill 2': '#5d7c9f'}
SCREENS = {'wave screen': (('#0b3a66', '#9fe3ff'), 1.6), 'product screen': (('#0a2f57', '#8fdcff'), 2.)}
MADE = {}; FINISH = None


def front():
    """A node group: 0 where the material front has not arrived yet, 1 behind it"""
    global FINISH
    if FINISH and FINISH.name in bpy.data.node_groups: return FINISH
    g = FINISH = bpy.data.node_groups.new('Finish', 'ShaderNodeTree'); g.interface.new_socket('Finished', in_out='OUTPUT', socket_type='NodeSocketFloat'); N = g.nodes.new; L = g.links.new
    v, p, s, d, m, o = N('ShaderNodeValue'), N('ShaderNodeNewGeometry'), N('ShaderNodeVectorMath'), N('ShaderNodeMath'), N('ShaderNodeMapRange'), N('NodeGroupOutput'); v.name = 'finish'; v.outputs[0].default_value = 1
    s.operation = 'DOT_PRODUCT'; s.inputs[1].default_value = FRONT_DIR; L(p.outputs['Position'], s.inputs[0]); d.operation = 'ADD'; d.inputs[1].default_value = FRONT_AT; d.use_clamp = True; L(s.outputs['Value'], d.inputs[0])
    a, b = N('ShaderNodeMath'), N('ShaderNodeMath'); a.operation = 'MULTIPLY'; a.inputs[1].default_value = 1 + 2 * SOFT; L(v.outputs[0], a.inputs[0]); b.operation = 'SUBTRACT'; L(a.outputs[0], b.inputs[0]); L(d.outputs[0], b.inputs[1])
    m.interpolation_type = 'SMOOTHSTEP'; m.inputs['From Min'].default_value = 0; m.inputs['From Max'].default_value = SOFT; L(b.outputs[0], m.inputs[0]); L(m.outputs[0], o.inputs[0]); return g


FRONT_DIR, FRONT_AT, SOFT = (.0165, .004, .012), .5, .16      # the front runs from the left wing to the right end, a little upwards
def show(finish): front().nodes['finish'].outputs[0].default_value = finish


def picture(file):
    for d in (TEX, OLD):
        f = os.path.join(d, file + '.webp')
        if d and os.path.exists(f): im = bpy.data.images.load(f, check_existing=True); im.alpha_mode = 'CHANNEL_PACKED'; return im
    raise FileNotFoundError(file)


def M(name):
    if name in MADE and MADE[name].name in bpy.data.materials: return MADE[name]
    m = MADE[name] = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; N = T.nodes.new; L = T.links.new; p = next(n for n in T.nodes if n.type == 'BSDF_PRINCIPLED'); out = next(n for n in T.nodes if n.type == 'OUTPUT_MATERIAL')
    clay, mix, f = N('ShaderNodeBsdfDiffuse'), N('ShaderNodeMixShader'), N('ShaderNodeGroup'); clay.inputs[0].default_value = (*lin(CLAY), 1); f.node_tree = front(); L(f.outputs[0], mix.inputs[0]); L(clay.outputs[0], mix.inputs[1]); L(mix.outputs[0], out.inputs[0]); end = p.outputs[0]
    if name in GLOW: c, k = GLOW[name]; p.inputs['Base Color'].default_value = (.7, .7, .7, 1); p.inputs['Emission Color'].default_value = (*lin(c), 1); p.inputs['Emission Strength'].default_value = k; m['glow'] = k
    elif name in HAZE: T.nodes.clear(); e, o, v, t, x = N('ShaderNodeEmission'), N('ShaderNodeOutputMaterial'), N('ShaderNodeValue'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader'); v.name = 'evening'; v.outputs[0].default_value = 1; e.inputs[0].default_value = (*lin(HAZE[name]), 1); L(v.outputs[0], x.inputs[0]); L(t.outputs[0], x.inputs[1]); L(e.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0]); return m
    elif name in GLASS:
        tint, k = GLASS[name]; t, g, x, w, q = N('ShaderNodeBsdfTransparent'), N('ShaderNodeBsdfGlossy'), N('ShaderNodeMixShader'), N('ShaderNodeFresnel'), N('ShaderNodeMath'); T.nodes.remove(p); t.inputs[0].default_value = (*tint, 1); g.inputs['Roughness'].default_value = .01
        v, r = N('ShaderNodeNewGeometry'), N('ShaderNodeMapRange'); r.inputs['To Min'].default_value = 1.55; r.inputs['To Max'].default_value = 1 / 1.55; L(v.outputs['Backfacing'], r.inputs[0]); L(r.outputs[0], w.inputs['IOR']); q.operation = 'MULTIPLY'; q.inputs[1].default_value = 1.7 * k; q.use_clamp = True; L(w.outputs[0], q.inputs[0]); L(q.outputs[0], x.inputs[0]); L(t.outputs[0], x.inputs[1]); L(g.outputs[0], x.inputs[2]); end = x.outputs[0]
        h, y = N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader'); y.inputs[0].default_value = .42; L(h.outputs[0], y.inputs[1]); L(clay.outputs[0], y.inputs[2]); L(y.outputs[0], mix.inputs[1])      # raw panes are half see-through sheets
    elif name in SCREENS:
        c, s, n, r = N('ShaderNodeNewGeometry'), N('ShaderNodeMapping'), N('ShaderNodeTexWave'), N('ShaderNodeValToRGB'); s.inputs['Scale'].default_value = (.35, .35, .9); L(c.outputs['Position'], s.inputs[0]); L(s.outputs[0], n.inputs[0]); n.bands_direction = 'Z'; n.inputs['Scale'].default_value = 1.1; n.inputs['Distortion'].default_value = 5; n.inputs['Detail'].default_value = 1.5
        r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = [(*lin(q), 1) for q in SCREENS[name][0]]; L(n.outputs['Fac'] if 'Fac' in n.outputs else n.outputs[1], r.inputs[0]); L(r.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = SCREENS[name][1]; p.inputs['Base Color'].default_value = (.01, .015, .02, 1); m['glow'] = SCREENS[name][1]
    elif name in LEAF:
        a, r, t, x = N('ShaderNodeAttribute'), N('ShaderNodeValToRGB'), N('ShaderNodeBsdfTranslucent'), N('ShaderNodeMixShader'); a.attribute_name = 'tone'; r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = [(*lin(c), 1) for c in LEAF[name]]; x.inputs[0].default_value = .45; p.inputs['Roughness'].default_value = .45
        L(a.outputs['Fac'], r.inputs[0]); L(r.outputs[0], p.inputs['Base Color']); L(r.outputs[0], t.inputs[0]); L(p.outputs[0], x.inputs[1]); L(t.outputs[0], x.inputs[2]); end = x.outputs[0]
    else:
        colour, rough, metal, *pic = LOOK[name]; p.inputs['Base Color'].default_value = (*lin(colour), 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
        if pic:
            file, w, h, *tint = pic[0]; c, s, t = N('ShaderNodeNewGeometry'), N('ShaderNodeMapping'), N('ShaderNodeTexImage'); t.image = picture(file); t.projection = 'BOX'; t.projection_blend = 0; L(c.outputs['Position'], s.inputs[0]); L(s.outputs[0], t.inputs[0]); s.inputs['Scale'].default_value = (1 / w, 1 / w, 1 / h); col = t.outputs[0]
            if tint: k = N('ShaderNodeMix'); k.data_type = 'RGBA'; k.blend_type = 'MULTIPLY'; C = [i for i in k.inputs if i.type == 'RGBA']; k.inputs[0].default_value = 1; L(col, C[0]); C[1].default_value = (*lin(tint[0]), 1); col = next(o for o in k.outputs if o.type == 'RGBA')
            L(col, p.inputs['Base Color'])
            if name == 'drive': p.inputs['Specular IOR Level'].default_value = .3; q = N('ShaderNodeMapRange'); q.inputs['To Min'].default_value, q.inputs['To Max'].default_value = .26, .09; L(t.outputs[1], q.inputs[0]); L(q.outputs[0], p.inputs['Roughness'])
    L(end, mix.inputs[2]); return m


def lights(k):
    """How far the building's own lights are on: 0 to 1"""
    for m in bpy.data.materials:
        if m.get('glow') is not None: next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = m['glow'] * k
    for l in bpy.data.lights: l.energy = l.get('full', l.energy) * k if l.get('own') else l.energy


SOFT_LIGHT = (-.75, -.45, .75)
def sky(evening, turn=0., power=1.):
    """evening 0: soft neutral studio light; 1: the sky after sunset"""
    w = bpy.data.worlds.get('sky') or bpy.data.worlds.new('sky'); bpy.context.scene.world = w; w.use_nodes = True; T = w.node_tree; T.nodes.clear(); N = T.nodes.new; L = T.links.new; c, s, t, a, b, x, o = N('ShaderNodeTexCoord'), N('ShaderNodeMapping'), N('ShaderNodeTexEnvironment'), N('ShaderNodeBackground'), N('ShaderNodeBackground'), N('ShaderNodeMixShader'), N('ShaderNodeOutputWorld')
    t.image = bpy.data.images.load(os.environ['SKY'], check_existing=True); s.inputs['Rotation'].default_value = (0, 0, math.radians(turn)); L(c.outputs['Generated'], s.inputs[0]); L(s.outputs[0], t.inputs[0]); h, k = N('ShaderNodeHueSaturation'), N('ShaderNodeMix'); k.data_type = 'RGBA'; k.blend_type = 'MULTIPLY'; C = [i for i in k.inputs if i.type == 'RGBA']; k.inputs[0].default_value = 1; h.inputs['Saturation'].default_value = float(os.environ.get('SAT', 1.7)); L(t.outputs[0], h.inputs['Color']); L(h.outputs[0], C[0]); C[1].default_value = (.66, .88, 1.2, 1); L(next(o for o in k.outputs if o.type == 'RGBA'), a.inputs[0]); a.inputs[1].default_value = power
    g, r = N('ShaderNodeSeparateXYZ'), N('ShaderNodeValToRGB'); L(c.outputs['Generated'], g.inputs[0]); L(g.outputs['Z'], r.inputs[0]); r.color_ramp.elements[0].color = (.8, .82, .85, 1); r.color_ramp.elements[1].color = (.5, .56, .64, 1); L(r.outputs[0], b.inputs[0]); d, q = N('ShaderNodeVectorMath'), N('ShaderNodeMapRange'); d.operation = 'DOT_PRODUCT'; d.inputs[1].default_value = Vector(SOFT_LIGHT).normalized(); L(c.outputs['Generated'], d.inputs[0]); L(d.outputs['Value'], q.inputs[0]); q.interpolation_type = 'SMOOTHSTEP'; q.inputs['From Min'].default_value = .2; q.inputs['To Min'].default_value = .62; q.inputs['To Max'].default_value = 3.8; L(q.outputs[0], b.inputs[1])
    x.inputs[0].default_value = evening; L(b.outputs[0], x.inputs[1]); L(a.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0])
