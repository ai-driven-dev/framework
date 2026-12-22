#!/bin/bash
set -e
bash "$(dirname "$0")/../_shared/ui-project.sh"

git add -A && git commit -q -m "feat: project"
