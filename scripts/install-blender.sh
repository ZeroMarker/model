#!/usr/bin/env bash
set -euo pipefail
version=4.5.3
sha256=975c58fcb244273838534bba771e64ad87739216b0f9b39a888531a49a72d845
install_dir="${1:-$PWD/.tools}"
mkdir -p "$install_dir"
archive="blender-${version}-linux-x64.tar.xz"
if [ ! -x "$install_dir/blender-${version}-linux-x64/blender" ]; then
  curl --fail --location --retry 3 "https://download.blender.org/release/Blender4.5/$archive" -o "$install_dir/$archive"
  (cd "$install_dir" && echo "$sha256  $archive" | sha256sum --check -)
  tar -xJf "$install_dir/$archive" -C "$install_dir"
  rm "$install_dir/$archive"
fi
if [ -n "${GITHUB_PATH:-}" ]; then
  echo "$install_dir/blender-${version}-linux-x64" >> "$GITHUB_PATH"
fi
"$install_dir/blender-${version}-linux-x64/blender" --version
