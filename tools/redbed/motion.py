"""M-117 trial: the body gets out of bed. Sit-up from CMU 113_08 on Sebi's bones; legs over the edge by IK; standing up from the players' SitUp clip, all the way (Xer, 2026-12-25: in a stoop he looked half up).
Room coordinates of the real Sebi room (x east, z south); the bed's head end is at z .485."""
from rt import *
import json
G.skin=lambda s,R,P,mats=False:[]
GG=G.__init__
def rest(s,p):   # skeleton from the game's model, clips from the clips' file (matched by bone name)
    GG(s,'../../../shared/'+('sebi/tv/sebi.glb' if 'Sebi' in p else 'players/tv/klax.glb'));c=G.__new__(G);GG(c,p);s.c=c;s.sc=s.sc*0+1
    print(p,'bones without a clip track name:',[n for n in s.name if n and n not in c.ix][:9])
def anim(s,name,fps=30):
    rc,tc=A0(s.c,name,fps);r=np.repeat(s.r[None],len(rc),0);t=np.repeat(s.t[None],len(rc),0);moved={(s.c.name[x['target']['node']],x['target']['path']) for a in s.c.j['animations'] if a['name']==name for x in a['channels']}
    for (n,p) in moved:
        if n in s.ix:
            if p=='rotation': r[:,s.ix[n]]=rc[:,s.c.ix[n]]
            elif p=='translation': t[:,s.ix[n]]=tc[:,s.c.ix[n]]
    return r,t
A0=G.anim;G.anim=anim;G.__init__=rest
T=Tgt('Sebi.glb');g=T.g;u=T.u;H=u['Hips'];SIDES=('Left','Right')
print('sebi hip %.2f head %.2f'%(T.P0[H,1],T.P0[u['Head'],1]),'leg',T.leg)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def smq(r,s):   # smooth rotations over time
    r=qcont(r);return qn(smooth(r.reshape(len(r),-1),s).reshape(r.shape))
def stretch(r,h,n):
    x=np.linspace(0,len(r)-1.001,n);a=x.astype(int);w=x-a;r=qcont(r);return qslerp(r[a],r[a+1],np.repeat(w[:,None],r.shape[1],1)),h[a]*(1-w[:,None])+h[a+1]*w[:,None]
def rotw(r,h,q):
    r=r.copy();r[:,H]=qm(np.broadcast_to(q,(len(r),4)),r[:,H]);return r,qr(q,h)
# --- 1. the capture: flat on the back, then sitting up
S=Src('113_08.bvh','c');r,h=retarget(S,T,slice(int(9.0*30),int(11.75*30)))
h=smooth(h,1.5);r=smq(r,1.5)
R,P=fkT(T,r,h);v=P[0,u['Head']]-P[0,H];a=np.arctan2(v[0],v[2])   # hips->head on the floor
r,h=rotw(r,h,yaw(np.pi-a))                                             # head to -z
h=h-h[0]*[1,0,1]
FPS=30;lie=r[:1],h[:1]
seg=stretch(r[int(1.0*30):],h[int(1.0*30):],int(5.2*FPS))
n0=int(5.0*FPS)                                                            # lying: 5 s
r=np.concatenate([np.repeat(lie[0],n0,0),seg[0]]);h=np.concatenate([np.repeat(lie[1],n0,0),seg[1]])
k=np.arange(len(r));w=ss(n0-40,n0-1,k)
# settle the join
first=seg[0][0];r[:n0]=qslerp(np.repeat(lie[0],n0,0),np.repeat(first[None],n0,0),np.repeat(w[:n0,None],r.shape[1],1));h[:n0]=lie[1]+(seg[1][0]-lie[1])*w[:n0,None]
# --- on the mattress
TOP=.545;R,P=fkT(T,r,h);BACK=.13
h=h+[3.30,0,1.52]-h[0]*[1,0,1]; h[:,1]+=TOP+BACK-h[0,1]
nS=len(r)
# --- 2. seated on the edge, facing east (+x), 3. stand: the players' clip
K=Tgt('Klax.glb');rk,tk=K.g.anim('SitUp');Rk,Pk=K.g.fk(rk,tk);names=[n for n in S.map]+['LeftToes','RightToes']
print('SitUp',len(rk),'hip',Pk[[0,-1],K.u['Hips']].round(2).tolist())
W={n:qm(qm(Rk[:,K.u[n]],qi(K.R0[K.u[n]])[None]),T.R0[u[n]][None]) for n in names if n in K.u}
def fromworld(W,n):
    r=np.repeat(T.ir[None],n,0);R=np.zeros_like(r)
    for i in g.order:
        nm=g.name[i];p=g.par[i];Rp=R[:,p] if p>=0 else np.tile([0,0,0,1.],(n,1))
        if nm in W: R[:,i]=W[nm];r[:,i]=qm(qi(Rp),W[nm])
        else:
            if nm in('LeftEye','RightEye','Jaw') or 'Twist' in nm: r[:,i]=g.r[i]
            R[:,i]=qm(Rp,r[:,i])
    return r
