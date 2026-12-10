"use strict";
// Source: scripts/writer-kit/contract-check.cjs. Each skills/*/scripts/lib/contract-check.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// Runs a skill's contract on a file a writer is about to write, so the model never runs a validator itself.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { refuse } = require("./cli.cjs");

/**
 * Refuses when `text`, as the project file `relativePath`, breaks the contract in `contractFile`.
 * `engine` is the skill's own lib/engine.cjs. The engine reads a file on disk and some rules compare its
 * name with its content, so the text is rendered at that same path under a temporary folder, removed after.
 */
function refuseBrokenContract(engine, contractFile, relativePath, text) {
  const contract = engine.loadContract(contractFile);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-contract-check-"));
  try {
    const file = path.join(root, relativePath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    const lines = engine.check(contract, file).map((finding) => engine.format({ ...finding, path: path.relative(root, finding.path).split(path.sep).join("/") }));
    if (lines.length) refuse(`The request breaks the ${contract.kind} contract; fix it, then write again:\n${lines.join("\n")}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

module.exports = { refuseBrokenContract };
