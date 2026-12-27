# Brown rat: shape from a distance field, coat from small blades of hair, colours and shade in the vertices.
# Centimetres, nose to +z, on y 0. Bones are segments; every vertex has up to 3 of them.
import numpy as np, json, sys, base64
import os; OUT=os.environ.get('OUT','.')  # where the models go
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates, gaussian_filter
try: import fast_simplification
except ImportError: pass
rng=np.random.default_rng(5)
V=lambda *a: np.array(a,float)
# --- bones: name, from, to
B=[]
def bone(n,a,b): B.append((n,V(*a),V(*b)))
bone('hips',(0,4.2,-3.4),(0,3.5,-8.6)); bone('loin',(0,4.2,-3.4),(0,4.7,-.2)); bone('chest',(0,4.7,-.2),(0,4.0,4.6)); bone('neck',(0,4.0,4.6),(0,4.1,6.6)); bone('head',(0,4.1,6.6),(0,3.1,11.2))
T=[(0,3.2,-8.6),(0,2.3,-11.2),(0,1.35,-14),(0,.75,-17),(0,.5,-20),(0,.45,-23),(0,.4,-26)]
for i in range(6): bone(f'tail{i}',T[i],T[i+1])
for s,k in ((-1,'L'),(1,'R')):
    bone('thigh'+k,(s*2.2,4.1,-6.0),(s*3.0,2.3,-3.5)); bone('shin'+k,(s*3.0,2.3,-3.5),(s*2.75,1.15,-6.6)); bone('foot'+k,(s*2.75,1.15,-6.6),(s*2.95,.22,-3.6))
    bone('arm'+k,(s*1.7,3.4,4.3),(s*2.05,2.0,2.7)); bone('fore'+k,(s*2.05,2.0,2.7),(s*1.75,.75,4.2)); bone('paw'+k,(s*1.75,.75,4.2),(s*1.8,.15,5.4))
names=[b[0] for b in B]
# --- the field, on x>=0
h=.09; xs=np.arange(-.36,5.2,h); ys=np.arange(-.6,8.4,h); zs=np.arange(-11,12.4,h)
X,Y,Z=np.meshgrid(xs,ys,zs,indexing='ij'); AX=np.abs(X); 
F=np.full(X.shape,9.); 
def smin(a,b,k): q=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-q)+a*q-k*q*(1-q)
def ell(c,r,rot=0):
    x,y,z=AX-c[0],Y-c[1],Z-c[2]
    if rot: y,z=y*np.cos(rot)-z*np.sin(rot),y*np.sin(rot)+z*np.cos(rot)
    k0=np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2); k1=np.sqrt((x/r[0]**2)**2+(y/r[1]**2)**2+(z/r[2]**2)**2)
    return np.where(k0<1e-3,-min(r),k0*(k0-1)/np.maximum(k1,1e-6))
