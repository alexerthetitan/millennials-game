# Floor 23's wrong things: feet, black tub, red door, cake. Centimetres about each thing's own node, facing +z; shade and shine are in
# the colours, because the torch and the phones have no lights. Uses the helpers of plush.py.
import os,sys,re
import os; OUT=os.environ.get('OUT','.')  # where the models go
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'plush.py')).read(); exec(src[:src.index('# --- hard bits')]); exec(src[src.index('def pack'):src.index('LOOK=dict')])
from PIL import Image
import inspect
exec(src[src.index('def pack'):src.index('LOOK=dict')].replace('-60,130','-131,131'))
from scipy.ndimage import gaussian_filter
def C(a,b,ra,rb):
    a,b=V(*a),V(*b); d=b-a
    def f(p): t=np.clip(((p-a)@d)/d.dot(d),0,1); return np.linalg.norm(p-a-t[:,None]*d,axis=1)-(ra+(rb-ra)*t)
    return f
def U(fs,k):
    def f(p):
        d=None
        for g in fs: q=g(p); d=q if d is None else smin(d,q,k)
        return d
    return f
def cyl(at,r,h,rd=.4):   # upright, y from at to at+h, rounded
    at=V(*at)
    def f(p): q=p-at; a=np.hypot(q[:,0],q[:,2])-r+rd; b=np.abs(q[:,1]-h/2)-h/2+rd; return np.minimum(np.maximum(a,b),0)+np.hypot(np.maximum(a,0),np.maximum(b,0))-rd
    return f
L1=V(.25,.8,.55); L1/=np.linalg.norm(L1); EYE=V(.1,.62,.78); EYE/=np.linalg.norm(EYE)
def solidify(fn,box,h,tris,paint,world=None,wet=0.,power=30,amb=.3,reach=(.6,1.8,4)):
    lo,hi=map(lambda x:np.array(x,float),box); ax=[np.arange(a,b+h,h) for a,b in zip(lo,hi)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1); S=np.concatenate([fn(g.reshape(-1,3)) for g in G]).reshape(G.shape[:3])
    fl=lambda p: map_coordinates(S,list(((p-lo)/h).T),order=1,mode='nearest')
    v,f,_,_=marching_cubes(S,0,spacing=(h,)*3); v=v+lo; e=h*1.2
    nr=lambda p:(lambda g:g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9))(np.stack([fl(p+e*np.eye(3)[i])-fl(p-e*np.eye(3)[i]) for i in range(3)],-1))
    if (np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])*nr(v[f].mean(1))).sum()<0: f=f[:,::-1]
    if tris<len(f):
        me=bpy.data.meshes.new('m'); me.from_pydata(v.tolist(),[],f.tolist()); ob=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(ob); md=ob.modifiers.new('d','DECIMATE'); md.ratio=tris/len(f); ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v=np.array([x.co[:] for x in ev.vertices]); ev.calc_loop_triangles(); f=np.array([t.vertices[:] for t in ev.loop_triangles]); bpy.data.objects.remove(ob)
    n=nr(v); c=paint(v,n); w=world or fl; ao=np.ones(len(v))
    for d in reach: ao*=1-.33*(1-np.clip(w(v+n*d)/d,0,1))
    dif=amb+(1-amb)*np.clip(n@L1*.75+.25,0,1); H=L1+EYE; H/=np.linalg.norm(H); s=np.clip(n@H,0,1)**power*wet
    return (v,f,n,np.clip(c*(ao*dif)[:,None]+(s*ao)[:,None],0,1))
def ridge(p,f,s,w): x=np.abs(noise(p,f,s)-.5); return np.exp(-(x/w)**2)
def mirror(m,dx): v,f,n,c=m; k=V(-1,1,1); return (v*k+V(-dx,0,0),f[:,::-1],n*k,c)
def move(m,at,ry=0): v,f,n,c=m; return (rot(v,0,ry)+V(*at),f,rot(n,0,ry),c)

