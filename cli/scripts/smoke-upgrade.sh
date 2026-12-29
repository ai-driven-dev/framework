#!/usr/bin/env bash
# What a person upgrading lives through: install with the newest PUBLISHED cli, put their own
# content into every config file aidd wrote, then run this checkout's build over it and check the
# content survives each step. A throwaway HOME and project; no host binary and no login needed.
# CI runs it after a build; locally: `pnpm smoke:upgrade`. SMOKE_UPGRADE_FROM pins the published
# version (default latest). Cases still losing content are listed in smoke-upgrade.known-losses.txt.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CLI="${AIDD_CLI:-$ROOT/dist/cli.js}"
FIXTURE="$ROOT/tests/fixtures/framework"
KNOWN="$ROOT/scripts/smoke-upgrade.known-losses.txt"
FROM="${SMOKE_UPGRADE_FROM:-latest}"
TOOLS="cursor,opencode,copilot,vscode,codex,claude"
MARK="aidd_user_marker"

[[ -f "$CLI" ]] || { echo "FATAL: $CLI missing, run 'pnpm build' first"; exit 1; }

PASS=0; FAIL=0; KNOWN_FAIL=0
bad() { FAIL=$((FAIL+1)); echo "  x $1"; }

TMPROOT=$(mktemp -d -t aidd-smoke-upgrade-XXXXXXXX)
trap 'rm -rf "$TMPROOT"' EXIT
export HOME="$TMPROOT/home" USERPROFILE="$TMPROOT/home" AIDD_USER_CONFIG_DIR="$TMPROOT/config"
export CODEX_HOME="$HOME/.codex" npm_config_cache="$TMPROOT/npm" AIDD_SKIP_UPDATE_CHECK=1
unset XDG_CONFIG_HOME AIDD_TELEMETRY_DIR
PROJECT="$TMPROOT/project"; mkdir -p "$HOME" "$PROJECT"; (cd "$PROJECT" && git init -q)

# Every file aidd writes that a person edits: the project's settings and the user-level codex one.
CANDIDATES=(
  opencode.json .cursor/settings.json .cursor/hooks.json .claude/settings.json
  .codex/config.toml .vscode/settings.json "$HOME/.codex/config.toml"
)
declare -a TARGETS=()

known() { grep -qxF "$1 $2" <(grep -v '^#' "$KNOWN"); }

# `doctor` exits 1 for a host binary this machine lacks, and `framework update` exits 1 to refuse
# overwriting a file the person edited: neither exit says the files were lost.
step() { # step <name> <aidd args...>
  local name="$1" rc; shift
  (cd "$PROJECT" && node "$CLI" "$@") </dev/null >"$TMPROOT/$name.log" 2>&1; rc=$?
  if [[ $rc -ne 0 && "$name" != doctor && "$name" != framework-update ]]; then bad "$name exited $rc"; tail -8 "$TMPROOT/$name.log" | sed 's/^/    /'; fi
}

# The planted content itself: a toml keeps its table, a comment alone is not the person's data.
kept() { # kept <file>
  case "$1" in
    *.toml) grep -qF "[$MARK]" "$1" 2>/dev/null ;;
    *) grep -q "$MARK" "$1" 2>/dev/null ;;
  esac
}

# Puts the person's content into a file; a file that lost it gets it again, so each step is judged alone.
plant() { # plant <file>
  local file="$1"
  [[ -f "$file" ]] || { mkdir -p "$(dirname "$file")"; echo '{}' > "$file"; [[ "$file" == *.toml ]] && : > "$file"; }
  case "$file" in
    *.toml) printf '\n# %s: a comment of mine\n[%s]\nkept = true\n' "$MARK" "$MARK" >> "$file" ;;
    *.json) node -e '
      const fs = require("fs"), [f, m] = process.argv.slice(1);
      const j = JSON.parse(fs.readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, ""));
      j[m] = "kept";
      fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
    ' "$file" "$MARK" ;;
  esac
}

check() { # check <step>
  local name="$1" file label
  for file in "${TARGETS[@]}"; do
    label="${file#"$PROJECT"/}"; label="${label#"$HOME"/}"
    if kept "$file"; then
      if known "$name" "$label"; then bad "$name $label: kept, but listed as a known loss; delete its line"
      else PASS=$((PASS+1)); echo "  ok $name $label"; fi
    elif known "$name" "$label"; then KNOWN_FAIL=$((KNOWN_FAIL+1)); echo "  ~ $name $label: known loss"
    else bad "$name $label: the person's content is gone"; fi
    kept "$file" || plant "$file"
  done
}

echo "published: @ai-driven-dev/cli@$FROM"
(cd "$PROJECT" && npx --yes "@ai-driven-dev/cli@$FROM" setup --source local --path "$FIXTURE" \
  --ide "$TOOLS" --plugins recommended --yes) </dev/null >"$TMPROOT/published.log" 2>&1 \
  || { echo "FATAL: the published install failed"; tail -8 "$TMPROOT/published.log"; exit 1; }

for rel in "${CANDIDATES[@]}"; do
  file="$rel"; [[ "$rel" == /* ]] || file="$PROJECT/$rel"
  [[ -f "$file" ]] || continue
  plant "$file"
  kept "$file" && TARGETS+=("$file")
done
[[ ${#TARGETS[@]} -ge 5 ]] || { echo "FATAL: only ${#TARGETS[@]} config files to protect"; exit 1; }
echo "protecting ${#TARGETS[@]} files, upgrading to this build"

step setup setup --source local --path "$FIXTURE" --ide "$TOOLS" --plugins recommended --yes
check setup
step framework-update framework update
check framework-update
step sync sync --force
check sync
step doctor doctor
check doctor
step clean clean --force
check clean

echo "PASS: $PASS   FAIL: $FAIL   KNOWN: $KNOWN_FAIL"
[[ "$FAIL" -eq 0 ]]
