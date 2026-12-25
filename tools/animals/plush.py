# Old plush toys: stuffed panels from a distance field (seams pinch them), pile from small clumped blades, glass eyes, felt, thread.
# Centimetres; every piece about its own joint, facing +z. Colours carry the shade: phones have no lights.
import numpy as np, json, sys, base64, bpy
import os; OUT=os.environ.get('OUT','.')  # where the models go
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
V=lambda *a: np.array(a,float); rgb=lambda c:(np.array([int(c[i:i+2],16) for i in (1,3,5)])/255)**2.2
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1)); mix=lambda a,b,t: a*(1-np.asarray(t)[:,None])+b*np.asarray(t)[:,None]
rng=np.random.default_rng(11)
_g={s:np.random.default_rng(s).random((24,24,24)) for s in range(12)}
def noise(p,f,s=0): q=p*f+7.3*s; return map_coordinates(_g[s],[q[:,0]%24,q[:,1]%24,q[:,2]%24],order=1,mode='grid-wrap')
def rot(p,rx=0,ry=0,rz=0):
    p=np.array(p,float)
    for a,(i,j) in ((rx,(1,2)),(ry,(2,0)),(rz,(0,1))):
        if a: c,s=np.cos(a),np.sin(a); x,y=p[...,i].copy(),p[...,j].copy(); p[...,i],p[...,j]=x*c-y*s,x*s+y*c
    return p
def unrot(p,rx=0,ry=0,rz=0):
    p=np.array(p,float)
    for a,(i,j) in ((-rz,(0,1)),(-ry,(2,0)),(-rx,(1,2))):
        if a: c,s=np.cos(a),np.sin(a); x,y=p[...,i].copy(),p[...,j].copy(); p[...,i],p[...,j]=x*c-y*s,x*s+y*c
    return p
