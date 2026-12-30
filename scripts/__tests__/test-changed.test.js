const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { it } = require("node:test");

const SCRIPTS = path.resolve(__dirname, "..");
const PASSING = 'require("node:test").it("passes", () => {});\n';

it("runs only the specs covering a changed file", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "test-changed-"));
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && !key.startsWith("NODE_TEST")));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  const git = (...args) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "core.hooksPath=/dev/null", ...args], { cwd: root, env });
  try {
    for (const file of ["test-changed.mjs", "check-tests-leave-git-alone.js", "run-specs.js"]) {
      write(`scripts/${file}`, fs.readFileSync(path.join(SCRIPTS, file), "utf8"));
    }
    write("plugins/p/skills/s/run.cjs", "");
    write("scripts/__tests__/covering.test.js", `// plugins/p/skills/s\n${PASSING}`);
    write("scripts/__tests__/other-skill.test.js", `// plugins/p/skills/t\n${PASSING}`);
    write("scripts/__tests__/silent.test.js", PASSING);
    write("scripts/__tests__/edited.test.js", `// scripts/__tests__\n${PASSING}`);
    write("scripts/__tests__/neighbour.test.js", `// scripts/__tests__\n${PASSING}`);
    git("init", "-q");
    git("add", "-A");
    git("commit", "-qm", "base");
    write("plugins/p/skills/s/run.cjs", "// changed\n");
    write("scripts/__tests__/edited.test.js", `// scripts/__tests__ changed\n${PASSING}`);

    const r = spawnSync(process.execPath, ["scripts/test-changed.mjs", "--specs-only"], { cwd: root, env, encoding: "utf8" });

    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(r.stdout.match(/^ok \S+/gm).sort(), ["ok scripts/__tests__/covering.test.js", "ok scripts/__tests__/edited.test.js"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
