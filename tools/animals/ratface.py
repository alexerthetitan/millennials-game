# M-129: the brown rat once more, for the moment it is in somebody's face: the body of rat.json with a new head on the same bones: nostrils, an open mouth, teeth, fine whiskers.
# The game draws it without lights, so depth and wet shine are painted in, as seen from straight before it. OUT=somewhere python3 ratface.py shared/real/tv/rat.json shared/real/phone/rat.json
# writes ratface-tv.json and ratface-phone.json. Needs what rat.py needs, but not bpy.
import sys, json, base64
import numpy as np
import rat as R
from rat import V, rgb, mix, noise, step, names, smin as _smin
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
import fast_simplification, os
OUT=os.environ.get('OUT','.'); HEAD=names.index('head'); rng=np.random.default_rng(12)
NECK=6.9  # the new head from here on
def smin(a,b,k): q=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-q)+a*q-k*q*(1-q)
def smax(a,b,k): return -smin(-a,-b,k)
h=.034; xs=np.arange(-.1,2.7,h); ys=np.arange(-.7,6.6,h); zs=np.arange(6.2,12.1,h)
X,Y,Z=np.meshgrid(xs,ys,zs,indexing='ij'); AX=np.abs(X)
def ell(c,r,rot=0,x=None):
    a,y,z=(AX if x is None else x)-c[0],Y-c[1],Z-c[2]
    if rot: y,z=y*np.cos(rot)-z*np.sin(rot),y*np.sin(rot)+z*np.cos(rot)
    k0=np.sqrt((a/r[0])**2+(y/r[1])**2+(z/r[2])**2); k1=np.sqrt((a/r[0]**2)**2+(y/r[1]**2)**2+(z/r[2]**2)**2)
    return np.where(k0<1e-3,-min(r),k0*(k0-1)/np.maximum(k1,1e-6))
