const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { describe, it, beforeEach, afterEach } = require("node:test");

const SCRIPTS = path.resolve(__dirname, "..");
const PASSING = 'require("node:test").it("passes", () => {});\n';
const SKILL_FILE = "plugins/p/skills/s/run.cjs";
const HOOK_FILE = "plugins/p/hooks/lib/read.cjs";
const HELPER = "scripts/__tests__/fixtures/project.js";

describe("the specs a change selects", () => {
  let root;
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && !key.startsWith("NODE_TEST")));

  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  const writeSpec = (name, text = "") => write(`scripts/__tests__/${name}.test.js`, `${text}\n${PASSING}`);
  const git = (...args) => {
    const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "core.hooksPath=/dev/null", ...args], { cwd: root, env, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
  };
  const commitAll = () => {
    git("init", "-q");
    git("add", "-A");
    git("commit", "-qm", "base");
  };
  const selected = () => {
    const r = spawnSync(process.execPath, ["scripts/test-changed.mjs", "--specs-only"], { cwd: root, env, encoding: "utf8" });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return (r.stdout.match(/^ok \S+/gm) ?? []).map((line) => path.basename(line, ".test.js")).sort();
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "test-changed-"));
    for (const file of ["test-changed.mjs", "check-tests-leave-git-alone.js", "run-specs.js"]) {
      write(`scripts/${file}`, fs.readFileSync(path.join(SCRIPTS, file), "utf8"));
    }
    write(SKILL_FILE, "");
    write(HOOK_FILE, "");
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("are the ones naming the skill, not another skill or nothing", () => {
    writeSpec("covering", "// plugins/p/skills/s");
    writeSpec("other-skill", "// plugins/p/skills/t");
    writeSpec("silent");
    commitAll();

    write(SKILL_FILE, "// changed\n");

    assert.deepEqual(selected(), ["covering"]);
  });

  it("are the edited spec alone, not the ones naming its folder", () => {
    writeSpec("edited", "// scripts/__tests__");
    writeSpec("neighbour", "// scripts/__tests__");
    commitAll();

    writeSpec("edited", "// scripts/__tests__ changed");

    assert.deepEqual(selected(), ["edited"]);
  });

  it("include one whose helper names the changed file, through another helper", () => {
    write(HELPER, 'require("./paths");\n');
    write("scripts/__tests__/fixtures/paths.js", 'module.exports = "../../../plugins/p/hooks";\n');
    writeSpec("through-helper", 'require("./fixtures/project.js");');
    writeSpec("silent");
    commitAll();

    write(HOOK_FILE, "// changed\n");

    assert.deepEqual(selected(), ["through-helper"]);
  });

  it("include one requiring a changed helper through another", () => {
    write(HELPER, 'require("./paths");\n');
    write("scripts/__tests__/fixtures/paths.js", "");
    writeSpec("requiring", 'require("./fixtures/project.js");');
    writeSpec("silent");
    commitAll();

    write("scripts/__tests__/fixtures/paths.js", "// changed\n");

    assert.deepEqual(selected(), ["requiring"]);
  });

  it("include one building its path from the plugin or its skills folder", () => {
    writeSpec("from-skills", 'const SKILLS = "../../plugins/p/skills";');
    writeSpec("from-plugin", "const PLUGIN = '../../plugins/p';");
    writeSpec("other-plugin", 'const SKILLS = "../../plugins/q/skills";');
    commitAll();

    write(SKILL_FILE, "// changed\n");

    assert.deepEqual(selected(), ["from-plugin", "from-skills"]);
  });

  it("are all of them when nothing changed", () => {
    writeSpec("naming", "// plugins/p/skills/s");
    writeSpec("silent");
    commitAll();

    assert.deepEqual(selected(), ["naming", "silent"]);
  });
});
