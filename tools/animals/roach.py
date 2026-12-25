# American cockroach, 3.5 cm, head to +z, on y 0. Parts from sheets and tubes, colours (veins, shine) in the vertices.
import numpy as np, json, base64
import os; OUT=os.environ.get('OUT','.')  # where the models go
V=lambda *a: np.array(a,float); rgb=lambda c:(np.array([int(c[i:i+2],16) for i in (1,3,5)])/255)**2.2
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); rng=np.random.default_rng(3)
B=[('body',(0,.4,0),(0,.4,1))]
LEG=[ # hip, knee, ankle, toe (right side): front, middle, hind
 ((.22,.3,.78),(.72,.5,1.12),(1.02,.12,1.62),(1.12,.02,1.95)),
 ((.26,.3,.30),(.95,.58,.28),(1.45,.12,-.12),(1.72,.02,-.38)),
 ((.26,.3,-.12),(.92,.62,-.62),(1.45,.13,-1.65),(1.6,.02,-2.15))]
for s,k in ((-1,'L'),(1,'R')):
    for i,pts in enumerate(LEG):
        q=[(s*x,y,z) for x,y,z in pts]
        for n,a,b in zip(('f','t','s'),q,q[1:]): B.append((f'{n}{i}{k}',a,b))
    A=[(s*.13,.42,1.32),(s*.55,.78,2.1),(s*1.25,.72,3.0),(s*2.1,.42,3.75)]
    for i in range(3): B.append((f'a{i}{k}',A[i],A[i+1]))
names=[b[0] for b in B]
def finish(p,f,c,k,w=None,shade=.35):
    p=np.asarray(p,float);f=np.asarray(f);n=np.zeros_like(p);fn=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
    for i in range(3): np.add.at(n,f[:,i],fn)
    n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); c=np.asarray(c,float); c=np.tile(c,(len(p),1)) if c.ndim==1 else c
    c=c*(1-shade+shade*n[:,1:2]); bk=np.zeros((len(p),3),int); bw=np.zeros((len(p),3)); 
    if isinstance(k,str): bk[:,0]=names.index(k); bw[:,0]=1
    else: bk[:],bw[:]=k,w
    return p,f,n,c,bk,bw
def sheet(nu,nv,fn,col,bone='body',shade=.35,flip=False):
    p=[];c=[];f=[]
    for i in range(nv+1):
        for j in range(nu+1): q=fn(j/nu,i/nv); p.append(q); c.append(col(j/nu,i/nv,q))
    for i in range(nv):
        for j in range(nu): a=i*(nu+1)+j; f+=[[a,a+1,a+nu+1],[a+1,a+nu+2,a+nu+1]]
    f=np.array(f); f=f[:,::-1] if flip else f; return finish(p,f,c,bone,shade=shade)
def ellip(c0,r,nu,nv,col,shade=.4):
    p=[];f=[];c=[]
    for i in range(nv+1):
        for j in range(nu):
            a=i/nv*np.pi;b=j/nu*2*np.pi; n=V(np.sin(a)*np.cos(b),np.cos(a),np.sin(a)*np.sin(b)); q=V(*c0)+n*V(*r); p.append(q); c.append(col(q,n) if callable(col) else col)
    for i in range(nv):
        for j in range(nu): a=i*nu+j;b=i*nu+(j+1)%nu; f+=[[a,b,a+nu],[b,b+nu,a+nu]]
    return finish(p,f,c,'body',shade=shade)
def limb(pts,r,sides,col,bones,flat=1.):
    """bones: one per piece between points; joints are shared half and half"""
    pts=np.array(pts,float); p=[];f=[];c=[];bk=[];bw=[]
    for i,q in enumerate(pts):
        d=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]; d/=np.linalg.norm(d); x=np.cross(V(0,1,0),d); x/=np.linalg.norm(x); y=np.cross(d,x); lo,hi=bones[max(i-1,0)],bones[min(i,len(bones)-1)]
        for j in range(sides): a=j/sides*2*np.pi; p.append(q+x*np.cos(a)*r[i]*flat+y*np.sin(a)*r[i]); c.append(col(i/(len(pts)-1),np.sin(a)) if callable(col) else col); bk.append([names.index(lo),names.index(hi),0]); bw.append([.5,.5,0] if lo!=hi else [1,0,0])
    for i in range(len(pts)-1):
        for j in range(sides): a=i*sides+j;b=i*sides+(j+1)%sides; f+=[[a,b,a+sides],[b,b+sides,a+sides]]
    return finish(p,f,c,np.array(bk),np.array(bw),shade=.3)
