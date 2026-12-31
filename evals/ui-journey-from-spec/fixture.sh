#!/bin/bash
set -e
bash "$(dirname "$0")/../_shared/ui-project.sh"
mkdir -p aidd_docs/tasks/saved-search
cat > aidd_docs/tasks/saved-search/spec.md <<'SPEC'
# Saved search

A person who searches often saves a search, names it, and runs it again from the home screen.

- Save the current search under a name.
- List the saved searches on the home screen.
- Run one in a tap; delete one.
SPEC
git add -A && git commit -q -m "feat: project"
