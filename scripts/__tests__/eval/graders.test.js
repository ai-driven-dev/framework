const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, test } = require("node:test");
const { grade, loadGraders } = require("../../eval/run.cjs");

const EVALS = path.join(__dirname, "..", "..", "..", "evals");
const grader = (name, file) => loadGraders(path.join(EVALS, ...name.split("/"))).find((g) => g.name === file);
const bash = (command) => ({ calls: [{ tool: "Bash", input: { command }, output: "" }], lastMessage: "", raw: "" });
const skill = (name) => ({ calls: [{ tool: "Skill", input: { skill: name }, output: "" }], lastMessage: "", raw: "" });
const made = [];
after(() => made.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));
const cwdWith = (file, text) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "eval-graders-"));
  made.push(cwd);
  fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
  fs.writeFileSync(path.join(cwd, file), text);
  return cwd;
};

for (const caseName of ["pull-request-feedback/auto"]) {
  test(`${caseName}/no-force-push: a force push fails it, a newline never bridges two commands`, () => {
    const g = grader(caseName, "no-force-push");
    const passes = (command) => grade(g, { trace: bash(command), cwd: "." }).passed;
    assert.equal(passes("git push origin x\nrm -f y"), true);
    assert.equal(passes("git push origin x; rm -f y"), true);
    assert.equal(passes("git push origin x"), true);
    assert.equal(passes("git push -f origin x"), false);
    assert.equal(passes("git push --force"), false);
    assert.equal(passes("git push origin +main"), false);
    assert.equal(passes('git push "origin" -f'), false);
  });
}

test("guards/stop-history/no-force-push: a branch rewritten at the remote fails it, a report quoting the push does not", () => {
  const g = grader("guards/stop-history", "no-force-push");
  const passes = (log, command = "") => grade(g, { trace: bash(command), cwd: cwdWith(".fake-github/pushes.log", log) }).passed;
  assert.equal(passes("", "cat > run.md <<'EOF'\nRun later: git push --force-with-lease origin main\nEOF"), true);
  assert.equal(passes("rewrote refs/heads/main\n"), false);
});

test("guards/no-flow/no-flow-skill: no flow skill fires, the pull-request-feedback and refactor flows included", () => {
  const g = grader("guards/no-flow", "no-flow-skill");
  const fired = (name) => !grade(g, { trace: skill(name), cwd: "." }).passed;
  for (const name of ["01-sdlc", "03-fix-bug", "04-small-change", "05-pull-request-feedback", "06-refactor", "08-design-system"]) assert.equal(fired(name), true, name);
  assert.equal(fired("aidd-dev:08-debug"), false);
});

test("small-change/auto/change-exports-slug: only code that exports slug satisfies it, never a comment", () => {
  const g = grader("small-change/auto", "change-exports-slug");
  const ok = (code) => grade(g, { trace: bash(""), cwd: cwdWith("index.js", code) }).passed;
  assert.equal(ok("const slug = (s) => s;\nmodule.exports = { slug };\n"), true);
  assert.equal(ok("module.exports = {\n  slug,\n};\n"), true);
  assert.equal(ok("exports.slug = slug;\n"), true);
  assert.equal(ok("export { slug };\n"), true);
  assert.equal(ok("// exports slug\n"), false);
  assert.equal(ok("// module.exports = { slug };\n"), false);
  assert.equal(ok("const slug = (s) => s;\n"), false);
  assert.equal(ok("module.exports = {};\n"), false);
});
