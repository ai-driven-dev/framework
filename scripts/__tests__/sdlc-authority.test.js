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
// FLOW-03 proves the standard rule is present; only this test catches a second withhold rule beside it.
for (const flow of flows) {
  test(`${flow} withholds actions needing authority, never the commit, push and draft pull request of its own task branch`, () => {
    const withhold = rules(flow).filter((line) => /\bwithhold\b/u.test(line));
    assert.equal(withhold.length, 1, "one instruction says what is withheld");
    assert.match(withhold[0], /commit and push this run's own task branch through \/aidd-vcs:01-commit and open its draft pull request/u);
    assert.match(withhold[0], /merging/u);
  });
}

// A debug agent read a skill's contract.json, lib/ and custom/ before diagnosing, spending its context on the checker.
for (const flow of flows) {
  test(`${flow} has its agents run a skill's validator, never read its code`, () => {
    assert.ok(rules(flow).some((line) => /run a skill's validator script, never reading its code \(`scripts\/contract\.json`, `lib\/`, `custom\/`\)/u.test(line)));
  });
}

// A run committed only its task folder after approval and took the changed-candidate outcome, looping back.
for (const flow of flows) {
  test(`${flow} judges a changed candidate by the diff outside its task folder`, () => {
    const publish = fs.readdirSync(path.join(FLOWS, flow, "actions")).find((file) => /-publish\.md$/u.test(file));
    const verify = fs.readFileSync(path.join(FLOWS, flow, "actions", publish), "utf8").split("\n").find((line) => /^\s+verify\[/u.test(line)) ?? "";
    assert.match(verify.replace(/<br\/>/gu, " "), /git diff --quiet \{candidate\} HEAD -- \. ':\(exclude\)\{task folder\}'/u);
  });
}