def cap(a,b,ra,rb):
    a,b=V(*a),V(*b); d=b-a; t=np.clip(((AX-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/d.dot(d),0,1)
    return np.sqrt((AX-a[0]-t*d[0])**2+(Y-a[1]-t*d[1])**2+(Z-a[2]-t*d[2])**2)-(ra+(rb-ra)*t)
# trunk: a loft of ellipses
P=np.array([[-9.1,3.15,.75,.8],[-8.2,3.45,2.0,2.05],[-6.4,4.0,2.95,3.0],[-4,4.45,3.3,3.45],[-1.2,4.65,3.15,3.4],[1.5,4.35,2.75,3.0],[3.8,4.05,2.35,2.6],[5.6,4.05,1.95,2.15],[7.0,4.15,1.72,1.72],[8.2,3.95,1.45,1.42],[9.4,3.5,1.02,1.02],[10.4,3.15,.72,.7],[11.1,2.95,.42,.4]])
from scipy.interpolate import PchipInterpolator
L=PchipInterpolator(P[:,0],P[:,1:]); 
zc=np.clip(Z,-9.1,11.1); lo=L(np.clip(zs,-9.1,11.1)); cy,rx,ry=lo[:,0],lo[:,1],lo[:,2]
y=(Y-cy); ry2=np.where(y<0,ry*.93,ry); k0=np.sqrt((AX/rx)**2+(y/ry2)**2); trunk=(k0-1)*np.minimum(rx,ry2); over=np.maximum(np.maximum(zs-11.1,-9.1-zs),0); trunk=np.where(over>0,np.sqrt(np.maximum(trunk,0)**2+over**2)+.02,trunk)
F=trunk
F=smin(F,ell((2.35,3.35,-5.0),(1.35,2.35,2.55),.35),.7)                    # haunch
F=smin(F,ell((1.75,3.3,3.7),(.95,1.75,1.45),-.35),.6)                      # shoulder
F=smin(F,ell((.95,3.35,8.0),(.75,.75,1.1)),.35)                            # cheek
F=smin(F,ell((.42,2.85,10.2),(.42,.42,.75)),.2)                            # whisker pad
F=smin(F,ell((0,2.45,9.3),(.55,.4,1.2)),.25)                               # jaw
F=-smin(-F,ell((1.32,4.25,8.75),(.3,.36,.42)),.18) if False else F
leg=np.full(X.shape,9.)
leg=smin(leg,cap((2.75,2.7,-3.9),(2.72,1.2,-6.5),1.0,.42),.4)
leg=smin(leg,cap((2.72,1.05,-6.6),(2.9,.42,-4.3),.38,.36),.2)
for i,(dx,dz) in enumerate(((-.62,.75),(-.32,1.15),(0,1.25),(.32,1.1),(.62,.6))): leg=smin(leg,cap((2.9+dx*.45,.36,-4.4),(2.92+dx,.17,-4.3+dz),.2,.13),.1)
leg=smin(leg,cap((1.95,2.7,3.6),(2.0,1.9,2.9),.85,.6),.4); leg=smin(leg,cap((2.0,1.95,2.8),(1.75,.7,4.2),.55,.26),.25)
leg=smin(leg,cap((1.75,.6,4.2),(1.78,.3,4.7),.27,.26),.15)
for dx,dz in ((-.45,.5),(-.15,.8),(.17,.78),(.45,.45)): leg=smin(leg,cap((1.78+dx*.4,.26,4.6),(1.78+dx,.12,4.75+dz),.15,.09),.07)
F=smin(F,leg,.35)
full=np.concatenate([F[:0:-1],F],0) if False else F
v,f,_,_=marching_cubes(np.where(xs[:,None,None]<-.2,F,F),0,spacing=(h,h,h)); v+=V(xs[0],ys[0],zs[0])
# keep x>=0 by mirroring the field on a symmetric grid
ix=np.arange(-int(5/h),int(5/h)+1)*h
def field(p): return map_coordinates(F,[(np.abs(p[:,0])-xs[0])/h,(p[:,1]-ys[0])/h,(p[:,2]-zs[0])/h],order=1,mode='nearest')
G=np.stack(np.meshgrid(ix,ys,zs,indexing='ij'),-1).reshape(-1,3); S=field(G).reshape(len(ix),len(ys),len(zs))
v,f,_,_=marching_cubes(S,0,spacing=(h,h,h)); v+=V(ix[0],ys[0],zs[0]); f=f[:,::-1] if False else f
def normals(p): 
    e=.12; g=np.stack([field(p+e*np.eye(3)[i])-field(p-e*np.eye(3)[i]) for i in range(3)],-1); return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
def fix(v,f):
    n=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); c=v[f].mean(1); 
    return f[:,::-1] if (n*normals(c)).sum(1).mean()<0 else f
f=fix(v,f)
def noise(p,s,seed=0):
    r=np.random.default_rng(seed); g=r.random((24,24,24)); q=p*s; return map_coordinates(g,[q[:,0]%24,q[:,1]%24,q[:,2]%24],order=1,mode='grid-wrap')
rgb=lambda c: (np.array([int(c[i:i+2],16) for i in (1,3,5)])/255)**2.2
def mix(a,b,t): return a*(1-t[:,None])+b*t[:,None]
step=lambda x,a,b: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def bare(p):  # 1 on the feet and nose: skin
    foot=step(-p[:,1],-1.0,-.62)*((np.abs(p[:,0])>1.1)*1.)*(((p[:,2]>-6.9)&(p[:,2]<-2.4))|(p[:,2]>3.6)&(p[:,2]<6.2)); nose=step(p[:,2],10.95,11.15); return np.maximum(foot,nose)
def coat(p,n):
    back=step(p[:,1]-np.interp(p[:,2],P[:,0],P[:,1]),-1.8,2.2); c=mix(np.tile(rgb('#6a5a4c'),(len(p),1)),rgb('#6e4a2c'),step(back,.05,.5)); c=mix(c,rgb('#22170f'),step(back,.6,1)*.8)
    c=mix(c,rgb('#5c4f45'),step(p[:,2],8.6,10.6)*.6); blot=noise(p,.55,1); c*=(.72+.56*blot)[:,None]; c*=(.8+.4*noise(p*V(1,1,.35),3.1,2))[:,None]
    greasy=step(noise(p,.33,7),.6,.75); c*=(1-.45*greasy)[:,None]
    c=mix(c,rgb('#b98577')*(.8+.4*noise(p,3,4))[:,None],bare(p)); return c
def shade(p,n):
    ao=np.ones(len(p)); 
    for d,w in ((.5,.35),(1.2,.3),(2.4,.25)): ao*=1-w*(1-np.clip(field(p+n*d)/d,0,1))
    ground=.72+.28*step(p[:,1],0,2.6); return ao*ground*(.30+.80*np.clip(n[:,1]*.5+.5,0,1)**1.3)*1.12
D={'names':names}
seg=[(b[1],b[2]) for b in B]
def weights(p,only=None):
    d=np.zeros((len(p),len(B)))
    for i,(a,b) in enumerate(seg):
        u=b-a; t=np.clip(((p-a)@u)/u.dot(u),0,1); dist=np.linalg.norm(p-a-t[:,None]*u,axis=1)
        nm=names[i]
        if nm.startswith('tail'): dist=dist+9
        fat={'hips':2.4,'loin':2.9,'chest':2.4,'neck':1.8,'head':1.3}.get(nm,0); 
        if nm.startswith('thigh'): fat=1.7
        if nm.startswith('arm'): fat=1.0
        if nm.startswith('shin'): fat=.55
        dist=np.maximum(dist-fat,.0)+.12
        if nm[-1] in 'LR': dist=np.where(p[:,0]*(1 if nm[-1]=='R' else -1)<.35,99,dist)
        low=p[:,1]<1.6
        if nm in('hips','loin','chest','neck'): dist=np.where(low&(np.abs(p[:,0])>1.4),99,dist)
        d[:,i]=1/dist**3 if not nm.startswith('tail') else 0
    tl=p[:,2]<-9.0; u=np.clip((-p[:,2]-8.6)/(17.4/6)-.5,-1,5); 
    if tl.any() and only is None:
        d[tl]=0; i0=np.floor(u).astype(int); fr=u-i0; t0=names.index('tail0')
        for j in np.where(tl)[0]: d[j,t0+i0[j] if i0[j]>=0 else 0]+=1-fr[j]; d[j,min(t0+i0[j]+1,t0+5)]+=fr[j]
    if only is not None: d*=0; d[:,only]=1
    k=np.argsort(-d,1)[:,:3]; w=np.take_along_axis(d,k,1); w/=w.sum(1,keepdims=True); return k,w
def hair(vs,fs,count,wide,long):
    a,b,c=vs[fs[:,0]],vs[fs[:,1]],vs[fs[:,2]]; ar=np.linalg.norm(np.cross(b-a,c-a),axis=1); ce=(a+b+c)/3; ar=ar*(1-bare(ce))*(1+.8*step(ce[:,1],3,6))
    pick=rng.choice(len(fs),count,p=ar/ar.sum()); r=np.sqrt(rng.random(count)); s=rng.random(count); p=a[pick]*(1-r)[:,None]+b[pick]*(r*(1-s))[:,None]+c[pick]*(r*s)[:,None]
    n=normals(p); flow=np.tile(V(0,-.35,-1),(count,1)); legs=(p[:,1]<2.4)&(np.abs(p[:,0])>1.6); flow[legs]=V(0,-1,-.35)
    flow+=(noise(p,.8,11)[:,None]-.5)*V(1.6,.5,0)+(noise(p,2.6,12)[:,None]-.5)*V(1.5,.4,.2)+rng.normal(0,.16,(count,3)); flow-=(flow*n).sum(1,keepdims=True)*n; flow/=np.linalg.norm(flow,axis=1,keepdims=True); side=np.cross(n,flow)
    ln=long*np.interp(p[:,2],[-9,-6,2,6,8,10,11],[1.1,1.15,1,.8,.42,.2,.12])*(.65+.7*rng.random(count)); ln[legs]*=.45
    lift=.14+.24*rng.random(count); w=wide*(.6+.8*rng.random(count))*np.clip(ln/long,.35,1)
    tip=p+flow*(ln*np.cos(lift))[:,None]+n*(ln*np.sin(lift))[:,None]; q=p-n*.04
    vv=np.stack([q-side*w[:,None],q+side*w[:,None],tip],1).reshape(-1,3); base=coat(p,n)*shade(p,n)[:,None]; clump=noise(p*np.array([1,1,.45]),2.4,21); tone=(.28+1.75*rng.random(count)**2.2+1.1*np.clip(clump-.45,-.3,.5))[:,None]; tone=np.maximum(tone,.16); lit=1.15+.35*n[:,1:2]
    cc=np.stack([base*.5,base*.5,base*tone*lit],1).reshape(-1,3); nn=np.repeat(n,3,0); nn[2::3]=(n*.8+flow*.25); nn/=np.linalg.norm(nn,axis=1,keepdims=True)
    k,wt=weights(p); return vv,np.arange(count*3).reshape(-1,3)[:,[0,2,1]],nn,cc,np.repeat(k,3,0),np.repeat(wt,3,0)
def surf(p,fc,c,only,flip=False,sh=True):
    p=np.asarray(p,float); fc=np.asarray(fc); fc=fc[:,::-1] if flip else fc; n=np.zeros_like(p); fn=np.cross(p[fc[:,1]]-p[fc[:,0]],p[fc[:,2]]-p[fc[:,0]])
    for i in range(3): np.add.at(n,fc[:,i],fn)
    n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); c=np.array(c,float); c=np.tile(c,(len(p),1)) if c.ndim==1 else c
    if sh: c=c*(.7+.3*n[:,1:2])
    k,w=weights(p,only) if only is not None else weights(p); return p,fc,n,c,k,w
