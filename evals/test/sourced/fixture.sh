#!/bin/bash
set -e
bash "$(dirname "$0")/../../_shared/slug-project.sh"
mkdir -p docs
printf '# Slugs\n\nAn apostrophe is dropped, never replaced: `it'"'"'s me` gives `its-me`.\n' > docs/slug.md
git add -A && git commit -q -m "docs: say what a slug is" && git push -q origin main
