# M-087, from the repo's root: the Proprietara's furniture in one picture (shared/granny/furniture.ts).
import numpy as np, math
from PIL import Image, ImageDraw, ImageFilter
rng=np.random.default_rng(23); S=2; N=1024
def noise(h,w,sy,sx,seed):
    r=np.random.default_rng(seed).random((max(2,h//sy),max(2,w//sx)),dtype=np.float32)
    return np.asarray(Image.fromarray((r*255).astype('uint8')).resize((w,h),Image.BICUBIC),dtype=np.float32)/255-.5
# ---- fabric 1024x640: six repeats across, brown ground, beige raised pattern (ogee bands, honeycomb medallions, small flowers)
tw,th=1024*S/6,640*S/3; W,H=1024*S,640*S
m=Image.new('L',(W,H),0); d=ImageDraw.Draw(m)
def flower(x,y,r,v=255):
    for k in range(6):
        a=k*math.pi/3+.5; d.ellipse([x+math.cos(a)*r-r*.62,y+math.sin(a)*r-r*.62,x+math.cos(a)*r+r*.62,y+math.sin(a)*r+r*.62],fill=v)
    d.ellipse([x-r*.38,y-r*.38,x+r*.38,y+r*.38],fill=0)
for i in range(-1,8):
    for j in range(-1,8):
        cx=(i+(.5 if j%2 else 0))*tw; cy=j*th/2
        # scalloped ogee outline round this medallion
        for s in (-1,1):
            for q in range(26):
                t=q/25; y=cy-th*.5+t*th; w=tw*(.25-.25*math.cos(2*math.pi*t)); r=(6.5+3.2*math.sin(q*2.1))*S
                x=cx+s*w; d.ellipse([x-r,y-r*.85,x+r,y+r*.85],fill=235)
        # honeycomb heart
        for a in range(-3,4):
            for b in range(-3,4):
                x=cx+(a+(b%2)*.5)*8.6*S; y=cy+b*8.6*S
                if abs(x-cx)/(24*S)+abs(y-cy)/(31*S)<1: d.ellipse([x-3.4*S,y-3.4*S,x+3.4*S,y+3.4*S],fill=215)
        for k in range(20):
            a=k*2*math.pi/20; x=cx+math.cos(a)*31*S; y=cy+math.sin(a)*40*S; d.ellipse([x-3.6*S,y-3.6*S,x+3.6*S,y+3.6*S],fill=240)
        flower(cx,cy-60*S,7.5*S); flower(cx,cy+60*S,7.5*S)
        for s in (-1,1):
            flower(cx+s*47*S,cy,5.6*S)
            for q in range(5): x=cx+s*(38-q*3)*S; y=cy+(34+q*7)*S; d.ellipse([x-4*S,y-2.6*S,x+4*S,y+2.6*S],fill=225)
m=m.resize((1024,640),Image.LANCZOS); a=np.asarray(m.filter(ImageFilter.GaussianBlur(.6)),dtype=np.float32)/255
weave=(np.sin(np.arange(640)[:,None]*math.pi/1.5)*.03+np.sin(np.arange(1024)[None]*math.pi/2)*.03).astype(np.float32)
hi=np.asarray(m.filter(ImageFilter.GaussianBlur(1.6)),dtype=np.float32)/255; relief=(np.roll(hi,(2,1),(0,1))-np.roll(hi,(-2,-1),(0,1)))
g=np.array([104,66,43],np.float32); b=np.array([186,158,120],np.float32)
f=(g+(b-g)*a[...,None])*(1+weave+noise(640,1024,2,2,1)*.16+noise(640,1024,120,120,2)*.14-relief*.34)[...,None]
out=np.zeros((N,N,4),np.uint8); out[...,3]=255; out[:640,:,:3]=f.clip(0,255)
# ---- lace 512x256 (y 640..896, x 0..512): crocheted runner, alpha
k=4; L=Image.new('L',(512*k,256*k),0); q=ImageDraw.Draw(L)
def ring(x,y,r,w): q.ellipse([(x-r)*k,(y-r)*k,(x+r)*k,(y+r)*k],outline=255,width=int(w*k))
def dot(x,y,r): q.ellipse([(x-r)*k,(y-r)*k,(x+r)*k,(y+r)*k],fill=255)
def line(x0,y0,x1,y1,w): q.line([x0*k,y0*k,x1*k,y1*k],fill=255,width=int(w*k))
x0,y0,x1,y1=20,20,492,236
for i in range(25): x=x0+i*(x1-x0)/24; line(x,y0,x,y1,2.2)
for i in range(12): y=y0+i*(y1-y0)/11; line(x0,y,x1,y,2.2)
for x in range(25):
    for y in range(12):
        X=x0+x*(x1-x0)/24; Y=y0+y*(y1-y0)/11
        if x in(0,1,23,24) or y in(0,1,10,11): dot(X,Y,5.4)
sx=(x1-x0)/24; sy=(y1-y0)/11
def cell(i,j): q.rectangle([(x0+i*sx)*k,(y0+j*sy)*k,(x0+(i+1)*sx)*k,(y0+(j+1)*sy)*k],fill=255)
for c in (4,11.5,19):       # filet flowers, filled squares
    for i,j in ((0,-3),(-1,-2),(0,-2),(1,-2),(-3,-1),(-2,-1),(0,-1),(2,-1),(3,-1),(-3,0),(-2,0),(-1,0),(1,0),(2,0),(3,0),(-3,1),(-2,1),(0,1),(2,1),(3,1),(-1,2),(0,2),(1,2),(0,3)): cell(int(c)+i,5+j)
for i in (8,15): 
    for j in (3,4,5,6,7): cell(i,j) if j%2 else (cell(i-1,j),cell(i+1,j))
for i in range(24): x=x0+(i+.5)*sx; [ (ring(x,y,9,3.4),dot(x,y+s*10,3.2)) for y,s in((y0-4,-1),(y1+4,1))]
for i in range(11): y=y0+(i+.5)*sy; [ (ring(x,y,9,3.4),dot(x+s*10,y,3.2)) for x,s in((x0-4,-1),(x1+4,1))]
la=np.asarray(L.resize((512,256),Image.LANCZOS)); sh=(np.asarray(Image.fromarray(la).filter(ImageFilter.GaussianBlur(1.2)),dtype=np.float32)/255)
col=np.array([233,222,196],np.float32)*(.70+.32*sh+noise(256,512,2,2,5)*.12)[...,None]
out[640:896,:512,:3]=col.clip(0,255); out[640:896,:512,3]=la
# ---- wood
def wood(h,w,base,dark,seed,streak=5):
    y=np.arange(h)[:,None]+noise(h,w,h//2,w//3,seed)*26
    g=np.sin(y*.55)*.10+np.sin(y*1.7+1)*.07+noise(h,w,2,90,seed+1)*.55+noise(h,w,2,300,seed+2)*.5
    c=np.array(base,np.float32); e=np.array(dark,np.float32); t=(.5+g).clip(0,1)[...,None]; return c*(1-t)+e*t
out[640:896,640:1024,:3]=wood(256,384,(132,90,57),(92,59,36),11).clip(0,255)
out[896:1024,:,:3]=wood(128,1024,(92,43,25),(43,19,12),31).clip(0,255)
# ---- the Diamant's control panel 128x256 (x 512..640)
P=Image.new('RGB',(512,1024),(58,56,54)); q=ImageDraw.Draw(P)
q.rectangle([6,6,506,1018],outline=(120,117,110),width=8)
for y in range(700,985,16): q.line([30,y,482,y],fill=(30,29,28),width=7)
q.ellipse([106,690,406,990],fill=(40,39,38))
for r in range(140,10,-26): q.ellipse([256-r,840-r,256+r,840+r],outline=(96,94,90),width=7)
for x,y,r in((330,180,86),(330,400,86)):
    q.ellipse([x-r,y-r,x+r,y+r],fill=(20,20,20),outline=(172,168,158),width=7)
    for t in range(24): 
        an=t*math.pi/12; q.line([x+math.cos(an)*r*.80,y+math.sin(an)*r*.80,x+math.cos(an)*r*.93,y+math.sin(an)*r*.93],fill=(214,210,198),width=5)
    q.ellipse([x-r*.55,y-r*.55,x+r*.55,y+r*.55],fill=(74,72,70)); q.line([x-12,y+40,x+14,y-42],fill=(226,222,210),width=16)
for i,y in enumerate((120,225,330,440)): q.ellipse([84,y-32,148,y+32],fill=(18,18,18) if i<3 else (150,28,22),outline=(120,117,110),width=5)
q.line([40,535,470,535],fill=(170,166,156),width=7); q.line([40,650,470,650],fill=(120,117,110),width=5)
from PIL import ImageFont
import glob
F=next((x for x in glob.glob('/usr/share/fonts/**/*erif*old*.ttf',recursive=True)),None) or glob.glob('/usr/share/fonts/**/*.ttf',recursive=True)[0]
q.text((256,593),'DIAMANT',font=ImageFont.truetype(F,74),fill=(226,222,210),anchor='mm')
out[640:896,512:640,:3]=np.asarray(P.resize((128,256),Image.LANCZOS))
out[992:1024,992:1024,:3]=255
im=Image.fromarray(out); im.save('shared/stairwell/parlour.webp',quality=88,alpha_quality=90,method=4,exact=True); im.resize((512,512),Image.LANCZOS).save('shared/stairwell/parlour_phone.webp',quality=84,alpha_quality=88,method=4,exact=True)
