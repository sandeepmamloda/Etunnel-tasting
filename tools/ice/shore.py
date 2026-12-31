# The snow and ice on both sides of the water: a height map with its light, all in numpy. blender -b --python shore.py -- <out> <pixels>
import sys, os, time, bpy, numpy as np
here=os.path.dirname(os.path.abspath(__file__)); out,N=sys.argv[-2],int(sys.argv[-1]); t0=time.time()
T=1024; f=np.fft.fftfreq(T)*T; KX,KY=np.meshgrid(f,f); K=np.hypot(KX,KY); K[0,0]=1
def norm(a): lo,hi=np.percentile(a,[.5,99.5]); return np.clip((a-lo)/(hi-lo),0,1).astype(np.float32)
def tile(p,lo,hi,seed,stretch=1): # noise that repeats; stretch: longer along x
    k=np.hypot(KX*stretch,KY); k[0,0]=1; r=np.random.default_rng(seed).standard_normal((T,T)); return norm(np.fft.ifft2(np.fft.fft2(r)*k**(-p)*(k>=lo)*(k<=hi)).real)
def at(a,x,y): # x, y in tiles
    x=(x*T)%T; y=(y*T)%T; i=x.astype(np.int32); j=y.astype(np.int32); u=(x-i).astype(np.float32); v=(y-j).astype(np.float32); i%=T; j%=T; i1=(i+1)%T; j1=(j+1)%T
    return (a[j,i]*(1-u)+a[j,i1]*u)*(1-v)+(a[j1,i]*(1-u)+a[j1,i1]*u)*v
def scan(n): # a surface scanned by Poly Haven (CC0), 2048 x 2048, spread to 0..1
    a=np.fromfile(here+'/scan/'+n+'.f32',np.float32).reshape(2048,2048); lo,hi=np.percentile(a[::4,::4],[.5,99.5]); return np.clip((a-lo)/(hi-lo),0,1)
def on(a,x,y):
    n=a.shape[0]; x=(x*n)%n; y=(y*n)%n; i=x.astype(np.int32); j=y.astype(np.int32); u=(x-i).astype(np.float32); v=(y-j).astype(np.float32); i%=n; j%=n; i1=(i+1)%n; j1=(j+1)%n
    return (a[j,i]*(1-u)+a[j,i1]*u)*(1-v)+(a[j1,i]*(1-u)+a[j1,i1]*u)*v
def st(x,a,b): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
W,Y0,L=30.,-11.,58.
q=np.linspace(-1,1,N); xs=np.sign(q)*np.abs(q)**1.35*W; ys=np.linspace(Y0,Y0+L,N); X,Y=[a.astype(np.float32) for a in np.meshgrid(xs,ys)]
soft=tile(2.6,1,40,1); fb=tile(2.0,1,500,2); fine=tile(1.3,12,500,3); rid=1-np.abs(2*tile(2.3,2,300,4)-1); carve=tile(1.9,3,420,5,5.); carve2=tile(1.7,8,500,6,7.)
r=np.random.default_rng(9); n=14; px=(np.arange(n)[None]+r.random((n,n)))/n; py=(np.arange(n)[:,None]+r.random((n,n)))/n; hv=r.random((n,n)); gy,gx=np.mgrid[0:T,0:T]/T; d1=np.full((T,T),9.); d2=d1.copy(); blk=np.zeros((T,T))
gx2=gx+(tile(2.2,2,80,7)-.5)*.05; gy2=gy+(tile(2.2,2,80,8)-.5)*.05; ci=np.floor(gx2*n).astype(int); cj=np.floor(gy2*n).astype(int)
for b in (-2,-1,0,1,2):
    for a in (-2,-1,0,1,2):
        i,j=(ci+a),(cj+b); dx=px[j%n,i%n]+i//n-gx2; dy=py[j%n,i%n]+j//n-gy2; d=np.hypot(dx,dy); m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); blk=np.where(m,hv[j%n,i%n]+(dx*(hv[j%n,i%n]-.5)+dy*(hv[(j+3)%n,i%n]-.5))*9,blk); d1=np.where(m,d,d1)