def ear(s,nu,nv):
    p=[];c=[]; 
    for side in (0,1):   # front, back
        for i in range(nv+1):
            t=i/nv
            for j in range(nu+1):
                a=(j/nu*2-1); half=1.02*np.sin(np.pi*(.16+.84*t)**.8)**.62 if t<1 else 0; x=a*half; yy=2.05*t; cup=.5*(1-a*a)*np.sin(np.pi*min(1,t*1.05))+.06*side
                q=V(x,yy,-cup); 
                # lean back and out
                an=.3; q=V(q[0],q[1]*np.cos(an)+q[2]*np.sin(an),q[2]*np.cos(an)-q[1]*np.sin(an)); tw=s*.72; q=V(q[0]*np.cos(tw)+q[2]*np.sin(tw),q[1],-q[0]*np.sin(tw)+q[2]*np.cos(tw)); ro=-s*.42; q=V(q[0]*np.cos(ro)-q[1]*np.sin(ro),q[0]*np.sin(ro)+q[1]*np.cos(ro),q[2])
                p.append(q+V(s*1.12,5.1,6.7)); edge=max(abs(a),t)
                inner=rgb('#a96f62')*(.45+.75*t)*(1-.25*(1-abs(a))); c.append(inner if side==0 else rgb('#6b4b40')*(.8+.4*t))
    m=(nu+1)*(nv+1); fc=[]
    for side in (0,1):
        for i in range(nv):
            for j in range(nu):
                a=side*m+i*(nu+1)+j; q=[[a,a+1,a+nu+1],[a+1,a+nu+2,a+nu+1]]; fc+= q if side==0 else [x[::-1] for x in q]
    return surf(p,fc,c,names.index('head'))