RED,DARK,PALE,AMBER=rgb('#4a1b0b'),rgb('#210c06'),rgb('#8f6a3c'),rgb('#6e3114')
def build(hi):
    P=[]; nu,nv=(10,18) if hi else (5,7)
    # belly, its rings showing at the sides
    P.append(ellip((0,.27,-.45),(.66,.2,1.32),*((14,6) if hi else (8,5)),lambda q,n: (AMBER*.55 if hi and int((q[2]+3)*5.5)%2 else DARK*1.5)))
    # wings: the left lies over the right
    for s in (1,-1):
        over=.022 if s<0 else 0
        def shape(u,v,s=s,over=over):
            # u 0 at the inner edge, 1 at the outer; v 0 at the shoulder, 1 at the tip
            w=.70*np.interp(v,[0,.12,.35,.6,.8,.92,1],[.80,.95,1.04,1.02,.84,.55,.12]); inn=-.16*np.sin(np.pi*min(1,v*1.02))**.6 if v>0 else 0
            x=inn+(w-inn)*u; z=.78-2.72*v; dome=1-(max(0,x)/ (w+.02))**2.6; y=.30+.24*dome*np.interp(v,[0,.2,.6,1],[1,1.08,.86,.42])+over
            return V(s*x,y,z)
        def col(u,v,q,s=s):
            c=RED*(1-.35*v)+AMBER*.4*st(u,.72,1)*(1-.6*v)+AMBER*.25*v
            if hi:
                fan=u*11+ (v*2.4)*(u-.25); vein=abs(fan%1-.5)*2; c=c*(.95+.08*st(np.array([vein]),.55,.98)[0])
                cross=abs((v*26+u*3)%1-.5)*2; c=c*(.93+.14*cross)
            edge=st(np.array([u]),.0,.07)[0] if v>.06 else 1; c=c*(.45+.55*edge)
            shine=np.exp(-((u-.42)/.10)**2)*np.interp(v,[0,.08,.3,.62,.8],[0,1,.85,.25,0])+.5*np.exp(-((u-.74)/.07)**2)*np.interp(v,[.05,.2,.5],[0,.7,0]); return c+V(.34,.25,.19)*shine*.55
        P.append(sheet(nu,nv,shape,col,flip=s<0))
        P.append(sheet(1 if not hi else 3,nv,lambda u,v,s=s: shape(1,v)*(1-u*.12)*V(1,1,1)+V(0,-.10*u,0),lambda u,v,q: AMBER*.35,flip=s<0))
    # neck shield: straw edge, dark mask
    n2,m2=(18,6) if hi else (10,4)
    p=[V(0,.71,.98)];c=[DARK*1.6+V(.10,.07,.05)];f=[]
    for i in range(1,m2+1):
        t=i/m2
        for j in range(n2):
            a=j/n2*2*np.pi; x,z=np.sin(a),np.cos(a); wide=.68*(1-.10*max(0,z)); q=V(wide*t*x,.71-.27*t**2.4-.03*max(0,z)*t,.98+(.40 if z>0 else .36)*t*z); p.append(q)
            mask=np.hypot(x*t/.74,(z*t+.08)/.70)+.16*np.exp(-((x*t)/.16)**2)*(1 if z>0 else -.6); m=st(np.array([mask]),.88,1.02)[0]
            cc=DARK*1.7*(1-m)+PALE*.8*m; cc=cc*(1-.5*st(np.array([t]),.93,1.)[0]); sh=np.exp(-(((x*t-.26)/.12)**2+((z*t-.25)/.3)**2))+.6*np.exp(-(((x*t+.3)/.1)**2+((z*t-.15)/.25)**2)); c.append(cc+V(.30,.23,.18)*sh*.25)
    for j in range(n2): f.append([0,1+j,1+(j+1)%n2])
    for i in range(m2-1):
        for j in range(n2): a=1+i*n2+j;b=1+i*n2+(j+1)%n2; f+=[[a,a+n2,b],[b,a+n2,b+n2]]
    P.append(finish(p,f,c,'body',shade=.3))
    # head, eyes, feelers' feet, palps
    P.append(ellip((0,.36,1.28),(.25,.24,.2),*((12,8) if hi else (6,4)),RED*.8))
    for s in (-1,1):
        P.append(ellip((s*.19,.40,1.33),(.09,.13,.10),*((8,6) if hi else (4,3)),DARK*.35+V(.01,.01,.01),0))
        if hi:
            P.append(limb([(s*.08,.2,1.4),(s*.16,.1,1.55),(s*.12,.06,1.68)],[.025,.02,.012],4,AMBER*.8,['body']*2))
            P.append(limb([(s*.2,.32,-1.62),(s*.34,.34,-1.95),(s*.42,.36,-2.12)],[.05,.035,.008],5,AMBER*.5,['body']*2))   # tail feelers
        k='LR'[s>0]
        # feelers: rings of beads, thin to nothing
        ns=14 if hi else 6; from scipy.interpolate import CubicSpline
        A=[(s*.13,.42,1.32),(s*.55,.78,2.1),(s*1.25,.72,3.0),(s*2.1,.42,3.75)]; cs=CubicSpline([0,1,2,3],np.array(A)); u=np.linspace(0,3,ns+1); pts=cs(u); bn=[f'a{min(2,int((u[i]+u[i+1])/2))}{k}' for i in range(ns)]
        P.append(limb(pts,.034*(1-u/3.15)**.6+.006,3,lambda t,_:AMBER*(.5+.3*t),bn))
        for i,L in enumerate(LEG):
            q=np.array([(s*x,y,z) for x,y,z in L]); f0,t0,s0=f'f{i}{k}',f't{i}{k}',f's{i}{k}'; big=[.85,1,1.12][i]
            fem=[q[0],q[0]*.6+q[1]*.4,q[0]*.12+q[1]*.88,q[1]]; P.append(limb(fem,[.085*big,.105*big,.07*big,.05*big],6 if hi else 4,lambda t,y:RED*(.75+.4*t)+V(.1,.07,.05)*max(0,y)*.5,[f0]*3,1.25))
            P.append(limb([q[1],q[1]*.5+q[2]*.5,q[2]],[.055*big,.045*big,.036*big],5 if hi else 3,lambda t,y:RED*(.8-.3*t),[t0]*2)); P.append(limb([q[2],q[2]*.45+q[3]*.55+V(0,.01,0),q[3]],[.03,.024,.012],5 if hi else 3,DARK*1.8,[s0]*2))
            if hi:   # spines of the shin, two rows, and one on the thigh's end
                d=q[2]-q[1]; l=np.linalg.norm(d); d/=l; side=np.cross(d,V(0,1,0)); side/=np.linalg.norm(side)
                for m in range(7+2*i):
                    a=q[1]+d*l*(.14+.82*m/(6+2*i)); e=a+d*.13+side*(.13 if m%2 else -.13)+V(0,.02 if m%3 else .07,0); w=np.cross(d,e-a); w/=np.linalg.norm(w); w*=.014
                    P.append(finish([a+d*.02,a-d*.02,e,a+w,a-w],[[0,1,2],[1,0,2],[3,4,2],[4,3,2]],DARK*1.5,t0,shade=0))
    o=0; out=[[] for _ in range(6)]
    for p,f,n,c,k,w in P:
        for l,x in zip(out,(p,f+o,n,c,k,w)): l.append(x)
        o+=len(p)
    p,f,n,c,k,w=[np.concatenate(l) for l in out]; ao=.55+.45*st(p[:,1],.0,.42); c=c*ao[:,None]; print(hi,len(p),len(f))
    e=lambda a,t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
    return dict(n=len(p),pos=e(np.round(p*1000),'<i2'),idx=e(f,'<u2'),nor=e(np.round(n*127),'i1'),col=e(np.round(np.clip(c,0,1)**(1/2.2)*255),'u1'),bone=e(k,'u1'),w=e(np.round(w*255),'u1'))
json.dump(dict(bones=[[b[0],*map(float,b[1]),*map(float,b[2])] for b in B],tv=build(True),phone=build(False)),open(OUT+'/roach.json','w'))
