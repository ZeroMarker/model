"""Meter-space placements and pedestrian graph for the integrated campus."""
import sys,json,math
from pathlib import Path
sys.path.extend(['output/xtu-tools/geo','output/xtu-tools/python'])
import shapely as S
from shapely.geometry import Polygon,LineString,Point,box
from shapely.affinity import affine_transform
import numpy as np
from scipy.ndimage import label
out=Path('output/xtu-fusion')
out.mkdir(exist_ok=True)
read=lambda path:json.loads(Path(path).read_text('utf8'))
d=read('output/xtu-register/scene.json')
old=read('output/xtu-match/web/manifest.json')
f=d['fusion']={'sites':[],'plans':old['plans']}
# Map centre (east,north), scales in local width/height/depth, and local wall outlines.
hero={
 651524248:('lib',22,-4,1.38,1.32,1.36,[(-30.5,-11,30.5,11),(-43.5,-5,-30.5,13),(30.5,-5,43.5,13),(-7.5,-13.15,7.5,-7)]),
 198114623:('teach1',104.9,-143.25,1.53,1.35,1.52,[(-40,-6.5,40,6.5)]),
 198114620:('office',154,-240,1.04,1.26,1.04,[(-36.5,-8,-4,14),(-4,-9.3,7.5,5.6),(7.5,-8,36.5,8)]),
 198118464:('teach2',-290,1.5,1.15,1.32,1.36,[(-37,-6.5,37,6.5)]),
 651480740:('teach3',-91.3,466,1.32,1.36,1.02,[(-47.5,-7,47.5,7),(-39.5,-19,-28.5,-7),(28.5,-19,39.5,-7)])
}
# A single surface for buildings, traffic and camera elevation. Ease platforms into the DSM.
z=np.array(d['ground'])
xx,yy=np.meshgrid(np.arange(-780,901,6),np.arange(-1020,961,6))
def height(x,y):return float(z[round((y+1020)/6),round((x+780)/6)]-45)
def level(x,y,area,margin):
 base=height(x,y)
 mask=(abs(xx-x)<155)&(abs(yy-y)<250)
 w=np.clip(1-(S.distance(area,S.points(xx[mask],yy[mask]))-margin)/19,0,1)
 z[mask]+=w*(base+45-z[mask])
 return base
gx,gy=d['gate']
gate=box(gx-22,gy-156,gx+26,gy+9)
f['gateBase']=level(gx,gy,gate,12)
blocks=[];reserved=[gate];plates=[]
for id,name,ring,n,kind,L,W,az in d['blocks']:
 p=Polygon(ring)
 angle=math.radians(90-az)
 if id in hero:
  key,x,y,sx,sy,sz,walls=hero[id]
  c,s=math.cos(angle),math.sin(angle)
  def transform(poly):return affine_transform(poly,[sx*c,-sz*s,sx*s,sz*c,x,y])
  shapes=[box(*r) for r in walls]
  if key=='office':
   edge=[(36-28*math.cos(a),-8-17*math.sin(a)) for a in np.linspace(0,math.pi/2,17)]
   shapes.append(Polygon(edge+[(36,-8)]).buffer(1.35))
  p=transform(S.union_all(shapes))
  apron=transform(box(-9,-(31 if key=='lib' else 29 if key=='office' else 17),10,-5))
  pad=p.union(apron)
  reserved.append(apron.buffer(2))
  base=level(x,y,pad,13)
  plates.append((pad,base))
  f['sites'].append(dict(id=id,key=key,x=x,y=y,angle=angle,sx=sx,sy=sy,sz=sz,base=base+.36))
 elif L>=15 and W>=7 and p.area/(L*W)>.94 and kind!='roof':
  rect=p.minimum_rotated_rectangle
  x,y=rect.centroid.coords[0]
  f['sites'].append(dict(id=id,key='prototype',x=x,y=y,angle=angle,L=L,W=W,n=n,kind=kind))
  p=rect
 blocks.append(p)
for site in f['sites']:
 if site['key']=='prototype':
  p=blocks[next(i for i,b in enumerate(d['blocks']) if b[0]==site['id'])]
  site['base']=max(height(x,y) for x,y in p.exterior.coords)+.2
d['ground']=z.round(3).tolist()
for shift in [-11,0,11]:
 for side in [-1,1]:
  a=shift+side*4.1
  blocks.append(box(gx+a-.85,gy+.05*a-1.85,gx+a+.85,gy+.05*a+1.85))