def cap(a,b,ra,rb):
    a,b=V(*a),V(*b); d=b-a; t=np.clip(((AX-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/d.dot(d),0,1)
    return np.sqrt((AX-a[0]-t*d[0])**2+(Y-a[1]-t*d[1])**2+(Z-a[2]-t*d[2])**2)-(ra+(rb-ra)*t)
# The skull and the snout: rat.py's own loft, drawn to a wedge from the eyes on, so that both meet at the neck.
EYES=V(.93,4.2,9.1); BALL=.25
lo=R.L(np.clip(zs,-9.1,11.1)); thin=np.interp(zs,[7.6,8.8,10.2,11.1],[1,.93,.74,.62]); cy,rx,ry=lo[:,0]+(1-thin)*.12,lo[:,1]*thin,lo[:,2]*thin
y=Y-cy; k0=np.sqrt((AX/rx)**2+(y/ry)**2); F=(k0-1)*np.minimum(rx,ry); over=np.maximum(zs-11.1,0); F=np.where(over>0,np.sqrt(np.maximum(F,0)**2+over**2)+.02,F)
F=smin(F,ell((.95,3.3,7.8),(.7,.8,1.0)),.35)
F=smin(F,ell((.98,4.36,8.55),(.56,.56,.62)),.2)                            # the lids' bulge, behind the eye
F=smin(F,ell(EYES-V(.03,.02,.17),(BALL+.05,)*3),.1)                        # the lids round it
F=smax(F,-ell(EYES,(BALL+.012,)*3),.03)                                    # the eye's socket
for a,b,ra,rb,k in (((.5,4.04,9.46),(.9,4.38,9.28),.055,.07,.07),((.9,4.38,9.28),(1.2,4.42,8.95),.07,.05,.07)): F=smin(F,cap(a,b,ra,rb),k) # a heavy frown over its top, down towards the nose
F=smin(F,cap((.7,3.93,9.24),(1.12,3.95,9.06),.03,.03),.06)                 # and the lower lid drawn up
for i in range(4): z0=9.75+.24*i; F=smax(F,-cap((.1,3.62-.17*i,z0+.12),(.42,3.3-.15*i,z0),.012,.02),.05) # the snout wrinkled in a snarl
F=smin(F,ell((.27,2.86,10.35),(.3,.3,.62)),.12)                            # whisker pads: two cushions, close together
F=smax(F,-cap((0,2.5,11.05),(0,2.1,10.6),.05,.1),.06)                      # the split lip
# The nose: small, at the very tip, two wings, and in each a slit that begins in front and curls out and down.
nose=smin(ell((0,3.0,11.16),(.115,.105,.15)),ell((.085,2.98,11.12),(.075,.08,.13)),.035); F=smin(F,nose,.05)
hole=smin(cap((.052,2.985,11.29),(.125,3.02,11.23),.026,.022),cap((.125,3.02,11.23),(.18,2.95,11.1),.024,.012),.012); F=smax(F,-hole,.012)
cleft=cap((0,2.98,11.33),(0,2.5,11.04),.02,.034); F=smax(F,-cleft,.02)
# The lower jaw is torn wide open; the mouth is hollowed out between both, back to the throat, its corners drawn back.
jaw=smin(cap((.85,2.35,7.2),(.34,.55,9.35),.55,.2),cap((0,1.75,7.9),(0,.52,9.42),.48,.25),.3); F=smin(F,jaw,.3)
F=smin(F,ell((0,2.25,7.55),(1.0,1.0,1.3)),.25)                             # the hinge under the ears: the throat's back wall
F=smin(F,cap((.74,2.72,8.6),(.74,1.6,8.35),.17,.17),.22)                   # the cheeks' skin, from the corners of the lip down to the jaw
hollow=smin(ell((0,1.72,9.6),(.64,.86,1.2),-.55),ell((0,1.95,8.75),(.66,.58,.85),-.45),.2); hollow=smin(hollow,cap((0,2.42,10.56),(0,2.32,8.4),.3,.64),.12); F=smax(F,-hollow,.07)
tongue=ell((0,1.12,8.95),(.27,.13,.75),-.72); groove=cap((0,1.45,8.6),(0,.86,9.5),.03,.03); tongue=smax(tongue,-groove,.05); F=smin(F,tongue,.03)
def look(A): return lambda p: map_coordinates(A,[(np.abs(p[:,0])-xs[0])/h,(p[:,1]-ys[0])/h,(p[:,2]-zs[0])/h],order=1,mode='nearest')
field,at_nose,at_hole,at_mouth,at_tongue,at_cleft=look(F),look(nose),look(hole),look(hollow),look(tongue),look(cleft)
def normals(p,e=.045): g=np.stack([field(p+e*np.eye(3)[i])-field(p-e*np.eye(3)[i]) for i in range(3)],-1); return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
ix=np.arange(-int(2.65/h),int(2.65/h)+1)*h; G=np.stack(np.meshgrid(ix,ys,zs,indexing='ij'),-1).reshape(-1,3); S=field(G).reshape(len(ix),len(ys),len(zs)); S[:,:,0]=9
v0,f0,_,_=marching_cubes(S,0,spacing=(h,h,h)); v0=v0+V(ix[0],ys[0],zs[0])
def fix(v,f): n=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); return f[:,::-1] if (n*normals(v[f].mean(1))).sum(1).mean()<0 else f
EYE=V(0,.18,.98); EYE=EYE/np.linalg.norm(EYE); SUN=V(.25,.85,.55); SUN=SUN/np.linalg.norm(SUN); HALF=SUN+EYE; HALF=HALF/np.linalg.norm(HALF); LOW=V(-.35,.3,1); LOW=LOW/np.linalg.norm(LOW)
def lit(n): return .34+.62*np.clip(n@SUN*.6+.4,0,1)**1.2+.16*np.clip(n@EYE,0,1)
def wet(n,sharp=60,much=.75): return much*np.clip(n@HALF,0,1)**sharp+much*.35*np.clip(n@LOW,0,1)**(sharp*1.6)
def hollows(p,n):
    ao=np.ones(len(p))
    for d,w in ((.08,.35),(.2,.4),(.45,.35),(.9,.25)): ao*=1-w*(1-np.clip(field(p+n*d)/d,0,1))
    return ao
def parts_of(p): # nose, inside of a nostril, mouth, tongue: 0 to 1 each
    n=step(-at_nose(p),-.03,-.004); hole=np.maximum(step(-at_hole(p),-.02,.002)*(p[:,2]>10.95),.75*step(-at_cleft(p),-.02,.004)); m=step(-at_mouth(p),-.075,-.01); t=step(-at_tongue(p),-.05,-.01)*m; return n,hole,m,t
def lid(p): return np.linalg.norm(np.abs(p)*V(1,0,0)+p*V(0,1,1)-EYES,axis=1)
def coat(p,n):
    c=R.coat(p,n); grey=mix(np.tile(rgb('#5a493c'),(len(p),1)),rgb('#85705f'),step(-p[:,1],-3.0,-2.1)); c=mix(c,grey*(.75+.5*noise(p,2.4,31))[:,None],np.maximum(step(p[:,2],8.8,10.2)*.75,step(p[:,2],10.2,10.8)*.97))
    c=c*(.5+.32*step(noise(p,3.1,77),.35,.65))[:,None]; c=c*(1-.45*step(-np.abs(p[:,0]),-.95,-.3)*step(p[:,1],3.5,4.2))[:,None] # wet and dirty, darker between the eyes
    c=mix(c,rgb('#080403'),step(-lid(p),-(BALL+.11),-(BALL+.02))*.9)
    return c
def skin(p,n):
    a,hole,m,t=parts_of(p); ao=hollows(p,n); light=lit(n); c=coat(p,n)*(light*(.35+.65*ao)*.92)[:,None]
    bumps=.86+.28*noise(p,9,8); pink=rgb('#6e3f3a')*bumps[:,None]*(light*(.25+.75*ao))[:,None]+wet(n,44,.42)[:,None]*ao[:,None]; c=mix(c,pink,a)
    lip=step(-at_mouth(p),-.13,-.05); c=mix(c,rgb('#7a3f3c')*(light*ao)[:,None],lip*.8*(1-a))
    deep=step(p[:,2],8.3,10.2); gum=rgb('#7e2a2e')*((.10+1.0*deep)*(.35+.65*ao)*(.55+.45*light))[:,None]+(wet(n,24,.35)*deep)[:,None]; c=mix(c,gum,m)
    tong=rgb('#a04a4c')*((.2+.95*deep)*(.45+.55*ao)*(.6+.4*light)*(.85+.3*noise(p,12,4)))[:,None]+(wet(n,20,.4)*deep)[:,None]; c=mix(c,tong,t)
    return mix(c,rgb('#120707'),hole*.96)
def surf(p,fc,c):
    p=np.asarray(p,float); fc=np.asarray(fc); n=np.zeros_like(p); fn=np.cross(p[fc[:,1]]-p[fc[:,0]],p[fc[:,2]]-p[fc[:,0]])
    for i in range(3): np.add.at(n,fc[:,i],fn)
    n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); return p,fc,n,c(p,n)
