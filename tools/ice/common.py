# Shared by the bakes: light, ice and snow. x right, y into the tunnel, z up; metres
import bpy, os, sys, math, time
import numpy as np
from mathutils import Vector, noise
out=sys.argv[sys.argv.index('--')+1]; part=sys.argv[sys.argv.index('--')+2]; fast=float(sys.argv[sys.argv.index('--')+3]) if len(sys.argv)>sys.argv.index('--')+3 else 1
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; sc.render.threads_mode='FIXED'; sc.render.threads=2; cy.max_bounces=4; cy.diffuse_bounces=3; cy.use_adaptive_sampling=True
sc.view_settings.view_transform='Standard'
class G:
    def __init__(s,tree): s.t=tree
    def n(s,kind,out=0,_set={},**inp):
        x=s.t.nodes.new(kind)
        for k,v in _set.items(): setattr(x,k,v)
        for k,v in inp.items():
            k=int(k[1:]) if k[0]=='_' else k.replace('_',' '); i=x.inputs[k]
            if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,i)
            else: i.default_value=v
        return x.outputs[out]
    def m(s,op,a,b=0,c=0,clamp=False): return s.n('ShaderNodeMath',0,{'operation':op,'use_clamp':clamp},_0=a,_1=b,_2=c)
    def mix(s,f,a,b): return s.n('ShaderNodeMix',2,{'data_type':'RGBA'},_0=f,_6=a,_7=b)
    def step(s,x,a,b,lo=0,hi=1): return s.n('ShaderNodeMapRange',0,{'interpolation_type':'SMOOTHSTEP'},_0=x,_1=a,_2=b,_3=lo,_4=hi)
