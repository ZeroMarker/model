"""Create original periodic detail maps and a transparent branch atlas."""
from pathlib import Path
import json, math, random
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image,ImageDraw,ImageFilter
from shapely import MultiPoint

out=Path('output/xtu-real')
out.mkdir(exist_ok=True)
rng=np.random.default_rng(1958)
N=2048
def noise(size):
    a=rng.standard_normal((size,size),dtype=np.float32)
    tile=np.tile(a,(3,3)) if size<64 else np.pad(a,3,mode='wrap')
    pad=(len(tile)-size)//2
    return np.asarray(Image.fromarray(tile).resize((N,N),Image.Resampling.BICUBIC,box=(pad,pad,pad+size,pad+size)))
def store(name,field):
    Image.fromarray(np.clip(field,0,255).astype('uint8')).save(out/name,quality=92,subsampling=0)
grain=noise(N)
sand=noise(920)
aggregate=noise(440)
mottle=noise(68)
base=128+grain*14+sand*13+aggregate*9+mottle*7+noise(12)*7
# R mineral render, G pebbled bitumen, B weathered wood grain.
stone=base+np.where(grain>1.55,22,0)
road=base+aggregate*19+sand*16+np.where(aggregate>1.38,25,0)
y,x=np.mgrid[:N,:N].astype('float32')*(math.tau/N)
rings=np.sin(x*96+4*np.sin(y*4+x*2)+mottle*.82+noise(9)*2.7)
timber=128+noise(14)*11+mottle*9+grain*6+rings*21+np.sin(x*563+5*rings)*10
store('surfaces.jpg',np.stack([stone,road,timber],axis=-1))
grass=base+noise(34)*15+noise(8)*12+aggregate*11
turf=Image.fromarray(np.clip(grass,0,255).astype('uint8'))
r=random.Random(1991)
pen=ImageDraw.Draw(turf)
for _ in range(185000):
    a=r.randrange(N);b=r.randrange(N);v=r.randrange(62,198)
    dx=r.randint(-6,6);dy=r.randint(-8,8)
    pen.line((a,b,a+dx,b+dy),v,width=r.choice([1,1,2]))
turf.save(out/'grass.jpg',quality=91)
# Outdoor ambient contact term. Preserve different radii at walls and small objects.
mask=Image.new('L',(2048,2304))
draw=ImageDraw.Draw(mask)
def load(path):return json.loads(Path('output/'+path).read_text('utf8'))
for v in load('xtu-terrain/sites.json')['pads'].values():
    poly=MultiPoint(v).convex_hull
    draw.polygon([((x+512)*2,(840-y)*2) for x,y in poly.exterior.coords],fill=255)
ao=np.array(mask,dtype='float32')
field=gaussian_filter(ao,3)*.58+gaussian_filter(ao,13)*.42
for key,x,y,z,s,t in load('xtu-streets/streets.json')['items']:
    if key not in ['庭院路灯','木条座椅','步行导向'] and not key.startswith('小车'):continue
    a,b=round((x+512)*2),round((840-y)*2)
    field[b-1:b+2,a-1:a+2]+=110
store('contact.png',255-.59*gaussian_filter(field,1.1))

# Three broadleaf variations and drooping fronds, each in a padded atlas cell.
atlas=Image.new('RGBA',(2048,2048))
for k in range(4):
    tile=Image.new('RGBA',(1024,1024))
    d=ImageDraw.Draw(tile)
    def leaf(a,b,angle,size,tone):
        u=math.cos(angle)*size;v=math.sin(angle)*size
        w=.11 if k==3 else .29
        mid=(a+u*.5,b+v*.5)
        d.polygon([(a,b),(a+u*.26-v*w,b+v*.26+u*w),(a+u*.7-v*w*.84,b+v*.7+u*w*.84),(a+u,b+v),(a+u*.52+v*w,b+v*.52-u*w)],(tone,tone,tone,255))
        d.line([(a,b),mid],(min(255,tone+29),)*3+(255,),width=2)
    for j in range(54):
        phi=r.uniform(-1.33,1.33)
        dist=r.random()**.53
        end=(512+math.sin(phi)*dist*411,466-math.cos(phi)*dist*338+r.randint(-30,135))
        if k==3:end=(r.randint(126,898),r.randint(610,930))
        start=(512,62 if k==3 else 945)
        bend=(end[0]*.55+start[0]*.45,end[1]*.42+start[1]*.58)
        d.line([start,bend,end],(105,102,91,255),width=4)
        for n in range(40):
            f=r.uniform(.06,1)
            a=bend[0]*(1-f)+end[0]*f+r.gauss(0,24)
            b=bend[1]*(1-f)+end[1]*f+r.gauss(0,24)
            leaf(a,b,r.uniform(.8,2.34) if k==3 else phi+r.uniform(-3,.24),r.uniform(34,78),r.randint(132,255))
    atlas.paste(tile,((k%2)*1024,(k//2)*1024))
atlas.save(out/'branches.png')
atlas.save(out/'branches.webp',quality=89,method=4)

# Neutral albedo maps for the exported PBR materials. Existing vertex colours
# supply the facade paint; these maps carry seams, pores and local staining.
iy,ix=np.indices((N,N))
for name,cols,rows in [('masonry',32,64),('cladding',8,12),('oak',1,1)]:
    u=(ix*cols/N+(.5*(iy*rows//N%2) if name=='masonry' else 0))%1
    v=(iy*rows/N)%1
    joint=np.minimum(np.minimum(u,1-u)/cols,np.minimum(v,1-v)/rows)*N
    randomTile=noise(rows)
    if name=='oak':
        height=.3*(timber-128)
        albedo=219+height*1.6
    else:
        height=np.clip(joint/3,0,1)*13+.037*(stone-128)
        albedo=222+.33*(stone-128)+5*randomTile-55*np.maximum(0,1-joint/2.5)
    store(name+'.jpg',np.repeat(albedo[:,:,None],3,axis=2))
    if name!='oak':
        dx,dy=[(np.roll(height,1,ax)-np.roll(height,-1,ax))*.036 for ax in (1,0)]
        normal=np.stack([dx,dy,np.ones_like(dx)],axis=-1)
        normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
        store(name+'-normal.jpg',normal*127+128)
