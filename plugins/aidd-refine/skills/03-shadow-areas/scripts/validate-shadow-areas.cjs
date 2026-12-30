#!/usr/bin/env node
"use strict";
// Usage, from the project root: node validate-shadow-areas.cjs <file.md>; applies ./contract.json.
const path = require("node:path");
const { run } = require("./lib/engine.cjs");

process.exitCode = run(path.join(__dirname, "contract.json"), process.argv.slice(2));