def E(at,r,turn=(0,0,0),power=2):
    at,r=V(*at),V(*r)
    def f(p):
        q=unrot(p-at,*turn); k0=np.sum(np.abs(q/r)**power,-1)**(1/power); k1=np.linalg.norm(q/r**2,axis=-1); return np.where(k0<1e-3,-r.min(),k0*(k0-1)/np.maximum(k1*1.0,1e-6))
    return f
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
class Fur:
    """prims: [(fn, blend)], paint(p,n)->(colour, pile length factor 0..1), seams: [fn(p)->distance to the seam]"""
    def __init__(s,prims,paint,seams=(),pile=1.1,lump=.35,box=None,comb=(0,-1,-.15),h=.45,curl=0):
        s.__dict__.update(prims=prims,paint=paint,seams=seams,pile=pile,lump=lump,comb=V(*comb),h=h,curl=curl); s.lo,s.hi=map(np.array,box)
        ax=[np.arange(a,b+h,h) for a,b in zip(s.lo.astype(float),s.hi)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3); s.S=s.raw(G).reshape([len(a) for a in ax]); s.v,s.f,_,_=marching_cubes(s.S,0,spacing=(h,)*3); s.v=s.v+s.lo
        n=np.cross(s.v[s.f[:,1]]-s.v[s.f[:,0]],s.v[s.f[:,2]]-s.v[s.f[:,0]]); 
        if (n*s.normal(s.v[s.f].mean(1))).sum(1).mean()<0: s.f=s.f[:,::-1]
    def raw(s,p):
        d=None
        for fn,k in s.prims: d=fn(p) if d is None else smin(d,fn(p),k)
        d=d+s.lump*(noise(p,.16,3)-.5)*2+s.lump*.5*(noise(p,.42,4)-.5)
        for q in s.seams: d=d+.75*np.exp(-(q(p)/.75)**2)
        return d
    def field(s,p): return map_coordinates(s.S,list(((p-s.lo)/s.h).T),order=1,mode='nearest')
    def normal(s,p): e=.5; g=np.stack([s.field(p+e*np.eye(3)[i])-s.field(p-e*np.eye(3)[i]) for i in range(3)],-1); return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
    def shade(s,p,n):
        ao=np.ones(len(p))
        for d,w in ((1.5,.3),(4,.35),(8,.25)): ao*=1-w*(1-np.clip(s.field(p+n*d)/d,0,1))
        for q in s.seams: ao*=1-.45*np.exp(-(q(p)/.6)**2)
        return ao*np.clip(.50+.42*n[:,1]+.16*n[:,2],.14,1.05)
    def look(s,p,n): c,l=s.paint(p,n); return c*(.78+.44*noise(p,.23,5))[:,None]*(.9+.2*noise(p,1.3,6))[:,None],l
    def make(s,tris,blades,wide):
        me=bpy.data.meshes.new('m'); me.from_pydata(s.v.tolist(),[],s.f.tolist()); ob=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(ob); md=ob.modifiers.new('d','DECIMATE'); md.ratio=min(1,tris/len(s.f)); ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v=np.array([x.co[:] for x in ev.vertices]); ev.calc_loop_triangles(); f=np.array([t.vertices[:] for t in ev.loop_triangles]); bpy.data.objects.remove(ob)
        n=s.normal(v); c,l=s.look(v,n); sh=s.shade(v,n)[:,None]; skin=(v,f,n,c*sh*(1-.5*np.clip(l,0,1))[:,None])
        a,b,d=s.v[s.f[:,0]],s.v[s.f[:,1]],s.v[s.f[:,2]]; ar=np.linalg.norm(np.cross(b-a,d-a),axis=1); pk=rng.choice(len(s.f),blades,p=ar/ar.sum()); r1=np.sqrt(rng.random(blades)); r2=rng.random(blades); p=a[pk]*(1-r1)[:,None]+b[pk]*(r1*(1-r2))[:,None]+d[pk]*(r1*r2)[:,None]
        n=s.normal(p); c,l=s.look(p,n); keep=l>.06; p,n,c,l=p[keep],n[keep],c[keep],l[keep]; m=len(p)
        flow=np.tile(s.comb,(m,1))+(np.stack([noise(p,.12,7),noise(p,.12,8),noise(p,.12,9)],-1)-.5)*3.2+rng.normal(0,.3,(m,3)); flow-=(flow*n).sum(1,keepdims=True)*n; flow/=np.maximum(np.linalg.norm(flow,axis=1,keepdims=True),1e-6); side=np.cross(n,flow)
        lift=np.clip(.75+rng.normal(0,.2,m),.25,1.3); ln=s.pile*l*(.7+.6*rng.random(m)); tip=p+flow*(ln*np.cos(lift))[:,None]+n*(ln*np.sin(lift))[:,None]
        ctr=rng.choice(m,max(1,m//11),replace=False); _,near=cKDTree(p[ctr]).query(p); near=ctr[near]; mat=np.clip(.25+.75*noise(p,.2,10),0,.8)[:,None]; tip=tip*(1-mat)+tip[near]*mat
        if s.curl: tip=tip*(1-.6)+(p[near]+n[near]*s.pile*.9)*.6
        tone=(.50+.72*rng.random(m)**1.3)[:,None]*(.82+.36*rng.random(m)[near][:,None]); base=c*s.shade(p,n)[:,None]; w=wide*(.7+.6*rng.random(m))[:,None]*np.clip(l,.4,1)[:,None]; q=p-n*.1
        vv=np.stack([q-side*w,q+side*w,tip],1).reshape(-1,3); cc=np.stack([base*.5,base*.5,base*tone*1.2],1).reshape(-1,3); return [skin,(vv,np.arange(m*3).reshape(-1,3)[:,[0,2,1]],np.repeat(n,3,0),cc)]
# --- hard bits
def surf(p,f,c,shade=.5):
    p=np.asarray(p,float);f=np.asarray(f);n=np.zeros_like(p);fn=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
    for i in range(3): np.add.at(n,f[:,i],fn)
    n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); c=np.asarray(c,float); c=np.tile(c,(len(p),1)) if c.ndim==1 else c; return p,f,n,c*np.clip(1-shade+shade*(.55+.5*n[:,1:2]+.25*n[:,2:3]),.1,1.2)
def ball(at,r,col,nu=14,nv=9,turn=(0,0,0),shade=.5):
    a=np.repeat(np.arange(nv+1)/nv*np.pi,nu);b=np.tile(np.arange(nu)/nu*2*np.pi,nv+1); n=np.stack([np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)],-1); f=[]
    for i in range(nv):
        for j in range(nu): x=i*nu+j;y=i*nu+(j+1)%nu; f+=[[x,x+nu,y],[y,x+nu,y+nu]]
    c=np.array([col(q) for q in n]) if callable(col) else rgb(col); return surf(rot(n*V(*r),*turn)+V(*at),f,c,shade)