def head_only(part): p,fc,n,c=part; k=np.zeros((len(p),3),int)+[HEAD,0,0]; w=np.zeros((len(p),3))+[1.,0,0]; return p,fc,n,c,k,w
def spline(P,n):
    from scipy.interpolate import CubicSpline
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; return CubicSpline(d/d[-1],P)(np.linspace(0,1,n))
def tube(pts,wide,thick,sides,colour,across=V(1,0,0)):
    p=[];fc=[];s=[]
    for i,q in enumerate(pts):
        d=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]; d/=np.linalg.norm(d); x=across-d*across.dot(d); x/=np.linalg.norm(x); y=np.cross(d,x)
        for j in range(sides): a=j/sides*2*np.pi; p.append(q+x*np.cos(a)*wide[i]+y*np.sin(a)*thick[i]); s.append(i/(len(pts)-1))
    for i in range(len(pts)-1):
        for j in range(sides): a=i*sides+j;b=i*sides+(j+1)%sides; fc+=[[a,b,a+sides],[b,b+sides,a+sides]]
    e=len(p); p.append(pts[-1]); s.append(1); fc+=[[(len(pts)-1)*sides+j,(len(pts)-1)*sides+(j+1)%sides,e] for j in range(sides)]
    p=np.array(p); fc=np.array(fc); c0=np.repeat(pts,sides,0); c0=np.vstack([c0,pts[-1]]); m=p[fc].mean(1)-c0[fc].mean(1); nn=np.cross(p[fc[:,1]]-p[fc[:,0]],p[fc[:,2]]-p[fc[:,0]])
    if (m*nn).sum()<0: fc=fc[:,::-1]
    return head_only(surf(p,fc,lambda p,n: colour(np.array(s),n)))
