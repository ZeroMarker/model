"""Local enhanced campus package. Exclude external archives and unrelated build products."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from hashlib import sha256
import json

out=Path('output/xtu-match')
web=out/'web'
manifest=json.loads((web/'manifest.json').read_text('utf8'))
assets=[web/'manifest.json',web/'index.html']
for tile in manifest['tiles'].values():
    path=web/tile['file']
    assert sha256(path.read_bytes()).hexdigest()==tile['sha256']
    assets.append(path)


assets.extend([out/'index.html',Path('output/xtu-walk/grid.json')])
assets.extend(out/n for n in ['lib.glb','teach1.glb','office.glb','plans.json'])
for file in manifest['textures'].values():
    path=web/file
    assert sha256(path.read_bytes()).hexdigest().startswith(path.stem.split('-')[-1])
    assets.append(path)
assets.extend(out/n for n in ('buildings.glb forest.glb surfaces.jpg grass.jpg contact.png branches.png branches.webp '
    'masonry.jpg masonry-normal.jpg oak.jpg cladding.jpg cladding-normal.jpg').split())
assets.extend(out.glob('*Web.png'))
assets.extend(out.glob('*Phone.png'))
assets.extend(Path('output/xtu-terrain')/n for n in
    'sites.json surface.json terrain.json raster.json campus.glb'.split())
assets.extend(Path(n) for n in (
    'output/xtu-landscape/stats.json output/xtu-streets/streets.json docs/xtu/streets.md output/xtu-facade/buildings.glb docs/xtu/facade.md output/xtu-landscape/landscape.json docs/xtu/landscape.md '
    'docs/xtu/lighting.md docs/xtu/README.md docs/xtu/terrain.md docs/xtu/points.csv docs/xtu/draft.csv '
    'scripts/xtu-walk.py scripts/xtu-walk-check.mjs docs/xtu/walk.md scripts/xtu-match-package.py scripts/xtu-match.mjs docs/xtu/match.md scripts/xtu-materials.py docs/xtu/real.md scripts/xtu-indoor-check.mjs docs/xtu/indoor.md scripts/xtu-life-check.mjs docs/xtu/life.md site/xtu/nature.js '
    'scripts/xtu-release.mjs site/xtu/index.html site/xtu/style.css site/xtu/viewer.js site/xtu/real.js site/xtu/forest.js scripts/xtu-real.mjs site/xtu/inside.js scripts/xtu-interiors.mjs site/xtu/life.js site/xtu/routes.js site/xtu/walk.js site/xtu/path.js site/xtu/lighting.js '
    'package.json package-lock.json tests/browser/xtu-match.spec.js '
    'output/xtu-buildings/buildings.csv output/xtu-buildings/plaza.glb').split())
dest=out/'xtu-match-0.15.0.zip'
with ZipFile(dest,'w',ZIP_DEFLATED) as z:
    z.write('docs/xtu/match.md','START.md')
    for path in assets:
        z.write(path,path.as_posix())
    z.writestr('SHA256SUMS',''.join(f'{sha256(p.read_bytes()).hexdigest()}  {p.as_posix()}\n' for p in assets))
with ZipFile(dest) as z:
    assert z.testzip() is None
print(dest,dest.stat().st_size,sha256(dest.read_bytes()).hexdigest())
