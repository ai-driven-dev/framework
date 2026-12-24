#!/bin/bash
# A new app that already holds a written brand guide, and no design.
set -e
git init -q -b main .
git config user.name "Eval Dev"; git config user.email eval@example.invalid; git config commit.gpgsign false
mkdir -p docs
printf '# Reading tracker\n\nA phone app to keep the list of the books a person reads.\n' > README.md
printf '# Brand guide\n\n## Who it is for\n\nAdults who read a few books a month and forget what they finished.\n\n## Voice\n\nCalm, warm, never pushy. Short sentences.\n\n## Colours\n\nDeep green #1f4d3a for actions, paper white #faf7f0 behind the text, ink #1c1c1c for the text.\n\n## Type\n\nA serif for titles, a plain sans for the rest.\n' > docs/brand-guide.md
git add -A && git commit -q -m "feat: project"
