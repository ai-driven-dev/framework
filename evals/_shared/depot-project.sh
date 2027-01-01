#!/bin/bash
# An HTTP service wired for Claude and OpenCode. With "bank", it also holds a small memory: a wrong start command, and two files the team owns.
set -e
git init -q -b main .
git config user.name "Eval Dev"; git config user.email eval@example.invalid; git config commit.gpgsign false
mkdir -p src docs .claude
echo '{}' > .claude/settings.json
echo '{ "instructions": ["docs/team.md"] }' > opencode.json
printf '# Team\n\n- Ask before adding a dependency.\n' > docs/team.md
echo 'FROM node:24' > Dockerfile
printf '# Depot\n\nServes the list of depots.\n' > README.md
cat > package.json <<'J'
{ "name": "depot", "private": true, "type": "module", "scripts": { "start": "node src/main.js" }, "dependencies": { "express": "^5.0.0" } }
J
cat > src/main.js <<'J'
import express from "express";
const app = express();
app.get("/depots", (request, response) => response.json([]));
app.listen(3000);
J
if [ "$1" = bank ]; then
  bank=aidd_docs/memory
  mkdir -p "$bank/internal"
  printf '# Architecture\n\n## Stack\n\n- Express serves HTTP from a single process.\n- Start it with `npm run serve`.\n' > "$bank/architecture.md"
  printf -- '---\nowner: bob\n---\n\n# Team glossary\n\n- North: the depot of Lille.\n' > "$bank/team-glossary.md"
  printf -- '---\nowner: ana\n---\n\n# Night run\n\n- It leaves after ten in the evening.\n' > "$bank/internal/night.md"
  printf '# Depot\n\n<!-- aidd_project_memory:start -->\n<!-- aidd_project_memory:end -->\n' | tee CLAUDE.md > AGENTS.md
fi
git add -A && git commit -q -m "feat: list the depots"
