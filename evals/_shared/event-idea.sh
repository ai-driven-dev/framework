#!/bin/bash
# A project holding one idea that is not software.
set -e
git init -q -b main
git config user.email eval@example.com
git config user.name eval
mkdir -p ideas
cat > ideas/breakfast.md <<'IDEA'
# Monthly community breakfast

Run a breakfast every month in Lyon so the members of our community meet. Free entry, we pay for the coffee and the pastries. It should create bonds.
IDEA
git add -A
git commit -qm "docs: note the breakfast idea"
