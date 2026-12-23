"""Package the offline guide, web tiles, editable sources and verification results."""
import json
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZIP_DEFLATED

release = Path('output/xtu-release')
web = release / 'web'
manifest = json.loads((web/'manifest.json').read_text('utf8'))
files = [web/'index.html',web/'manifest.json']
for tile in manifest['tiles'].values():
    path = web/tile['file']
    if sha256(path.read_bytes()).hexdigest() != tile['sha256']:
        raise ValueError(str(path))
    files.append(path)

def archive(path,entries):
    checks = []
    with ZipFile(path,'w',ZIP_DEFLATED) as output:
        for item,name in entries:
            data = item.read_bytes()
            output.writestr(name,data)
            checks.append(f'{sha256(data).hexdigest()}  {name}\n')
        output.writestr('SHA256SUMS',''.join(checks))
    with ZipFile(path) as output:
        if output.testzip() is not None:
            raise ValueError('ZIP verification failed')
    print(path,path.stat().st_size)

standalone = release/'xtu-web-0.5.0.zip'
archive(standalone,[(p,p.name) for p in files])
sources = [Path(p) for p in (
    'package.json package-lock.json docs/xtu-campus-plan.md docs/xtu/README.md '
    'docs/xtu/release.md docs/xtu/points.csv docs/xtu/draft.csv '
    'scripts/xtu-release.mjs scripts/xtu-package.py scripts/xtu-benchmark.mjs '
    'scripts/xtu-check.py scripts/xtu-points.py scripts/xtu-viewer.cjs '
    'blender/xtu.py blender/xtu_buildings.py blender/xtu_plaza.py '
    'site/xtu/index.html site/xtu/style.css site/xtu/viewer.js site/xtu/real.js site/xtu/forest.js scripts/xtu-real.mjs site/xtu/inside.js scripts/xtu-interiors.mjs site/xtu/life.js site/xtu/routes.js site/xtu/walk.js site/xtu/path.js site/xtu/lighting.js tests/browser/xtu.spec.js'
).split()]
sources.extend(Path('output/xtu-buildings')/name for name in
    'campus.blend campus.glb landmarks.glb plaza.glb buildings.csv plan.png campus.png'.split())
sources.extend(release/name for name in
    'index.html benchmark.json home1250.png home390.png lib1250.png lib390.png'.split())
complete = release/'xtu-campus-0.5.0.zip'
archive(complete,[(standalone,standalone.name),(Path('docs/xtu/release.md'),'START.md')]+
        [(p,p.as_posix()) for p in sources])
(release/'SHA256SUMS').write_text(''.join(
    f'{sha256(p.read_bytes()).hexdigest()}  {p.name}\n'
    for p in (release/'index.html',complete,standalone)),encoding='utf8')
