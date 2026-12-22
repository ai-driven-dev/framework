const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const yaml = require("js-yaml");

const workflowsDir = path.resolve(__dirname, "../../.github/workflows");

// GitHub blocks `pull_request_target` by default on public repositories: such a run ends
// in a startup failure with no job, and the message blames the workflow file.
test("no workflow is triggered by pull_request_target", () => {
  const offenders = fs
    .readdirSync(workflowsDir)
    .filter((name) => /\.ya?ml$/.test(name))
    .filter((name) => {
      const triggers = yaml.load(fs.readFileSync(path.join(workflowsDir, name), "utf8")).on;
      const names = typeof triggers === "string" ? [triggers] : Object.keys(triggers ?? {});
      return names.includes("pull_request_target");
    });

  assert.deepEqual(offenders, []);
});
