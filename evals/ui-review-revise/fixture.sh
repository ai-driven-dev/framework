#!/bin/bash
set -e
bash "$(dirname "$0")/../_shared/ui-project.sh"
node -e 'const p = require(process.argv[1]); p.propose(process.cwd(), p.PATHS.HOME)' "$(cd "$(dirname "$0")/../.." && pwd)/scripts/__tests__/fixtures/aidd-ui/project.js"
git add -A && git commit -q -m "feat: project"
