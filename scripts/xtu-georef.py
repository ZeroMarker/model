"""Calibrate the reference map. Original coordinates © OpenStreetMap contributors (ODbL)."""
from xml.etree import ElementTree as et
from pathlib import Path
import numpy as np
osm=et.parse('output/geo/osm.xml')
nodes={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in osm.findall('node')}
def coords(w):
 return np.array([nodes[n.get('ref')] for n in w.findall('nd')])
def tags(w):return {t.get('k'):t.get('v') for t in w.findall('tag')}
import csv
from shapely.geometry import Polygon
import numpy as np
from pathlib import Path
source=Path('output/geo')
out=Path('output/xtu-terrain')
out.mkdir(exist_ok=True)
controls={'lib':651524248,'office':198114620,'teach1':198114623,'teach2':198118464,'field-west':198114624,'field-mid':198114625,'field4':651718164,'gym':652375914,'hall':651718130,'pond':198118463,'network':198118465,'mechanical':198118460,'hospital':198114621,'gate':2062727223}
test={'gate','hall','network','mechanical','pond','hospital'}
ref=np.array([112.857,27.887])
metres=np.array([98500.,110810.])
points={r['id']:complex(int(r['u'])-497,932-int(r['v'])) for r in csv.DictReader(open('docs/xtu/points.csv',encoding='utf8'))}
def control(key):
 id=str(controls[key])
 if id in nodes:return nodes[id]
 return Polygon(coords(osm.find(f"way[@id='{id}']"))).centroid.coords[0]
xy=np.array([points[k] for k in controls])
gps=np.array([control(k) for k in controls])
en=(gps-ref)*metres
m=np.array([k not in test for k in controls])
A=np.stack([xy,np.ones(len(xy))],axis=1)
a,b=np.linalg.lstsq(A[m],(en[:,0]+1j*en[:,1])[m],rcond=None)[0]
err=abs(xy*a+b-en[:,0]-1j*en[:,1])
print('scale',abs(a),'angle',np.angle(a,deg=True),'test RMSE',np.sqrt(np.mean(err[~m]**2)))
with (out/'registration.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f)
 w.writerow(['key','osm_id','role','x','y','lon','lat','error_m'])
 for k,q,g,e in zip(controls,xy,gps,err):
  w.writerow([k,controls[k],'check' if k in test else 'fit',q.real,q.imag,*g,round(e,2)])
  print(k,round(e,2))
import gzip,hashlib,tifffile
from PIL import Image
with Image.open(source/'dem.tif') as im:
 assert im.size==(3600,3600) and im.mode=='F'
 assert tuple(im.tag_v2[33922][3:5])==(112.,28.)
 c=np.asarray(im.crop((3000,330,3171,481))).astype(float)
 keys=[(k,'H' if k==34735 else 'd' if k==34736 else 's',len(im.tag_v2[k]),im.tag_v2[k],False)
       for k in (34735,34736,34737)]
keys.extend([(33550,'d',3,(1/3600,1/3600,0),False),
             (33922,'d',6,(0,0,0,112+3000/3600,28-330/3600,0),False)])
tifffile.imwrite(out/'GLO30-XTU.tif',c.astype('f4'),metadata=None,extratags=keys,
                 description='Copernicus GLO-30 DSM, WGS84, EGM2008 heights (m); see docs/xtu/terrain.md')
with tifffile.TiffFile(out/'GLO30-XTU.tif') as t:
 assert t.pages[0].geotiff_tags['GeographicTypeGeoKey']==4326
 assert np.array_equal(t.asarray(),c)
s=np.frombuffer(gzip.open(source/'n27.hgt.gz').read(),dtype='>i2').reshape(3601,3601)[330:481,3000:3171]
print('GLO30',c.min(),c.max(),c.mean(),'Skadi',s.min(),s.max(),s.mean(),'corr',np.corrcoef(c.flatten(),s.flatten())[0,1])

import json
assert np.isfinite(c).all() and c.min()>0 and c.max()<200
np.savez_compressed(out/'elevation.npz',copernicus=c.astype('f4'),skadi=s)
meta=dict(origin=ref.tolist(),meters_per_degree=metres.tolist(),scale=abs(a),angle=np.angle(a,deg=True),
          transform=[a.real,a.imag,b.real,b.imag],check_rmse=float(np.sqrt(np.mean(err[~m]**2))),
          check_max=float(err[~m].max()),corr=float(np.corrcoef(c.flatten(),s.flatten())[0,1]),
          sha256={p:hashlib.sha256((source/p).read_bytes()).hexdigest() for p in ['dem.tif','n27.hgt.gz','osm.xml']})
(out/'georef.json').write_text(json.dumps(meta,indent=2),'utf8')
