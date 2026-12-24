# The blown-glass fish's picture: milky glass with cobalt, oxblood and amber streaks, length = u (mouth at 0), round = v. It tiles in v.
import random
from PIL import Image,ImageDraw,ImageFilter
random.seed(7); W,H=1024,512
im=Image.new('RGB',(W,H),(150,154,162)); d=ImageDraw.Draw(im)
C=[(18,34,150)]*5+[(30,62,176)]*4+[(70,16,20)]*6+[(36,10,16)]*3+[(186,190,196)]*6+[(214,120,30)]*1+[(222,196,50)]*1
import math
for i in range(820):
    x,y=random.uniform(-40,W),random.uniform(0,H); u=x/W
    slant=(1.05*(1-u/.45) if u<.45 else 0)+.12          # they wind round the head and run straight to the tail
    L=random.uniform(40,120)*(1.0 if u<.5 else 1.2); w=random.uniform(7,19); c=random.choice(C); c=tuple(max(0,min(255,v+random.randint(-8,8))) for v in c)
    pts=[]; 
    for s in (1,-1):
        for k in range(9):
            t=k/8 if s==1 else 1-k/8; r=w*math.sin(math.pi*t)**.7*s/2
            px=x+(t-.5)*L*math.cos(slant)-r*math.sin(slant); py=y+(t-.5)*L*math.sin(slant)+r*math.cos(slant)+4*math.sin(t*5+i); pts.append((px,py))
    for o in (-H,0,H): d.polygon([(a,b+o) for a,b in pts],fill=c)
im=im.filter(ImageFilter.GaussianBlur(1.6))
im.resize((512,256),Image.LANCZOS).save('shared/stairwell/glass_fish.webp',quality=86); im.resize((256,128),Image.LANCZOS).save('shared/stairwell/glass_fish_phone.webp',quality=82)