rs=fromworld(W,len(rk));hs=Pk[:,K.u['Hips']]*(T.leg/K.leg)
f=qr(qm(rs[-1,H] if g.par[H]<0 else fkT(T,rs,hs)[0][-1,H],qi(T.R0[H])),[0,0,1.]);rs,hs=rotw(rs,hs,yaw(np.pi/2-np.arctan2(f[0],f[2])))
hs=hs-hs[0]*[1,0,1];hs=smooth(hs,1);rs=smq(rs,1)
SEAT=np.array([3.56,0,1.50]);hs=hs+SEAT
nL=int(2.4*FPS);nU=int(2.3*FPS);nT=nL+nU;X=np.concatenate([.30*ss(0,1,np.linspace(0,1,nL)),.30+.70*ss(0,1,np.linspace(0,1,nU))]);uu=np.linspace(0,1,2001);U=np.interp(X,ss(0,1,uu),uu);x=X*(len(rs)-1.001);a=x.astype(int);w=x-a
rst=qslerp(rs[a],rs[a+1],np.repeat(w[:,None],rs.shape[1],1));hst=hs[a]*(1-w[:,None])+hs[a+1]*w[:,None]
hst[:,1]=np.maximum(hst[:,1],0);y0=TOP+.11;hst[:,1]+=np.maximum(0,(y0-hst[0,1]))*(1-ss(0,.35,U))
# --- the swing: from the last sitting picture to the seat; the turn first, the legs after it
nW=int(3.4*FPS);nQ=int(8.9*FPS);t=np.arange(nW)/(nW-1);w=ss(0,1,t)
rw=qslerp(np.repeat(r[-1:],nW,0),np.repeat(rst[:1],nW,0),np.repeat(w[:,None],r.shape[1],1));hw=h[-1]+(hst[0]-h[-1])*w[:,None];hw[:,1]=np.maximum(hw[:,1],y0)
# The left leg stays stretched under the blanket until the swing (7.5 s on): in the capture its knee comes up a metre high, and the cloth over it stood there like a pipe.
kL=int(7.5*FPS);RL,PL=fkT(T,r[kL:kL+1],h[kL:kL+1]);LAY=PL[0,u['LeftFoot']].copy()
Ra,Pa=fkT(T,r[-1:],h[-1:]);Pa[0,u['LeftFoot']]=LAY;Rb,Pb=fkT(T,rst[:1],hst[:1]);tg={}
for s,(a,b) in dict(Left=(.0,.72),Right=(.28,1.)).items():
    A=Pa[0,u[s+'Foot']].copy();B=Pb[0,u[s+'Foot']].copy();B[1]=T.P0[u[s+'Foot'],1];A[1]=max(A[1],TOP+.07);q=(t-a)/(b-a)
    E=np.array([3.92,TOP+.16,A[2]*.45+B[2]*.55]);p1=ss(0,.55,q)[:,None];p2=ss(.5,1,q)[:,None];tg[s]=(A+(E-A)*p1)*(1-p2)+B*p2
