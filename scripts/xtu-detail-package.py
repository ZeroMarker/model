from pathlib import Path
import json,hashlib,zipfile
out=Path('output/xtu-detail')
old=Path('output/xtu-match')
m=json.loads((old/'web/manifest.json').read_text('utf8'))
paths=[out/p for p in 'index.html review.html review.csv detail107.glb survey.json records.json campus.glb shells.glb forest.glb placement.json scene.json'.split()]
paths.extend(out.glob('*Web.png'))
paths.extend(out.glob('*Phone.png'))
paths.extend(old/p for p in 'web/manifest.json branches.png branches.webp grass.jpg surfaces.jpg'.split())
for key,tile in m['tiles'].items():
 if key=='overview':continue
 p=old/'web'/tile['file']
 assert hashlib.sha256(p.read_bytes()).hexdigest()==tile['sha256']
 paths.append(p)
paths.extend(Path('site/xtu')/p for p in 'register.js register.html registered.js fusion.js fusion-space.js forest.js nature.js life.js routes.js path.js inside.js real.js'.split())
paths.extend(Path('output/xtu-register')/p for p in 'scene.json campus.geojson buildings.csv checks.csv line-checks.csv'.split())
paths.extend(Path(p) for p in ('output/xtu-buildings/buildings.csv output/xtu-terrain/georef.json package.json package-lock.json '
 'scripts/xtu-fusion.py scripts/xtu-fusion.mjs scripts/xtu-fusion-check.mjs scripts/xtu-detail-package.py scripts/xtu-detail.mjs scripts/xtu-survey.py scripts/xtu-detail-index.py output/xtu-fusion/layout.json docs/xtu/detail.md scripts/xtu-real.mjs '
 'docs/xtu/fusion.md docs/xtu/register.md docs/xtu/terrain.md docs/xtu/match.md tests/browser/xtu-detail.spec.js playwright.config.js').split())
dest=out/'xtu-detail-0.18.0.zip'
with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 z.write('docs/xtu/detail.md','START.md')
 for p in paths:z.write(p,p.as_posix())
 z.writestr('SHA256SUMS',''.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.as_posix()+'\n' for p in paths))
with zipfile.ZipFile(dest) as z:assert z.testzip() is None
print(dest,dest.stat().st_size,hashlib.sha256(dest.read_bytes()).hexdigest())
