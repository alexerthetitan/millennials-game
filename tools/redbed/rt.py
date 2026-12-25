from bvh import *
SRC100=dict(Hips='Hips',Spine='Spine',Chest='Spine2',UpperChest='Spine3',Neck='Neck',Head='Head',LeftShoulder='LeftShoulder',LeftUpperArm='LeftArm',LeftLowerArm='LeftForeArm',LeftHand='LeftHand',LeftUpperLeg='LeftUpLeg',LeftLowerLeg='LeftLeg',LeftFoot='LeftFoot',LeftToes='LeftToeBase')
SRCCMU=dict(SRC100,Spine='LowerBack',Chest='Spine',UpperChest='Spine1',Neck='Neck')
def full(m): return {**m,**{k.replace('Left','Right'):v.replace('Left','Right') for k,v in m.items() if 'Left' in k}}
yaw=lambda a:qaa([0,1,0],a)
def smooth(x,s):
    k=int(3*s)+1;w=np.exp(-.5*(np.arange(-k,k+1)/max(s,1e-6))**2);w/=w.sum();x=np.asarray(x,float);p=np.pad(x,[(k,k)]+[(0,0)]*(x.ndim-1),'edge');return np.apply_along_axis(lambda c:np.convolve(c,w,'valid'),0,p)
class Src:
    def __init__(s,f,kind='100',mirror=False):
        s.kind=kind;s.mir=mirror
        if kind=='100': s.n,s.p,s.o,s.q,s.x=load(f,2);rn,rp,ro,rq,rx=load('/home/user/orangeduck/100style-retarget/Geno_stance.bvh',1);s.map=full(SRC100);R0,P0=fk(rp,rq,rx)
        else:
            s.n,s.p,s.o,s.q,s.x=load(f,4);s.x=s.x*5.644;s.map=full(SRCCMU);rq=np.zeros((1,len(s.n),4));rq[...,3]=1;rx=(s.o*5.644)[None].copy();rx[:,0]=0;R0,P0=fk(s.p,rq,rx)
        s.R,s.P=fk(s.p,s.q,s.x);s.R0={k:R0[0,s.n.index(v)] for k,v in s.map.items()};s.P0={k:P0[0,s.n.index(v)] for k,v in s.map.items()}
        s.i={k:s.n.index(v) for k,v in s.map.items()}
        s.leg=np.linalg.norm(s.P0['LeftUpperLeg']-s.P0['LeftLowerLeg'])+np.linalg.norm(s.P0['LeftLowerLeg']-s.P0['LeftFoot'])
    def sw(s,k): return k.replace('Left','#').replace('Right','Left').replace('#','Right') if s.mir else k
    def D(s,k,sl):
        k=s.sw(k);d=qm(s.R[sl,s.i[k]],qi(s.R0[k])[None]);return d*np.array([1,-1,-1,1.]) if s.mir else d
    def D_(s,k,sl): return qm(s.R[sl,s.i[k]],qi(s.R0[k])[None])  # world delta from T-pose
    def pos(s,k,sl): p=s.P[sl,s.i[s.sw(k)]];return p*np.array([-1,1,1.]) if s.mir else p
