const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const FLOWS = path.resolve(__dirname, "../../plugins/aidd-orchestrator/skills");
// Every flow a plugin ships: a skill holding the flow runtime.
const flows = fs.readdirSync(FLOWS).filter((name) => fs.existsSync(path.join(FLOWS, name, "scripts/flow-state.cjs")));
const rules = (flow) => fs.readFileSync(path.join(FLOWS, flow, "SKILL.md"), "utf8").split("\n").filter((line) => line.startsWith("- "));

test("finds the shipped flows", () => assert.ok(flows.length >= 3, flows.join(", ")));

// A model read "withhold an action that ... needs user authority" as covering the push its own phases draw.
// FLOW-03 proves the standard rule is present; only this test catches a second withhold rule beside it, which no validator checks.
for (const flow of flows) {
  test(`${flow} withholds actions needing authority, never the commit, push and draft pull request of its own task branch`, () => {
    const withhold = rules(flow).filter((line) => /\bwithhold\b/u.test(line));
    assert.equal(withhold.length, 1, "one instruction says what is withheld");
    assert.match(withhold[0], /commit this run's own task branch through \/aidd-vcs:01-commit, push it once and open its draft pull request/u);
    assert.match(withhold[0], /merging/u);
  });
}