def ballm(c0,r,nu,nv,col,only,glint=False,sq=(1,1,1)):
    p=[];fc=[];c=[]
    for i in range(nv+1):
        for j in range(nu):
            a=i/nv*np.pi;b=j/nu*2*np.pi; n=V(np.sin(a)*np.cos(b),np.cos(a),np.sin(a)*np.sin(b)); p.append(V(*c0)+n*r*V(*sq)); g=max(0,n.dot(V(np.sign(c0[0])*.45,.8,.4)))**22 if glint else 0; c.append(rgb(col)+g*.55)
    for i in range(nv):
        for j in range(nu): a=i*nu+j;b=i*nu+(j+1)%nu; fc+=[[a,b,a+nu],[b,b+nu,a+nu]]
    return surf(p,fc,c,only,False,False)
def tube(pts,r,sides,col,only=None):
    pts=np.array(pts,float); p=[];c=[];fc=[]
    for i,q in enumerate(pts):
        d=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]; d/=np.linalg.norm(d); x=np.cross(V(0,1,0) if abs(d[1])<.9 else V(1,0,0),d); x/=np.linalg.norm(x); y=np.cross(d,x)
        for j in range(sides): a=j/sides*2*np.pi; n=x*np.cos(a)+y*np.sin(a); p.append(q+n*r[i]); c.append(col(i,n) if callable(col) else col)
    for i in range(len(pts)-1):
        for j in range(sides): a=i*sides+j;b=i*sides+(j+1)%sides; fc+=[[a,b,a+sides],[b,b+sides,a+sides]]
    return surf(p,fc,c,only)
