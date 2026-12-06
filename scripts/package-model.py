"""Validate Blender outputs, package releases, and stage exact bytes for Vite."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def require(condition, message):
    """Release gates must not be `assert`: `python3 -O` strips asserts silently."""
    if not condition:
        raise ValueError(message)


def load_registry(model_id=None):
    registry = json.loads((ROOT / 'models/index.json').read_text())
    entries = registry['models']
    if model_id:
        entries = [entry for entry in entries if entry['id'] == model_id]
        require(entries, f'Unknown model id: {model_id}')
    return registry, entries


def package_one(config, output, public):
    tag = f"{config['id']}-{config['version']}"
    names = [f'{tag}.{ext}' for ext in ['glb', 'blend', 'png', 'json']]
    for name in names:
        path = output / name
        if not path.is_file() or path.stat().st_size == 0:
            raise ValueError(f'Missing or empty artifact: {path}')

    blob = (output / names[0]).read_bytes()
    magic, version, size = struct.unpack_from('<4sII', blob)
    require(magic == b'glTF' and version == 2 and size == len(blob), 'Invalid GLB header')
    length, chunk_type = struct.unpack_from('<II', blob, 12)
    require(chunk_type == 0x4E4F534A, 'Missing glTF JSON chunk')
    gltf = json.loads(blob[20:20 + length])
    require(
        gltf.get('meshes') and gltf.get('materials') and gltf.get('images'),
        'Missing geometry/materials/textures',
    )
    require(not gltf.get('cameras'), 'Studio camera must not be exported')
    require(
        'KHR_lights_punctual' not in gltf.get('extensions', {}),
        'Studio lights must not be exported',
    )
    exported_triangles = sum(
        gltf['accessors'][primitive['indices']]['count'] // 3
        for mesh in gltf['meshes']
        for primitive in mesh['primitives']
    )
    require(0 < exported_triangles < config['triangleBudget'], 'Exported triangle budget exceeded')
    require(len(gltf['materials']) <= config['materialBudget'], 'Exported material budget exceeded')
    for collection in ['buffers', 'images']:
        require(all('uri' not in item for item in gltf.get(collection, [])), 'GLB must be self-contained')

    require((output / names[1]).read_bytes()[:7] == b'BLENDER', 'Invalid .blend file')
    require((output / names[2]).read_bytes()[:8] == b'\x89PNG\r\n\x1a\n', 'Invalid preview PNG')

    manifest = json.loads((output / names[3]).read_text())
    require(manifest['triangles'] == exported_triangles, 'Triangle metadata mismatch')
    require(
        manifest['tag'] == tag and manifest['version'] == config['version'],
        'Version mismatch',
    )
    require(0 < manifest['triangles'] < config['triangleBudget'], 'Triangle budget exceeded')
    require(manifest['materials'] <= config['materialBudget'], 'Material budget exceeded')

    manifest['bytes'] = len(blob)
    manifest['sha256'] = {
        name: hashlib.sha256((output / name).read_bytes()).hexdigest()
        for name in names[:3]
    }
    (output / names[3]).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')

    zip_name = f'{tag}.zip'
    with zipfile.ZipFile(output / zip_name, 'w', zipfile.ZIP_DEFLATED) as archive:
        for name in names:
            archive.write(output / name, f'{tag}/{name}')
        archive.write(ROOT / 'LICENSE', f'{tag}/LICENSE')

    public.mkdir(parents=True, exist_ok=True)
    for name in [names[0], names[2]]:
        shutil.copy2(output / name, public / name)
    shutil.copy2(output / names[3], public / f"{config['id']}.json")

    checksum_lines = [
        f'{hashlib.sha256((output / name).read_bytes()).hexdigest()}  {name}\n'
        for name in [*names, zip_name]
    ]
    print(f'Packaged {tag} ({len(blob) / 1024 / 1024:.2f} MB); staged in {public}')
    return manifest, checksum_lines


def package(output, public, model_id=None):
    registry, entries = load_registry(model_id)
    all_checksums = []
    catalog_models = []

    for entry in entries:
        config = json.loads((ROOT / entry['config']).read_text())
        manifest, checksum_lines = package_one(config, output, public)
        all_checksums.extend(checksum_lines)
        catalog_models.append({
            'id': manifest['id'],
            'version': manifest['version'],
            'tag': manifest['tag'],
            'index': manifest.get('index', '001'),
            'category': manifest.get('category', ''),
            'name': manifest['name'],
            'latin': manifest.get('latin', ''),
            'manifest': f"{manifest['id']}.json",
        })

    (output / 'SHA256SUMS').write_text(''.join(all_checksums))
    catalog = {
        'defaultModel': registry['defaultModel'],
        'models': catalog_models,
    }
    (public / 'catalog.json').write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + '\n'
    )


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', type=str, default=None)
    parser.add_argument('--output', type=Path, default=ROOT / 'output')
    parser.add_argument('--public', type=Path, default=ROOT / 'site/public/models')
    args = parser.parse_args()
    package(args.output, args.public, args.model)
