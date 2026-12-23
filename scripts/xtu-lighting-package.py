"""Local lighting package. Exclude external archives and unrelated build products."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from hashlib import sha256
import json

out=Path('output/xtu-lighting')
web=out/'web'
manifest=json.loads((web/'manifest.json').read_text('utf8'))
assets=[web/'manifest.json',web/'index.html']
for tile in manifest['tiles'].values():
    path=web/tile['file']
    assert sha256(path.read_bytes()).hexdigest()==tile['sha256']
    assets.append(path)


assets.extend(out/n for n in (
    'index.html campus.blend day.glb night.glb '
    'street-day.png street-night.png lake-day.png lake-night.png').split())
assets.extend(Path('output/xtu-terrain')/n for n in
    'sites.json surface.json terrain.json raster.json campus.glb'.split())
assets.extend(Path(n) for n in (
    'output/xtu-streets/campus.blend output/xtu-streets/streets.json docs/xtu/streets.md output/xtu-facade/buildings.glb docs/xtu/facade.md output/xtu-landscape/landscape.json docs/xtu/landscape.md '
    'docs/xtu/lighting.md docs/xtu/README.md docs/xtu/terrain.md docs/xtu/points.csv docs/xtu/draft.csv '
    'blender/xtu_lighting.py scripts/xtu-lighting-package.py site/xtu/nature.js '
    'scripts/xtu-release.mjs site/xtu/index.html site/xtu/style.css site/xtu/viewer.js site/xtu/real.js site/xtu/forest.js scripts/xtu-real.mjs site/xtu/inside.js scripts/xtu-interiors.mjs site/xtu/life.js site/xtu/routes.js site/xtu/walk.js site/xtu/path.js site/xtu/lighting.js '
    'package.json package-lock.json tests/browser/xtu-lighting.spec.js '
    'output/xtu-buildings/buildings.csv output/xtu-buildings/plaza.glb').split())
dest=out/'xtu-lighting-0.10.0.zip'
with ZipFile(dest,'w',ZIP_DEFLATED) as z:
    z.write('docs/xtu/lighting.md','START.md')
    for path in assets:
        z.write(path,path.as_posix())
    z.writestr('SHA256SUMS',''.join(f'{sha256(p.read_bytes()).hexdigest()}  {p.as_posix()}\n' for p in assets))
with ZipFile(dest) as z:
    assert z.testzip() is None
print(dest,dest.stat().st_size,sha256(dest.read_bytes()).hexdigest())