# feet stay on the floor while standing up
ri0,ti0=g.anim('PossessedIdle');Ri,Pi=g.fk(ri0,ti0);hi0=Pi[:,H];f=qr(qm(Ri[0,H],qi(T.R0[H])),[0,0,1.]);ri0,hi0=rotw(ri0,hi0,yaw(np.pi/2-np.arctan2(f[0],f[2])))
wb=.12*ss(.35,1,U);goal=hi0[0]*[0,1,0]+hst[-1]*[1,0,1];rst=qslerp(rst,np.repeat(ri0[:1],nT,0),np.repeat(wb[:,None],r.shape[1],1));hst=hst*(1-wb[:,None])+goal*wb[:,None]
hst=hst+ss(.4,1,U)[:,None]*np.array([.13,.045,0])   # over its feet, the knees straight
# As he comes up, back and arms go over into the players' standing clip: shoulders level, the arms hanging. SitUp ends crooked, a hand out in the air. (That clip sways by 25 cm: its middle.)
rj,tj=K.g.anim('Idle01');rj=qcont(rj).mean(0,keepdims=True);rj/=np.linalg.norm(rj,axis=-1,keepdims=True);Rj,Pj=K.g.fk(rj,tj[:1])
# The arms hang by the thighs, the elbows a little bent: in that clip the forearms reach forward.
for s in SIDES:
    a,b,c=(K.u[s+x] for x in('UpperArm','LowerArm','Hand'));o=np.sign(Pj[0,a,0]-Pj[0,K.u['Hips'],0]);unit_=lambda v:v/np.linalg.norm(v)
    # From the rest pose, its palms down: so the palm lies to the thigh and the wrist is straight. (That clip's turns outwards.)
    q1=qbetween(unit_(K.P0[b]-K.P0[a])[None],unit_(np.array([.16*o,-1,-.12]))[None]);q2=qbetween(unit_(K.P0[c]-K.P0[b])[None],unit_(np.array([.05*o,-1,.03]))[None]);Rj[:,a]=qm(q1,K.R0[a][None]);Rj[:,b]=qm(q2,K.R0[b][None]);Rj[:,c]=qm(q2,K.R0[c][None])
rj=fromworld({n:qm(qm(Rj[:,K.u[n]],qi(K.R0[K.u[n]])[None]),T.R0[u[n]][None]) for n in names if n in K.u},1);wa=ss(.4,.97,U)
for nm in ['Spine','Chest','UpperChest','Neck','Head']+[a+b for a in SIDES for b in('Shoulder','UpperArm','LowerArm','Hand')]:
    i=u[nm];rst=rst.copy();rst[:,i]=qslerp(rst[:,i:i+1],np.repeat(rj[:,i:i+1],nT,0),wa[:,None])[:,0]
r=np.concatenate([r,rw,np.repeat(rst[:1],nQ,0),rst]);h=np.concatenate([h,hw,np.repeat(hst[:1],nQ,0),hst]);n=len(r)
R,P=fkT(T,r,h);tgt={}
for s in SIDES:
    B=tg[s][-1];q=P[:,u[s+'Foot']].copy();q[nS:nS+nW]=tg[s];q[nS+nW:]=B;q[nS+nW:,1]=B[1];
    if s=='Left': lay=ss(kL,kL+45,np.arange(n))[:nS,None];q[:nS]=q[:nS]*(1-lay)+LAY*lay
    tgt[s]=smooth(q,1.2)
kk=np.arange(n);lay=ss(kL,kL+45,kk)*(1-ss(nS,nS+nW*.5,kk));R=R.copy();R[:,u['LeftFoot']]=qslerp(R[:,u['LeftFoot']],np.repeat(RL[:,u['LeftFoot']],n,0),lay)
r2=legik(T,r,h,tgt,R,P);m=ss(kL-12,kL,np.arange(n));r=qslerp(r,r2,np.repeat(m[:,None],r.shape[1],1))
# Getting up he turns to whoever is by the ice or the door: hips and back over feet that stay, or the head cannot reach them (a neck goes 50 degrees).
# Then the arms hang straight down beside it, whatever is left of the lean.
tw=np.zeros(n);tw[nS+nW+nQ:]=ss(.45,.95,U);wr=np.zeros(n);wr[nS+nW+nQ:]=wa;R0_,P0_=fkT(T,r,h);r1=r.copy()
for nm,deg in(('Hips',26),('Spine',7),('Chest',7),('UpperChest',6)):
    R,P=fkT(T,r1,h);i=u[nm];W_=qm(qaa(np.broadcast_to([0,1.,0],(n,3)),np.radians(-deg*tw)),R[:,i]);r1=r1.copy();r1[:,i]=qm(qi(R[:,g.par[i]]),W_) if g.par[i]>=0 else W_
