"""Local terrain package. Exclude external archives and unrelated build products."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from hashlib import sha256
import json

out=Path('output/xtu-terrain')
web=out/'web'
manifest=json.loads((web/'manifest.json').read_text('utf8'))
assets=[web/'manifest.json',web/'index.html']
for tile in manifest['tiles'].values():
    path=web/tile['file']
    assert sha256(path.read_bytes()).hexdigest()==tile['sha256']
    assets.append(path)
assets.extend(out/n for n in (
    'index.html campus.blend campus.glb surface.glb GLO30-XTU.tif registration.csv '
    'elevations.csv elevation.npz sites.json surface.json georef.json terrain.json '
    'raster.json raw.png terrain.png relief.png').split())
assets.extend(Path(n) for n in (
    'docs/xtu/README.md docs/xtu/terrain.md docs/xtu/points.csv docs/xtu/draft.csv '
    'blender/xtu.py blender/xtu_plaza.py blender/xtu_buildings.py blender/xtu_terrain.py '
    'scripts/xtu-surface.py scripts/xtu-georef.py scripts/xtu-terrain-package.py '
    'scripts/xtu-release.mjs site/xtu/index.html site/xtu/style.css site/xtu/viewer.js site/xtu/real.js site/xtu/forest.js scripts/xtu-real.mjs site/xtu/inside.js scripts/xtu-interiors.mjs site/xtu/life.js site/xtu/routes.js site/xtu/walk.js site/xtu/path.js site/xtu/lighting.js '
    'package.json package-lock.json tests/browser/xtu-terrain.spec.js '
    'output/xtu-buildings/buildings.csv output/xtu-buildings/plaza.glb').split())
dest=out/'xtu-terrain-0.6.0.zip'
with ZipFile(dest,'w',ZIP_DEFLATED) as z:
    z.write('docs/xtu/terrain.md','START.md')
    for path in assets:
        z.write(path,path.as_posix())
    z.writestr('SHA256SUMS',''.join(f'{sha256(p.read_bytes()).hexdigest()}  {p.as_posix()}\n' for p in assets))
with ZipFile(dest) as z:
    assert z.testzip() is None
print(dest,dest.stat().st_size,sha256(dest.read_bytes()).hexdigest())
