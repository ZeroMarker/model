"""Local landscape package. Exclude external archives and unrelated build products."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from hashlib import sha256
import json

out=Path('output/xtu-landscape')
web=out/'web'
manifest=json.loads((web/'manifest.json').read_text('utf8'))
assets=[web/'manifest.json',web/'index.html']
for tile in manifest['tiles'].values():
    path=web/tile['file']
    assert sha256(path.read_bytes()).hexdigest()==tile['sha256']
    assets.append(path)

assets.extend(out/n for n in (
    'index.html campus.blend campus.glb landscape.glb landscape.json planting.csv stats.json '
    'campus.png qin.png shore.png pond.png lotus.png magnolia.png xiushan.png').split())
assets.extend(Path('output/xtu-terrain')/n for n in
    'sites.json surface.json terrain.json raster.json campus.blend campus.glb'.split())
assets.extend(Path(n) for n in (
    'docs/xtu/landscape.md docs/xtu/README.md docs/xtu/terrain.md docs/xtu/points.csv docs/xtu/draft.csv '
    'blender/xtu_landscape.py scripts/xtu-landscape.py scripts/xtu-landscape-package.py site/xtu/nature.js '
    'scripts/xtu-release.mjs site/xtu/index.html site/xtu/style.css site/xtu/viewer.js site/xtu/real.js site/xtu/forest.js scripts/xtu-real.mjs site/xtu/inside.js scripts/xtu-interiors.mjs site/xtu/life.js site/xtu/routes.js site/xtu/walk.js site/xtu/path.js site/xtu/lighting.js '
    'package.json package-lock.json tests/browser/xtu-landscape.spec.js '
    'output/xtu-buildings/buildings.csv output/xtu-buildings/plaza.glb').split())
dest=out/'xtu-landscape-0.7.0.zip'
with ZipFile(dest,'w',ZIP_DEFLATED) as z:
    z.write('docs/xtu/landscape.md','START.md')
    for path in assets:
        z.write(path,path.as_posix())
    z.writestr('SHA256SUMS',''.join(f'{sha256(p.read_bytes()).hexdigest()}  {p.as_posix()}\n' for p in assets))
with ZipFile(dest) as z:
    assert z.testzip() is None
print(dest,dest.stat().st_size,sha256(dest.read_bytes()).hexdigest())