def tube(pts,r,col,sides=5,twist=0):
    pts=np.array(pts,float);r=np.broadcast_to(r,(len(pts),)); p=[];c=[];f=[]
    for i,q in enumerate(pts):
        d=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)];d/=max(np.linalg.norm(d),1e-6);x=np.cross(V(.1,1,.05) if abs(d[1])<.9 else V(1,0,.1),d);x/=np.linalg.norm(x);y=np.cross(d,x)
        for j in range(sides): a=j/sides*2*np.pi; p.append(q+(x*np.cos(a)+y*np.sin(a))*r[i]); c.append(col*(1-twist*.5*(1+np.sin(a+i*1.7))))
    for i in range(len(pts)-1):
        for j in range(sides): a=i*sides+j;b=i*sides+(j+1)%sides; f+=[[a,b,a+sides],[b,b+sides,a+sides]]
    return surf(p,f,c,.4)
from scipy.interpolate import CubicSpline
def curve(pts,n): pts=np.array(pts,float); return CubicSpline(np.linspace(0,1,len(pts)),pts)(np.linspace(0,1,n))
def onto(F,p,out=.12):   # push points onto the skin along z/normal
    p=np.array(p,float)
    for _ in range(12): d=F.field(p)-out; p=p-F.normal(p)*np.clip(d,-1,1)[:,None]
    return p
def eye(at,r,iris,yaw,pitch=0,slit=False,hi=True):
    look=V(0,0,1); ir=rgb(iris)
    def col(n):
        z=n[2]; ang=np.arctan2(n[1],n[0]); rr=np.sqrt(max(0,1-z*z)); pu=np.hypot(n[0]*(2.6 if slit else 1),n[1]*(.62 if slit else 1))
        c=V(.006,.004,.004) if rr>.80 else (V(.004,.003,.004) if pu<.40 else ir*(.30+.8*(rr-.3))*(.75+.35*np.sin(ang*17)**2)); return c
    b=ball(at,(r,r,r*.62),col,24 if hi else 12,16 if hi else 7,(pitch,yaw,0),0); p,f,n,c=b; glint=np.exp(-((n@(V(-.35,.55,.76)/1.003)-1)/.022)**2)[:,None]; g2=np.exp(-((n@(V(.45,-.35,.82)/1.0)-1)/.03)**2)[:,None]; c=c+glint*1.1+g2*V(.10,.10,.12)
    return [(p,f,n,c),ball(V(*at)-rot(V(0,0,1),pitch,yaw,0)*r*.18,(r*1.22,r*1.22,r*.42),'#120c0c',18 if hi else 9,6 if hi else 4,(pitch,yaw,0),.6)]
def stitches(F,pts,cross,r=.2,every=None,half=1.1,hi=True,col='#1d1014'):
    q=onto(F,curve(pts,24 if hi else 10),.25); out=[tube(q,r,rgb(col),5 if hi else 3,.5)]
    for i in range(cross):
        t=(i+.5)/cross*(len(q)-1); k=int(t); a=q[k]*(1-(t-k))+q[min(k+1,len(q)-1)]*(t-k); d=q[min(k+1,len(q)-1)]-q[max(k-1,0)]; d/=np.linalg.norm(d); n=F.normal(a[None])[0]; s=np.cross(n,d); w=half*(.8+.4*rng.random()); lean=(rng.random()-.5)*.6
        out.append(tube(onto(F,np.array([a-s*w+d*lean,a-s*w*.4,a+n*.05,a+s*w*.4,a+s*w-d*lean]),.3),r*.9,rgb(col),4 if hi else 3,.5))
    return out
