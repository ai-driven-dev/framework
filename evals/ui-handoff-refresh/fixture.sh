#!/bin/bash
set -e
bash "$(dirname "$0")/../_shared/ui-project.sh"
# The handoff was written at version 1; the design then moved to version 2 and was published.
engine="$(cd "$(dirname "$0")/../.." && pwd)/plugins/aidd-ui/hooks/aidd-ui.cjs"
node "$engine" handoff aidd_docs/tasks/home-build home >/dev/null
node "$engine" bump --task aidd_docs/tasks/ds-init --change "search button label" home >/dev/null
printf '%s' '[{"record":"home","version":2,"verdicts":[{"state":"default","verdict":"ok","comment":""},{"state":"empty","verdict":"ok","comment":""},{"state":"loading","verdict":"ok","comment":""},{"state":"error","verdict":"ok","comment":""}]}]' | node "$engine" review --task aidd_docs/tasks/ds-init home-second-review >/dev/null
node "$engine" publish home >/dev/null
git add -A && git commit -q -m "feat: project"
