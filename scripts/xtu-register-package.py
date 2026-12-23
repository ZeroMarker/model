from pathlib import Path
import sys,csv,json,hashlib,zipfile
sys.path.extend(['output/xtu-tools/geo','output/xtu-tools/python'])
from shapely.geometry import shape
out=Path('output/xtu-register')
features=json.loads((out/'campus.geojson').read_text('utf8'))['features']
buildings=[f for f in features if f['properties']['layer']=='building']
assert len(buildings)==321 and all(shape(f['geometry']).is_valid for f in features)
with (out/'buildings.csv').open('w',encoding='utf-8-sig',newline='') as stream:
 writer=csv.writer(stream)
 writer.writerow(['地图编号','名称','质心经度','质心纬度','外接长边米','外接短边米','长轴方位度','轮廓面积平方米'])
 for f in buildings:
  t=f['properties']
  x,y=shape(f['geometry']).centroid.coords[0]
  assert 0<=t['azimuth']<=180 and t['length_m']>=t['width_m']>0
  writer.writerow([t['osm'],t['name'],round(x,8),round(y,8),t['length_m'],t['width_m'],t['azimuth'],t['area_m2']])
paths=[out/name for name in 'index.html campus.geojson buildings.csv campus.glb scene.json stats.json checks.csv line-checks.csv'.split()]
paths.extend(out.glob('*Web.png'))
paths.extend(out.glob('*Phone.png'))
paths.extend(Path(n) for n in ('output/xtu-match/index.html docs/xtu/match.md docs/xtu/terrain.md docs/xtu/register.md '
 'scripts/xtu-register.py scripts/xtu-register.mjs scripts/xtu-register-package.py site/xtu/register.js site/xtu/registered.js site/xtu/register.html '
 'tests/browser/xtu-register.spec.js package.json package-lock.json output/xtu-terrain/georef.json output/xtu-terrain/registration.csv output/xtu-terrain/elevation.npz').split())
dest=out/'xtu-register-0.16.0.zip'
with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as z:
 z.write('docs/xtu/register.md','START.md')
 for p in paths:z.write(p,p.as_posix())
 z.writestr('SHA256SUMS',''.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.as_posix()+'\n' for p in paths))
with zipfile.ZipFile(dest) as z:assert z.testzip() is None
print(len(features),dest,dest.stat().st_size)
