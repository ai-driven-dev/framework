#!/bin/bash
set -e
bash "$(dirname "$0")/../_shared/ui-project.sh"
# The fixture's first review sent home back: raise it, so this review judges a version nobody judged.
node "$(cd "$(dirname "$0")/../.." && pwd)/plugins/aidd-ui/hooks/aidd-ui.cjs" bump --task aidd_docs/tasks/ds-init --change "search button label" home >/dev/null
git add -A && git commit -q -m "feat: project"
