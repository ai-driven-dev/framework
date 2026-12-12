#!/usr/bin/env node
"use strict";
// Usage: node validate-implement.cjs <feature-folder>; its NEXT line is navigation, not validation.
const fs = require("node:fs");
const path = require("node:path");
const { run } = require("./lib/engine.cjs");
const { readState, nextStep } = require("./custom/state.cjs");

const targets = process.argv.slice(2);
const code = run(path.join(__dirname, "contract.json"), targets);
// A change built from its request has no plan.md, so no phase comes next.
if (code === 0 && targets.length === 1 && fs.existsSync(path.join(targets[0], "plan.md"))) {
  const next = nextStep(readState(targets[0]));
  if (next) console.log(`NEXT: ${next}`);
}
process.exitCode = code;