def tooth(P,w,t,root,tip,rings,sides):
    u=np.linspace(0,1,rings); pts=spline(P,rings); wide=w*np.interp(u,[0,.7,.93,1],[1,.92,.66,.3]); thick=t*np.interp(u,[0,.6,1],[1,.85,.14])
    def colour(s,n): c=mix(np.tile(rgb(root),(len(s),1)),rgb(tip),step(s,.15,1)); gum=mix(np.tile(rgb('#7d2f30'),(len(s),1)),rgb(root),step(s,.03,.13)); c=np.where((s<.13)[:,None],gum,c); return c*(lit(n)*(.55+.5*step(s,0,.35)))[:,None]*(.72+.5*noise(np.c_[n[:,0]*3,s*14,n[:,2]*3],1.0,5))[:,None]+wet(n,60,.3)[:,None]
    return tube(pts,wide,thick,sides,colour)
def eye(s,nu,nv):
    # Its rings run round the catchlight, so that this is round.
    c0=EYES*V(s,1,1); spark=V(-s*.12,.12,1); spark/=np.linalg.norm(spark); e1=np.cross(spark,V(0,1,0)); e1/=np.linalg.norm(e1); e2=np.cross(spark,e1); p=[];fc=[]
    turn=np.r_[0,.1,.17,.21,.27,np.linspace(.4,np.pi,nv-4)]
    for a in turn:
        for j in range(nu): b=j/nu*2*np.pi; p.append(c0+(spark*np.cos(a)+(e1*np.cos(b)+e2*np.sin(b))*np.sin(a))*BALL)
    for i in range(nv):
        for j in range(nu): a=i*nu+j;b=i*nu+(j+1)%nu; fc+=[[a,b,a+nu],[b,b+nu,a+nu]]
    p=np.array(p); n=(p-c0)/BALL; rim=V(s*.35,-.75,.55); rim/=np.linalg.norm(rim); second=V(s*.45,-.3,.85); second/=np.linalg.norm(second)
    c=np.tile(rgb('#060303'),(len(p),1))+(.95*(n@spark>np.cos(.14)))[:,None]+rgb('#4a2c22')*(np.clip(n@rim,0,1)**14)[:,None]*.12+(.012*np.clip(n[:,1],0,1)**3)[:,None]
    fc=np.array(fc); nn=np.cross(p[fc[:,1]]-p[fc[:,0]],p[fc[:,2]]-p[fc[:,0]])
    if (nn*(p[fc].mean(1)-c0)).sum()<0: fc=fc[:,::-1]
    return head_only((p,fc,n,c))
def whiskers(rows,each,rings):
    out=[]
    for s in (-1,1):
        for i in range(rows):
            for j in range(each):
                a=V(s*(.45+.07*j),2.62+.13*i,10.72-.2*j); n=normals(a[None])[0]; a=a-n*float(field(a[None])[0])
                d=V(s*1.0,.16*(i-(rows-1)/2)+rng.normal(0,.05),.30-.26*j); d/=np.linalg.norm(d); l=(2.0+.55*j)*(.85+.3*rng.random()); sag=V(0,-.16-.1*rng.random(),-.22)
                P=[a-d*.06+d*l*t+sag*l*t**2.2 for t in np.linspace(0,1,rings)]; r=.0095*(1-np.linspace(0,1,rings))**.8+.0016
                out.append(tube(np.array(P),r,r,3,lambda q,n: mix(np.tile(rgb('#2f2620'),(len(q),1)),rgb('#a89c90'),step(q,0,.22))*(.65+.45*np.clip(n[:,1],0,1))[:,None],across=V(0,1,0)))
    return out
