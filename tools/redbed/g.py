import json,struct,numpy as np
CT={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1',5122:'<i2',5120:'i1'}; NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
def qm(a,b):
    ax,ay,az,aw=np.moveaxis(np.asarray(a,float),-1,0);bx,by,bz,bw=np.moveaxis(np.asarray(b,float),-1,0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
def qi(a): return np.asarray(a)*np.array([-1,-1,-1,1.])
def qr(q,v):
    q=np.asarray(q,float);v=np.asarray(v,float);u=q[...,:3];t=2*np.cross(u,v);return v+q[...,3:]*t+np.cross(u,t)
def qn(q): return q/np.linalg.norm(q,axis=-1,keepdims=True)
def qbetween(a,b):
    a=a/np.linalg.norm(a,axis=-1,keepdims=True);b=b/np.linalg.norm(b,axis=-1,keepdims=True)
    return qn(np.concatenate([np.cross(a,b),1+(a*b).sum(-1,keepdims=True)],-1)+1e-12)
def qaa(ax,ang):
    ax=np.asarray(ax,float);ang=np.asarray(ang,float)[...,None];return np.concatenate([ax*np.sin(ang/2),np.cos(ang/2)],-1)
def qslerp(a,b,t):
    d=(a*b).sum(-1,keepdims=True);b=np.where(d<0,-b,b);d=np.clip(abs(d),0,1);th=np.arccos(d);s=np.sin(th);t=np.asarray(t,float)
    if t.ndim: t=t[...,None]
    sm=s<1e-4;s=np.where(sm,1,s);return qn(np.where(sm,a*(1-t)+b*t,(np.sin((1-t)*th)*a+np.sin(t*th)*b)/s))
def qcont(q):
    q=q.copy()
    for i in range(1,len(q)):
        f=(q[i]*q[i-1]).sum(-1)<0;q[i][f]*=-1
    return q
class G:
    def __init__(s,p):
        d=open(p,'rb').read()
        if p.endswith('.gltf'):
            s.j=json.loads(d);import os;s.b=open(os.path.join(os.path.dirname(p),s.j['buffers'][0]['uri']),'rb').read()
        else:
            n=struct.unpack('<I',d[12:16])[0];s.j=json.loads(d[20:20+n]);s.b=d[28+n:]
        N=s.j['nodes'];s.par=[-1]*len(N)
        for i,n in enumerate(N):
            for c in n.get('children',[]): s.par[c]=i
        s.t=np.array([n.get('translation',[0,0,0]) for n in N],float);s.r=np.array([n.get('rotation',[0,0,0,1]) for n in N],float);s.sc=np.array([n.get('scale',[1,1,1]) for n in N],float)
        s.name=[n.get('name','') for n in N];s.ix={n:i for i,n in enumerate(s.name)}
        s.order=[];st=[i for i,p in enumerate(s.par) if p<0]
        while st: i=st.pop(0);s.order.append(i);st+=N[i].get('children',[])
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];k=NC[a['type']];dt=np.dtype(CT[a['componentType']]);o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',k*dt.itemsize)
        r=np.lib.stride_tricks.as_strided(np.frombuffer(s.b,np.uint8)[o:],(a['count'],k*dt.itemsize),(st,1)).copy().view(dt).reshape(a['count'],k)
        if a.get('normalized'): r=r/np.iinfo(dt).max
        return r
    def fk(s,r=None,t=None):
        r=s.r[None] if r is None else r;t=np.broadcast_to(s.t,r.shape[:1]+s.t.shape) if t is None else t
        R=np.zeros_like(r);P=np.zeros(r.shape[:2]+(3,))
        for i in s.order:
            p=s.par[i]
            if p<0: R[:,i]=r[:,i];P[:,i]=t[:,i]
            else: R[:,i]=qm(R[:,p],r[:,i]);P[:,i]=P[:,p]+qr(R[:,p],t[:,i])
        return R,P
    def anim(s,name,fps=30):
        a=[a for a in s.j['animations'] if a['name']==name][0];T=max(s.j['accessors'][x['input']]['max'][0] for x in a['samplers']);n=int(round(T*fps))+1;ts=np.arange(n)/fps
        r=np.repeat(s.r[None],n,0);t=np.repeat(s.t[None],n,0)
        for c in a['channels']:
            sm=a['samplers'][c['sampler']];k=s.acc(sm['input'])[:,0];v=s.acc(sm['output']).astype(float);i=c['target']['node'];p=c['target']['path']
            j=np.clip(np.searchsorted(k,ts,side='right')-1,0,max(len(k)-2,0));j2=np.minimum(j+1,len(k)-1);w=np.clip((ts-k[j])/np.maximum(k[j2]-k[j],1e-9),0,1)
            if p=='rotation': r[:,i]=qslerp(qn(v[j]),qn(v[j2]),w)
            elif p=='translation': t[:,i]=v[j]*(1-w[:,None])+v[j2]*w[:,None]
        return r,t
    def skin(s,R,P,mats=False):
        """world vertices per mesh prim for all frames"""
        out=[]
        for n in s.j['nodes']:
            if 'mesh' in n and 'skin' in n:
                sk=s.j['skins'][n['skin']];J=sk['joints'];ib=s.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
                for pr in s.j['meshes'][n['mesh']]['primitives']:
                    A=pr['attributes'];v=s.acc(A['POSITION']).astype(float);j=s.acc(A['JOINTS_0']).astype(int);w=s.acc(A['WEIGHTS_0']).astype(float);out.append((v,j,w,ib,J))
        return out
def writeclips(g,clips,path,fps=30):
    """clips: name->(r[n,J,4] local, t hips[n,3])"""
    b=bytearray();bv=[];ac=[];an=[]
    def add(x,ty):
        x=np.asarray(x,'<f4');bv.append(dict(buffer=0,byteOffset=len(b),byteLength=x.nbytes));b.extend(x.tobytes());a=dict(bufferView=len(bv)-1,componentType=5126,count=len(x),type=ty)
        if ty=='SCALAR': a.update(min=[float(x.min())],max=[float(x.max())])
        ac.append(a);return len(ac)-1
    H=g.ix['Hips'];J=[i for i in g.j['skins'][0]['joints']]
    for nm,(r,t) in clips.items():
        ti=add(np.arange(len(r))/fps,'SCALAR');sa=[];ch=[]
        def tr(i,p,x,ty): sa.append(dict(input=ti,output=add(x,ty)));ch.append(dict(sampler=len(sa)-1,target=dict(node=i,path=p)))
        r=qcont(r)
        for i in J: tr(i,'rotation',r[:,i],'VEC4')
        tr(H,'translation',t,'VEC3');an.append(dict(name=nm,samplers=sa,channels=ch))
    N=[{k:v for k,v in n.items() if k not in('mesh','skin')} for n in g.j['nodes']]
    j=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[i for i,p in enumerate(g.par) if p<0])],nodes=N,animations=an,accessors=ac,bufferViews=bv,buffers=[dict(byteLength=len(b))])
    s=json.dumps(j).encode();s+=b' '*(-len(s)%4)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(s)+len(b))+struct.pack('<II',len(s),0x4E4F534A)+s+struct.pack('<II',len(b),0x004E4942)+bytes(b))
