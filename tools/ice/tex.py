# Tileable pictures of ice, water and mist
import numpy as np, sys, bpy
out=sys.argv[-1]; N=1024; rng=np.random.default_rng(7)
fx=np.fft.fftfreq(N)*N; KX,KY=np.meshgrid(fx,fx); K=np.hypot(KX,KY); K[0,0]=1
def norm(a): lo,hi=np.percentile(a,[.3,99.7]); return np.clip((a-lo)/(hi-lo),0,1)
def fbm(p,lo=1,hi=400,seed=0):
    r=np.random.default_rng(seed); s=np.fft.fft2(r.standard_normal((N,N)))*K**(-p)*(K>=lo)*(K<=hi); return norm(np.fft.ifft2(s).real)
def sample(a,x,y):
    x%=N;y%=N;x0=x.astype(int)%N;y0=y.astype(int)%N;fx=x-np.floor(x);fy=y-np.floor(y);x1=(x0+1)%N;y1=(y0+1)%N
    return (a[y0,x0]*(1-fx)+a[y0,x1]*fx)*(1-fy)+(a[y1,x0]*(1-fx)+a[y1,x1]*fx)*fy
Y,X=np.mgrid[0:N,0:N].astype(float)
def worley(n,seed,warp=0):
    r=np.random.default_rng(seed); g=N/n; px=(np.arange(n)[None,:]+r.random((n,n)))*g; py=(np.arange(n)[:,None]+r.random((n,n)))*g; v=r.random((n,n))
    wx=(fbm(2.2,1,60,seed+1)-.5)*warp; wy=(fbm(2.2,1,60,seed+2)-.5)*warp; x=(X+wx)%N; y=(Y+wy)%N
    cx=(x//g).astype(int); cy=(y//g).astype(int); d1=np.full((N,N),1e9); d2=d1.copy(); val=np.zeros((N,N)); ox=d1.copy(); oy=d1.copy()
    for j in range(-2,3):
        for i in range(-2,3):
            a=(cx+i)%n; b=(cy+j)%n; dx=px[b,a]+((cx+i)//n)*N-x; dy=py[b,a]+((cy+j)//n)*N-y; d=np.hypot(dx,dy); m=d<d1
            d2=np.where(m,d1,np.minimum(d2,d)); val=np.where(m,v[b,a],val); ox=np.where(m,dx,ox); oy=np.where(m,dy,oy); d1=np.where(m,d,d1)
    return d1/g,(d2-d1)/g,val,ox/g,oy/g
def normal(h,s):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; l=1/np.sqrt(gx*gx+gy*gy+1); return np.dstack([.5-.5*gx*l,.5+.5*gy*l,l*.5+.5])
def save(name,a):
    a=np.clip(a,0,1).astype(np.float32); im=bpy.data.images.new(name,N,N,alpha=False,float_buffer=False); im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(np.dstack([a[::-1],np.ones((N,N),np.float32)]).ravel()); im.filepath_raw=out+'/'+name+'.png'; im.file_format='PNG'; im.save()
# cracks: long thin fractures that fade in and out, with finer ones between
c=np.zeros((N,N))
for n,seed,w,wd,amp in [(3,11,190,.010,1),(6,21,120,.010,.75),(13,31,60,.016,.4)]:
    e=worley(n,seed,w)[1]; fade=np.clip(fbm(2,1,12,seed+5)*2.2-.75,0,1); c=np.maximum(c,amp*fade*(np.exp(-(e/wd)**2)+.28*np.exp(-e/(wd*7))))
cloud=fbm(1.9,1,300,3)*.75+fbm(1.2,8,400,4)*.25
b=worley(34,41)[0]; pick=worley(34,41)[2]; bubble=np.exp(-(b/.09)**2)*(pick>.72)*np.clip(fbm(2,1,8,9)*2-.6,0,1)
frost=norm(fbm(.9,20,500,5)*.5+(1-worley(90,51)[0])*.35+fbm(1.8,2,60,6)*.5)
save('ice',np.dstack([np.maximum(c,bubble*.8),cloud,frost]))
# chipped surface: facets, each tilted its own way, with a fine grain
d,e,v,ox,oy=worley(9,61,50); r=np.random.default_rng(5)
h=(1-d)*.0; a1=worley(9,61,50); h=np.minimum(a1[0],.62)*30+worley(23,71,30)[0]*8+fbm(2.0,2,300,8)*26+fbm(1.1,40,500,12)*2.2-c*3
save('ice_n',normal(h,.42))
# water: a spectrum of many waves, as wind makes them; crests a little sharper than troughs
ang=np.arctan2(KY,KX); wind=np.abs(np.cos(ang-.5))**1.5*.8+.2
s=np.fft.fft2(np.random.default_rng(3).standard_normal((N,N)))*wind*np.exp(-(2.2/K)**2)*K**-2.05*np.exp(-(K/230)**2)
w=norm(np.fft.ifft2(s).real); w=w**1.35
save('water',np.dstack([normal(w,26)[:,:,:2],w]))
# mist: wisps, drawn out by a turning flow
f=fbm(2.1,2,200,14); q=fbm(2.4,1,20,15); t=fbm(2.4,1,20,16)
m=sample(f,X+(q-.5)*330,Y+(t-.5)*330); m2=sample(fbm(1.8,4,300,17),X+(t-.5)*220,Y+(q-.5)*260)
save('mist',np.dstack([norm(m*.72+m2*.28)]*3))