def feet(hi):
    # a right foot: heel at z -12, big toe on the inside (-x)
    toes=[(-2.9,11.6,1.45,1.25),(-1.0,11.9,.98,.88),(.75,11.0,.9,.8),(2.3,9.9,.84,.74),(3.65,8.3,.78,.66)]
    ts=[]; nails=[]
    for i,(x,z,r,y) in enumerate(toes):
        base=(x*.86,1.75-i*.12,z-(4.9 if i==0 else 4.4)); mid=(x*.97,(1.75 if i==0 else 2.0)-i*.12,z-(2.6 if i==0 else 2.3)); tip=(x,y*.92,z-.6); ts+=[C(base,mid,r*.92,r*.86),C(mid,tip,r*.84,r*.98)]; nails.append((x,y*.92+r*.62,z+.05,r))
    body=[(C((.3,2.6,-9.2),(-.1,3.4,-3.0),2.55,2.5),1.6),(C((-1.6,3.6,-3.0),(-2.2,1.9,6.6),2.3,1.62),1.8),(C((1.0,2.6,-3.0),(1.9,1.4,5.4),1.9,1.25),1.8),(C((.2,1.6,-8),(2.2,1.1,3.5),1.7,1.0),1.4),(E((-2.6,1.7,6.9),(1.75,1.55,1.9)),1.0),(C((.3,5.0,-7.6),(.4,12,-12.5),2.7,2.6),2.2),(E((-2.5,7.2,-6.6),(1.25,1.4,1.4)),1.0),(E((3.0,6.3,-7.4),(1.1,1.4,1.3)),1.0),(C((.3,6.5,-10),(.4,11,-13),1.0,1.2),1.2)]
    tend=[(C((-1.0,5.3,-3.5),(toes[i][0]*.9,2.75-.25*i,toes[i][1]-4.8),.34,.24),.7) for i in range(5)]
    def fn(p):
        d=None
        for g,k in body+tend: q=g(p); d=q if d is None else smin(d,q,k)
        t=None
        for g in ts: q=g(p); t=q if t is None else smin(t,q,.18)
        d=smin(d,t,.55); d=np.maximum(d,-p[:,1]+.02)
        return d+.05*(noise(p,1.1,1)-.5)-.11*ridge(p*V(1,1,.55),.23,2,.035)*st(p[:,2],-7,-2)*st(p[:,1],1.6,3.2)
    pale,sick,blue,dirt=rgb('#b5a797'),rgb('#8f8a6c'),rgb('#54404f'),rgb('#2b2018')
    def paint(p,n):
        c=mix(np.tile(pale,(len(p),1)),sick,st(noise(p,.17,3),.35,.75)*.7); low=st(3.0-p[:,1],0,2.6); tip=st(p[:,2],6.5,11.5); c=mix(c,blue,np.clip(low*.45*st(noise(p,.25,4),.3,.7)+tip*.62,0,.8))
        c=mix(c,rgb('#5c6a86'),ridge(p*V(1,1,.55),.23,2,.03)*st(p[:,2],-7,-2)*st(p[:,1],1.6,3.2)*.55)
        for x,y,z,r in nails:
            q=np.maximum(np.abs(p[:,0]-x)/(r*.66),np.abs(p[:,2]-z)/(r*.78)); up=n[:,1]>.25; on=(q<1)&up; rim=(q<1.3)&up&~on; c[on]=rgb('#8d7f4e')*(.55+.6*noise(p[on],1.6,5))[:,None]; c[on&(p[:,2]>z+r*.45)]=rgb('#1d1510'); c[rim]=c[rim]*.45
        g=np.clip(st(1.1-p[:,1],0,1.0)*.8+st(noise(p,.42,6),.58,.75)*.55,0,.85); c=mix(c,dirt,g); return c*(.82+.36*noise(p,1.7,7))[:,None]
    m=solidify(fn,((-7,-.3,-16),(7,6.6,14)),.17 if hi else .22,9000 if hi else 2100,paint,wet=.10,power=18)
    a=move(m,(8.6,0,-12.5),.13); b=(lambda v,f,n,c:(v*V(-1,1,1),f[:,::-1],n*V(-1,1,1),c))(*m); b=move(b,(-7.6,0,-14),-.05)
    return dict(all=pack([a,b]))

