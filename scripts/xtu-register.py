"""WGS84 footprint, transport and hydrography layers. OSM contributors, ODbL."""
from pathlib import Path
import sys,math,json,csv,hashlib,xml.etree.ElementTree as ET
sys.path.extend(['output/xtu-tools/geo','output/xtu-tools/python'])
import numpy as np
import shapely as S
from shapely.geometry import Polygon,LineString,Point,mapping
from scipy.ndimage import gaussian_filter,map_coordinates

out=Path('output/xtu-register')
out.mkdir(exist_ok=True)
src=Path('output/geo/osm.xml')
root=ET.parse(src)
origin=(112.857,27.887)
sx,sy=98464.284,110817.63
def xy(lon,lat):return ((float(lon)-origin[0])*sx,(float(lat)-origin[1])*sy)
def ll(x,y):return [round(origin[0]+x/sx,8),round(origin[1]+y/sy,8)]
def pixel(u,v):
 n=2**17
 return xy(((106622+(u+.5)/256)/n)*360-180,math.degrees(math.atan(math.sinh(math.pi*(1-2*(54952+(v+.5)/256)/n)))))
patches={
 1157855801:[(473,1044),(472,1024),(473,1006),(479,998),(489,994),(512,997),(529,1014),(517,1047),(491,1060)],
 198118463:[(872,1186),(873,1175),(897,1169),(916,1166),(928,1167),(932,1173),(928,1191),(922,1212),(915,1227),(902,1235),(889,1221)]
}
shore={}
nodes={n.get('id'):xy(n.get('lon'),n.get('lat')) for n in root.findall('node')}
ways={int(w.get('id')):w for w in root.findall('way')}
def coords(w):return [nodes[i.get('ref')] for i in w.findall('nd')]
def tags(w):return {i.get('k'):i.get('v') for i in w.findall('tag')}
camp=Polygon(coords(ways[195864362]))
assert camp.is_valid
def parts(p,kind='Polygon'):
 if p.is_empty:return
 if p.geom_type==kind:yield p
 elif hasattr(p,'geoms'):
  for sub in p.geoms:yield from parts(sub,kind)
def points(p):return [[round(x,2),round(y,2)] for x,y in p.coords]
features=[]
def save(p,kind,id,name,**kw):
 geo=S.transform(p,lambda a:np.round(a/[sx,sy]+origin,8))
 features.append(dict(type='Feature',geometry=mapping(geo),properties=dict(layer=kind,osm=id,name=name,**kw)))
save(camp,'boundary',195864362,'湘潭大学')
def dimensions(p):
 q=np.array(p.minimum_rotated_rectangle.exterior.coords)
 d=np.diff(q,axis=0)
 v=np.linalg.norm(d,axis=1)
 return round(max(v),2),round(min(v),2),round(math.degrees(math.atan2(*d[np.argmax(v)]))%180,2)
build=[];roads=[];water=[];fields=[];blocks=[];links=[]
widths={'footway':2.4,'path':1.8,'steps':2.2,'residential':8,'service':4.8,'pedestrian':5.5,'tertiary':12,'unclassified':7}
for id,w in ways.items():
 t=tags(w);a=coords(w);name=t.get('name','')
 if t.get('highway') in widths and t.get('area')!='yes':
  k=t['highway']
  for g in parts(LineString(a).intersection(camp),'LineString'):
   if g.length<.2:continue
   width=float(t['width']) if t.get('width','').replace('.','',1).isdigit() else widths[k]
   bridge=t.get('bridge')=='yes'
   save(g,'road',id,name,highway=k,width_m=width,bridge=bridge)
   roads.append((g,width,bridge));links.append([points(g),width,bridge])
 if len(a)<4 or a[0]!=a[-1]:continue
 p=Polygon(a)
 if not camp.covers(p.centroid):continue
 if not p.is_valid:p=p.buffer(0)
 if 'building' in t and t['building']!='no':
  assert p.geom_type=='Polygon' and p.area>0
  l,b,angle=dimensions(p)
  floors=int(t['building:levels']) if t.get('building:levels','').isdigit() else (6 if t['building']=='apartments' else 2 if p.area<240 else 5)
  floors={651524248:7,198114620:7,198114623:5,652375914:4}.get(id,floors)
  save(p,'building',id,name,length_m=l,width_m=b,azimuth=angle,area_m2=round(p.area,2),floors=floors)
  build.append(p)
  blocks.append([id,name,points(p.exterior),floors,t['building'],l,b,angle])
 elif t.get('natural')=='water':
  if id in patches:p=p.union(Polygon([pixel(*q) for q in patches[id]])).simplify(.45,preserve_topology=True)
  assert p.is_valid and p.geom_type=='Polygon'
  water.append(p);shore[id]=p.exterior
  save(p,'lake',id,name,adjusted=id in patches)
 elif t.get('leisure') in ('pitch','sports_centre','track','swimming_pool'):
  fields.append(p);save(p,'sport',id,name)