def bow(at,col,hi):
    out=[]; nu,nv=(16,14) if hi else (7,6)
    for s in (-1,1):
        for side in (1,-1):
            p=[];c=[];f=[]
            for i in range(nv+1):
                t=i/nv
                for j in range(nu+1):
                    a=j/nu*2-1; wide=(1.0+4.3*np.sin(np.pi*min(1,t*.62+.08))**1.2); fold=.45*np.sin(a*8+t*2)*(1-t*.55); z=side*(1.9*np.sin(np.pi*t)**.7*(1-a*a*.8)+.12)+fold*(.6 if side>0 else .4); p.append([s*(t*7.6),a*wide+.5*np.sin(t*3),z]); c.append(rgb(col)*(.55+.75*(np.sin(a*8+t*2)*.5+.5)*(1-t*.4)+.55*np.exp(-((a-.35)/.18)**2)*t)*(.8 if abs(a)>.93 else 1))
            for i in range(nv):
                for j in range(nu): a=i*(nu+1)+j; q=[[a,a+1,a+nu+1],[a+1,a+nu+2,a+nu+1]]; f+= q if (s*side<0) else [x[::-1] for x in q]
            q=surf(p,f,c,.5); out.append((q[0]+V(*at),*q[1:]))
        t=curve([V(s*.5,-.6,.4),V(s*2.4,-4,1.0),V(s*3.2,-7.2,.5)],7); 
        for sd in (1,-1):
            p=[];f=[]
            for i,m in enumerate(t):
                w=.6+1.3*i/6
                p+=[m-V(w,0,.0)+V(0,0,sd*.05),m+V(0,0,.35+sd*.05),m+V(w,0,0)+V(0,(-1.0 if i==6 else 0),sd*.05)]
            for i in range(6):
                for j in range(2): a=i*3+j; q=[[a,a+3,a+1],[a+1,a+3,a+4]]; f+= q if sd>0 else [x[::-1] for x in q]
            q=surf(p,f,rgb(col)*.75,.5); out.append((q[0]+V(*at),*q[1:]))
    out.append(ball(V(*at)+V(0,0,.7),(1.5,1.7,1.35),lambda n:rgb(col)*(.7+.4*np.sin(n[1]*7)**2),12 if hi else 7,8 if hi else 5)); return out
def pack(parts,phone=False):
    o=0;out=[[],[],[],[]]
    for p,f,n,c in parts:
        for l,x in zip(out,(p,np.asarray(f)+o,n,c)): l.append(x)
        o+=len(p)
    p,f,n,c=[np.concatenate(l) for l in out]; e=lambda a,t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
    return dict(n=len(p),t=len(f),pos=e(np.round(np.clip(p,-60,130)*250),'<i2'),idx=e(f,'<u4' if len(p)>65535 else '<u2'),nor=e(np.round(n*127),'i1'),col=e(np.round(np.clip(c,0,1)**(1/2.2)*255),'u1'))
LOOK=dict(rabbit=('#cfc3c4','#b97a88','#3f8f88','#b3202a'),bear=('#a43f66','#cf9fae','#563a92','#c77a18'),cat=('#3d8983','#cfc6ae','#a83c64','#b9c22e'),lamb=('#cdbb94','#4c3d36','#a83c64','#cf9f1c'))
BACK=rgb('#7d6c58'); GRIME=rgb('#2e2219')
def worn(p,c,l,seed=0,much=.70,low=None):
    w=st(noise(p,.10,1+seed%3),much,much+.07)*.85; weave=.8+.25*np.sin(p[:,0]*5)*np.sin(p[:,1]*5); c=mix(c,BACK*weave[:,None],w); l=l*(1-w*.92); g=st(noise(p,.13,2),.55,.85)*.5
    if low is not None: g=np.maximum(g,st(low-p[:,1],0,5)*.55*(.5+noise(p,.3,0)))
    return mix(c,c*.25+GRIME*.5,g),l