blocks.extend([box(gx-6,gy-16.8,gx+7,gy-13.6),box(gx+1,gy-83,gx+7,gy-77)])
buildings=S.union_all(blocks)
water=S.union_all([Polygon(p) for p in d['water']])
roads=[];bridges=[];lamps=[];paths=[]
for line,w,bridge in d['links']:
 g=LineString(line)
 roads.append(g.buffer(w/2))
 if bridge:bridges.append(g.buffer(w/2-.26))
 if w>=7:
  for t in np.arange(13,g.length-2,29):
   a,b=g.interpolate(t).coords[0];u,v=g.interpolate(t+1).coords[0]
   lamps.append((a-(v-b)*(w/2+.89),b+(u-a)*(w/2+.89)))
 elif w<=3:
  for a,b in zip(line,line[1:]):
   seg=LineString([a,b])
   if seg.length>=14 and not seg.intersects(buildings.buffer(.4)) and (bridge or not seg.intersects(water)):
    paths.append([[a[0],-a[1]],[b[0],-b[1]]])
paths.sort(key=lambda p:math.hypot(*p[0]))
f['paths']=paths[::max(1,len(paths)//64)][:64]
road=S.union_all(roads)
shore=water.difference(S.union_all(bridges))
camp=Polygon(d['boundary'])
clear=camp.difference(S.union_all([buildings.buffer(.65),shore, *reserved]))
S.prepare(clear)
f['lamps']=[[round(x,2),round(y,2)] for x,y in lamps if clear.contains(Point(x,y))]
# Preserve tree types and planting groups, replacing blocked sites from registered open space.
a,b,c,e=read('output/xtu-terrain/georef.json')['transform']
openland=clear.difference(road.buffer(1.15)).difference(S.union_all([Polygon(p) for p in d['fields']]))
S.prepare(openland);S.prepare(water)
items=[];occupied=set();fallback=iter(d['trees'])
def plant(x,y):
 k=round(x/3),round(y/3)
 if k in occupied or not openland.contains(Point(x,y)):return False
 occupied.add(k);return True
for key,u,v,_,size,yaw in old['nature']['items']:
 group=old['nature']['models'][key]['group']
 if group in ('bridge','shore'):continue
 x,y=a*u-b*v+c,b*u+a*v+e
 if group=='trees':
  if not plant(x,y):
   pt=next(((i,j) for i,j in fallback if plant(i,j)),None)
   if not pt:continue
   x,y=pt
 elif group=='lotus':
  if not water.contains(Point(x,y)):continue
 elif group=='reeds':
  if not water.boundary.distance(Point(x,y))<3:continue
 elif not openland.contains(Point(x,y)):continue
 items.append([key,round(x,2),round(y,2),round(size*1.52,2),yaw])
d['trees']=[]
f['plants']=items
f['walls']=[list(p.exterior.coords) for p in blocks if p.geom_type=='Polygon']
for p in blocks:
 if p.geom_type!='Polygon':f['walls'].extend(list(i.exterior.coords) for i in p.geoms)
# The same polygons are also used for continuous collision checks in the browser.
obstacles=S.union_all([buildings.buffer(.76),shore, *[Point(x,y).buffer(.55) for x,y in f['lamps']],*[Point(x,y).buffer(.65) for k,x,y,_,_ in items if old['nature']['models'][k]['group']=='trees']])
walkable=camp.buffer(-1).difference(obstacles)
S.prepare(walkable);S.prepare(road)
X,Y=np.meshgrid(np.arange(-780,900),np.arange(960,-1020,-1))
grid=S.contains_xy(walkable,X,Y).astype(np.uint8)
grid+=2*(grid&S.contains_xy(road,X,Y))
labels,count=label(grid)
grid[labels!=np.bincount(labels.ravel())[1:].argmax()+1]=0
v=grid.ravel();idx=np.r_[0,np.flatnonzero(v[1:]!=v[:-1])+1,len(v)]
f['grid']=dict(w=1680,h=1980,ox=780,oz=960,runs=(np.diff(idx)*4+v[idx[:-1]]).tolist())
print(len(f['sites']),len(items),len(f['paths']),len(f['lamps']),np.count_nonzero(grid))
(out/'layout.json').write_text(json.dumps(d,separators=(',',':'),ensure_ascii=False),'utf8')
