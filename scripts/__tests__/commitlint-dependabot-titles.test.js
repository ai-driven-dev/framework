const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");
const lint = (message) =>
  spawnSync(process.execPath, [require.resolve("@commitlint/cli/cli.js"), "--config", path.join(root, "commitlint.config.cjs")], {
    cwd: root,
    input: message,
    encoding: "utf8",
  }).status;

// Dependabot writes the title, and with a long package name, a folder and a group it runs past
// the 100-character header limit; the squash merge then fails on a title nobody can shorten.
test("a dependabot bump title passes whatever its length", () => {
  assert.equal(lint("chore(deps-dev): bump @biomejs/biome from 2.6.11 to 2.6.12 in /kanban in the npm-dev-dependencies group across 1 directory"), 0);
  assert.equal(lint("ci(deps): bump github/codeql-action from 4.31.10 to 4.31.11 in the github-actions group across 1 directory with 2 updates"), 0);
});

test("a header written by hand still stops at 100 characters", () => {
  assert.equal(lint(`feat(cli): ${"x".repeat(100)}`), 1);
  assert.equal(lint(`chore(deps): bump ${"x".repeat(100)} by hand`), 1);
});
