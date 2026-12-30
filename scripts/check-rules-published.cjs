#!/usr/bin/env node
"use strict";
// Usage: node scripts/check-rules-published.cjs [project]
// Fails when a rule copy differs from what its aidd_docs/rules source publishes.
// The writer's --plan exits 0 whatever it would change, so this reads its plan instead.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const WRITER = path.join(__dirname, "../plugins/aidd-context/skills/05-rule-generate/scripts/write-rule.cjs");
const project = fs.realpathSync(process.argv[2] ?? path.join(__dirname, ".."));

const run = spawnSync(process.execPath, [WRITER, "--project", project, "--publish", "--plan"], { encoding: "utf8" });
if (run.status !== 0) {
  process.stderr.write(run.stdout + run.stderr);
  process.exit(run.status ?? 1);
}
const plan = JSON.parse(run.stdout);
const drifted = [...new Set([...plan.files.map((file) => file.path), ...plan.conflicts])];
if (drifted.length > 0) {
  process.stderr.write(`Rule copies differ from their sources in aidd_docs/rules:\n${drifted.map((file) => `- ${file}`).join("\n")}\n`);
  process.stderr.write("Edit the source, never a copy, then republish: node plugins/aidd-context/skills/05-rule-generate/scripts/write-rule.cjs --project <absolute root> --publish --force\n");
  process.exit(1);
}
