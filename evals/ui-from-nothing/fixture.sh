#!/bin/bash
# A new app: a repository holding a README, no design and no code.
set -e
git init -q -b main .
git config user.name "Eval Dev"; git config user.email eval@example.invalid; git config commit.gpgsign false
printf '# Reading tracker\n\nA phone app to keep the list of the books a person reads.\n' > README.md
git add -A && git commit -q -m "feat: project"
