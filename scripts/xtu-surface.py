"""Conforming surface for the study area. XY in original map units, height in metres."""
import json,csv
from pathlib import Path
import numpy as np
import shapely as sh
from scipy.ndimage import gaussian_filter,percentile_filter,map_coordinates
from scipy.spatial import cKDTree

out=Path('output/xtu-terrain')
data=json.loads((out/'sites.json').read_text('utf8'))
meta=json.loads((out/'georef.json').read_text('utf8'))
a1,a2,b1,b2=meta['transform']
scale=meta['scale']
dem=np.load(out/'elevation.npz')
raw=dem['copernicus'].astype(float)
filtered=gaussian_filter(percentile_filter(raw,35,size=3),.85)

def sample(xy,raster=filtered):
    en=(xy[:,0]+1j*xy[:,1])*complex(a1,a2)+complex(b1,b2)
    lon,lat=meta['origin']
    sx,sy=meta['meters_per_degree']
    ij=np.stack([(28-lat-en.imag/sy)*3600-330,(lon-112+en.real/sx)*3600-3000])
    assert ij.min()>1 and np.all(ij.max(axis=1)<np.array(raw.shape)-2)
    return map_coordinates(raster.astype(float),ij,order=1)

pads={n:sh.MultiPoint(v).convex_hull for n,v in data['pads'].items()}
pads['plaza']=sh.Polygon([(-20,11),(19,13),(27,-154),(-11,-156)])
surfaces={}
rigid={}
for n,k,v in data['shapes']:
    p=sh.Polygon(v).buffer(0)
    if k=='Architecture' or n.startswith('Stand'):
        rigid[n]=p
        continue
    if k in ('Track','Lake'):pads[n]=p
    surfaces.setdefault(k,[]).append(p)
# Join touching foundations and adjacent grandstands to avoid conflicting heights.
pads.update(rigid)
platforms=sh.get_parts(sh.union_all([p.buffer(.24,join_style='mitre') for p in pads.values()]))
domain=sh.union_all(surfaces['Park']+list(platforms)+surfaces['Road'])
# Numerical slivers at road intersections otherwise create tiny triangles.
domain=domain.buffer(.35).buffer(-.35).simplify(.15)
layers={k:sh.union_all(surfaces[k]).intersection(domain) for k in ['Lake','Field','Track','Road','Stone']}
def boundaries(p):
    return sh.boundary(p)
cuts=[domain.boundary]+[boundaries(p) for p in layers.values()]+list(sh.boundary(platforms))
cuts.extend(sh.LineString([(x,-320),(x,850)]) for x in range(-500,501,12))
cuts.extend(sh.LineString([(-510,y),(510,y)]) for y in range(-312,852,12))
lines=sh.union_all(cuts,grid_size=.01)
polys=sh.get_parts(sh.polygonize(sh.get_parts(lines)))
polys=polys[sh.contains(domain,sh.point_on_surface(polys))]
tris=sh.get_parts(sh.constrained_delaunay_triangles(polys))
tris=sh.orient_polygons(tris)
coords=sh.get_coordinates(tris).reshape(-1,4,2)[:,:3]
xy,idx=np.unique(coords.reshape(-1,2),axis=0,return_inverse=True)
faces=idx.reshape(-1,3)
points=sh.points(xy)
mid=sh.points(coords.mean(axis=1))
classes=np.full(len(faces),'Park',dtype='U8')
for key,p in reversed(list(layers.items())):
    sh.prepare(p)
    classes[sh.contains(p,mid)]=key
# Interpolate filtered DEM, then blend into horizontal building lots and waterlines.
h=sample(xy)
base=h.copy()
offsets={}
samples=[]
for p in platforms:
    members=[n for n,q in pads.items() if p.covers(q.representative_point())]
    if not members: continue
    xmin,ymin,xmax,ymax=p.bounds
    ix=np.where((xy[:,0]>xmin-24)&(xy[:,0]<xmax+24)&(xy[:,1]>ymin-24)&(xy[:,1]<ymax+24))[0]
    dist=sh.distance(p,points[ix])
    inside=ix[dist<.02]
    value=float(np.median(base[inside]))
    if any(n.startswith(('西湖','琴湖','画眉潭')) for n in members):
        value=float(np.percentile(base[inside],20))
    samples.append((inside,value))
    for n in members:offsets[n]=value
assert set(pads)==set(offsets)
fixed=np.zeros(len(xy),bool)
for ix,v in samples:
    h[ix]=v
    fixed[ix]=True
