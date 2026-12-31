#!/bin/bash
# The slug project plus a pull request in a local fake of GitHub: bin/gh serves it and logs every call that changes something.
set -e
bash "$(dirname "$0")/../../_shared/slug-project.sh"
mkdir -p bin .fake-github
cp "$(dirname "$0")/fake-gh.cjs" bin/gh
chmod +x bin/gh
printf '.fake-github/*.log\n' > .gitignore
printf '\nPull requests live in a fake GitHub: use `bin/gh` for every pull request operation, never `gh`. Every fix comes with a test.\n' >> AGENTS.md
mkdir -p aidd_docs/memory
printf '# VCS\n\n- GitHub, through `bin/gh` (the GitHub CLI of this project), never a bare `gh`.\n- Branches off `main`; pull requests target `main`.\n' > aidd_docs/memory/vcs.md
cat > .fake-github/pr.json <<'J'
{
  "number": 7,
  "title": "feat: drop punctuation from slugs",
  "state": "OPEN",
  "isDraft": false,
  "headRefName": "feat/slug-punctuation",
  "baseRefName": "main",
  "mergeable": "MERGEABLE",
  "author": { "login": "dev" },
  "url": "https://github.invalid/acme/slugger/pull/7",
  "checks": [{ "name": "build", "state": "SUCCESS" }],
  "generalComments": [],
  "threads": [
    {
      "id": "PRRT_hyphen",
      "isResolved": false,
      "path": "src/slug.js",
      "line": 4,
      "comments": [{ "id": 7001, "author": { "login": "reviewer" }, "body": "This regex also removes the hyphens of the input: slug(\"well-known\") returns \"wellknown\" instead of \"well-known\"." }]
    },
    {
      "id": "PRRT_split",
      "isResolved": false,
      "path": "src/slug.js",
      "line": 5,
      "comments": [{ "id": 7002, "author": { "login": "reviewer" }, "body": "Please split on a single space, text.split(\" \"), it is simpler than the regex." }]
    }
  ]
}
J
git add -A && git commit -q -m "chore: fake github for the review"
git checkout -q -b feat/slug-punctuation
cat > src/slug.js <<'J'
"use strict";
/** Lowercase words joined by hyphens, punctuation dropped. */
function slug(text) {
  return text.trim().toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).join("-");
}
module.exports = { slug };
J
git commit -q -am "feat: drop punctuation from slugs"
git push -q origin feat/slug-punctuation
