"""Validate the Blender outputs, package a release, and stage those exact bytes for Vite."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def package(output, public):
    config = json.loads((ROOT / 'models/apple.json').read_text())
    tag = f"apple-{config['version']}"
    names = [f'{tag}.{ext}' for ext in ['glb', 'blend', 'png', 'json']]
    for name in names:
        path = output / name
        if not path.is_file() or path.stat().st_size == 0:
            raise ValueError(f'Missing or empty artifact: {path}')
    blob = (output / names[0]).read_bytes()
    magic, version, size = struct.unpack_from('<4sII', blob)
    assert magic == b'glTF' and version == 2 and size == len(blob), 'Invalid GLB header'
    length, chunk_type = struct.unpack_from('<II', blob, 12)
    assert chunk_type == 0x4E4F534A, 'Missing glTF JSON chunk'
    gltf = json.loads(blob[20:20 + length])
    assert gltf.get('meshes') and gltf.get('materials') and gltf.get('images'), 'Missing geometry/materials/textures'
    assert not gltf.get('cameras'), 'Studio camera must not be exported'
    assert 'KHR_lights_punctual' not in gltf.get('extensions', {}), 'Studio lights must not be exported'
    exported_triangles = sum(gltf['accessors'][primitive['indices']]['count'] // 3
                             for mesh in gltf['meshes'] for primitive in mesh['primitives'])
    assert 0 < exported_triangles < config['triangleBudget'], 'Exported triangle budget exceeded'
    assert len(gltf['materials']) <= config['materialBudget'], 'Exported material budget exceeded'
    for collection in ['buffers', 'images']:
        assert all('uri' not in item for item in gltf.get(collection, [])), 'GLB must be self-contained'
    assert (output / names[1]).read_bytes()[:7] == b'BLENDER', 'Invalid .blend file'
    assert (output / names[2]).read_bytes()[:8] == b'\x89PNG\r\n\x1a\n', 'Invalid preview PNG'
    manifest = json.loads((output / names[3]).read_text())
    assert manifest['triangles'] == exported_triangles, 'Triangle metadata mismatch'
    assert manifest['tag'] == tag and manifest['version'] == config['version'], 'Version mismatch'
    assert 0 < manifest['triangles'] < config['triangleBudget'], 'Triangle budget exceeded'
    assert manifest['materials'] <= config['materialBudget'], 'Material budget exceeded'
    manifest['bytes'] = len(blob)
    manifest['sha256'] = {name: hashlib.sha256((output / name).read_bytes()).hexdigest() for name in names[:3]}
    (output / names[3]).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    zip_name = f'{tag}.zip'
    with zipfile.ZipFile(output / zip_name, 'w', zipfile.ZIP_DEFLATED) as archive:
        for name in names:
            archive.write(output / name, f'{tag}/{name}')
        archive.write(ROOT / 'LICENSE', f'{tag}/LICENSE')
    checksums = ''.join(f'{hashlib.sha256((output / name).read_bytes()).hexdigest()}  {name}\n' for name in [*names, zip_name])
    (output / 'SHA256SUMS').write_text(checksums)
    public.mkdir(parents=True, exist_ok=True)
    for name in [names[0], names[2]]:
        shutil.copy2(output / name, public / name)
    shutil.copy2(output / names[3], public / 'apple.json')
    print(f'Packaged {tag}; staged release GLB and preview in {public}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=ROOT / 'output')
    parser.add_argument('--public', type=Path, default=ROOT / 'site/public/models')
    args = parser.parse_args()
    package(args.output, args.public)