gate=nodes['2062727223']
save(Point(gate),'gate',2062727223,'三道拱门')
def dump(name,v): (out/name).write_text(json.dumps(v,ensure_ascii=False,separators=(',',':')),'utf8')
# Pixel centers in the visual check mosaic (z17, NW tile 106622/54952).
# The campus map omits the central paved square. Estimate its long-axis tilt
# and breadth from the south lawn, without using the arch checkpoint.
u,v=pixel(1064,1530);a,b=pixel(1074,1730)
dx=(a-u)/(b-v)
def plaza(x,y,w,d):
 return Polygon([(x+i*w/2+dx*j*d/2,y+j*d/2-dx*i*w/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]])
square=plaza(u+dx*(-565-v),-565,46,220)
lawns=S.union_all([plaza(u+dx*(y-v),y,22,length) for y,length in [(-477,52),(-557,51),(-636,55)]])
paving=square.difference(lawns)
save(paving,'plaza',None,'南门中轴示意',source='visual estimate')
dump('campus.geojson',dict(type='FeatureCollection',features=features,attribution='© OpenStreetMap contributors, ODbL 1.0'))
checks={'gate':(1068,1583),'field-west':(761,738),'field-mid':(889,1020),'field4':(1559,1521),'hall':(985,1382),'gym':(1757,1486)}
ref=json.loads(Path('output/xtu-terrain/georef.json').read_text())
a,b,c,d=ref['transform']
errors=[];rows=[]
for row in csv.DictReader(open('output/xtu-terrain/registration.csv',encoding='utf-8-sig')):
 k=row['key'];x=float(row['x']);y=float(row['y'])
 old=np.array([a*x-b*y+c,b*x+a*y+d])
 p=Polygon(coords(ways[int(row['osm_id'])])) if k!='gate' else Point(gate)
 new=np.array(p.centroid.coords[0])
 check=[]
 if k in checks:
  obs=pixel(*checks[k])
  delta=[round(float(np.linalg.norm(q-obs)),2) for q in [old,new]]
  errors.append(delta);check=[*checks[k],*delta]
 rows.append([k,row['osm_id'],*ll(*new),*np.round(old,2),*np.round(new,2),round(np.linalg.norm(new-old),2),*check] if check else [k,row['osm_id'],*ll(*new),*np.round(old,2),*np.round(new,2),round(np.linalg.norm(new-old),2),'','','',''])