R,P=fkT(T,r1,h);R=R.copy()
for s in SIDES:
    for x in('Foot','Toes'): R[:,u[s+x]]=R0_[:,u[s+x]]
r2=legik(T,r1,h,{s:P0_[:,u[s+'Foot']] for s in SIDES},R,P);r=qslerp(r,r2,np.repeat((tw>0)[:,None].astype(float),r.shape[1],1))
for s in SIDES:
    o=np.sign(T.P0[u[s+'UpperArm'],0]-T.P0[H,0])
    for x,y_,way in(('UpperArm','LowerArm',[.14*o,-1,-.06]),('LowerArm','Hand',[.03*o,-1,.10])):
        R,P=fkT(T,r,h);f=qr(qm(R[:,u['UpperChest']],qi(T.R0[u['UpperChest']])[None]),[0,0,1.]);to=qr(qaa(np.broadcast_to([0,1.,0],(n,3)),np.arctan2(f[:,0],f[:,2])),np.array(way)/np.linalg.norm(way))
        i=u[s+x];now=P[:,u[s+y_]]-P[:,i];now/=np.linalg.norm(now,axis=1,keepdims=True);q=qslerp(np.tile([0,0,0,1.],(n,1)),qbetween(now,to),wr);r=r.copy();r[:,i]=qm(qi(R[:,g.par[i]]),qm(q,R[:,i]))
nI=int(3*FPS);ri,hi=np.repeat(r[-1:],nI,0),np.repeat(h[-1:],nI,0)
r=np.concatenate([r,ri]);h=np.concatenate([h,hi]);n=len(r);n0n=n;r=smq(r,1.2);h=smooth(h,1.2)
R,P=fkT(T,r,h);k=np.arange(n);low=(ss(n0+60,nS,k)*(1-ss(nS+nW+nQ,nS+nW+nQ+nL,k)))*28
def bend(name,axis,deg):
    global r;R,P=fkT(T,r,h);i=u[name];Wn=qm(qaa(np.broadcast_to(axis,(n,3)) if np.ndim(axis)==1 else axis,np.radians(deg)),R[:,i]);r=r.copy();r[:,i]=qm(qi(R[:,g.par[i]]),Wn)
side=qr(qm(R[:,u['UpperChest']],qi(T.R0[u['UpperChest']])[None]),[1.,0,0])
bend('Neck',side,low*.5);bend('Head',side,low*.5)
tr=json.load(open('../track3.json'));tt=np.arange(n)/FPS;EYE=np.stack([np.interp(tt-.35,tr['t'],tr['x']),np.full(n,1.5),np.interp(tt-.35,tr['t'],tr['z'])],1);EYE=smooth(EYE,5);look=ss(nS+nW-25,nS+nW+45,k)*(1-ss(nS+nW+nQ,nS+nW+nQ+30,k))   # bending forward he lets go of whoever he looked at: a back turned to them then lies on its side, the head with it
for nm,sh in(('Chest',.15),('UpperChest',.3),('Neck',.5),('Head',1.)):
    R,P=fkT(T,r,h);i=u[nm];fw=qr(qm(R[:,u['Head']],qi(T.R0[u['Head']])[None]),[0,0,1.]);to=EYE-P[:,u['Head']]-[0,.07,0];to/=np.linalg.norm(to,axis=1,keepdims=True);d=qbetween(fw,to);one=np.tile([0,0,0,1.],(n,1));d=qslerp(one,d,look*sh)
    mx=np.radians(55);ang=2*np.arccos(np.clip(abs(d[:,3]),0,1));d=qslerp(one,d,np.minimum(1,mx/np.maximum(ang,1e-6)));r=r.copy();r[:,i]=qm(qi(R[:,g.par[i]]),qm(d,R[:,i]))
