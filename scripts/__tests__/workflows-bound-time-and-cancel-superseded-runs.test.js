const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const yaml = require("js-yaml");

const workflowsDir = path.resolve(__dirname, "../../.github/workflows");

const workflows = () =>
  fs
    .readdirSync(workflowsDir)
    .filter((file) => file.endsWith(".yml"))
    .sort()
    .map((file) => ({
      file,
      workflow: yaml.load(fs.readFileSync(path.join(workflowsDir, file), "utf8")),
    }));

// A hung job otherwise runs to GitHub's six-hour default and holds a runner.
test("every job that runs steps sets a positive timeout-minutes", () => {
  const unbounded = [];
  for (const { file, workflow } of workflows()) {
    for (const [id, job] of Object.entries(workflow.jobs)) {
      if (job.uses !== undefined) continue;
      const minutes = job["timeout-minutes"];
      if (!(typeof minutes === "number" && minutes > 0)) unbounded.push(`${file}: job "${id}"`);
    }
  }

  assert.deepEqual(unbounded, [], `jobs without a positive timeout-minutes:\n${unbounded.join("\n")}`);
});
