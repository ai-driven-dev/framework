const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const FLOWS = path.resolve(__dirname, "../../plugins/aidd-orchestrator/skills");
// Every flow a plugin ships: a skill holding the flow runtime.
const flows = fs.readdirSync(FLOWS).filter((name) => fs.existsSync(path.join(FLOWS, name, "scripts/flow-state.cjs")));

// A model read "withhold an action that ... needs user authority" as covering the push its own phases draw.
// FLOW-03 proves the standard rule is present; only this test catches a second withhold rule beside it, which no validator checks.
for (const flow of flows) {
  test(`${flow} says in one rule what it withholds`, () => {
    const rules = fs.readFileSync(path.join(FLOWS, flow, "SKILL.md"), "utf8").split("\n").filter((line) => line.startsWith("- ") && /\bwithhold\b/iu.test(line));
    assert.equal(rules.length, 1, rules.join("\n"));
  });
}