gap=((d2-d1)*n).astype(np.float32); blk=blk.astype(np.float32)
side=(X>0)*.37; wx=(at(soft,X/19+side,Y/19)-.5); wy=(at(soft,X/19+.5,Y/19+side)-.5)
far=st(Y,20,28); line=4.6+far*7.5+3.4*(at(soft,Y/34+side,Y*0+.21+side)-.5)+1.5*(at(fb,Y/9+side,Y*0+.63)-.5)
B=at(blk,X/13+side,Y/13); G=at(gap,X/13+side,Y/13); d=np.abs(X)-line-(B-.5)*.9 # the edge breaks along the blocks
lip=.16+.42*at(soft,X/11,Y/11+.3)
big=at(rid,X/30+side+wx*.12,Y/30+wy*.12); mid=at(rid,X/9.5+wx*.2,Y/9.5+side+wy*.2)
c,s=np.cos(.35),np.sin(.35); wu,wv=X*c+Y*s,-X*s+Y*c # along and across the wind
sast=at(carve,wu/7+wy*.25,wv/7+wx*.25); sast2=at(carve2,wu/2.6+wy*.3,wv/2.6+wx*.3)
AH,AC,SH=scan('aerial_h'),scan('aerial_c'),scan('snow_h')
rx,ry=X*.83+Y*.56,-X*.56+Y*.83
a1,a2=on(AH,X/27+side,Y/27+.2),on(AH,rx/8.7,ry/8.7); c1,c2=on(AC,X/27+side,Y/27+.2),on(AC,rx/8.7,ry/8.7); s1=on(SH,rx/1.9,ry/1.9); del AH,AC,SH
print('T scans',round(time.time()-t0,1),flush=True)
D=np.maximum(d,0); h=st(d,-.10,.10)*lip+.24*D**1.02*(.35+1.0*big)+np.minimum(D*.35,1)*(.55*mid*big+.05)-.0
rough=.55*st(at(soft,X/16+.2,Y/16+.7)+.35*big,.86,1.1)*st(d,.1,1.6)+st(-d,-.45,-.02)*.6; rough=np.clip(rough,0,1) # where bare broken ice looks out of the snow
h+=rough*((B-.5)*.34-np.exp(-G*9)*.05)+(1-.75*rough)*np.minimum(D*1.5+.25,1)*(.10*(sast-.5)+.03*(sast2-.5))+np.minimum(D*.5+.12,1)*(1.15*(a1-.5)*np.minimum(D*.3+.1,1)+.34*(a2-.5)+.022*(s1-.5))+(at(fine,X/2.1,Y/2.1)-.5)*(.022+.02*rough)+(at(fb,X/4.3,Y/4.3)-.5)*.10*np.minimum(D+.2,1)
h=np.where(d<-.1,-.6,h-.03).astype(np.float32); print('T height',round(time.time()-t0,1),flush=True)
gyh,gxh=np.gradient(h,ys,xs); inv=1/np.sqrt(gxh**2+gyh**2+1); nx,ny,nz=-gxh*inv,-gyh*inv,inv
sun=np.array([-9.,-11.,9.5]); sun/=np.linalg.norm(sun); ndl=np.clip(nx*sun[0]+ny*sun[1]+nz*sun[2],0,1)
M=1024; k=N//M; hs=h[k//2::k,k//2::k]; xs2,ys2=xs[k//2::k],ys[k//2::k]; X2,Y2=np.meshgrid(xs2,ys2); hor=np.hypot(sun[0],sun[1]); tan=sun[2]/hor; occ=np.full((M,M),-9.,np.float32)
def look(a,x,y):
    x=np.clip(x,-W,W); u=np.clip((np.sign(x)*(np.abs(x)/W)**(1/1.35)+1)/2*(M-1),0,M-1.01); v=np.clip((y-Y0)/L*(M-1),0,M-1.01); i=u.astype(int); j=v.astype(int); u-=i; v-=j; return (a[j,i]*(1-u)+a[j,i+1]*u)*(1-v)+(a[j+1,i]*(1-u)+a[j+1,i+1]*u)*v
for r_ in np.geomspace(.12,16,34): occ=np.maximum(occ,(look(hs,X2+sun[0]/hor*r_,Y2+sun[1]/hor*r_)-hs-r_*tan)/(r_*.10+.03))
sh=1-st(occ,-1.6,1.4); ao=np.ones((M,M))
for a_ in np.arange(8)*np.pi/4:
    m=np.zeros((M,M))
    for r_ in (.15,.4,1.,2.4,5.): m=np.maximum(m,(look(hs,X2+np.cos(a_)*r_,Y2+np.sin(a_)*r_)-hs)/np.hypot(r_,.05))
    ao-=np.clip(np.sin(np.arctan(m)),0,1)/8*.95
