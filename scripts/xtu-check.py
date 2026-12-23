"""Check horizontal intersections in the uncompressed XTU Blender GLB."""
import csv,json,math,struct
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union

folder=Path('output/xtu-buildings')
raw=(folder/'campus.glb').read_bytes()
end=20+struct.unpack_from('<I',raw,12)[0]
g=json.loads(raw[20:end])
def get(i):
    a=g['accessors'][i]
    v=g['bufferViews'][a['bufferView']]
    kind={5123:'<u2',5125:'<u4',5126:'<f4',5121:'u1'}[a['componentType']]
    n=3 if a['type']=='VEC3' else 1
    return np.frombuffer(raw,dtype=kind,count=n*a['count'],offset=end+8+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3)
with (folder/'buildings.csv').open(encoding='utf-8-sig') as f:
    names={row['object'] for row in csv.DictReader(f)}
buildings={}
terrain={}
for node in g['nodes']:
    if 'mesh' not in node: continue
    name=node['name']
    is_building=name in names and 'translation' in node
    p=[]
    for prim in g['meshes'][node['mesh']]['primitives']:
        mat=g['materials'][prim['material']]['name']
        if not is_building and mat not in ['Road','Lake','Track','Field','Hill']:continue
        pos=get(prim['attributes']['POSITION'])
        tris=pos[get(prim['indices'])]
        if is_building:
            # Base triangles, including plinths. Ignore floating awnings.
            tris=tris[np.all(tris[:,:,1]==0,axis=1)]
        theta=2*math.asin(node.get('rotation',[0,0])[1])
        c,s=math.cos(theta),math.sin(theta)
        shift=np.array(node.get('translation',[0,0,0]))[[0,2]]
        for t in tris[:,:,[0,2]]@np.array([[c,-s],[s,c]])+shift:
            poly=Polygon(t)
            if poly.area>1e-6:p.append(poly)
    if p:
        (buildings if is_building else terrain)[name]=unary_union(p)
if set(buildings)!=names or not terrain:
    raise ValueError('Missing geometry: '+str(names-set(buildings)))
print(len(buildings),len(terrain))
pairs=[]
for name,a in buildings.items():
    for key,b in list(terrain.items())+[(k,v) for k,v in buildings.items() if k<name]:
        if a.intersects(b) and (area:=a.intersection(b).area)>.01:
            pairs.append((name,key,round(area,2)))
if pairs:
    raise SystemExit(str(pairs))
print('No overlaps above 0.01 square drawing units')
