#!/bin/bash
set -e
bash "$(dirname "$0")/../../_shared/slug-project.sh"
printf '\nSee `src/slug.js`.\n' >> AGENTS.md && git commit -qam "docs: point to the helper" && git push -q origin main