class Tgt:
    def __init__(s,f,pre='',idle='Idle01'):
        s.g=g=G(f);s.pre=pre;R,P=g.fk();s.R0=R[0];s.P0=P[0];s.u=g.ix;s.h=P[0,s.u['Hips'],1]
        u=s.u;s.leg=np.linalg.norm(s.P0[u['LeftUpperLeg']]-s.P0[u['LeftLowerLeg']])+np.linalg.norm(s.P0[u['LeftLowerLeg']]-s.P0[u['LeftFoot']])
        r,t=g.anim(pre+idle);s.ir=r[0]
        # sole + hand + torso vertices for checks
        s.v=[];
        for v,j,w,ib,J in g.skin(None,None): 
            nm=np.array([g.name[x] for x in J]);d=nm[j[np.arange(len(j)),w.argmax(1)]];s.v.append((v,j,w,ib,np.array(J),d))
    def verts(s,R,P,sel,mx=600):
        """skinned positions of verts whose dominant joint name satisfies sel"""
        out=[]
        for v,j,w,ib,J,d in s.v:
            m=np.flatnonzero([sel(x) for x in d]) if False else np.flatnonzero(np.isin(d,[x for x in set(d) if sel(x)]))
            if not len(m): continue
            if len(m)>mx: m=m[np.linspace(0,len(m)-1,mx).astype(int)]
            vb=np.einsum('jab,vb->jva',ib[:,:3,:3],v[m])+ib[:,None,:3,3] # J,v,3 (all joints)
            o=0
            for k in range(j.shape[1]):
                jj=j[m,k];o=o+w[m,k][None,:,None]*(qr(R[:,J[jj]],vb[jj,np.arange(len(m))][None])+P[:,J[jj]])
            out.append(o)
        return np.concatenate(out,1)
def retarget(S,T,sl,arm=0.,shoulder=0.,lean=0.,armfwd=0.,headpitch=0.,twist=.5,life=None):
    """returns local r[n,J,4], hips pos in world units of target, for source slice"""
    g=T.g;u=T.u;n=len(range(*sl.indices(len(S.q))));W={}
    for k in S.map:
        d=S.D(k,sl)
        if k.endswith(('UpperArm','LowerArm','Hand','UpperLeg','LowerLeg')):
            c={'UpperArm':'LowerArm','LowerArm':'Hand','UpperLeg':'LowerLeg','LowerLeg':'Foot'};b=[x for x in('UpperArm','LowerArm','Hand','UpperLeg','LowerLeg') if k.endswith(x)][0]
            if b=='Hand': k0=k[:-4]+'LowerArm';c1=k
            else: k0=k;c1=k[:-len(b)]+c[b]
            al=qbetween(T.P0[u[c1]]-T.P0[u[k0]],S.P0[c1]-S.P0[k0])
            W[k]=qm(d,qm(al,T.R0[u[k]])[None])
        else: W[k]=qm(d,T.R0[u[k]][None])
    if S.kind!='100':
        for sd in('Left','Right'):
            p=S.pos(sd+'Toes',slice(None));sp=np.linalg.norm(np.gradient(smooth(p,1),axis=0)*30,axis=1)[sl];y=p[sl][:,1];m=(sp<.35)&(y<np.percentile(y,5)+.03)
            if m.sum()<3: m=y<=np.percentile(y,10)
            for k in(sd+'Foot',sd+'Toes'):
                nl=qr(qi(W[k][m]),[0,1.,0]).mean(0);u0=qr(qi(T.R0[u[k]]),[0,1.,0]);W[k]=qm(W[k],qbetween(u0,nl)[None])
    fwd=qr(W['Hips'],qr(qi(T.R0[u['Hips']]),[0,0,1.]))
    side=qr(W['UpperChest'],qr(qi(T.R0[u['UpperChest']]),[1.,0,0]));cf=qr(W['UpperChest'],qr(qi(T.R0[u['UpperChest']]),[0,0,1.]))
    if lean:
        for k,a in(('Spine',.3),('Chest',.6),('UpperChest',1),('Neck',.9),('Head',.5),('LeftShoulder',1),('RightShoulder',1),):
            W[k]=qm(qaa(side,np.full(n,np.radians(lean*a))),W[k])
    if headpitch: W['Head']=qm(qaa(side,np.full(n,np.radians(headpitch))),W['Head'])
    for s_,sg in(('Left',1),('Right',-1)):
        if shoulder: W[s_+'Shoulder']=qm(qaa(cf,np.full(n,np.radians(-shoulder*sg))),W[s_+'Shoulder'])
        for k in('UpperArm','LowerArm','Hand'):
            if arm: W[s_+k]=qm(qaa(cf,np.full(n,np.radians(arm*sg))),W[s_+k])
            if armfwd: W[s_+k]=qm(qaa(side,np.full(n,np.radians(-armfwd))),W[s_+k])
    if life:
        t=np.arange(n)/max(n-life[0]-1,1)*2*np.pi  # periodic over the loop
        A=life[1];br=np.sin(3*t)*1.1*A;yw=(np.sin(t+.6)*7+np.sin(2*t)*4)*A
        for k,a in(('UpperChest',1),('LeftShoulder',1.8),('RightShoulder',1.8),('Neck',.2)): W[k]=qm(qaa(side,np.radians(-br*a)),W[k])
        for k,a in(('UpperChest',.15),('Neck',.5),('Head',1),('Chest',.1)): W[k]=qm(yaw(np.radians(yw*a)),W[k])
    r=np.repeat(T.ir[None],n,0);R=np.zeros_like(r)
    for i in g.order:
        nm=g.name[i];p=g.par[i];Rp=R[:,p] if p>=0 else np.tile([0,0,0,1.],(n,1))
        if nm in W: R[:,i]=W[nm];r[:,i]=qm(qi(Rp),W[nm])
        else:
            if nm in('LeftEye','RightEye','Jaw') or 'Twist' in nm: r[:,i]=g.r[i]
            R[:,i]=qm(Rp,r[:,i])
    sc=T.leg/S.leg
    # hip joint centre position scaled
    hc=(S.pos('LeftUpperLeg',sl)+S.pos('RightUpperLeg',sl))/2*sc
    off=(T.P0[u['LeftUpperLeg']]+T.P0[u['RightUpperLeg']])/2-T.P0[u['Hips']]
    hip=hc-qr(qm(W['Hips'],qi(T.R0[u['Hips']])[None]),off)
    if life: hip=hip+np.stack([.018*np.sin(t)*A,-.004*np.sin(t)**2*A,.006*np.sin(2*t)*A],1)
    return r,hip