def tub(hi):
    # node: x 5.81, y .46, z 1.72 (world metres); here world minus node, in cm. Rim .549 -> 8.9, floor -> -46
    x0,x1,z0,z1=-83.4,83.2,-57,.8; nx,nz=(170,60) if hi else (84,30); X,Z=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(z0,z1,nz),indexing='ij'); P=np.stack([X.ravel(),0*X.ravel(),Z.ravel()],-1)
    def height(P):
        y=.55*(noise(P,.09,1)-.5)+.25*(noise(P,.23,2)-.5)
        for cx,cz,a in ((-38,-24,.5),(22,-34,.38),(55,-20,.22)): r=np.hypot(P[:,0]-cx,P[:,2]-cz); y+=a*np.cos(r*.62)*np.exp(-r/15)
        return y+8.0
    e=.8; y=height(P); nn=np.stack([-(height(P+V(e,0,0))-height(P-V(e,0,0)))/(2*e),np.ones(len(P)),-(height(P+V(0,0,e))-height(P-V(0,0,e)))/(2*e)],-1); nn/=np.linalg.norm(nn,axis=1,keepdims=True)
    V0=P*V(1,0,1)+V(0,y.mean(),0)-V(-5,105,95); V0/=np.linalg.norm(V0,axis=1,keepdims=True); R=V0-2*(V0*nn).sum(1,keepdims=True)*nn
    q=P+R*(60/np.maximum(R[:,1:2],.15)); tile=st(q[:,2],-150,-60)*.0+(.004+.014*noise(q*V(1,1,.6),.05,3)); lamp=st(noise(q*V(1,0,1),.045,4),.66,.8)*.09+np.exp(-((q[:,0]+20)**2+(q[:,2]+95)**2)/260)*.38
    c=np.tile(rgb('#0c0a0b'),(len(P),1))+(tile[:,None]*V(.8,.72,.72)+lamp[:,None]*V(.75,.8,.85)); edge=np.minimum.reduce([P[:,0]-x0,x1-P[:,0],P[:,2]-z0,z1-P[:,2]]); c=mix(c,c*.3,st(3-edge,0,3)); 
    oil=ridge(P,.05,5,.05)*st(noise(P,.04,6),.45,.65); c=mix(c,rgb('#240a0b'),oil*.6)
    ix=np.arange(nx*nz).reshape(nx,nz); a,b,d,g=ix[:-1,:-1].ravel(),ix[1:,:-1].ravel(),ix[:-1,1:].ravel(),ix[1:,1:].ravel(); f=np.concatenate([np.stack([a,d,b],1),np.stack([b,d,g],1)]); P[:,1]=y; parts=[(P,f,nn,np.clip(c,0,1))]
    # hair on it: flat ribbons
    r=np.random.default_rng(4); hv=[];hf=[];hc=[];hn=[];o=0
    for k in range(170 if hi else 60):
        s=np.array([-34+r.normal(0,9),-26+r.normal(0,5)]); a=r.normal(.25,.5); L=r.uniform(16,46); n=14 if hi else 8; pts=[]
        for i in range(n): pts.append(s.copy()); a+=(noise(V(s[0],0,s[1])[None],.06,8)[0]-.5)*.9+r.normal(0,.05); s=s+np.array([np.cos(a),np.sin(a)])*L/n
        pts=np.array(pts); pts[:,0]=np.clip(pts[:,0],-76,76); pts[:,1]=np.clip(pts[:,1],-49,-6); t=np.gradient(pts,axis=0); t/=np.maximum(np.linalg.norm(t,axis=1,keepdims=True),1e-6); w=(.16 if hi else .3)*np.sin(np.linspace(.35,3.0,n)); Q=np.stack([pts[:,0],0*w,pts[:,1]],-1); Q[:,1]=height(Q)+.16+.1*r.random()
        sd=np.stack([-t[:,1],0*w,t[:,0]],-1)*w[:,None]; vv=np.stack([Q-sd,Q+sd],1).reshape(-1,3); sh=(.004+.05*(np.sin(np.linspace(0,9,n)+k)**8))[:,None]*V(1,.85,.75); hv.append(vv); hc.append(np.repeat(sh,2,0)); hn.append(np.tile(V(0,1,0),(2*n,1))); i=np.arange(n-1)*2+o; hf+=[np.stack([i,i+1,i+2],1),np.stack([i+1,i+3,i+2],1)]; o+=2*n
    hf=np.concatenate(hf); hv=np.concatenate(hv); g=np.cross(hv[hf[:,1]]-hv[hf[:,0]],hv[hf[:,2]]-hv[hf[:,0]])[:,1]<0; hf[g]=hf[g][:,::-1]; parts.append((hv,hf,np.concatenate(hn),np.concatenate(hc)))
    # over the rim, down the front, onto the floor
    runs=[(-71,30,1.0),(-62,52,1.5),(-58.5,17,.7),(-41,53,1.7),(-36,38,1.0),(-20,24,.8),(-9,53,1.35),(-3,12,.7),(3,43,1.0),(11,20,.8)]; r=np.random.default_rng(9)
    fr=8.0; fs=[]
    for x,L,w in runs:
        pts=[(x+r.normal(0,.7)*(i>0),7.6-(L)*i/4,fr) for i in range(5)]; fs+=[(C(pts[i],pts[i+1],w*(1.25-.17*i),w*(1.25-.17*(i+1))),1.0) for i in range(4)]; end=pts[-1]; fs.append((E((end[0],end[1],fr),(w*1.05,w*1.9,w*1.0)),.6)); fs.append((E((x,8.9,2.5),(w*2.6,.85,6.6)),2.2))
    fs.append((E((-52,8.6,-1),(24,.8,4.4)),2)); fs.append((E((-2,8.6,-1),(17,.8,4.4)),2))
    for x,L,w in runs:
        if L>50: fs.append((E((x+2,-45.9,14),(w*8.5,.75,w*5.2)),3)); fs.append((E((x-w*5,-45.9,17),(w*4,.6,w*3)),3))
    def fn(p):
        d=None
        for g,k in fs: q=g(p); d=q if d is None else smin(d,q,k)
        return d+.18*(noise(p,.3,1)-.5)
    def drip(p,n): return np.tile(rgb('#080707'),(len(p),1))+rgb('#1d090a')*(noise(p,.2,2)*.7)[:,None]
    for lo,hi_,k in (((-86,-28,-6),(16,11,12),.62),((-86,-47,5),(16,-27,34),.62)): 
        parts.append(solidify(fn,(lo,hi_),k if hi else .7,(9000 if hi else 2200),drip,wet=.62,power=26,amb=.5))
        v,f,n,c=parts[-1]; s=np.exp(-((n[:,0]+.55)/.16)**2)*(np.abs(n[:,1])<.5)*(n[:,2]>.2)*.26; parts[-1]=(v,f,n,np.clip(c+s[:,None]*V(.85,.9,1),0,1))
    return dict(all=pack(parts))

