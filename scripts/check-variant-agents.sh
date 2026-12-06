#!/usr/bin/env bash
# Fails when a role agent of a hosted model variant carries no `model`.
# Usage: check-variant-agents.sh <bare-remote> <release> <tool>...
# Reads each <tool>-models-<release> tag of the remote; exit 1 names the offending file.
set -euo pipefail

remote=$1 release=$2
shift 2
status=0

for tool in "$@"; do
  tag="$tool-models-$release"
  if ! git --git-dir="$remote" rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
    echo "$tag: tag not published" >&2
    status=1
    continue
  fi
  files=$(git --git-dir="$remote" ls-tree -r --name-only "$tag" |
    grep -E '(^|/)(codex-)?agents/(explorer|executor|validator|reviewer)\.(md|toml)$' || true)
  if [ -z "$files" ]; then
    echo "$tag: no role agent found" >&2
    status=1
    continue
  fi
  while IFS= read -r file; do
    if ! git --git-dir="$remote" show "$tag:$file" | grep -Eq '^model *[:=]'; then
      echo "$tag: $file carries no model" >&2
      status=1
    fi
  done <<<"$files"
done
exit "$status"