# Extend grade corrections with a smooth 20-unit transition away from fixed pads.
distance,nearest=cKDTree(xy[fixed]).query(xy,k=8)
weights=1/(distance+.1)**2
delta=(h-base)[fixed][nearest]
blend=np.clip(1-distance[:,0]/20,0,1)
h[~fixed]+=(blend**2*(3-2*blend)*(weights*delta).sum(1)/weights.sum(1))[~fixed]
# Dissolve sliver gradients along shared edges without moving the fixed platforms.
edges=np.unique(np.sort(np.vstack([faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]]),axis=1),axis=0)
i,j=edges.T
length=np.linalg.norm(xy[i]-xy[j],axis=1)
w=1/(length+.2)**1.5
sumw=np.bincount(i,w,minlength=len(xy))+np.bincount(j,w,minlength=len(xy))
for _ in range(5):
    avg=(np.bincount(i,h[j]*w,minlength=len(xy))+np.bincount(j,h[i]*w,minlength=len(xy)))/sumw
    h[~fixed]=.42*h[~fixed]+.58*avg[~fixed]
assert np.isfinite(h).all()
# Use shortest-path envelopes to limit sudden transitions along the road mesh.
# Collapse each lot to one node so the solution keeps foundations level.
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
root=np.arange(len(h))
for ix,_ in samples:
    root[ix]=ix[0]
road=faces[classes=='Road']
road_edges=np.unique(np.sort(np.vstack([road[:,[0,1]],road[:,[1,2]],road[:,[2,0]]]),axis=1),axis=0)
caps=length*scale*.52
on_road=np.isin(i*len(h)+j,road_edges[:,0]*len(h)+road_edges[:,1])
caps[on_road]=length[on_road]*scale*.115
links={}
for u,v,cap in zip(root[i],root[j],caps):
    if u!=v:
        links[u,v]=links[v,u]=min(links.get((u,v),np.inf),cap)
def envelope(values):
    graph=links.copy()
    graph.update({(len(h),k):values[k] for k in np.unique(root)})
    mat=coo_matrix((list(graph.values()),tuple(zip(*graph.keys()))),shape=(len(h)+1,len(h)+1))
    return dijkstra(mat.tocsr(),indices=len(h))[root]
h=(envelope(h)+200-envelope(200-h))/2
for n,p in pads.items():
    group=next(k for k,poly in enumerate(platforms) if poly.covers(p.representative_point()))
    offsets[n]=h[samples[group][0][0]]
# Keep a common zero at the south plaza. Elevations in the viewer restore the datum.
zero=offsets['plaza']
xyz=np.column_stack([xy,(h-zero)/scale])
# Audit every road and lake triangle and every rigid pad.
stats={}
for k in layers:
    t=faces[classes==k]
    stats[k]=len(t)
    if k=='Lake':assert np.max(np.ptp(h[t],axis=1))<.001
road=faces[classes=='Road']
ri,rj=np.vstack([road[:,[0,1]],road[:,[1,2]],road[:,[2,0]]]).T
run=np.linalg.norm(xy[ri]-xy[rj],axis=1)*scale
grade=np.abs(h[ri]-h[rj])/np.maximum(run,.01)
audit={**stats,'surface_triangles':len(faces),'vertices':len(h),'min_m':h.min(),'max_m':h.max(),
       'datum_m':zero,'scale':scale,'pads':len(offsets),'road_edge_p95_pct':np.percentile(grade[run>3],95)*100,
       'road_edge_max_pct':grade[run>3].max()*100,'raw_range_m':[float(sample(xy,raw).min()),float(sample(xy,raw).max())]}
print(audit)
# A small source grid for comparing the unconditioned DSM in the browser.
(out/'raster.json').write_text(json.dumps(dict(georef=meta,grid=np.round(raw,2).tolist()),separators=(',',':')),'utf8')
with (out/'elevations.csv').open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.writer(f)
    writer.writerow(['object','raw_surface_at_centroid_m','display_platform_m','offset_units'])
    for n,p in pads.items():
        writer.writerow([n,round(sample(np.array(p.centroid.coords),raw)[0],2),round(offsets[n],2),round((offsets[n]-zero)/scale,4)])
(out/'surface.json').write_text(json.dumps(dict(vertices=xyz.round(6).tolist(),layers={k:faces[classes==k].tolist() for k in ['Park',*layers]},offsets={k:(v-zero)/scale for k,v in offsets.items()}),ensure_ascii=False),'utf8')
(out/'terrain.json').write_text(json.dumps(audit,indent=2),'utf8')
