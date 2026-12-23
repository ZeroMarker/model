"""Rasterize public outdoor space in viewer X/Z. One cell per drawing unit."""
import json
from pathlib import Path
import numpy as np
from scipy.ndimage import label
from PIL import Image,ImageDraw
from shapely import MultiPoint

root=Path('output')
def read(name):return json.loads((root/name).read_text('utf8'))
surface=read('xtu-terrain/surface.json')
sites=read('xtu-terrain/sites.json')
plants=read('xtu-landscape/landscape.json')
streets=read('xtu-streets/streets.json')
W,H=1024,1152
img=Image.new('L',(W,H))
draw=ImageDraw.Draw(img)
def point(x,y,*args):return (round(x)+512,840-round(y))
def poly(v,value):draw.polygon([point(*p) for p in v],value)
def disk(x,y,r):
    u,v=point(x,y)
    draw.ellipse((u-r,v-r,u+r,v+r),0)
for layer in ['Park','Track','Field','Stone','Road','Lake']:
    for face in surface['layers'][layer]:
        poly([surface['vertices'][i] for i in face],dict(Road=2,Stone=3,Lake=0).get(layer,1))
for spec in (plants,streets):
    for name,m in spec['models'].items():
        if name not in ['步道','琴湖游道','泊位铺装']:continue
        for face in m['faces']:
            if len(face)==4:poly([m['v'][i] for i in face[1:]],3)
bridge=next(v for v in plants['items'] if '栈桥' in v[0])
_,x,y,z,_,angle=bridge
length=read('xtu-landscape/stats.json')['length_units']
u=np.array([np.cos(angle),np.sin(angle)])
n=np.array([-u[1],u[0]])
poly([np.array([x,y])+u*t+n*k for t,k in [(-1,-1.1),(length+1,-1.1),(length+1,1.1),(-1,1.1)]],3)
for v in sites['pads'].values():
    poly(MultiPoint(v).convex_hull.buffer(.6).exterior.coords,0)
# Keep the gate openings clear and block the monument, planting beds and pillars.
for x in (-14,-6,-4,4,6,14):disk(x,0,1)
disk(4,-80,5)
for x1,y1,x2,y2 in [(-10,-61,14,-19),(-6.5,-136,18.5,-90)]:
    poly([(x1,y1),(x1,y2),(x2,y2),(x2,y1)],0)
removed=set(streets['remove'])
for spec in (plants,streets):
    for i,(key,x,y,z,s,a) in enumerate(spec['items']):
        if spec is plants and i in removed:continue
        g=spec['models'][key]['group']
        if g in ('trees','lamp','sign','bench','car'):
            disk(x,y,1 if g in ('car','bench','trees') else 0)
            if g in ('lamp','sign'):img.putpixel(point(x,y),0)
grid=np.asarray(img).copy()
grid[[0,-1],:]=0
grid[:,[0,-1]]=0
labels,_=label(grid>0)
start=point(-33,236)
assert grid[start[1],start[0]]
grid[labels!=labels[start[1],start[0]]]=0
flat=grid.ravel()
cuts=np.r_[0,np.flatnonzero(np.diff(flat))+1,len(flat)]
runs=((np.diff(cuts)<<2)+flat[cuts[:-1]]).tolist()
out=root/'xtu-walk'
out.mkdir(exist_ok=True)
(out/'grid.json').write_text(json.dumps(dict(w=W,h=H,runs=runs,start=[-33,-236]),separators=(',',':')),'utf8')
print('reachable cells',np.bincount(flat),'runs',len(runs))
for name,x,y in [('gate',0,0),('lib',-13,240),('bridge',277,261),('office',51,95),('teach1',40,160)]:
    a,b=point(x,y)
    print(name,grid[b,a],np.count_nonzero(grid[b-6:b+7,a-6:a+7]))
