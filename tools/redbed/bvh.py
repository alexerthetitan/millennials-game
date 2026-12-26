import numpy as np,os,re
from g import *
AX=dict(X=[1,0,0],Y=[0,1,0],Z=[0,0,1])
def load(p,step=2):
    c=p+'.npz'
    if os.path.exists(c): z=np.load(c,allow_pickle=True);return list(z['n']),z['par'],z['off'],z['q'],z['pos']
    L=open(p).read().split('MOTION');names=[];par=[];off=[];ch=[];st=[];end=False
    for l in L[0].splitlines():
        w=l.split()
        if not w: continue
        if w[0] in('ROOT','JOINT'): names.append(w[1]);par.append(st[-1] if st else -1);cur=len(names)-1
        elif w[0]=='End': end=True
        elif w[0]=='{': st.append(cur if not end else -9)
        elif w[0]=='}': 
            if st.pop()==-9: end=False
        elif w[0]=='OFFSET' and not end: off.append([float(x) for x in w[1:4]])
        elif w[0]=='CHANNELS': ch.append(w[2:])
    m=L[1].strip().split('\n',2)[2];n=sum(map(len,ch));M=np.array(m.split(),np.float64).reshape(-1,n)[::step]
    q=np.zeros((len(M),len(names),4));pos=np.zeros((len(M),len(names),3))+np.array(off);o=0
    for i,c in enumerate(ch):
        r=np.tile([0,0,0,1.],(len(M),1))
        for k,x in enumerate(c):
            v=M[:,o+k]
            if 'position' in x: pos[:,i,'XYZ'.index(x[0])]=v
            else: r=qm(r,qaa(AX[x[0]],np.radians(v)))
        q[:,i]=r;o+=len(c)
    np.savez(p+'.npz',n=np.array(names),par=par,off=off,q=q.astype('f4'),pos=pos.astype('f4'));return names,np.array(par),np.array(off),q,pos
def fk(par,q,pos):
    R=np.zeros_like(q,float);P=np.zeros_like(pos,float)
    for i,p in enumerate(par):
        if p<0:R[:,i]=q[:,i];P[:,i]=pos[:,i]
        else:R[:,i]=qm(R[:,p],q[:,i]);P[:,i]=P[:,p]+qr(R[:,p],pos[:,i])
    return R,P/100
