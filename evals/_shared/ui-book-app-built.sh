#!/bin/bash
# The app of ui-book-app.sh built to its design, its captures saved. `$1` is a stylesheet only the captures were taken with: no file shows what it changes, only the pictures do.
set -e
bash "$(dirname "$0")/ui-book-app.sh"
cat >> src/ui/home.css <<'CSS'
.home li { display: flex; justify-content: space-between; padding-block: var(--space-md); border-block-end: 0.0625rem solid var(--color-brand-primary); }
.home .badge { padding-inline: var(--space-md); border: 0.0625rem solid var(--color-brand-primary); }
.home button { margin-block-start: var(--space-md); padding: var(--space-md); border: 0; font: inherit; color: white; background: var(--color-brand-primary); }
CSS
cat > src/ui/views.tmp <<'JS'
const views = {
  default: '<h1>My books</h1><ul><li><span>Middlemarch</span><span class="badge">Read</span></li><li><span>Walden</span><span class="badge">Reading</span></li><li><span>Beloved</span><span class="badge">To read</span></li></ul><button>Add a book</button>',
  empty: "<h1>My books</h1><p>No book yet.</p><button>Add your first book</button>",
  loading: "<h1>My books</h1><p>Loading your books…</p>",
  error: "<h1>My books</h1><p>Your books could not be loaded.</p><button>Try again</button>",
};
JS
sed '1,6d' src/ui/home.js >> src/ui/views.tmp && mv src/ui/views.tmp src/ui/home.js
printf '%s\n' "${1:-}" > src/theme/overrides.css
sed -i.bak 's|^code: .*|code: src/ui/home.html@2|' aidd_docs/ui/screens/home.md && rm aidd_docs/ui/screens/home.md.bak
cat >> src/ui/tokens.css <<'CSS'
:root[data-theme="dark"] { --color-brand-primary: #6699cc; }
@media (min-width: 64rem) { :root { --space-md: 1.5rem; } }
CSS
for state in default empty loading error; do node scripts/capture.cjs $state "aidd_docs/ui/screens/home.$state@2.png"; done
: > src/theme/overrides.css
git add -A && git commit -q -m "feat: project"
