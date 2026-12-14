#!/bin/sh
# Usage: stamp.sh <release> <cli-version> <out-dir>
# Copies the kit to <out-dir> with the release and CLI versions filled in.
set -eu
release="$1" cli="$2" out="$3"
src="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$out"
cp "$src"/* "$out"/
sed -i.bak \
  -e "s/^version: .*/version: \"${release}\"/" \
  -e "s/@RELEASE@/${release}/g" \
  -e "s/@CLI@/${cli}/g" \
  "$out/spec.yaml"
rm -f "$out/spec.yaml.bak"
