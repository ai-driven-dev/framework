const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");
const writer = path.join(root, "plugins/aidd-context/skills/05-rule-generate/scripts/write-rule.cjs");
const check = path.join(root, "scripts/check-rules-published.cjs");
const copy = ".claude/rules/09-other/9-sample.md";

function projectWithOnePublishedRule(t) {
  const project = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "rules-published-")));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const request = path.join(project, "..", `${path.basename(project)}.json`);
  t.after(() => fs.rmSync(request, { force: true }));
  fs.writeFileSync(request, JSON.stringify({ category: "09-other", slug: "9-sample", description: "Every file.", body: "# Sample\n\n- Keep it.\n" }));
  const written = spawnSync(process.execPath, [writer, "--project", project, "--tools", "claude,codex", "--input", request], { encoding: "utf8" });
  assert.equal(written.status, 0, written.stdout + written.stderr);
  return project;
}

const runCheck = (project) => spawnSync(process.execPath, [check, project], { encoding: "utf8" });

test("passes when every copy matches its source", (t) => {
  const result = runCheck(projectWithOnePublishedRule(t));
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("fails and names the copy when a copy drifted from its source", (t) => {
  const project = projectWithOnePublishedRule(t);
  fs.appendFileSync(path.join(project, copy), "- a hand edit\n");
  const result = runCheck(project);
  assert.equal(result.status, 1);
  assert.match(result.stderr, new RegExp(copy.replace(/\./g, "\\.")));
});
