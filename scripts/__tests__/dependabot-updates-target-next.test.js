const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const yaml = require("js-yaml");

const workflow = path.resolve(__dirname, "../../.github/workflows/dependabot-auto-merge.yml");

// Dependabot opens security updates against the default branch, `main`, and ignores
// `target-branch`. Only `hotfix/*` may target `main`, so the run moves them to `next`
// before it approves and merges.
test("dependabot auto-merge moves a pull request on main to next before merging", () => {
  const steps = yaml.load(fs.readFileSync(workflow, "utf8")).jobs["auto-merge"].steps;
  const retarget = steps.findIndex((step) => /gh pr edit --base next\b/.test(step.run ?? ""));
  const merge = steps.findIndex((step) => /gh pr merge\b/.test(step.run ?? ""));

  assert.notEqual(retarget, -1);
  assert.match(steps[retarget].if ?? "", /github\.event\.pull_request\.base\.ref == 'main'/);
  assert.ok(retarget < merge);
});