def animal(kind,hi):
    main,second,bw,iris=LOOK[kind]; M,S2=rgb(main),rgb(second); lamb=kind=='lamb'; k=1 if hi else 0; B=lambda n:n if hi else n//5; W=.17 if hi else .4; pile=1.25 if not lamb else 1.5
    seed=['rabbit','bear','cat','lamb'].index(kind); out={}
    # body: a pear, seams down the sides and the front; a patch sewn on the belly
    patch=lambda p: np.hypot(p[:,0]/7.2,(p[:,1]-24.5)/8.6)+.10*(noise(p,.35,5)-.5)
    def bp(p,n):
        t=(1-st(patch(p),.94,1.0))*(p[:,2]>2); c=mix(np.tile(M,(len(p),1)),S2,t); l=np.where(t>.5,.5,1.)*(1-.8*np.exp(-((patch(p)-.98)/.05)**2)*(p[:,2]>2)); return worn(p,c,l,seed,.72,12)
    body=Fur([(E((0,23.5,0),(14.2,13.5,12.6)),1),(E((0,34,-.4),(10.6,10.5,9.6)),6)],bp,[lambda p: np.where(p[:,2]<0,np.abs(p[:,0]),9),lambda p: np.abs(p[:,2]+.8+p[:,1]*.02)],pile,.45,((-19,4,-18),(19,49,18)),curl=lamb)
    parts=body.make(2600 if hi else 700,B(8200),W)
    parts+=stitches(body,[(0,33.5,12),(.4,28,13),(-.3,22,14),(.2,16,13)],7 if hi else 5,.2,half=1.5,hi=hi)
    ring=[(np.sin(a)*7.1,24.5+np.cos(a)*8.5,13) for a in np.linspace(0,2*np.pi,28 if hi else 14)[:-1]]
    q=onto(body,ring,.3)
    for i in range(len(q)): d=q[(i+1)%len(q)]-q[i]; o=q[i]-q.mean(0); o/=np.linalg.norm(o); parts.append(tube([q[i]-o*.8,q[i]+body.normal(q[i][None])[0]*.15,q[i]+o*.8+d*.2],.13 if hi else .2,rgb('#2a171b'),4 if hi else 3))
    parts+=bow(onto(body,[(0,40.2,11)],.9)[0]+V(0,0,.9),bw,hi); out['body']=pack(parts)
    # arms and legs: a pad of felt on the sole, a seam inside
    def ap(p,n): t=st(-p[:,1],14.8,15.6); c=mix(np.tile(M,(len(p),1)),S2,t); return worn(p,c,1-.35*t-.6*np.exp(-((-p[:,1]-15.2)/.5)**2),seed+1,.70)
    arm=Fur([(E((0,-8.5,0),(5.0,10.6,5.0)),1),(E((0,-17.6,1.8),(5.0,5.0,4.9)),2.5)],ap,[lambda p:np.where(p[:,2]<0,np.abs(p[:,0]),9)],pile*.9,.3,((-9,-26,-9),(9,6,11)),curl=lamb); out['arm']=pack(arm.make(900 if hi else 260,B(1900),W))
    foot=S2 if lamb else M
    def lp(p,n):
        t=st(-p[:,1],8.6,9.4); c=mix(np.tile(M,(len(p),1)),foot,t); sole=(n[:,2]>.55)&(p[:,2]>8); l=np.ones(len(p)); so=st(np.hypot(p[:,0]/3.6,(p[:,1]+11)/2.9),1.15,1.0)*(p[:,2]>8); c=mix(c,S2*.9,so); return worn(p,c,(l-.5*t*lamb)*(1-so*.95),seed+2,.72,-10.5)
    leg=Fur([(E((0,-4.6,0),(6.2,9.0,6.2)),1),(E((0,-10.6,3.4),(6.1,4.3,8.6),power=2.4),2.5)],lp,[lambda p:np.where(p[:,2]<0,np.abs(p[:,0]),9)],pile*.8,.3,((-10,-17,-10),(10,8,15)),curl=lamb); out['leg']=pack(leg.make(1000 if hi else 300,B(2100),W))
    # head
    c0=V(0,10.8,0); prims=[(E(c0,(15.3,13.9,13.8),power=2.15),1)]; seams=[lambda p: np.where(p[:,1]>12,np.abs(p[:,0]),9)]; dents=[]; ears=[]; far={'bear':13.0,'rabbit':12.7,'cat':12.5,'lamb':13.6}[kind]
    if kind=='bear': prims+=[(E((0,7.2,11.6),(7.3,5.4,6.2)),1.6)]
    elif kind=='lamb': prims+=[(E((0,8.3,8),(8.6,10.0,7.6)),1.5),(E((0,22.5,3.2),(9.6,5.2,8)),2)]
    else: prims+=[(E((s*2.9,6.7,11.6),(4.9,4.0,4.4)),1.2) for s in (-1,1)]
    def muzz(p):
        if kind=='bear': return st(E((0,7.2,11.6),(7.5,5.6,6.5))(p),.9,.2)
        if kind=='lamb': return st(E((0,8.3,8),(8.6,10.0,7.6))(p),.9,.3)*(p[:,1]<17.5)
        if kind=='cat': return st(np.minimum(E((-2.9,6.7,11.6),(5,4.1,4.5))(p),E((2.9,6.7,11.6),(5,4.1,4.5))(p)),.7,.2)
        return np.zeros(len(p))
    sock=[V(s*5.6,13.4,far-1.2) for s in (-1,1)]
    def hp(p,n):
        t=muzz(p); c=mix(np.tile(M,(len(p),1)),S2,t); l=1-(.75 if lamb else .45)*t-.55*np.exp(-((t-.5)/.22)**2)
        for q in sock: d=np.linalg.norm(p-q,axis=1); c=mix(c,c*.3,st(d,5.2,2.6)*.75); l=l*(.25+.75*st(d,2.6,4.2))
        return worn(p,c,l,seed,.73)
    for q in sock: prims.append((None,q))
    def rawdent(F):
        pass
    fns=[x for x in prims if x[0] is not None]; dent=lambda p: np.zeros(len(p))-1.3*sum(np.exp(-(np.linalg.norm(p-q,axis=1)/2.6)**2) for q in sock)*0
    head=Fur(fns,hp,[*seams,lambda p: 1.3*np.abs(np.min([np.linalg.norm(p-q,axis=1) for q in sock],0))+.2],pile,.5,((-21,-7,-19),(21,32,24)),curl=lamb,comb=(0,-.5,-1)); parts=head.make(2800 if hi else 800,B(8200),W)
    # ears: their own flat stuffed pieces
    def ear(at,r,turn,inner,n,bend=0):
        for s in (-1,1):
            tr=(turn[0] if s>0 or not bend else 0,s*turn[1],-s*(turn[2] if s>0 or not bend else -turn[2]*.25)); a=V(s*at[0],at[1],at[2]); up=rot(V(0,r[1]*.86,0),*tr)
            def ip(p,n,a=a,up=up,tr=tr):
                q=unrot(p-a-up,*tr); t=st(np.hypot(q[:,0]/(r[0]*.68),q[:,1]/(r[1]*.8)),1.06,.94)*(q[:,2]>0) if inner is not None else np.zeros(len(p)); c=mix(np.tile(S2 if lamb else M,(len(p),1)),rgb(inner) if inner else M,t); return worn(p,c,(1-.93*t)*(.5 if lamb else .8),seed+int(s>0),.74)
            ce=a+up; R=max(r)*1.25+1.5; F=Fur([(E(ce,r,tr),1)],ip,(),pile*.8,.25,(tuple(ce-R),tuple(ce+R)),comb=tuple(rot(V(0,1,0),*tr)),h=.42); ears.extend(F.make(n if hi else n//4,B(1100),W))
    if kind=='bear': ear((9.6,18.4,-.6),(5.8,5.8,2.5),(0,.15,.62),'#c08a9c',420)
    if kind=='rabbit': ear((5.6,20.5,-1),(4.7,13.0,2.2),(.25,.1,.5),'#b06a7c',560,True)
    if kind=='lamb': ear((12.6,14.6,0),(3.9,7.6,1.9),(.1,.1,1.95),None,420)
    if kind=='cat':
        for s in (-1,1):
            a=V(s*8.3,19.2,0)
            def cone(p,a=a,s=s): q=unrot(p-a,0,0,-s*.32); w=6.3*(1-np.clip(q[...,1]/12.5,0,1))**.85; return np.maximum(np.sqrt((q[...,0]/1.0)**2+(q[...,2]*2.6)**2)-w,np.abs(q[...,1]-6)-6.6)*.62
            def ip(p,n,a=a,s=s): q=unrot(p-a,0,0,-s*.32); t=st(np.abs(q[:,0])/(np.maximum(.4,4.2*(1-q[:,1]/11.5))),1.05,.9)*(n[:,2]>.2)*(q[:,1]>.6); return worn(p,mix(np.tile(M,(len(p),1)),rgb('#b06a7c'),t),(1-.93*t)*.8,seed,.74)
            F=Fur([(cone,1)],ip,(),pile*.8,.2,tuple(map(tuple,(a+V(-10,-3,-6),a+V(10,16,6)))),comb=(0,1,0),h=.42); ears.extend(F.make(420 if hi else 110,B(900),W))
    parts+=ears
    # eyes
    pl=lambda s: onto(head,[(s*5.6,13.4,far)],.15)[0]
    if kind=='rabbit':
        parts+=eye(pl(-1),2.75,iris,-.33,0,False,hi); h=pl(1); parts.append(ball(h-V(0,0,.1),(2.5,2.5,.8),lambda n:V(.012,.006,.008)*(1+n[2]),14 if hi else 8,7 if hi else 4,(0,.33,0)))
        end=V(7.9,4.0,far+2.7); 
        for d in ((0,0),(.35,.1),(-.3,.15)): parts.append(tube(curve([h+V(d[0],d[1],.5),h+V(.7+d[0],-3,2.6),end+V(d[0]*.5,2.0,-.3)],10 if hi else 5),.16 if hi else .25,rgb('#8d7f78'),4 if hi else 3,.5))
        for a in np.linspace(0,6.28,8)[:-1]: parts.append(tube([h+V(np.cos(a)*2.0,np.sin(a)*2.0,.5),h+V(np.cos(a)*3.1,np.sin(a)*3.1,.6+.5*rng.random())],.11,rgb('#8d7f78'),3))
        parts+=eye(end,2.6,iris,.15,.35,False,hi)
    else:
        for s in (-1,1): parts+=eye(pl(s),2.75,iris,s*.33,0,kind=='cat',hi)
    # nose of felt with stitches, the smile, too wide
    nz={'bear':9.6,'rabbit':8.6,'cat':8.6,'lamb':8.4}[kind]; np0=onto(head,[(0,nz,17)],.3)[0]; parts.append(ball(np0,(2.5,1.7,1.3),lambda n: rgb('#1c1114' if kind=='bear' else '#7c3148')*(.75+.5*(np.sin(n[0]*22)*.5+.5)),16 if hi else 8,9 if hi else 5,shade=.7))
    parts.append(tube(onto(head,[np0+V(0,-1.2,.2),np0+V(0,-2.6,.2),np0+V(0,-4.2,0)],.25),.2,rgb('#1d1014'),4))
    parts+=stitches(head,[(x*1.95,3.2+3.6*(x/4)**2,15-abs(x)*.9) for x in (-4,-3,-2,-1,0,1,2,3,4)],9 if hi else 7,.26,half=1.25,hi=hi); out['head']=pack(parts)
    print(kind,hi,{a:b['t'] for a,b in out.items()}); return out
def unicorn(hi):
    B=lambda n:n if hi else n//5; W=.19 if hi else .42; M=rgb('#dcd4d2'); PINK=rgb('#c68a9e'); HOOF=rgb('#a07c3c'); parts=[]
    def bp(p,n): return worn(p,np.tile(M,(len(p),1)),np.ones(len(p)),0,.74,6)
    body=Fur([(E((0,18.5,0),(17.5,18,16)),1),(E((0,33,.5),(11.5,12,10.5)),6)],bp,[lambda p:np.abs(p[:,0]),lambda p:np.abs(p[:,2]+1)],1.5,.55,((-23,-4,-22),(23,49,22)),h=.55); parts+=body.make(2600 if hi else 650,B(8000),W)
    for s in (-1,1):
        def lp(p,n): t=st(p[:,2],27.5,28.3); return worn(p,mix(np.tile(M,(len(p),1)),HOOF,t),1-.95*t,1,.72,2.5)
        F=Fur([(E((s*12.5,7,14),(6.8,6.6,13),(0,s*.25,0)),1),(E((s*15.2,7.4,28),(6.6,6.9,5.4),(0,s*.25,0),2.6),1.5)],lp,[lambda p:np.abs(p[:,2]-27.6)],1.3,.35,((min(s*3,s*25),-2,-4),(max(s*3,s*25),18,37)),h=.55); parts+=F.make(1000 if hi else 260,B(1900),W)
        def ap(p,n): t=st(-p[:,1],-17.4,-16.6); return worn(p,mix(np.tile(M,(len(p),1)),HOOF,t),1-.95*t,2,.72)
        F=Fur([(E((s*15.5,25.5,7),(5.2,12,5.4),(.45*-1,0,s*.42)),1),(E((s*19.2,16,12),(5.4,4.6,5.4),(0,0,0),2.5),1.5)],ap,[lambda p:np.abs(p[:,1]-17)],1.2,.3,((min(s*6,s*28),8,-4),(max(s*6,s*28),42,21)),h=.5); parts+=F.make(800 if hi else 220,B(1500),W)
    at=V(0,52,2)
    def hp(p,n):
        t=st(p[:,2],12.6,13.6)*(p[:,1]<at[1]+3); l=(1-.6*t)*(1-.7*np.exp(-((p[:,2]-13.1)/.6)**2)); c=mix(np.tile(M,(len(p),1)),PINK,t)
        for s in (-1,1): d=np.linalg.norm(p-V(s*7.2,at[1]+2.5,12.2),axis=1); c=mix(c,c*.35,st(d,4.6,2.2)*.7); l=l*(.3+.7*st(d,2.2,3.8))
        return worn(p,c,l,0,.75)
    head=Fur([(E(at,(12.6,12.8,12.4)),1),(E(at+V(0,-4.6,11),(8.0,6.8,9.2)),4)],hp,[lambda p:np.where(p[:,1]>at[1]+3,np.abs(p[:,0]),9),lambda p:np.where(p[:,1]<at[1]+4,np.abs(p[:,2]-13.1),9)],1.35,.45,((-17,33,-15),(17,69,27)),h=.5,comb=(0,-.4,-1)); parts+=head.make(2600 if hi else 700,B(7600),W)
    for s in (-1,1):
        ce=V(s*8.6,66.5,0); 
        def ip(p,n,ce=ce,s=s): q=unrot(p-ce,0,s*.2,-s*.35); t=st(np.hypot(q[:,0]/2.4,q[:,1]/4.6),1.08,.92)*(q[:,2]>0); return worn(p,mix(np.tile(M,(len(p),1)),PINK*.9,t),(1-.93*t)*.8,1,.76)
        F=Fur([(E(ce,(3.7,6.4,2.0),(0,s*.2,-s*.35)),1)],ip,(),1.0,.2,(tuple(ce-9),tuple(ce+9)),comb=(0,1,0),h=.45); parts+=F.make(360 if hi else 100,B(800),W)
        parts+=eye(onto(head,[(s*7.2,at[1]+2.5,12.2)],.25)[0],2.5,'#2b1a12',s*.42,-.05,False,hi)
        for i in range(4): a=onto(head,[(s*(8.2+i*.75),at[1]+5.1-i*.55,11.5)],.25)[0]; parts.append(tube([a,a+V(s*.5,.9,.45),a+V(s*(1.1+.2*i),1.9,.5)],[.2,.16,.05],rgb('#1a0f12'),3))
        a=onto(head,[(s*2.6,at[1]-3.2,24)],.15)[0]; parts.append(ball(a,(.75,1.0,.35),'#5a2635',8,5))
    parts+=stitches(head,[(-5.6,at[1]-6.2,19),(-3,at[1]-8.3,22),(0,at[1]-8.9,23),(3,at[1]-8.3,22),(5.6,at[1]-6.2,19)],6 if hi else 5,.24,half=1.0,hi=hi)
    # horn: gold cloth, wound with thread, a little bent
    n=26 if hi else 9; t=np.linspace(0,1,n); ax=np.stack([1.4*t**2*1.6,at[1]+11.3+16.5*t,8.0+4.2*t-1.5*t*t],-1); parts.append(tube(ax,(2.75*(1-t)**.9+.25)*(1+(.10*np.sin(t*2*np.pi*6) if hi else 0)),rgb('#a5803c')*1.05,12 if hi else 7,.25))
    # mane and tail: strands of wool, every one its own faded colour
    cols=['#b04a72','#b8773e','#b39a4c','#5b9474','#4f7fae','#7b63a8']; N=130 if hi else 34
    for i in range(N):
        u=i/(N-1); k=int(u*5.999); ph=rng.random()*6; a0=np.pi*(.40+.77*u); root=V((rng.random()-.5)*4.2,at[1]+13.0*np.sin(a0) if u<.8 else at[1]-1-(u-.8)*62,13.0*np.cos(a0)*.92 if u<.8 else -13.2+(u-.8)*9); s=-1 if rng.random()<.62 else 1; ln=11+9*rng.random()
        pts=[root,root+V(s*5.5,1.2*(1-u),-1.6-2*(1-u)),root+V(s*(11.5+2*rng.random()),-ln*.45,-1-2*max(0,1-u*1.6)+1.5*rng.random()),root+V(s*(11.5+3.5*rng.random()),-ln,-1-2*max(0,1-u*1.6)+3*rng.random())]; c=curve(pts,12 if hi else 5); 
        if hi: q=onto(head,c,.8); inside=head.field(c)<.8; c=np.where(inside[:,None],q,c)
        parts.append(tube(c+np.stack([np.sin(np.arange(len(c))*1.3+ph)*.3]*3,-1)*V(1,.2,1),(.55 if hi else 1.1),rgb(cols[k])*(.7+.5*rng.random()),5 if hi else 3,.45))
    r=pack(parts); print('unicorn',hi,r['n'],r['t']); return dict(all=r)
if __name__=='__main__':
    want=sys.argv[1:] or ['unicorn','rabbit','bear','cat','lamb']
    for w in want:
        d={l:(unicorn(h) if w=='unicorn' else animal(w,h)) for l,h in (('tv',True),('phone',False))}; json.dump(d,open(OUT+f'/plush_{w}.json','w'))