def hair(v,f,count,wide,long):
    a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]]; ar=np.linalg.norm(np.cross(b-a,c-a),axis=1); ce=(a+b+c)/3; no,ho,mo,to=parts_of(ce); bald=np.maximum.reduce([step(-at_nose(ce),-.03,-.01),ho,step(-at_mouth(ce),-.24,-.13)]); lids=lid(ce)
    ar=ar*(1-bald)*(lids>BALL+.09)*(ce[:,2]>NECK-.25)*(1+1.6*step(ce[:,2],8.6,10.4))
    pick=rng.choice(len(f),count,p=ar/ar.sum()); r=np.sqrt(rng.random(count)); s=rng.random(count); p=a[pick]*(1-r)[:,None]+b[pick]*(r*(1-s))[:,None]+c[pick]*(r*s)[:,None]
    n=normals(p); flow=np.tile(V(0,-.1,-1),(count,1)); flow[:,0]+=np.sign(p[:,0])*.35*step(p[:,2],9,10.6); flow[:,1]+=np.where(p[:,1]<2.7,-.5,.12); flow+=(noise(p,1.7,11)[:,None]-.5)*V(.9,.7,0)+rng.normal(0,.17,(count,3)); flow-=(flow*n).sum(1,keepdims=True)*n; flow/=np.linalg.norm(flow,axis=1,keepdims=True); side=np.cross(n,flow)
    ln=long*np.interp(p[:,2],[6.6,8,9.4,10.4,11.1],[.8,.42,.26,.17,.08])*np.interp(lid(p),[BALL+.09,BALL+.7],[.25,1])*(.6+.8*rng.random(count)); lift=.1+.2*rng.random(count)*np.interp(lid(p),[BALL+.09,BALL+.7],[.2,1]); w=wide*(.6+.8*rng.random(count))*np.clip(ln/long*2.2,.45,1)
    tip=p+flow*(ln*np.cos(lift))[:,None]+n*(ln*np.sin(lift))[:,None]; q=p-n*.015; vv=np.stack([q-side*w[:,None],q+side*w[:,None],tip],1).reshape(-1,3)
    base=coat(p,n)*(lit(n)*(.35+.65*hollows(p,n)))[:,None]; tone=(.5+1.9*rng.random(count)**2.6)[:,None]; cc=np.stack([base*.55,base*.55,base*tone*1.15],1).reshape(-1,3); nn=np.repeat(n,3,0); k,wt=R.weights(p); return vv,np.arange(count*3).reshape(-1,3)[:,[0,2,1]],nn,cc,np.repeat(k,3,0),np.repeat(wt,3,0)
