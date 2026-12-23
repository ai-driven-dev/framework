#!/bin/bash
set -e
bash "$(dirname "$0")/../_shared/ui-project.sh"
# An earlier session raised the home screen and stopped before its review.
node "$(cd "$(dirname "$0")/../.." && pwd)/plugins/aidd-ui/hooks/aidd-ui.cjs" bump --task aidd_docs/tasks/ds-init --change "search button label" home >/dev/null
git add -A && git commit -q -m "feat: project"
