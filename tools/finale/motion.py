# The tracked takes as directions in the person's own frame (left, up, front), 30 a second: motion.py -> takes.json
import numpy as np, json
from scipy.ndimage import gaussian_filter1d as sm, median_filter as mf
out={}
n=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True)
def take(to,name,a,b,sig,turn=0,legs=True):
    o=np.load(f'm2r/{name}.npy'); W=o[:,:,2:5]; W=sm(mf(W,size=(5,1,1)),sig,axis=0); W=W[int(a*30):int(b*30)+1]
    P=np.stack([W[...,0],-W[...,1],-W[...,2]],-1)
    if turn is None: # what the chest looks at in the take's last third is its front
        s=P[-len(P)//3:,11]-P[-len(P)//3:,12]; turn=np.arctan2(s[:,2].mean(),s[:,0].mean())
    else: turn=np.radians(turn)
    c,s=np.cos(turn),np.sin(turn); P=np.stack([P[...,0]*c+P[...,2]*s,P[...,1],-P[...,0]*s+P[...,2]*c],-1)
    d=dict(hips=n(P[:,23]-P[:,24]),chest=n(P[:,11]-P[:,12]),torso=n((P[:,11]+P[:,12]-P[:,23]-P[:,24])),ears=n(P[:,7]-P[:,8]),nose=n(P[:,0]-(P[:,7]+P[:,8])/2),
        eL=n(P[:,13]-P[:,11]),wL=n(P[:,15]-P[:,13]),eR=n(P[:,14]-P[:,12]),wR=n(P[:,16]-P[:,14]))
    if legs: d|=dict(kL=n(P[:,25]-P[:,23]),fL=n(P[:,27]-P[:,25]),kR=n(P[:,26]-P[:,24]),fR=n(P[:,28]-P[:,26]))
    out[to]={k:np.round(v,3).tolist() for k,v in d.items()}
    print(to,len(P),'turn',round(float(np.degrees(turn))))
    for k in d: print('  ',k,np.round(d[k][::max(1,len(P)//5)],2).tolist())
take('Seized','grab',.35,1.85,1.6,None); take('Struggle','strug',.36,4.1,2.2,None,legs=False)
json.dump(out,open('m2r/takes.json','w'))