def up(a):
    p=(np.arange(N)+.5)/k-.5; p=np.clip(p,0,M-1.001); i=p.astype(int); u=(p-i).astype(np.float32); a=a.astype(np.float32); r1=a[:,i]*(1-u)+a[:,i+1]*u; return r1[i]*(1-u)[:,None]+r1[i+1]*u[:,None]
sh,ao=up(sh),np.clip(up(ao),.12,1); print('T light',round(time.time()-t0,1),flush=True)
lum=.5*c1+.5*c2; lie=st(nz*.9+.62*(lum-.5)+.10*(at(fine,X/1.3,Y/1.3)-.5)-.30*rough*(1-.6*st(B,.5,.9)),.50,.80); cl=at(fb,X/3.1,Y/3.1)
crack=np.exp(-G*16)*rough+.6*np.exp(-np.abs(at(fb,X/6,Y/6+.4)-.5)*70)*rough
def mix(a,b,t): return a*(1-t[...,None])+b*t[...,None]
C=lambda *v: np.array(v,np.float32)
bare=mix(C(.075,.125,.20),C(.24,.35,.47),np.clip(cl*1.2-.1,0,1)); bare=mix(bare,C(.62,.80,.90),np.clip(crack,0,1)*.25)
snow=mix(C(.42,.49,.59),C(.76,.81,.87),np.clip(.15+.75*lum+.45*(at(fine,X/.8,Y/.8)-.5)+.25*(s1-.5),0,1)); alb=mix(bare,snow,lie)
light=C(.66,.70,.76)*(ndl*sh)[...,None]*.95+C(.17,.245,.37)*(ao**1.25*(.5+.5*nz))[...,None]
glow=C(.05,.16,.24)*((1-lie)*st(-d,-.9,.1))[...,None] # light in the thin edge over the water
col=np.clip(alb*light+glow,0,1); col=np.where(col<=.0031308,col*12.92,1.055*col**(1/2.4)-.055).astype(np.float32); print('max',np.percentile(col,[1,50,99],axis=(0,1)).round(2).tolist())
im=bpy.data.images.new('shore',N,N,alpha=False); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.dstack([col,np.ones((N,N),np.float32)]).ravel()); im.filepath_raw=out+'/shore.png'; im.file_format='PNG'; im.save()
bpy.ops.wm.read_factory_settings(use_empty=True); g=360; I=np.linspace(0,N-1,g).round().astype(int); w=max(1,N//g//2)
cs=np.cumsum(np.cumsum(np.pad(np.where(h<-.3,-.3,h),((w+1,w),(w+1,w)),mode='edge').astype(np.float64),0),1); q2=2*w+1; hm=((cs[q2:,q2:]-cs[:-q2,q2:]-cs[q2:,:-q2]+cs[:-q2,:-q2])/q2/q2)[np.ix_(I,I)]
v=np.stack([X[np.ix_(I,I)],Y[np.ix_(I,I)],hm],-1).reshape(-1,3); idx=np.arange(g*g).reshape(g,g); F=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4); F=F[v[F,2].max(1)>-.12]
me=bpy.data.meshes.new('shore'); me.from_pydata(v.tolist(),[],F.tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); uv=me.uv_layers.new(name='UVMap'); li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); uv.data.foreach_set('uv',np.stack([(I[li%g]+.5)/N,(I[li//g]+.5)/N],1).ravel().astype(np.float32))
o=bpy.data.objects.new('shore',me); bpy.context.scene.collection.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=.45
bpy.ops.export_scene.gltf(filepath=out+'/shore.glb',export_apply=True,export_format='GLB',export_draco_mesh_compression_enable=True,export_draco_position_quantization=14,export_draco_normal_quantization=10,export_draco_texcoord_quantization=14,export_materials='NONE',export_yup=True)
np.save(out+'/crest.npy',np.stack([X2,Y2,hs]).astype(np.float32)); print('T done',round(time.time()-t0,1))
