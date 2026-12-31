# Name, arch, stand and floes, hewn from ice. TEXCOORD_0 holds (frost, openness) of each point
import bpy, bmesh, sys, math, random
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
out=sys.argv[-1]; random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def obj(name,bm):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
def prism(rings,depth,bm=None):
    """rings: outlines (x,z), each a closed convex or concave face; along y"""
    bm=bm or bmesh.new()
    for ring in rings:
        f=bm.faces.new([bm.verts.new((x,-depth/2,z)) for x,z in ring]); g=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,verts=[v for v in g['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,depth,0))
    bmesh.ops.triangulate(bm,faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); return bm
def apply(o):
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
def hew(o,voxel,chip,cell,fine,ratio,flat=None):
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=voxel; apply(o)
    m=o.modifiers.new('s','SMOOTH'); m.factor=.5; m.iterations=2; apply(o); me=o.data
    n=len(me.vertices); co=np.empty(n*3); no=np.empty(n*3); me.vertices.foreach_get('co',co); me.vertices.foreach_get('normal',no); co=co.reshape(-1,3); no=no.reshape(-1,3); new=co.copy()
    for i in range(n):
        p=Vector(co[i]); q=p/cell+Vector((3.1,7.7,1.3)); d,pts=noise.voronoi(q); k=pts[0]; tilt=noise.noise_vector(k*9.7)
        h=chip*(tilt.dot(q-k)*1.5+tilt.x*.5)-chip*.35*max(0,1-(d[1]-d[0])*7)+fine*noise.fractal(p*9,1,2,4)
        if flat and p.z>flat-.03 and no[i][2]>.8: h=fine*.25*noise.fractal(p*9,1,2,4)
        new[i]=co[i]+no[i]*h
    me.vertices.foreach_set('co',new.ravel()); me.update()
    m=o.modifiers.new('d','DECIMATE'); m.ratio=ratio; apply(o)
def shade(o,reach):
    me=o.data; bvh=BVHTree.FromPolygons([v.co for v in me.vertices],[p.vertices for p in me.polygons]); n=len(me.vertices); near=[[] for _ in range(n)]
    for e in me.edges: a,b=e.vertices; near[a].append(b); near[b].append(a)
    val=np.zeros((n,2)); rays=[Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(0,1))).normalized() for _ in range(14)]
    for i,v in enumerate(me.vertices):
        N=v.normal; free=0
        for r in rays:
            d=(r+N*1.02).normalized(); free+= bvh.ray_cast(v.co+N*.006,d,reach)[0] is None
        cur=sum((v.co-me.vertices[j].co).normalized().dot(N) for j in near[i])/max(1,len(near[i]))
        f=max(0,(N.z-.35)/.65)*1.0+max(0,cur)*1.7+.35*noise.fractal(v.co*2.3,1,2,3)
        val[i]=(min(1,max(0,f)),free/len(rays))
    for _ in range(2): val=np.array([.5*val[i]+.5*val[near[i]].mean(0) if near[i] else val[i] for i in range(n)])
    uv=me.uv_layers.new(name='UVMap'); li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); u=val[li]; u[:,1]=1-u[:,1]; uv.data.foreach_set('uv',u.ravel())
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); print(o.name,n,'points',len(me.polygons),'faces')
P=['50.4 13 65.9 13 65.9 45.6 80.2 45.6 80.2 13 95.9 13 95.9 0 50.4 0','131.9 32.6 115.2 32.6 115.2 0 100.8 0 100.8 45.6 121.9 45.6 131.9 36.5 131.9 45.6 146.3 45.6 146.3 0 131.9 0','165.6 9.1 165.6 0 151.2 0 151.2 45.6 165.6 45.6 165.6 13.1 182.4 13.1 182.4 45.6 196.7 45.6 196.7 0 175.6 0','216 9.1 216 0 201.6 0 201.6 45.6 216 45.6 216 13.1 232.7 13.1 232.7 45.6 247.1 45.6 247.1 0 226 0','316.7 32.6 316.7 0 302.4 0 302.4 45.6 336.6 45.6 336.6 32.6','0 9.1 0 36.6 9.9 45.6 45.6 45.6 45.6 32.6 14.4 32.6 14.4 13.1 45.6 13.1 45.6 0 9.9 0','18.6 17.3 45.6 17.3 45.6 28.4 18.6 28.4','252 9.1 252 36.6 261.9 45.6 297.5 45.6 297.5 32.6 266.3 32.6 266.3 28.4 297.5 28.4 297.5 17.3 266.3 17.3 266.3 13.1 297.5 13.1 297.5 0 261.9 0']
s=4.9/336.6; rings=[]
for p in P:
    a=[float(x) for x in p.split()]; r=[((a[i]-168.3)*s,(45.6-a[i+1])*s) for i in range(0,len(a),2)]
    rings.append([(x,z if z>.001 else -.12) for x,z in r])
