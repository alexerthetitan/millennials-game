"""The bed motion of motion3 (on Sebi's bones) moved to a player character: world turns against each one's rest pose, hips where his were, feet and left hand by IK."""
import sys,json
from rt import *
import rt
A0=G.anim;GG=G.__init__
def rest(s,p): GG(s,'../../../shared/'+('sebi/tv/sebi.glb' if 'Sebi' in p else f'players/tv/{p}'))
G.skin=lambda s,R,P,mats=False:[];G.__init__=rest;G.anim=lambda s,n,fps=30:(s.r[None],s.t[None])
S=Tgt('Sebi.glb');d=np.load('../motion3.npz');names=list(d['names']);M=json.load(open('../motion3.json'))
MAIN=['Hips','Spine','Chest','UpperChest','Neck','Head']+[a+b for a in('Left','Right') for b in('Shoulder','UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot','Toes')]
CH=dict(UpperArm='LowerArm',LowerArm='Hand',UpperLeg='LowerLeg',LowerLeg='Foot')
for who in sys.argv[1:]:
    T=Tgt(who+'.glb');g=T.g;u=T.u;n=len(d['R']);W={}
    for k in MAIN:
        if k not in u: print(who,'has no',k);continue
        D=qm(d['R'][:,names.index(k)],qi(S.R0[S.u[k]])[None]);b=next((c for c in CH if k.endswith(c)),None)
        if b: c=k[:-len(b)]+CH[b];al=qbetween(T.P0[u[c]]-T.P0[u[k]],S.P0[S.u[c]]-S.P0[S.u[k]]);W[k]=qm(D,qm(al,T.R0[u[k]])[None])
        else: W[k]=qm(D,T.R0[u[k]][None])
    r=np.repeat(g.r[None],n,0);R=np.zeros_like(r)
    for i in g.order:
        p=g.par[i];Rp=R[:,p] if p>=0 else np.tile([0,0,0,1.],(n,1));nm=g.name[i]
        if nm in W: R[:,i]=W[nm];r[:,i]=qm(qi(Rp),W[nm])
        else: R[:,i]=qm(Rp,r[:,i])
    h=d['P'][:,names.index('Hips')].copy();y=h[:,1];k0=int(M['marks']['rise']*M['fps']);up=np.zeros(n);x=np.clip((y[k0:]-y[k0])/(y[-1]-y[k0]),0,1);up[k0:]=x*x*(3-2*x);h[:,1]+=up*(T.leg-S.leg)   # standing, as long as its own legs
    R,P=fkT(T,r,h)
    dy=T.P0[u['LeftFoot'],1]-S.P0[S.u['LeftFoot'],1];tg={s:d['P'][:,names.index(s+'Foot')]+[0,dy,0] for s in('Left','Right')};r=legik(T,r,h,tg,R,P);R,P=fkT(T,r,h)
    print(who,'leg %.3f (sebi %.3f)'%(T.leg,S.leg),'head height seated',P[600,u['Head'],1].round(2),'sebi',d['P'][600,names.index('Head'),1].round(2),'foot miss',max(np.linalg.norm(P[:,u[s+'Foot']]-tg[s],axis=1).max() for s in tg).round(3))
    J=[i for i in g.order if g.name[i] in W];hl=h-g.t[g.par[u['Hips']]] if g.par[u['Hips']]>=0 else h
    json.dump(dict(cloth=M['cloth'],fps=M['fps'],marks=M['marks'],rest={g.name[i]:[g.t[i].tolist(),g.r[i].tolist()] for i in g.order if g.name[i]},bones=[g.name[i] for i in J],q=np.round(r[:,J],4).tolist(),hips=np.round(hl,4).tolist()),open(f'../m-{who}.json','w'))
