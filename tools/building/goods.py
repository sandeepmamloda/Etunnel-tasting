# Light versions of the eight products, for when they stand far away: only their large pieces, with a tenth of the faces.
#   blender -b --factory-startup --python-exit-code 1 -P goods.py -- <out folder>
# goods.mjs puts them into one file with the products themselves.
import bpy, sys, os
OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, '..', '..', 'public', 'showroom', 'goods.glb')); bpy.context.view_layer.update()
pieces = {}
for o in bpy.data.objects:
    if o.type == 'MESH' and o.name.startswith('goods '): pieces.setdefault(o.name.split('|')[0], []).append(o)
keep = []
for name, group in sorted(pieces.items()):
    size = lambda o: max((o.matrix_world @ v.co - o.matrix_world @ o.data.vertices[0].co).length for v in o.data.vertices)
    whole = max(size(o) for o in group)
    for o in group:
        if size(o) < .38 * whole: continue
        n = sum(len(p.vertices) - 2 for p in o.data.polygons); most = 700 if n > 700 else n
        if n > most: m = o.modifiers.new('fewer', 'DECIMATE'); m.ratio = most / n; m.use_collapse_triangulate = True
        keep.append(o); o.name = 'far ' + o.name.split(' ', 1)[1]
for o in bpy.data.objects: o.select_set(False)
for o in keep: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'far.glb'), use_selection=True, export_apply=True, export_animations=False, export_yup=True, export_image_format='NONE', export_materials='PLACEHOLDER', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=12, export_draco_normal_quantization=8, export_texcoords=False, export_attributes=False)
deps = bpy.context.evaluated_depsgraph_get()
print('GOODS', len(keep), 'pieces', sum(len(o.evaluated_get(deps).to_mesh().loop_triangles) or sum(len(p.vertices) - 2 for p in o.evaluated_get(deps).to_mesh().polygons) for o in keep), 'faces', os.path.getsize(os.path.join(OUT, 'far.glb')) // 1000, 'kB')