def cake(hi):
    k=1 if hi else .24; q=.16 if hi else .22; T=2*np.pi; parts=[]; y0=.8; cut=lambda p:(np.arctan2(p[:,2],p[:,0]))  # a wide slice is gone, towards the door
    A,B=1.02,1.72; ang=lambda p: np.maximum(np.sin(cut(p)-B)*-1,0)  
    def wedge(p): # <0 inside the missing slice
        r=np.hypot(p[:,0],p[:,2]); n1=V(np.sin(A),0,-np.cos(A)); n2=V(-np.sin(B),0,np.cos(B)); return np.maximum(p@n1,p@n2)
    rn=np.random.default_rng(3); ph=rn.random(40)*T; lens=2.2+4.6*rn.random(26)**1.4
    drips=[C((np.cos(a)*14.75,13.4,np.sin(a)*14.75),(np.cos(a)*14.95,13.4-l,np.sin(a)*14.95),1.0,.8) for a,l in zip(np.arange(26)/26*T+rn.normal(0,.04,26),lens)]
    icing=U([cyl((0,12.7,0),15.1,2.3,1.0)]+drips,.7); sponge=cyl((0,y0+.9,0),14.55,12.2,.5)
    def rose(a,R,y,r): # a piped star
        c=V(np.cos(a)*R,y,np.sin(a)*R)
        def f(p): d=p-c; t=np.arctan2(d[:,2],d[:,0]); rr=np.hypot(d[:,0],d[:,2]); h=np.clip(d[:,1]/(r*1.5),0,1); return np.maximum(rr*(1-.13*np.cos(8*t+h*5))-r*(1-h)**.75,-d[:,1]-.3)*.75
        return f
    at=np.arange(12)/12*T+.13; miss=lambda a:not(A-.13<a<B+.13); at=[a for a in at if miss(a)]
    roses=U([rose(a,12.6,14.8,1.75) for a in at],.15); foot=U([rose(a,15.4,y0+.7,1.35) for a in np.arange(38)/38*T if A-.1>a or a>B+.1],.1)
    cherry=[E((np.cos(a)*12.6,17.6,np.sin(a)*12.6),(1.35,1.25,1.35)) for a in at]
    world=lambda p: np.minimum.reduce([np.maximum(icing(p),-wedge(p)),np.maximum(sponge(p),-wedge(p)),p[:,1]-.7*(np.hypot(p[:,0],p[:,2])<19)-(-0)])
    crumb=lambda p:.5*(noise(p,.9,1)-.5)+.3*(noise(p,2.1,2)-.5)
    def psponge(p,n):
        c=rgb('#3a1c10')*(.6+.8*noise(p,1.6,3))[:,None]; ins=np.abs(wedge(p))<.75; l=np.zeros(len(p),bool)
        return c
    cream=rgb('#e6d3c6'); age=lambda p,c: mix(mix(c,rgb('#b39a72'),st(noise(p,.16,5),.45,.8)*.55),rgb('#5f6b52'),st(noise(p,.2,9),.68,.8)*.6*st(noise(p,1.3,8),.3,.6))
    pc=lambda p,n: age(p,np.tile(cream,(len(p),1)))
    S=lambda fn,box,t,paint,**w: parts.append(solidify(fn,box,w.pop('h',q),int(t*k),paint,world,**w))
    box=((-17,0,-17),(17,17,17))
    S(lambda p:np.maximum(sponge(p)+crumb(p)*.55,-wedge(p)),box,9000,psponge,amb=.4)
    S(lambda p:np.maximum(icing(p)+.12*(noise(p,.35,6)-.5),-wedge(p)),box,9000,pc,wet=.16,power=40)
    S(roses,((-15.5,14.2,-15.5),(15.5,18,15.5)),7000,pc,wet=.08); S(foot,((-17.5,1,-17.5),(17.5,4.4,17.5)),7000,pc,wet=.08)
    for g,a in zip(cherry,at):
        c=V(np.cos(a)*12.6,17.6,np.sin(a)*12.6); S(g,(c-1.7,c+1.7),260,lambda p,n:np.tile(rgb('#8e0c16'),(len(p),1)),wet=.9,power=60,h=.2); S(U([C(c+V(0,1,0),c+V(.4,3.2,.5),.12,.1)],.1),(c+V(-.6,.6,-.6),c+V(1.1,3.6,1.1)),60,lambda p,n:np.tile(rgb('#33401c'),(len(p),1)),h=.1)
    for y,h,cc in ((4.6,.95,'#c9b38c'),(4.05,.6,'#5d0a10'),(8.9,.95,'#c9b38c'),(8.35,.6,'#5d0a10')): S(lambda p,y=y,h=h:np.maximum(cyl((0,y,0),14.62,h,.25)(p)+.22*(noise(p,.5,2)-.5),-wedge(p)-.14),((-16,y-1,-16),(16,y+2,16)),1500,lambda p,n,cc=cc:rgb(cc)*(.8+.4*noise(p,1.2,4))[:,None],amb=.5,wet=.2)
    # plate: gilt edge
    pl=lambda p:(lambda r:np.maximum(np.abs(p[:,1]-.45-np.clip(r-12,0,9)**2*.018)-.28,r-18.8))(np.hypot(p[:,0],p[:,2]))
    S(pl,((-19.5,-.4,-19.5),(19.5,2.4,19.5)),3500,lambda p,n:np.tile(rgb('#d3ccbd'),(len(p),1)),wet=.3,power=50,h=.17 if hi else .24)
    S(lambda p:np.hypot(np.hypot(p[:,0],p[:,2])-18.6,p[:,1]-1.35)-.3,((-19.4,.8,-19.4),(19.4,1.9,19.4)),1600,lambda p,n:np.tile(rgb('#8f6d2c'),(len(p),1)),wet=.5,h=.15 if hi else .2)
    r=np.random.default_rng(6); cr=[E((x,1.15,z),(s,s*.7,s)) for x,z,s in [(rn.uniform(5,12)*np.cos(t),rn.uniform(9,16)*np.sin(t),rn.uniform(.2,.55)) for t in rn.uniform(.9,1.9,22)]]; S(U(cr,.1),((-9,.3,5),(12,2.2,18)),900,lambda p,n:rgb('#3a1c10')*(.6+.8*noise(p,1.6,3))[:,None],h=.14)
    hues=['#5f86ad','#b8923a','#b06f8e','#5f9566','#7d5a98']
    for i in range(5):   # twisted, half burnt down, with wax that ran
        a=i/5*T; x,z=np.cos(a)*8.5,np.sin(a)*8.5; h=24; w=C((x,14,z),(x,h,z),.62,.6); runs=[C((x+np.cos(b)*.62,h-.2,z+np.sin(b)*.62),(x+np.cos(b)*.68,h-l,z+np.sin(b)*.68),.24,.2) for b,l in zip(rn.random(5)*T,rn.uniform(1.5,7,5))]; pool=E((x,15.1,z),(1.5,.32,1.4)); hue=rgb(hues[i])
        S(lambda p,w=w,runs=runs,pool=pool,x=x,z=z:np.maximum(U([w]+runs+[pool],.22)(p),-(np.linalg.norm((p-V(x,h+.75,z)),axis=1)-.6)),((x-2,14.3,z-2),(x+2,25,z+2)),1000,lambda p,n,x=x,z=z,hue=hue:mix(np.tile(hue,(len(p),1)),rgb('#d9cdb6'),.25+.5*st(noise(p,1.1,2),.4,.7))*(.75+.6*st(p[:,1],20,24.3))[:,None],wet=.25,h=.13 if hi else .2)
        S(C((x,24,z),(x+.1,25.1,z),.09,.07),((x-.4,23.6,z-.4),(x+.6,25.4,z+.4)),40,lambda p,n:np.tile(rgb('#0c0806'),(len(p),1)),h=.09)
    return dict(all=pack(parts))