def body(file,screen):
    """What stays of the running rat: all but its head's skin, hair, eyes, nose, whiskers and teeth."""
    d=json.load(open(file)); m=d[screen]; g=lambda k,t: np.frombuffer(base64.b64decode(m[k]),t); n=m['n']
    p=g('pos','<i2').reshape(-1,3)/1000.; f=g('idx','<u2').reshape(-1,3).astype(int); nor=g('nor','i1').reshape(-1,3)/127.; c=(g('col','u1').reshape(-1,3)/255.)**2.2; k=g('bone','u1').reshape(-1,3).astype(int); w=g('w','u1').reshape(-1,3)/255.
    hairs,ear,ball,tail,rest=(6800*3,198,108,368,170) if screen=='tv' else (1300*3,60,30,85,84); skin=n-hairs-2*ear-2*ball-tail-rest; o=skin+hairs
    kind=np.zeros(n,int); kind[:o]=1; kind[o:o+ear]=2; kind[o+ear+ball:o+2*ear+ball]=2; kind[o+2*ear+2*ball:o+2*ear+2*ball+tail]=2
    for s,a in ((-1,o),(1,o+ear+ball)): # which side comes first is read off it; ears laid back
        q=p[a:a+ear]; s=np.sign(q[:,0].mean()); at=V(s*1.12,5.1,6.7); t=-.5; c1,s1=np.cos(t),np.sin(t)
        for v in (p,nor):
            e=v[a:a+ear]-(at if v is p else 0); e=np.stack([e[:,0],e[:,1]*c1-e[:,2]*s1,e[:,1]*s1+e[:,2]*c1],1); v[a:a+ear]=e+(at if v is p else 0)
    ce=p[f].mean(1); root=p[f[:,0]]; t=kind[f[:,0]]; keep=(t==2)|((t==1)&(np.where(f[:,0]<skin,ce[:,2],root[:,2])<NECK)); f=f[keep]; used=np.unique(f); to=np.zeros(n,int); to[used]=np.arange(len(used)); return d['bones'],(p[used],to[f],nor[used],c[used],k[used],w[used])
def make(file,screen,tris,hairs,wide,long,fine):
    bones,old=body(file,screen); keep=v0[f0].mean(1)[:,2]>NECK-.3; f=f0[keep]; used=np.unique(f); to=np.zeros(len(v0),int); to[used]=np.arange(len(used)); v,f=v0[used],to[f]
    # The nose keeps every triangle: thinned, its nostrils are ragged. (Both pieces overlap a little.)
    mid=v[f].mean(1); tip=lambda far: (mid[:,2]>10.93-far)&(mid[:,1]>2.45-far)&(np.abs(mid[:,0])<.32+far); parts=[old]
    for part,want in ((f[~tip(-.04)],tris),(f[tip(0)],None)):
        used=np.unique(part); to=np.zeros(len(v),int); to[used]=np.arange(len(used)); v1,f1=v[used],to[part]
        if want and want<len(f1): v1,f1=fast_simplification.simplify(v1.astype(np.float32),f1.astype(np.int32),target_reduction=1-want/len(f1)); v1=v1.astype(float); f1=f1.astype(int)
        f1=fix(v1,f1); n=normals(v1); print('skin',len(f1)); parts.append((v1,f1,n,skin(v1,n),*R.weights(v1)))
    parts.append(hair(v,fix(v,f),hairs,wide,long)); rings,sides=(14,12) if fine else (9,8)
    for s in (-1,1):
        parts+=[eye(s,*((40,28) if fine else (28,20)))]
        parts.append(tooth([(s*.088,2.78,10.54),(s*.088,2.56,10.76),(s*.082,2.33,10.84),(s*.07,2.1,10.79)],.08,.08,'#5a2c08','#8f6a30',rings,sides))
        parts.append(tooth([(s*.075,.66,9.35),(s*.074,.92,9.62),(s*.066,1.2,9.72),(s*.05,1.46,9.68)],.064,.064,'#653a10','#967640',rings,sides))
    parts+=whiskers(*((5,4,10) if fine else (4,3,7)))
    o=0; out=[[] for _ in range(6)]
    for p,fc,nn,c,k,w in parts:
        for l,x in zip(out,(p,np.asarray(fc)+o,nn,c,k,w)): l.append(x)
        o+=len(p)
    p,fc,nn,c,k,w=[np.concatenate(l) for l in out]; print(screen,'verts',len(p),'tris',len(fc)); assert len(p)<65536
    path=f'{OUT}/ratface-{screen}.json'; json.dump({'bones':bones,screen:R.pack(p,fc,nn,c,k,w)},open(path,'w')); print(path,os.path.getsize(path)//1024,'KB')
if __name__=='__main__':
    make(sys.argv[1],'tv',11000,8000,.026,.95,True); make(sys.argv[2],'phone',4500,2300,.04,.95,False)
