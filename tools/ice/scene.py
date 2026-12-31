# The opening of the homepage as a Blender file, put together from public/. blender -b --python tools/ice/scene.py -- <project folder> <out.blend>
import bpy, sys, math
from mathutils import Vector, Matrix
root,out=sys.argv[-2:]; P=root+'/public/'
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def load(f):
    before=set(sc.objects); bpy.ops.import_scene.gltf(filepath=P+f); bpy.context.view_layer.update(); return [o for o in sc.objects if o not in before]
def coll(n): c=bpy.data.collections.new(n); sc.collection.children.link(c); return c
def mat(n,extra=.12):
    m=bpy.data.materials.new('ice '+n); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(P+f'ice/{n}.webp'); e=t.nodes.new('ShaderNodeEmission'); g=t.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.25; x=t.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value=extra
    t.links.new(i.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],x.inputs[1]); t.links.new(g.outputs[0],x.inputs[2]); t.links.new(x.outputs[0],o.inputs[0]); return m
ice={}
for n in ['name','arch','bits','shore']:
    m=mat(n)
    for o in load(f'ice/{n}.glb'):
        if o.type=='MESH': o.data.materials.clear(); o.data.materials.append(m); ice[o.name.split('.')[0]]=o.data
        bpy.data.objects.remove(o)
def put(c,n,mesh,x,z,k=1,a=0): o=bpy.data.objects.new(n,mesh); c.objects.link(o); o.location=(x,-z,0); o.scale=(k,)*3; o.rotation_euler.z=a; return o
put(coll('Logo'),'ETUNNEL logo',ice['name'],0,0); c=coll('Arches')
for i in range(6): put(c,f'Arch {i+1}',ice['arch'],0,-2.6-4*i,1,math.pi*(i%2))
put(coll('Snow shore'),'Snow shore',ice['shore'],0,0)
G=[(0,1.55,-5.2,1.15,-.5,'ST-100V'),(1,-1.55,-9.2,1.2,.5,'PL-101V'),(7,1.55,-13.2,1.35,-.4,'IV-100M'),(3,-1.55,-17.2,1.15,.5,'CW-100V')]
c=coll('Stands'); [put(c,'Stand '+g[5],ice['stand'],g[1],g[2]) for g in G]
F=[(0,-2.35,3.1,.62,.4),(1,2.55,2.7,.7,2.1),(2,-3.5,1.2,.9,1.2),(0,3.7,.6,.85,4),(1,-1.7,1.75,.3,5),(2,1.75,1.95,.26,.7),(0,.95,3.25,.17,3),(1,.5,-4.2,.42,1),(2,-1.9,-6.4,.6,2),(0,2.1,-8.6,.6,3),(1,.4,-11.3,.36,4),(2,-2,-13.6,.7,5),(0,1.9,-16.2,.6,6),(1,-4.8,-4,1.4,2),(2,5.2,-5,1.5,1),(0,-5.6,-11,1.6,0),(1,5.8,-13,1.7,3),(2,1.2,-20.5,.6,1)]
c=coll('Floating ice'); [put(c,f'Floe {i+1}',ice[f'floe{k}'],x,z,s,a) for i,(k,x,z,s,a) in enumerate(F)]
got=load('showroom/goods.glb'); c=coll('Products')
def number(o):
    while o:
        for n in (str(o.get('name','')),o.name):
            if '|' in n: return n.split('|')[0]
        o=o.parent
for n,x,z,size,turn,label in G:
    parts=[o for o in got if o.type=='MESH' and number(o)==f'goods {n}']; pts=[o.matrix_world@Vector(b) for o in parts for b in o.bound_box]
    if not parts: print('MISSING',label); continue
    lo=Vector(map(min,zip(*pts))); hi=Vector(map(max,zip(*pts))); d=hi-lo; k=size/max(d); e=bpy.data.objects.new('Product '+label,None); c.objects.link(e); e.empty_display_size=.3
    for o in parts:
        q=bpy.data.objects.new(label+' part',o.data); c.objects.link(q); q.parent=e; q.matrix_local=Matrix.Translation(-(lo+hi)/2)@o.matrix_world
    e.location=(x,-z,.78+d.z*k/2); e.scale=(k,)*3; e.rotation_euler.z=turn; print('PRODUCT',label,len(parts))
for o in got: bpy.data.objects.remove(o)
bpy.ops.mesh.primitive_plane_add(size=140,location=(0,20,0)); w=bpy.context.object; w.name='Water'; m=bpy.data.materials.new('Water'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.02,.17,.32,1); b.inputs['Roughness'].default_value=.06; t=m.node_tree; nz=t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=90; nz.inputs['Detail'].default_value=6; bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; t.links.new(nz.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal']); w.data.materials.append(m)
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,32,2.84),rotation=(math.pi/2,0,0)); s=bpy.context.object; s.name='Family photo'; s.scale=(5.6*16/9,5.6,1); m=bpy.data.materials.new('Photo'); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(P+'photos/family.webp'); t.links.new(i.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1; b.inputs['Base Color'].default_value=(0,0,0,1); s.data.materials.append(m)
wd=bpy.data.worlds.new('Mountains'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; t.nodes.clear(); L=t.links.new; N=t.nodes.new
tc=N('ShaderNodeTexCoord'); sp=N('ShaderNodeSeparateXYZ'); L(tc.outputs['Generated'],sp.inputs[0])
def M(op,a,b=0):
    x=N('ShaderNodeMath'); x.operation=op
    for k,v in enumerate((a,b)):
        if isinstance(v,(int,float)): x.inputs[k].default_value=v
        else: L(v,x.inputs[k])
    return x.outputs[0]
u=M('ADD',M('DIVIDE',M('ARCTAN2',sp.outputs[0],sp.outputs[1]),math.radians(200)),.5); v=M('DIVIDE',M('ADD',M('ARCSINE',sp.outputs[2]),math.radians(5)),math.radians(50)); cb=N('ShaderNodeCombineXYZ'); L(u,cb.inputs[0]); L(v,cb.inputs[1]); im=N('ShaderNodeTexImage'); im.image=bpy.data.images.load(P+'ice/land.webp'); im.extension='EXTEND'; L(cb.outputs[0],im.inputs[0]); bg=N('ShaderNodeBackground'); L(im.outputs[0],bg.inputs[0]); o=N('ShaderNodeOutputWorld'); L(bg.outputs[0],o.inputs[0])
l=bpy.data.objects.new('Sun',bpy.data.lights.new('Sun','SUN')); l.data.energy=2; l.rotation_euler=(.7,-.5,0); sc.collection.objects.link(l)
cam=bpy.data.objects.new('Website camera',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); cam.location=(0,-6.6,1.15); cam.rotation_euler=(Vector((0,0,.5))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.sensor_fit='VERTICAL'; cam.data.angle=math.radians(35); sc.camera=cam
sc.render.engine='BLENDER_EEVEE'; sc.render.resolution_x,sc.render.resolution_y=1920,960; sc.view_settings.view_transform='Standard'
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=out); print('SAVED')