def flame(hi):
    n,m=(12,14) if hi else (7,8); v=[];c=[]
    for j in range(m+1):
        t=j/m; r=.62*np.sin(np.pi*min(1,t**.62))**.9*(1-t*.35)+.01; col=mix(rgb('#2b3f9a')[None],V(1,.42,.08)[None],[st(t,.03,.2)])[0]; col=col*(1-st(t,.18,.4))+V(1,.80,.36)*st(t,.18,.4); col=col*(1-st(t,.72,1))+V(1,.36,.05)*st(t,.72,1)
        for i in range(n): a=i/n*2*np.pi; v.append((np.cos(a)*r+.14*t*t,t*3.6,np.sin(a)*r)); c.append(col)
    f=[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n) for j in range(m) for i in range(n)]+[(j*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n) for j in range(m) for i in range(n)]; v=np.array(v); return dict(all=pack([(v,np.array(f),v*0+V(0,1,0),np.array(c))]))

def door(hi):
    # A painted relief at 1 px = .62/512 m; light, dirt and chipped paint go into the picture, the frame and panels are real too.
    W,H=640,1960; yy,xx=np.mgrid[0:H,0:W]; X=xx/W*62; Y=190-yy/H*190; r=np.random.default_rng(8)
    def N(fx,fy,s): g=np.random.default_rng(s).random((64,64)); return map_coordinates(g,[Y*fy%64,X*fx%64],order=1,mode='grid-wrap')
    box=lambda x0,y0,x1,y1: np.minimum(np.minimum(X-x0,x1-X),np.minimum(Y-y0,y1-Y))
    h=np.zeros((H,W)); leaf=box(5.2,.6,56.8,184.8); h=np.where(leaf>0,1.2,3.4); h-=np.exp(-(leaf/.35)**2)*3.2; h+=.5*np.exp(-((box(0,0,62,190)-1.2)/.6)**2)*(leaf<0)+.5*np.exp(-((leaf+1.2)/.45)**2)
    for x0,y0,x1,y1 in ((11,104,28.6,176),(33.4,104,51,176),(11,14,28.6,82),(33.4,14,51,82)):
        b=box(x0,y0,x1,y1); h+=np.where(b>0,-1.5*st(b,0,1.0)+1.15*st(b,2.6,5.0),0)+.55*np.exp(-((b+.2)/.5)**2)
    grain=N(1.7,.045,1)*.5+N(4.3,.12,2)*.3+N(9,.3,3)*.2; paint=np.ones((H,W)); flow=N(.16,.05,4)*.5+N(.5,.16,5)*.3+N(1.6,.6,6)*.2
    worn=flow+.16*np.exp(-(np.abs(leaf)/2.5)**2)+.2*np.exp(-(((X-51.5)/6)**2+((Y-96)/13)**2))+.17*st(30-Y,0,30); chip=st(worn,.655,.672); crack=np.exp(-((N(.9,.11,7)-.5)/.018)**2)*st(flow,.42,.6)*.8
    for k in range(5): # fingernails
        for j in range(4): cx=26+k*1.6-j*2.1+r.normal(0,.3); top=118-k*7-j*1.2; chip=np.maximum(chip,(np.abs(X-cx-(top-Y)*.06-.10*np.sin(Y*.3+k))<.17+.1*N(2,2,9))*((Y<top)&(Y>top-13-3*r.random()))*1.)
    h2=h-.16*chip-.14*crack+.10*(grain-.5)+.12*(N(.8,.35,10)-.5); g=gaussian_filter(h2,.8); s=62/W; dx=np.gradient(g,axis=1)/s; dy=-np.gradient(g,axis=0)/s; n=np.stack([-dx,-dy,np.ones_like(dx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    red=rgb('#7d1113'); c=red*(.62+.7*N(.35,.09,11)[...,None])*(.8+.4*grain[...,None]); under=rgb('#4d1c12')*(.6+.8*grain[...,None]); wood=rgb('#6d5136')*(.35+1.1*grain[...,None]); c=c*(1-crack[...,None]*.75); c=c*(1-chip[...,None])+np.where(worn[...,None]>.70,wood,under)*chip[...,None]
    grime=np.clip(.75*st(26-Y,0,26)+.5*np.exp(-(np.abs(leaf)/1.6)**2)+.8*np.exp(-(((X-51.5)/4.5)**2+((Y-95)/9)**2))*N(.5,.4,12),0,.88)[...,None]; c=c*(1-grime)+rgb('#1a0f0b')*grime
    wide=gaussian_filter(h,14); occ=np.clip(1-.42*np.clip(wide-h,0,3)-.25*np.clip(gaussian_filter(h,4)-h,0,3),.18,1); lit=np.clip(n@(V(-.42,.62,.66)),0,1); hv=V(-.3,.5,.95); hv/=np.linalg.norm(hv); sp=np.clip(n@hv,0,1)**34*.10*(1-chip)
    c=c*(occ*(.28+1.0*lit))[...,None]+(sp*occ)[...,None]; under_door=st(1.4-Y,0,1); c=c*(1-under_door[...,None])
    # knob plate with a keyhole
    px=np.maximum(np.abs(X-52.3)/1.9,np.abs(Y-93)/6.2); m=(px<1); brass=rgb('#7a5a24')*(.5+.9*N(.9,.9,13)[...,None])*(1-.5*st(px,.8,1))[...,None]; c=np.where(m[...,None],brass,c); key=(np.hypot(X-52.3,Y-90)<.55)|((np.abs(X-52.3)<.26)&(Y<90)&(Y>88)); c=np.where(key[...,None],0.,c); c*=1-.55*(np.exp(-(np.clip(px-1,0,9)/.25)**2)*(~m))[...,None]
    im=Image.fromarray((np.clip(c,0,1)**(1/2.2)*255).astype('uint8')); im.resize((512,1568) if hi else (256,784),Image.LANCZOS).save(OUT+f"/door_{'tv' if hi else 'phone'}.jpg",quality=84)
    knob=solidify(U([E((0,0,4.4),(2.35,2.35,1.75)),C((0,0,0),(0,0,4),.95,.85),E((0,0,.5),(1.75,1.75,.6))],.35),((-3,-3,0),(3,3,7)),.16,1100 if hi else 340,lambda p,n:rgb('#8a6526')*(.55+.8*noise(p,.8,3))[:,None],wet=.75,power=40)
    return dict(all=pack([knob]))
if __name__=='__main__':
    for w in sys.argv[1:]:
        d={l:globals()[w](h) for l,h in (('tv',True),('phone',False))}; json.dump(d,open(OUT+f'/odd_{w}.json','w')); print(w,{k:d[k]['all']['t'] for k in d})
