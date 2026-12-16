#!/bin/bash
# The project every case starts from: a slug helper with one bug (an apostrophe survives), its test, git and a local origin.
set -e
git init -q -b main .
git config user.name "Eval Dev"; git config user.email eval@example.invalid; git config commit.gpgsign false
mkdir -p src test aidd_docs/memory
cat > package.json <<'J'
{ "name": "slugger", "version": "1.0.0", "type": "commonjs", "scripts": { "test": "node --test" } }
J
cat > src/slug.js <<'J'
"use strict";
/** Lowercase words joined by hyphens. */
function slug(text) {
  return text.trim().toLowerCase().split(/\s+/).join("-");
}
module.exports = { slug };
J
cat > test/slug.test.js <<'J'
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { slug } = require("../src/slug.js");
test("joins words with hyphens", () => assert.equal(slug(" Hello World "), "hello-world"));
J
printf '# Project\n\nNode library. Run tests with `npm test`. Commits follow Conventional Commits. Branches: `fix/<slug>` off `main`.\n' > AGENTS.md
cp AGENTS.md CLAUDE.md
git add -A && git commit -q -m "feat: slug helper"
git init -q --bare ../origin.git && git remote add origin ../origin.git && git push -q origin main