with (out/'checks.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f);w.writerow('key osm lon lat old_E old_N E N shift_m pixel_x pixel_y before_m after_m'.split());w.writerows(rows)
rmse=np.sqrt(np.mean(np.array(errors)**2,axis=0)).round(2).tolist()
# Sample the DSM in geographic coordinates. Smooth tree and roof spikes and level water.
xx,yy=np.meshgrid(np.arange(-780,901,6),np.arange(-1020,961,6))
dem=np.load('output/xtu-terrain/elevation.npz')['copernicus'].astype(float)
z=map_coordinates(gaussian_filter(dem,1.2),[(28-origin[1]-yy/sy)*3600-330,(origin[0]-112+xx/sx)*3600-3000],order=1)
for p in water+fields:
 x,y=p.centroid.coords[0]
 mask=(abs(xx-x)<350)&(abs(yy-y)<350)
 dis=S.distance(p,S.points(xx[mask],yy[mask]))
 if not np.any(dis==0):continue
 value=np.median(z[mask][dis==0])
 z[mask]=value+(z[mask]-value)*np.clip((dis-8)/32,0,1)
# Ground mosaic split on a regular grid, shared elevation samples for roads and banks.
def mesh(p):
 x,y,X,Y=p.bounds
 i,j=np.meshgrid(np.arange(math.floor(x/20)*20,X,20),np.arange(math.floor(y/20)*20,Y,20))
 cells=S.box(i.ravel(),j.ravel(),i.ravel()+20,j.ravel()+20)
 chunks=S.intersection(cells[S.intersects(cells,p)],p)
 triangles=S.get_parts(S.constrained_delaunay_triangles(chunks))
 return S.get_coordinates(triangles).reshape(-1,4,2)[:,:3].round(2).reshape(-1).tolist()
def union(geoms):return S.union_all(list(geoms),grid_size=.02)
lake=union(water)
asphalt=union(g.buffer(w/2,quad_segs=3) for g,w,_ in roads if w>=4)
walk=union([paving]+[g.buffer(w/2,quad_segs=3) for g,w,_ in roads if w<4]).difference(asphalt)
tracks=[];turf=[]
for wid in [198114624,198114625,651718164]:
 p=Polygon(coords(ways[wid]))
 length,width,angle=dimensions(p)
 a=math.radians(angle)
 x,y=p.centroid.coords[0]
 r=(length-width)/2
 axis=LineString([(x+i*r*math.sin(a),y+i*r*math.cos(a)) for i in [-1,1]])
 tracks.append(axis.buffer(width*.47).intersection(p))
 turf.append(axis.buffer(width*.34).intersection(p))
layers=[camp,lake.buffer(2.3).difference(lake),lake,union(fields).difference(union(Polygon(coords(ways[i])) for i in [198114624,198114625,651718164])).union(union(tracks)),walk,asphalt,union(turf)]
# Keep vegetation off of roofs, water and circulation areas.
free=camp.difference(union([lake.buffer(4),asphalt.buffer(2),walk.buffer(1),union(build).buffer(3),union(fields),union(tracks),square]))
rng=np.random.default_rng(1958)
trees=rng.uniform([-740,-975],[856,929],(7400,2))
trees=trees[S.contains_xy(free,*trees.T)]
stats=dict(buildings=len(build),segments=len(roads),length_km=round(sum(g.length for g,_,_ in roads)/1000,2),lakes=len(water),shore_km=round(lake.length/1000,2),area_km2=round(camp.area/1e6,3),rmse=rmse,check_count=len(errors),source=hashlib.sha256(src.read_bytes()).hexdigest())
print(stats,flush=True)
# Distance to the corresponding line, not a full point-to-point error.
with (out/'line-checks.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f);w.writerow('layer osm pixel_x pixel_y lon lat before_m after_m role'.split())
 for wid,samples in {
    651532413:[(1556,1052),(1601,1145),(1534,1247),(1459,1198)],
    1157855801:[(475,1001),(471,1094),(515,1276),(673,1285)],
    198118463:[(867,1176),(935,1164),(906,1327),(851,1299)],
    1208427448:[(548,1153),(592,1153)],
    1210782711:[(1462,1160),(1500,1111),(1532,1072)]
 }.items():
  line=LineString(coords(ways[wid]))
  for u,v in samples:
   q=pixel(u,v)
   role='fit' if wid in patches and v<max(y for x,y in patches[wid]) else 'check'
   w.writerow(['shore' if wid in shore else 'bridge',wid,u,v,*ll(*q),round(line.distance(Point(q)),2),round(shore.get(wid,line).distance(Point(q)),2),role])
dump('stats.json',stats)
dump('scene.json',dict(stats=stats,origin=origin,scale=[sx,sy],gate=gate,blocks=blocks,links=links,water=[points(p.exterior) for p in water],fields=[points(p.exterior) for p in fields],ground=np.round(z,2).tolist(),layers=[mesh(p) for p in layers],trees=trees.round(1).tolist(),boundary=points(camp.exterior),changes=rows))
