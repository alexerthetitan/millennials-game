"""The blanket with Blender's own cloth (folds, touches itself), over capsules round the bones of motion3 and the real bed's heights.
blender -b --factory-startup -P blanket.py -- OUT FRAMES   Out: OUT.bin (int16 mm, every 2nd frame), OUT.json"""
import bpy,sys,json,time,math
import numpy as np
from mathutils import Vector,Quaternion
a=sys.argv[sys.argv.index('--')+1:];OUT=a[0];N=int(a[1])
z=np.load('../motion3.npz');P=z['P'].astype(float);ix={n:i for i,n in enumerate(z['names'])};P=np.stack([P[...,0],-P[...,2],P[...,1]],-1)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc=bpy.context.scene;PRE=50;sc.render.fps=30;sc.frame_start=1;sc.frame_end=PRE+N
def obj(name,v,f):
    m=bpy.data.meshes.new(name);m.from_pydata([tuple(map(float,x)) for x in v],[],f);m.update();o=bpy.data.objects.new(name,m);sc.collection.objects.link(o);return o
def collider(o,fr,th=.010):
    o.modifiers.new('c','COLLISION');s=o.collision;s.thickness_outer=th;s.thickness_inner=.06;s.cloth_friction=fr;s.damping=.6
# bed and floor
G=np.array(json.load(open('../grid.json')));G[G>.72]=.56;pad=30;G=np.pad(G,pad);nx,nz=G.shape
v=[(1.9+(i-pad)*.03,-(.4+(j-pad)*.03),G[i,j]) for i in range(nx) for j in range(nz)];f=[(i*nz+j,i*nz+j+1,(i+1)*nz+j+1,(i+1)*nz+j) for i in range(nx-1) for j in range(nz-1)]
bed=obj('bed',v,f);
if bed.data.polygons[0].normal.z<0: bed.data.flip_normals()
collider(bed,45)
CAP=[('Hips','Spine',.135),('Spine','Chest',.135),('Chest','UpperChest',.145),('UpperChest','Neck',.10),('LeftShoulder','LeftUpperArm',.075),('RightShoulder','RightUpperArm',.075),('Neck','Head',.07),
 ('LeftUpperArm','LeftLowerArm',.055),('RightUpperArm','RightLowerArm',.055),('LeftLowerArm','LeftHand',.045),('RightLowerArm','RightHand',.045),('LeftHand','LeftMiddleDistal',.035),('RightHand','RightMiddleDistal',.035),
 ('Hips','LeftUpperLeg',.12),('Hips','RightUpperLeg',.12),('LeftUpperLeg','LeftLowerLeg',.088),('RightUpperLeg','RightLowerLeg',.088),('LeftLowerLeg','LeftFoot',.06),('RightLowerLeg','RightFoot',.06),('LeftFoot','LeftToes',.07),('RightFoot','RightToes',.07)]
A=[P[:,ix[x]] for x,y,r in CAP];B=[P[:,ix[y]] for x,y,r in CAP];R=[r+.016 for *_,r in CAP]
up=P[:,ix['Head']]-P[:,ix['Neck']];up/=np.linalg.norm(up,axis=1,keepdims=True);A.append(P[:,ix['Head']]+up*.05);B.append(P[:,ix['Head']]+up*.12);R.append(.128)
for c,(p,q,r) in enumerate(zip(A,B,R)):
    L=float(np.linalg.norm(q-p,axis=1).mean());S=14;rings=[(-math.pi/2+math.pi/2*k/4,0.) for k in range(1,5)]+[(math.pi/2*k/4,L) for k in range(0,4)]
    v=[(0,0,-r)]+[(r*math.cos(t)*math.cos(2*math.pi*s/S),r*math.cos(t)*math.sin(2*math.pi*s/S),r*math.sin(t)+l) for t,l in rings for s in range(S)]+[(0,0,L+r)];n=len(rings);last=len(v)-1
    f=[(0,1+(s+1)%S,1+s) for s in range(S)]+[(1+k*S+s,1+k*S+(s+1)%S,1+(k+1)*S+(s+1)%S,1+(k+1)*S+s) for k in range(n-1) for s in range(S)]+[(last,1+(n-1)*S+s,1+(n-1)*S+(s+1)%S) for s in range(S)]
    o=obj(f'cap{c}',v,f);o.rotation_mode='QUATERNION';d=Vector((q-p)[0]);w=Vector((0,0,1)).rotation_difference(d);old=d
    for i in range(N):
        d=Vector((q-p)[i]);w=old.rotation_difference(d)@w;w.normalize();old=d;o.location=Vector(p[i]);o.rotation_quaternion=w;fr=PRE+1+i
        o.keyframe_insert('location',frame=fr);o.keyframe_insert('rotation_quaternion',frame=fr)
    collider(o,14)