# --- the left hand slides out over the edge first (1.6 to 3.6 s) and is taken back when he sits up
R,P=fkT(T,r,h);hang=ss(1.6*FPS,3.8*FPS,k)*(1-ss(n0+5,n0+115,k))
# --- pushing the blanket off, the left hand goes down and away from him (8.2 to 11.4 s): at the height of his face the cloth over it stood up like a pipe
down=ss(8.0*FPS,9.0*FPS,k)*(1-ss(10.6*FPS,11.6*FPS,k))
for q in [0,1]:
    R,P=fkT(T,r,h)
    a,b,c=u['LeftUpperArm'],u['LeftLowerArm'],u['LeftHand'];sh=P[:,a];g0=np.array([3.84,.40,1.12]);tar=P[:,c]*(1-hang[:,None])+g0*hang[:,None];tar[:,1]+=.16*np.sin(np.pi*np.clip(hang,0,1))
    if q: tar=P[:,c]+down[:,None]*np.array([.06,-.30,.10]);tar[:,1]=np.maximum(tar[:,1],np.minimum(P[:,c,1],TOP+.2))
    l1=np.linalg.norm(T.P0[b]-T.P0[a]);l2=np.linalg.norm(T.P0[c]-T.P0[b]);v=tar-sh;d=np.linalg.norm(v,axis=1);dd=np.minimum(d,(l1+l2)*.995);v/=d[:,None]
    pole=np.array([.3,1.,.2]);pl=pole-(v@pole)[:,None]*v;pl/=np.linalg.norm(pl,axis=1,keepdims=True);xx=(l1*l1-l2*l2+dd*dd)/(2*dd);hh=np.sqrt(np.maximum(l1*l1-xx*xx,1e-8));Bn=sh+v*xx[:,None]+pl*hh[:,None];Cn=sh+v*dd[:,None]
    Ra=qm(qbetween(P[:,b]-P[:,a],Bn-sh),R[:,a]);Rb0=qm(qbetween(P[:,b]-P[:,a],Bn-sh),R[:,b]);Cp=Bn+qr(qbetween(P[:,b]-P[:,a],Bn-sh),P[:,c]-P[:,b]);Rb=qm(qbetween(Cp-Bn,Cn-Bn),Rb0)
    r3=r.copy();r3[:,a]=qm(qi(R[:,g.par[a]]),Ra);r3[:,b]=qm(qi(Ra),Rb);r=qslerp(r,r3,np.repeat((down if q else ss(0,.6,hang))[:,None],r.shape[1],1))
R,P=fkT(T,r,h)
marks=dict(hand=1.6,sit=n0/FPS,sat=nS/FPS,feet=(nS+nW)/FPS,rise=(nS+nW+nQ)/FPS,lean=(nS+nW+nQ+nL)/FPS,up=(nS+nW+nQ+nT)/FPS,end=n0n/FPS,close=n0n/FPS,all=n/FPS);print(marks)
J=[i for i in g.order if g.name[i] and i in {u[x] for x in u}];bones=[g.name[i] for i in J]
hl=h-g.t[g.par[H]] if g.par[H]>=0 else h
c0=nS+nW+int(1.2*FPS);cf=np.concatenate([np.minimum(np.arange(nS+nW+nQ),c0),c0+U*int(3.4*FPS),c0+int(3.4*FPS)+np.arange(n)[:n-(nS+nW+nQ+nT)]]);json.dump(dict(cloth=np.round(cf,2).tolist(),rest={g.name[i]:[g.t[i].tolist(),g.r[i].tolist()] for i in g.order if g.name[i]},fps=FPS,marks=marks,bones=bones,q=np.round(r[:,J],4).tolist(),hips=np.round(hl,4).tolist()),open('../motion3.json','w'))
np.savez('../motion3.npz',P=P,R=R,names=np.array(g.name),par=np.array(g.par),r=r,h=h)
for s in SIDES: print(s,'foot min y',P[nS+nW:,u[s+'Foot'],1].min().round(3),'jerk',np.abs(np.diff(P[:,u[s+'Foot']],2,axis=0)).max().round(4))
print('jump',np.linalg.norm(np.diff(P,axis=0),axis=2).max(1).argsort()[-5:]/FPS,np.linalg.norm(np.diff(P,axis=0),axis=2).max().round(3))
