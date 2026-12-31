#!/bin/bash
set -e
bash "$(dirname "$0")/../_shared/ui-book-app.sh"
git add -A && git commit -q -m "feat: project"