def rgb(h): return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/3294 for i in (1,3,5))+(1,)
def material(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; m.node_tree.nodes.clear(); g=G(m.node_tree); o=m.node_tree.nodes.new('ShaderNodeOutputMaterial'); return m,g,o.inputs[0]
def world(strength=1):
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes.clear(); g=G(w.node_tree); o=w.node_tree.nodes.new('ShaderNodeOutputWorld')
    p=g.n('ShaderNodeTexCoord',0); z=g.n('ShaderNodeSeparateXYZ',2,_0=p); y=g.n('ShaderNodeSeparateXYZ',1,_0=p)
    c=g.mix(g.step(z,0,.55),rgb('#cfe6f6'),rgb('#79b0dd'))
    cl=g.n('ShaderNodeTexNoise',0,Vector=g.n('ShaderNodeMapping',0,Vector=p,Scale=(1.6,1.6,6)),Scale=2.2,Detail=9,Roughness=.62,Distortion=.5)
    c=g.mix(g.m('MULTIPLY',g.step(cl,.42,.8),.42),c,rgb('#e9f4fb'))
    c=g.mix(g.m('MULTIPLY',g.m('POWER',g.m('MAXIMUM',y,0),14),.8),c,(1.0,1.0,1.0,1))   # light at the end
    w.node_tree.links.new(g.n('ShaderNodeBackground',0,Color=c,Strength=strength),o.inputs[0])
def sun(power=3.2,angle=6):
    l=bpy.data.lights.new('sun','SUN'); l.energy=power; l.angle=math.radians(angle); l.color=(1,.965,.92); o=bpy.data.objects.new('sun',l); sc.collection.objects.link(o); o.rotation_euler=(Vector((0,9,0))-Vector((-9,-4,9))).to_track_quat('-Z','Y').to_euler()
def snow(name,scale=1,haze=None):
    m,g,surf=material(name); at=g.n('ShaderNodeNewGeometry',0); nz=g.n('ShaderNodeSeparateXYZ',2,_0=g.n('ShaderNodeNewGeometry',1))
    big=g.n('ShaderNodeTexNoise',0,Vector=at,Scale=.35*scale,Detail=12,Roughness=.65); fine=g.n('ShaderNodeTexNoise',0,Vector=at,Scale=3.2*scale,Detail=10,Roughness=.7)
    drift=g.n('ShaderNodeTexNoise',0,Vector=g.n('ShaderNodeMapping',0,Vector=at,Scale=(1.0*scale,5.0*scale,3.0*scale),Rotation=(0,0,.5)),Scale=1.1,Detail=7,Roughness=.6,Distortion=.8)
    lie=g.step(g.m('ADD',nz,g.m('MULTIPLY',g.m('SUBTRACT',fine,.5),.55)),.60,.84)
    rock=g.mix(g.step(fine,.3,.7),rgb('#2f5478'),rgb('#7fa9c9')); c=g.mix(lie,rock,g.mix(big,rgb('#d3e6f4'),rgb('#f5fafd')))
    h=g.m('ADD',g.m('MULTIPLY',fine,.5),g.m('MULTIPLY',drift,.45)); b=g.n('ShaderNodeBump',0,Height=h,Strength=.75,Distance=.22/scale)
    s=g.n('ShaderNodeBsdfDiffuse',0,Color=c,Normal=b)
    if haze:
        d=g.n('ShaderNodeCameraData',2); z=g.n('ShaderNodeSeparateXYZ',2,_0=at); f=g.m('SUBTRACT',1,g.m('EXPONENT',g.m('MULTIPLY',d,-1/haze))); low=g.m('MULTIPLY',g.m('EXPONENT',g.m('MULTIPLY',z,-.09)),.75); f=g.m('ADD',f,g.m('MULTIPLY',low,g.m('SUBTRACT',1,f)),clamp=True)
        s=g.n('ShaderNodeMixShader',0,_0=f,_1=s,_2=g.n('ShaderNodeEmission',0,Color=rgb('#c6e0f2'),Strength=1))
    g.t.links.new(s,surf); return m
def ice(name,deep,pale,size,glow):
    m,g,surf=material(name); at=g.n('ShaderNodeNewGeometry',0); nz=g.n('ShaderNodeSeparateXYZ',2,_0=g.n('ShaderNodeNewGeometry',1)); k=1/size
    wob=g.n('ShaderNodeTexNoise',1,Vector=at,Scale=1.7*k,Detail=5); p=g.n('ShaderNodeVectorMath',0,{'operation':'MULTIPLY_ADD'},_0=wob,_1=(.42*size,)*3,_2=at)
    e1=g.n('ShaderNodeTexVoronoi',0,{'feature':'DISTANCE_TO_EDGE'},Vector=p,Scale=1.15*k); e2=g.n('ShaderNodeTexVoronoi',0,{'feature':'DISTANCE_TO_EDGE'},Vector=p,Scale=5.2*k)
    patch=g.step(g.n('ShaderNodeTexNoise',0,Vector=at,Scale=1.3*k,Detail=3),.46,.66)
    c1=g.m('MULTIPLY',g.m('ADD',g.m('EXPONENT',g.m('MULTIPLY',e1,-75)),g.m('MULTIPLY',g.m('EXPONENT',g.m('MULTIPLY',e1,-11)),.30)),patch); c2=g.m('MULTIPLY',g.m('EXPONENT',g.m('MULTIPLY',e2,-60)),.10); crack=g.m('MAXIMUM',c1,c2)
    cloud=g.n('ShaderNodeTexNoise',0,Vector=at,Scale=2.3*k,Detail=11,Roughness=.66,Distortion=.7); fine=g.n('ShaderNodeTexNoise',0,Vector=at,Scale=26*k,Detail=8,Roughness=.72)
    point=g.n('ShaderNodeNewGeometry',7); edge=g.step(point,.52,.60)
    frost=g.step(g.m('ADD',g.m('ADD',g.m('MULTIPLY',nz,.62),g.m('MULTIPLY',edge,.42)),g.m('MULTIPLY',g.m('SUBTRACT',fine,.5),1.1)),.38,.74)
    body=g.mix(g.step(cloud,.34,.68),deep,pale); c=g.mix(frost,body,rgb('#eef7fd'))
    h=g.m('ADD',g.m('ADD',g.m('MULTIPLY',cloud,.6),g.m('MULTIPLY',fine,.22)),g.m('MULTIPLY',c1,-.35)); b=g.n('ShaderNodeBump',0,Height=h,Strength=.7,Distance=.05*size)
    thin=g.n('ShaderNodeAmbientOcclusion',1,{'inside':True,'samples':3},Distance=.16*size) # light comes through where the ice is thin
    light=g.m('ADD',g.m('MULTIPLY',g.m('POWER',g.m('SUBTRACT',1,thin,clamp=True),1),0),g.m('ADD',g.m('MULTIPLY',g.m('POWER',thin,2.0),.40),g.m('ADD',.05,g.m('MULTIPLY',crack,0.42*glow))))
    em=g.n('ShaderNodeEmission',0,Color=g.mix(g.m('MULTIPLY',crack,1.0,clamp=True),pale,rgb('#e6f4fd')),Strength=g.m('MULTIPLY',light,g.m('SUBTRACT',1,g.m('MULTIPLY',frost,.7))))
    g.t.links.new(g.n('ShaderNodeAddShader',0,_0=g.n('ShaderNodeBsdfDiffuse',0,Color=c,Normal=b),_1=em),surf); return m
T0=time.time()
def say(x): print("T",x,round(time.time()-T0,1),flush=True)
def grid(name,nx,ny,f):
    v=[f(i/(nx-1),j/(ny-1)) for j in range(ny) for i in range(nx)]; me=bpy.data.meshes.new(name); me.from_pydata(v,[],[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
def ridge(x,y,s,o=0,det=7):
    p=Vector((x*s+o,y*s-o*1.7,o*.3)); w=noise.noise_vector(p*.7)*.6; return noise.ridged_multi_fractal(p+w,.95,2.1,det,1.0,2.0)
def bake(objs,name,px,samples):
    say("bake start"); img=bpy.data.images.new(name,px,px,alpha=False,float_buffer=False); cy.samples=max(4,int(samples*fast)); t=time.time()
    for o in objs:
        for s in o.material_slots:
            n=s.material.node_tree.nodes.new('ShaderNodeTexImage'); n.image=img; s.material.node_tree.nodes.active=n
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active=objs[0]
    for k,o in enumerate(objs):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
        bpy.ops.object.bake(type='COMBINED',pass_filter={'DIRECT','INDIRECT','DIFFUSE','EMIT'},margin=10,use_clear=k==0)
    img.filepath_raw=out+'/'+name+'.png'; img.file_format='PNG'; img.save(); print('BAKED',name,round(time.time()-t),'s',flush=True)
def export(objs,name):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb',use_selection=True,export_format='GLB',export_draco_mesh_compression_enable=True,export_draco_position_quantization=14,export_draco_normal_quantization=10,export_draco_texcoord_quantization=13,export_materials='NONE',export_yup=True)

HAZE=rgb('#aebfd2'); here=os.path.dirname(os.path.abspath(__file__))
def overcast(strength=1): # the sky of snow_field_puresky, Poly Haven (CC0), its bright place at the end of the tunnel
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes.clear(); g=G(w.node_tree); o=w.node_tree.nodes.new('ShaderNodeOutputWorld')
    v=g.n('ShaderNodeMapping',0,Vector=g.n('ShaderNodeTexCoord',0),Rotation=(0,0,math.radians(50.4))); i=w.node_tree.nodes.new('ShaderNodeTexEnvironment'); i.image=bpy.data.images.load(here+'/scan/sky.jpg'); w.node_tree.links.new(v,i.inputs[0])
    c=g.n('ShaderNodeMix',2,{'data_type':'RGBA','blend_type':'MULTIPLY'},_0=1.0,_6=i.outputs[0],_7=(1.02,1.28,1.62,1)); z=g.n('ShaderNodeSeparateXYZ',2,_0=g.n('ShaderNodeTexCoord',0)); c=g.mix(g.step(z,.16,-.02),c,HAZE)
    w.node_tree.links.new(g.n('ShaderNodeBackground',0,Color=c,Strength=strength),o.inputs[0])
def scanned(name,haze): # hills under the scanned snow of snow_field_aerial, Poly Haven (CC0)
    m,g,surf=material(name); at=g.n('ShaderNodeNewGeometry',0); nz=g.n('ShaderNodeSeparateXYZ',2,_0=g.n('ShaderNodeNewGeometry',1)); im=bpy.data.images.load(here+'/scan/aerial.jpg')
    def t(k,a): i=m.node_tree.nodes.new('ShaderNodeTexImage'); i.image=im; g.t.links.new(g.n('ShaderNodeMapping',0,Vector=at,Scale=(k,k,k),Rotation=(0,0,a)),i.inputs[0]); return g.n('ShaderNodeRGBToBW',0,Color=i.outputs[0])
    l=g.m('ADD',g.m('MULTIPLY',t(1/70,0),.55),g.m('MULTIPLY',t(1/19,.6),.45)); lie=g.step(g.m('ADD',g.m('MULTIPLY',nz,.75),g.m('MULTIPLY',l,.55)),.62,.98)
    c=g.mix(lie,g.mix(g.step(l,.1,.6),rgb('#2c3a4e'),rgb('#64768c')),g.mix(g.step(l,.2,.8),rgb('#a7b6c8'),rgb('#dbe4ee'))); b=g.n('ShaderNodeBump',0,Height=l,Strength=.9,Distance=1.6); s=g.n('ShaderNodeBsdfDiffuse',0,Color=c,Normal=b)
    d=g.n('ShaderNodeCameraData',2); z=g.n('ShaderNodeSeparateXYZ',2,_0=at); f=g.m('SUBTRACT',1,g.m('EXPONENT',g.m('MULTIPLY',d,-1/haze))); low=g.m('MULTIPLY',g.m('EXPONENT',g.m('MULTIPLY',z,-.11)),.7); f=g.m('ADD',f,g.m('MULTIPLY',low,g.m('SUBTRACT',1,f)),clamp=True)
    g.t.links.new(g.n('ShaderNodeMixShader',0,_0=f,_1=s,_2=g.n('ShaderNodeEmission',0,Color=HAZE,Strength=1)),surf); return m