D=.028;NX,NZ=62,85;rng=np.random.default_rng(3)
def way(s):   # along the bed: flat over him, down behind his feet, the end tucked in on the mattress, the rest hangs
    for L,dz,dy in((1.76,1,0),(.436,.11,-.994),(.12,1,0),(9,0,-1)):
        if s<=L: return dz*s,dy*s
        yield_z.append(dz*L);yield_y.append(dy*L);s-=L
def at(j):
    global yield_z,yield_y
    yield_z,yield_y=[],[];dz,dy=way(j*D);return .60+sum(yield_z)+dz,1.0+sum(yield_y)+dy
RO=[at(j) for j in range(NZ)];v=[(2.28+i*D,-RO[j][0],RO[j][1]+rng.normal(0,.002)) for i in range(NX) for j in range(NZ)];f=[(i*NZ+j,(i+1)*NZ+j,(i+1)*NZ+j+1,i*NZ+j+1) for i in range(NX-1) for j in range(NZ-1)]
cl=obj('blanket',v,f);m=cl.modifiers.new('cloth','CLOTH');s=m.settings;s.quality=int(a[2]);s.mass=.35;s.air_damping=1.4;s.tension_stiffness=s.compression_stiffness=18;s.shear_stiffness=6;s.bending_stiffness=.7
s.tension_damping=s.compression_damping=8;s.shear_damping=6;s.bending_damping=.6;k=m.collision_settings;k.collision_quality=int(a[3]);k.distance_min=.010;k.use_self_collision=True;k.self_distance_min=.011;k.self_friction=6
vg=cl.vertex_groups.new(name='tuck');tu=[i*NZ+j for i in range(NX) for j in range(NZ) if 2.41<RO[j][0]<2.52 and RO[j][1]<.6 and 2.28+i*D<3.6];vg.add(tu,1.,'REPLACE');s.vertex_group_mass='tuck';print('FR tucked',len(tu),'hem',RO[-1])
m.point_cache.frame_start=1;m.point_cache.frame_end=PRE+N
out=[];t0=time.time();co=np.empty(NX*NZ*3,np.float32)
for fr in range(1,PRE+N+1):
    sc.frame_set(fr);e=cl.evaluated_get(bpy.context.evaluated_depsgraph_get());e.data.vertices.foreach_get('co',co);i=fr-PRE-1
    if i>=0 and i%2==0: q=co.reshape(-1,3);out.append(np.round(np.stack([q[:,0],q[:,2],-q[:,1]],-1)*1000).astype(np.int16))
    if fr%50==0 and out: np.stack(out).tofile(OUT+'.bin');json.dump(dict(nx=NX,nz=NZ,frames=len(out),step=2),open(OUT+'.json','w'))
    if fr%50==0: q=co.reshape(NX,NZ,3);print('FR',i,'%.0fs'%(time.time()-t0),'z %.2f..%.2f'%(q[...,2].min(),q[...,2].max()),'x..%.2f'%q[...,0].max(),'stretch %.2f'%(np.linalg.norm(np.diff(q,axis=0),axis=-1).max()/D),flush=True)
np.stack(out).tofile(OUT+'.bin');json.dump(dict(nx=NX,nz=NZ,frames=len(out),step=2),open(OUT+'.json','w'));print('DONE',len(out))