name=obj('name',prism(rings,.3)); hew(name,.0145,.0085,.13,.004,.62); shade(name,.25)
def door(w,h,r,n=22):
    a=[(-w/2,-.4)]+[(-w/2+r+r*math.cos(math.pi-t),h-r+r*math.sin(math.pi-t)) for t in np.linspace(0,math.pi/2,n)]+[(w/2-r+r*math.cos(t),h-r+r*math.sin(t)) for t in np.linspace(math.pi/2,0,n)]+[(w/2,-.4)]; return a
o,i=door(6.5,4.3,1.9),door(5.7,3.9,1.5); quads=[[o[k],o[k+1],i[k+1],i[k]] for k in range(len(o)-1)]
arch=obj('arch',prism(quads,.75)); hew(arch,.038,.085,.52,.03,.5)
bm=bmesh.new(); bm.from_mesh(arch.data)
def icicle(x,y,z,l,r):
    seg=6; lean=Vector((random.uniform(-.04,.04),random.uniform(-.04,.04),0)); last=None
    for k in range(seg):
        t=k/seg; rr=r*(1-t)**.8*(1+.18*math.sin(k*2.6+l*30)); ring=[bm.verts.new((x+lean.x*t+rr*math.cos(a),y+lean.y*t+rr*math.sin(a),z+.06-l*t)) for a in np.linspace(0,2*math.pi,8)[:-1]]
        if last: [bm.faces.new((last[q],last[(q+1)%7],ring[(q+1)%7],ring[q])) for q in range(7)]
        last=ring
    tip=bm.verts.new((x+lean.x,y+lean.y,z-l)); [bm.faces.new((last[q],last[(q+1)%7],tip)) for q in range(7)]
def under(x):
    a=max(0,abs(x)-(2.85-1.5)); return 3.9-1.5+math.sqrt(max(0,1.5**2-a*a)) if a<1.5 else 0
x=-2.55
while x<2.55:
    l=random.choice([.09,.13,.18,.26,.4])*random.uniform(.7,1.35); icicle(x,random.choice([-.33,-.3,-.1,.15,.33]),under(x),l,.018+l*.075); x+=random.uniform(.045,.15)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); bm.to_mesh(arch.data); bm.free(); shade(arch,.7)
bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=40,radius1=.74,radius2=.63,depth=1.12); bmesh.ops.translate(bm,verts=bm.verts[:],vec=(0,0,.06)); stand=obj('stand',bm); hew(stand,.026,.075,.33,.016,.6,flat=.62); shade(stand,.4)
for k in range(3):
    n=11; R=[.75+.3*random.random() for _ in range(n)]; ring=[(math.cos(2*math.pi*j/n)*R[j],math.sin(2*math.pi*j/n)*R[j]*.8) for j in range(n)]
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,y,-.14)) for x,y in ring]); g=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,verts=[v for v in g['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,0,.2)); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    fl=obj(f'floe{k}',bm); hew(fl,.04,.03,.25,.014,.5,flat=.06); shade(fl,.3)
bpy.ops.export_scene.gltf(filepath=out+'/ice.glb',export_format='GLB',export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=14,export_draco_normal_quantization=10,export_draco_texcoord_quantization=8,export_materials='NONE',export_yup=True)
