# mov2rig's pose model over a piece of a film, the picture turned upright first. cap.py NAME T0 T1 ROLL CX CY SIZE [CX CY SIZE at the end]
import sys; sys.path.insert(0,'mov2rig/scripts')
import cv2,numpy as np,capture as C
M='/Users/xer/UnityProjects/Millennials_Game/logs/m174/py/lib/python3.11/site-packages/mediapipe/modules/pose_landmark/pose_landmark_full.tflite'
s=open('mov2rig/scripts/capture.py').read().split("def model(path):")[1].split("def spans")[0].replace("return np.column_stack((pt, -b[:, 2], conf))","return np.column_stack((pt, b, conf))").replace("a[:, 0] = 255 - a[:, 0]","a[:, 0] = 255 - a[:, 0]\n            b[:, 0] = -b[:, 0]")
ns=dict(C.__dict__); exec("def model(path):"+s,ns); f=ns['model'](M)
name,t0,t1,roll=sys.argv[1],*map(float,sys.argv[2:5]); box=np.array(list(map(float,(a for a in sys.argv[5:] if a!='--rep'))),float).reshape(-1,3)
c=cv2.VideoCapture(__import__('os').environ.get('FILM','film/notld.mp4')); c.set(cv2.CAP_PROP_POS_MSEC,t0*1000); fps=30; n=int((t1-t0)*fps); out=[]; vis=[]; P=500
L=[(11,12),(11,13),(13,15),(12,14),(14,16),(11,23),(12,24),(23,24),(23,25),(24,26),(25,27),(26,28),(0,11),(0,12)]
for i in range(n):
    ok,im=c.read()
    if not ok: break
    im=cv2.copyMakeBorder(im,P,P,P,P,cv2.BORDER_REPLICATE if '--rep' in sys.argv else cv2.BORDER_CONSTANT); h,w=im.shape[:2]
    im=cv2.warpAffine(im,cv2.getRotationMatrix2D((w/2,h/2),roll,1),(w,h)); im=cv2.createCLAHE(3,(8,8)).apply(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)); im=cv2.cvtColor(im,cv2.COLOR_GRAY2BGR)
    b=box[0]+(box[-1]-box[0])*i/max(1,n-1); b=(b[0]+w/2,b[1]+h/2,b[2])
    p=f(im,b,False);q=f(im,b,True);k=q[:,5:]/(p[:,5:]+q[:,5:]+1e-6);far=np.linalg.norm(p[:,:2]-q[:,:2],axis=1)>.07*b[2];k[far]=k[far]>.5;o=p*(1-k)+q*k; out.append(o)
    if i%max(1,n//24)==0 and len(vis)<24:
        g=im.copy()
        for u,v in L: cv2.line(g,tuple(int(t) for t in o[u,:2]),tuple(int(t) for t in o[v,:2]),(60,60,255) if u%2 and v%2 else (255,160,0),3)
        a=int(b[2]*.62); y,x=int(b[1]),int(b[0]); g=cv2.resize(g[max(0,y-a):y+a,max(0,x-a):x+a],(330,330)); cv2.putText(g,f'{i/fps:.2f}',(5,24),0,.8,(0,255,255),2); vis.append(g)
o=np.array(out); np.save(f'{name}.npy',o); vis+= [np.zeros_like(vis[0])]*(24-len(vis)); cv2.imwrite(f'{name}.jpg',np.vstack([np.hstack(vis[k:k+8]) for k in range(0,24,8)])); print(name,o.shape,'conf',{j:round(float(o[:,j,5].mean()),2) for j in (0,11,12,13,14,15,16,23,24)})
