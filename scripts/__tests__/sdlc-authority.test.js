const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const SKILL = path.resolve(__dirname, "../../plugins/aidd-orchestrator/skills/01-sdlc/SKILL.md");
const rules = () => fs.readFileSync(SKILL, "utf8").split("\n").filter((line) => line.startsWith("- "));

// A model read "withhold an action that ... needs user authority" as covering the push its own phases draw.
test("01-sdlc withholds actions needing authority, never the commit, push and draft pull request of its own task branch", () => {
  const withhold = rules().filter((line) => /\bwithhold\b/u.test(line));
  assert.equal(withhold.length, 1, "one instruction says what is withheld");
  assert.match(withhold[0], /commit and push this run's own task branch and open its draft pull request/u);
  assert.match(withhold[0], /merging/u);
});