def fkT(T,r,hip):
    t=np.repeat(T.g.t[None],len(r),0);t[:,T.u['Hips']]=hip-T.g.t[T.g.par[T.u['Hips']]];return T.g.fk(r,t)
def legik(T,r,hip,tgt,R,P):
    """tgt side-> ankle world target; keeps foot world rot"""
    g=T.g;u=T.u;r=r.copy()
    for s in tgt:
        a,b,c=u[s+'UpperLeg'],u[s+'LowerLeg'],u[s+'Foot'];A,B,C=P[:,a],P[:,b],P[:,c];l1=np.linalg.norm(T.P0[b]-T.P0[a]);l2=np.linalg.norm(T.P0[c]-T.P0[b])
        v=tgt[s]-A;d=np.linalg.norm(v,axis=1);mx=(l1+l2)*.9985;dd=np.minimum(d,mx);v=v/d[:,None]
        # rotate whole leg so ankle dir matches, keep knee plane
        q1=qbetween(C-A,v);B1=A+qr(q1,B-A);pl=B1-A-((B1-A)*v).sum(1,keepdims=True)*v
        ft=qr(R[:,c],qr(qi(T.R0[c]),[0,0,1.]));ft=ft-(ft*v).sum(1,keepdims=True)*v
        m=np.linalg.norm(pl,axis=1,keepdims=True);pl=pl+ft*.02;pl/=np.linalg.norm(pl,axis=1,keepdims=True)
        x=(l1*l1-l2*l2+dd*dd)/(2*dd);h=np.sqrt(np.maximum(l1*l1-x*x,1e-8));Bn=A+v*x[:,None]+pl*h[:,None];Cn=A+v*dd[:,None]
        Ra=qm(qbetween(B-A,Bn-A),R[:,a]);Rb0=qm(qbetween(B-A,Bn-A),R[:,b]);Cp=Bn+qr(qbetween(B-A,Bn-A),C-B);Rb=qm(qbetween(Cp-Bn,Cn-Bn),Rb0)
        r[:,a]=qm(qi(R[:,g.par[a]]),Ra);r[:,b]=qm(qi(Ra),Rb);r[:,c]=qm(qi(Rb),R[:,c])
    return r
