#!/bin/bash
# These cases need `--scaffold` and `--allow-tools Bash Write Edit`.
# The project every aidd-ui case starts from: a design system under aidd_docs/ui/ (system, brand, wireframe and review proposed; components, screens, journey and icon validated), its code under src/ui/, and git.
set -e
node -e 'require(process.argv[1]).writeProject(process.cwd())' "$(cd "$(dirname "$0")/../.." && pwd)/scripts/__tests__/fixtures/aidd-ui/project.js"
git init -q -b main .
git config user.name "Eval Dev"; git config user.email eval@example.invalid; git config commit.gpgsign false
