import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'common.py')).read())
if part=='land':
    overcast(1.25); sun(1.5,18); o=[]
    def far(R0,R1,h,s,off,nx=620,ny=150):
        def f(u,v):
            a=math.radians(-112+224*u); r=R0*(R1/R0)**v; x,y=r*math.sin(a),r*math.cos(a)+8; k=math.sin(math.pi*min(1,v*1.25))**.8 if v<.8 else math.sin(math.pi*min(1,v*1.25))
            side=.45+.55*min(1,abs(a)/.75)**1.3; return (x,y,-2+max(0,k)*side*h*(.25+.75*ridge(x,y,s,off))+noise.fractal(Vector((x,y,off))*s*9,1,2,5)*h*.03)
        return grid('far',nx,ny,f)
    m=scanned('far',190)
    for a in [(48,120,15,.022,3),(110,260,46,.0095,11),(230,520,100,.0048,29)]: far(*a).data.materials.append(m)
    c=bpy.data.cameras.new('c'); c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'; c.longitude_min,c.longitude_max=math.radians(-100),math.radians(100); c.latitude_min,c.latitude_max=math.radians(-5),math.radians(45); c.clip_end=2000
    k=bpy.data.objects.new('c',c); sc.collection.objects.link(k); k.location=(0,8,1.6); k.rotation_euler=(math.pi/2,0,0); sc.camera=k
    sc.render.resolution_x,sc.render.resolution_y=int(4096*min(1,fast**.5)),int(1024*min(1,fast**.5)); sc.render.resolution_percentage=100; cy.samples=max(4,int(7*fast)); cy.adaptive_threshold=.03; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'
    say('render start'); sc.render.filepath=out+'/land.png'; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDERED',round(time.time()-t),'s')
else:
    world(.82 if part=='name' else .62); sun(3.4 if part=='name' else 1.5,4 if part=='name' else 14); floor=grid('floor',2,2,lambda u,v:(-60+120*u,-40+120*v,0)); m,g,s=material('floor'); g.t.links.new(g.n('ShaderNodeBsdfDiffuse',0,Color=rgb('#3d86b8')),s); floor.data.materials.append(m)
    if part=='shore':
        W,L=34,64 # x -34..34, y -12..52
        def f(u,v):
            q=u*2-1; x=math.copysign(abs(q)**1.35,q)*W; y=-12+L*v; far=max(0,min(1,(y-20)/8)); far=far*far*(3-2*far)
            line=4.7+far*7.5+1.5*noise.noise(Vector((y*.16,x*.02,4.+(x>0)*7)))+.55*noise.noise(Vector((y*.62,2,(x>0)*3.))); d=abs(x)-line
            h=-.5 if d<-1 else (-.5+.62*(d+1)**1.0 if d<0 else .12+.30*d**.9*(.55+.75*ridge(x,y,.10,5+(x>0)*9))+.26*min(1,d)*ridge(x,y,.42,2)+.05*noise.fractal(Vector((x,y,1))*2.6,1,2,4))
            return (x,y,h)
        o=grid('shore',300,300,f); o.data.materials.append(snow('near',1.0)); uv=o.data.uv_layers.new(name='UVMap')
        n=300; idx=np.empty(len(o.data.loops),int); o.data.loops.foreach_get('vertex_index',idx); uv.data.foreach_set('uv',np.stack([(idx%n)/(n-1)*.996+.002,(idx//n)/(n-1)*.996+.002],1).ravel().astype(np.float32))
        import bmesh; say('grid')
        bake([o],'shore',int(3072*min(1,fast**.5)),5)
        b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b,geom=[p for p in b.faces if max(v.co.z for v in p.verts)<-.12],context='FACES'); b.to_mesh(o.data); b.free(); md=o.modifiers.new('d','DECIMATE'); md.ratio=.4; export([o],'shore')
    else:
        bpy.ops.import_scene.gltf(filepath=out+'/../ice.glb'); ob={o.name:o for o in sc.objects if o.type=='MESH'}
        for o in sc.objects:
            if o.type=='MESH' and o.name!='floor': o.hide_render=True
        def unwrap(objs,angle):
            for o in objs:
                o.data.materials.clear(); o.hide_render=False
            bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0004); bpy.ops.uv.smart_project(angle_limit=math.radians(angle),island_margin=.0012,rotate_method='AXIS_ALIGNED'); bpy.ops.object.mode_set(mode='OBJECT')
            for o in objs: o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
        S={'name':(['name'],2560,4),'arch':(['arch'],2560,4),'bits':(['stand','floe0','floe1','floe2'],2048,4)}[part]; objs=[ob[n] for n in S[0]]; unwrap(objs,72)
        mat={'name':ice('i',rgb('#07329c'),rgb('#2f7fdc'),.62,1.0),'arch':ice('i',rgb('#1f6299'),rgb('#93c3e0'),1.0,.35),'bits':ice('i',rgb('#22689f'),rgb('#a3cde5'),.7,.35)}[part]
        for o in objs: o.data.materials.append(mat)
        if part=='bits':
            for k,o in enumerate(objs): o.location.x=k*6
            bpy.ops.mesh.primitive_cube_add(location=(0,0,1.25)); q=bpy.context.object; q.scale=(.42,.2,.42); q.data.materials.append(m) # the shade of the product
        bake(objs,part,int(S[1]*min(1,fast**.5)),S[2])
        for o in objs: o.location=(0,0,0)
        export(objs,part)