def tail(n,sides):
    from scipy.interpolate import CubicSpline
    s=CubicSpline(np.linspace(0,1,7),np.array(T,float)); u=np.linspace(-.02,1,n); pts=s(np.clip(u,0,1)); pts[0]=V(0,3.3,-8.0); r=.62*(1-u)**.8+.07; r=r*(1+.05*(np.arange(n)%2)); r[0]=.9
    dark,pale=rgb('#5b463e'),rgb('#a77a6c')
    def col(i,nn): t=u[i]; c=pale*(1-step(np.array([nn[1]]),-.3,.7)[0]*.62)+dark*step(np.array([nn[1]]),-.3,.7)[0]*.45; return c*(.78 if i%2 else 1.06)
    return tube(pts,r,sides,col)
def whisk(n):
    out=[]
    for s in (-1,1):
        for i in range(n):
            a=V(s*.6,2.75+.32*(i%3),10.3-.18*(i//3)); d=V(s*(1.0),.28*(i%3-1)+.1*rng.normal(),-.15-.28*(i//3)); d/=np.linalg.norm(d); l=2.3+rng.random()*.8; m=a+d*l*.55; e=a+d*l+V(0,-.25,-.35); w=.018
            p=[a+V(0,w,0),a-V(0,w,0),m+V(0,w*.7,0),m-V(0,w*.7,0),e]; fc=[[0,1,2],[1,3,2],[2,3,4],[0,2,1],[1,2,3],[2,4,3]]; out.append(surf(p,fc,rgb('#b8ada2'),names.index('head'),sh=False))
    return out
def claws(k):
    out=[]
    return out
def make(tris,hairs,wide,long,lod):
    vs,fs=v.astype(np.float32),f.astype(np.int32)
    import bpy
    me=bpy.data.meshes.new('m'); me.from_pydata(vs.tolist(),[],fs.tolist()); me.update(); ob=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(ob); md=ob.modifiers.new('d','DECIMATE'); md.ratio=tris/len(fs); ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); vs=np.array([x.co[:] for x in ev.vertices]); ev.calc_loop_triangles(); fs=np.array([t.vertices[:] for t in ev.loop_triangles]); print('body',len(fs)); vs=vs.astype(float); fs=fix(vs,fs)
    n=normals(vs); parts=[(vs,fs,n,coat(vs,n)*shade(vs,n)[:,None]*(.5+.4*np.maximum(bare(vs),step(vs[:,2],7.2,9.5)))[:,None],*weights(vs))]
    parts.append(hair(v,f,hairs,wide,long)); H=names.index('head')
    for s in (-1,1): parts+= [ear(s,*((10,8) if lod else (5,4))),ballm((s*1.2,4.35,8.62),.36,*((12,8) if lod else (6,4)),'#060405',H,True)]
    parts+=[tail(*((46,8) if lod else (17,5))),ballm((0,2.98,11.12),.24,*((8,6) if lod else (5,3)),'#8d5a55',H,False,(1.15,.8,.7)),*whisk(9 if lod else 4)]
    for s in (-1,1): parts.append(tube([(s*.09,2.62,10.55),(s*.08,2.3,10.6),(s*.07,2.12,10.5)],[.09,.085,.05],4,rgb('#c9a24e'),H))
    o=0; out=[[] for _ in range(6)]
    for p,fc,nn,c,k,w in parts:
        for l,x in zip(out,(p,np.asarray(fc)+o,nn,c,k,w)): l.append(x)
        o+=len(p)
    p,fc,nn,c,k,w=[np.concatenate(l) for l in out]; print(lod,'verts',len(p),'tris',len(fc)); return pack(p,fc,nn,c,k,w)
def pack(p,fc,n,c,k,w):
    e=lambda a,t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
    w=np.round(w*255); return dict(n=len(p),pos=e(np.round(p*1000),'<i2'),idx=e(fc,'<u2'),nor=e(np.round(n*127),'i1'),col=e(np.round(np.clip(c,0,1)**(1/2.2)*255),'u1'),bone=e(k,'u1'),w=e(w,'u1'))
if __name__=='__main__':
    json.dump(dict(bones=[[b[0],*b[1].tolist(),*b[2].tolist()] for b in B],tv=make(4200,6800,.06,1.05,1),phone=make(1200,1300,.12,1.15,0)),open(OUT+'/rat.json','w'))
