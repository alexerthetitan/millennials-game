"""Takes the shiver out of the blanket: a short smoothing over time, a light one over its surface."""
import numpy as np,json
J=json.load(open('../bl.json'));c=np.fromfile('../bl.bin',np.int16).reshape(J['frames'],J['nx'],J['nz'],3).astype('f4')
def st(c):
    v=np.linalg.norm(np.diff(c,axis=0),axis=-1);a=np.linalg.norm(np.diff(c,2,axis=0),axis=-1);return 'move max/frame mm',np.sort(v.max((1,2)))[-6:].round(),'at s',(np.argsort(v.max((1,2)))[-6:]/15).round(1),'shiver p99 mm',np.percentile(a,99).round(1),'rest (14-22 s)',np.percentile(a[210:330],99).round(1)
print(st(c));w=np.array([.06,.24,.4,.24,.06]);p=np.pad(c,((2,2),(0,0),(0,0),(0,0)),'edge');c=sum(w[k]*p[k:k+len(c)] for k in range(5))
for _ in range(1):
    q=np.pad(c,((0,0),(1,1),(1,1),(0,0)),'edge');c=.6*c+.1*(q[:,2:,1:-1]+q[:,:-2,1:-1]+q[:,1:-1,2:]+q[:,1:-1,:-2])
print(st(c));np.round(c).astype(np.int16).tofile('../bl.bin')
