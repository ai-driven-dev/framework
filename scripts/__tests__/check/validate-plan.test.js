const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { describe, it, before, after } = require("node:test");

const SKILL = path.resolve(__dirname, "../../../plugins/aidd-dev/skills/01-plan");

/**
 * The templates are the contract the validator enforces, so a plan filled from them passes and each
 * rule has the one mutation that makes it fail. A changed template changes the verdict with no
 * edit to the script.
 */

let root;
let project;

const template = (name, skill = SKILL) => fs.readFileSync(path.join(skill, "assets", name), "utf8");

function withoutComments(text) {
  let out = "";
  for (let i = 0; i < text.length; ) {
    const open = text.indexOf("<!--", i);
    if (open < 0) return out + text.slice(i);
    out += text.slice(i, open);
    const close = text.indexOf("-->", open);
    i = close < 0 ? text.length : close + 3;
    while (text[i] === "\n") i += 1;
  }
  return out;
}

function fill(tpl, tree = "└── src/ ✏️  x") {
  return withoutComments(tpl)
    .replace(/```txt\n\.\n[^`]*```/, `\`\`\`txt\n.\n${tree}\n\`\`\``)
    .replace(/\{\{number\}\}/g, "1")
    .replace(/\{\{url\}\}/g, "https://example.test")
    .replace(/\{\{the confirmed wireframe\}\}\n```/, "(1) x\n```\n\n1. x")
    .replace(/\{\{earlier phase numbers[^}]*\}\}/, "1")
    .replace(/\{\{[^}]*\}\}/g, "x");
}

function write(files) {
  const dir = fs.mkdtempSync(path.join(root, "plan-"));
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), content);
  return dir;
}

const good = (tree, laterTree) => ({
  "plan.md": fill(template("plan-template.md")),
  "phase-1.md": fill(template("phase-template.md"), tree),
  "phase-2.md": fill(template("phase-template.md"), laterTree),
});

function run(files, skill = SKILL) {
  const dir = write(files);
  const r = spawnSync(process.execPath, [path.join(skill, "scripts/validate-plan.cjs"), dir], { cwd: project, encoding: "utf8" });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

const OK = { code: 0, out: "" };

const refused = (result, expected) => {
  assert.equal(result.code, 1);
  assert.match(result.out, expected);
};

const mutate = (file, edit, tree) => {
  const files = good(tree);
  files[file] = edit(files[file]);
  return files;
};

before(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "validate-plan-"));
  project = path.join(root, "project");
  fs.mkdirSync(path.join(project, "src/lib"), { recursive: true });
  fs.writeFileSync(path.join(project, "src/a.js"), "");
});
after(() => fs.rmSync(root, { recursive: true, force: true }));

describe("validate-plan", () => {
  it("accepts a plan filled from the templates", () => {
    const r = run(good());
    assert.deepEqual(r, OK);
  });

  it("accepts the same plan saved with Windows line endings", () => {
    const files = Object.fromEntries(Object.entries(good()).map(([name, text]) => [name, text.replace(/\n/g, "\r\n")]));
    assert.deepEqual(run(files), OK);
  });

  it("asks for the files when the folder holds no plan", () => {
    const r = run({});
    assert.equal(r.code, 2);
    assert.match(r.out, /plan\.md: missing/);
  });

  it("accepts dependencies on earlier phases and none", () => {
    for (const deps of ["none", "`none`", "1"]) {
      const r = run(mutate("plan.md", (s) => s.replace(/\| 2\s+\|(.*)\| 1 \|/, `| 2 |$1| ${deps} |`)));
      assert.deepEqual(r, OK, deps);
    }
  });

  it("rejects a dependency that is not an earlier phase number", () => {
    for (const deps of ["2", "3", "x", "", "1, 2"]) {
      const r = run(mutate("plan.md", (s) => s.replace(/\| 2\s+\|(.*)\| 1 \|/, `| 2 |$1| ${deps} |`)));
      assert.equal(r.code, 1, JSON.stringify(deps));
      assert.match(r.out, /plan\.md:\d+ PLAN-03 phase 2 "Depends on" must be/, JSON.stringify(deps));
    }
  });

  it("rejects a wireframe without numbered regions", () => {
    for (const body of ["none", "N/A", "(1) x", "1. x"]) {
      const r = run(mutate("phase-1.md", (s) => s.replace(/(## Wireframe\n\n)[\s\S]*?(?=## Tasks)/, `$1\`\`\`txt\n${body}\n\`\`\`\n\n`)));
      assert.equal(r.code, 1, body);
      assert.match(r.out, /phase-1\.md:\d+ PLAN-06 section "Wireframe" needs a frame/, body);
    }
  });

  it("accepts a wireframe that links the screen's design in place of a sketch", () => {
    for (const body of ["[home](ui.md)", "`home`: [design](../home-design/home.md)"]) {
      assert.deepEqual(run(mutate("phase-1.md", (s) => s.replace(/(## Wireframe\n\n)[\s\S]*?(?=## Tasks)/, `$1${body}\n\n`))), OK, body);
    }
  });

  it("rejects a wireframe that names a design without linking it", () => {
    for (const body of ["see ui.md", "[home]", "[home]()"]) {
      const r = run(mutate("phase-1.md", (s) => s.replace(/(## Wireframe\n\n)[\s\S]*?(?=## Tasks)/, `$1${body}\n\n`)));
      assert.equal(r.code, 1, body);
      assert.match(r.out, /phase-1\.md:\d+ PLAN-06 section "Wireframe" needs a frame/, body);
    }
  });

  it("accepts a phase that omits the wireframe", () => {
    assert.deepEqual(run(mutate("phase-1.md", (s) => s.replace(/## Wireframe\n\n[\s\S]*?(?=## Tasks)/, ""))), OK);
  });

  const cases = [
    ["a comment left", "plan.md", (s) => `${s}\n<!-- x -->`, /plan\.md:\d+ PLAN-01 comment left/],
    ["a placeholder left", "plan.md", (s) => s.replace("Source: x", "Source: {{file}}"), /plan\.md:\d+ PLAN-01 placeholder/],
    ["a required section missing", "phase-1.md", (s) => s.replace(/## Test Scope[\s\S]*$/, ""), /phase-1\.md:\d+ PLAN-02 section "Test Scope" missing/],
    ["an unknown section", "plan.md", (s) => `${s}\n## Extra\n`, /plan\.md:\d+ PLAN-01 section "Extra" is not in the template/],
    ["sections out of order", "plan.md", (s) => s.replace("## Rules", "## Zzz").replace("## Impact", "## Rules").replace("## Zzz", "## Impact"), /out of order/],
    ["a table header renamed", "plan.md", (s) => s.replace("| Rule ", "| Law  "), /table header differs/],
    ["a decision table naming no rule", "plan.md", (s) => s.replace(/(## Decisions[\s\S]*?)\| Decision +\| Why +\|[^\n]*\n\|[^\n]*\n\|[^\n]*/, "$1| Decision | Why |\n| --- | --- |\n| x | x |"), /section "Decisions": table header differs/],
    ["a front matter key missing", "plan.md", (s) => s.replace(/objective:.*\n/, ""), /front matter key "objective" missing/],
    ["a status outside the lifecycle", "phase-1.md", (s) => s.replace("status: pending", "status: implemented"), /phase-1\.md:\d+ PLAN-02 front matter "status" must be one of pending, in-progress, done/],
    ["an empty objective", "plan.md", (s) => s.replace(/objective:.*\n/, 'objective: ""\n'), /"objective" empty/],
    ["a source without a URL", "plan.md", (s) => s.replace("https://example.test", "somewhere"), /without a URL/],
    ["a gap in the task numbers", "phase-1.md", (s) => s.replace("### `1)`", "### `2)`"), /task numbers must run 1 to 1 with no gap/],
    ["a criterion mapping no task", "phase-1.md", (s) => s.replace(/^\| 1 +\| x/m, "| 9 | x"), /Test Scope row 9 maps to no task/],
    ["a check command in a task", "phase-1.md", (s) => s.replace("> x: x", "> x: run `pnpm test`"), /phase-1\.md:\d+ PLAN-08 /],
    ["a contributor check task", "phase-1.md", (s) => s.replace("### `1)` x", "### `1)` Contributor checks"), /phase-1\.md:\d+ PLAN-08 /],
    ["a line over 200 chars", "plan.md", (s) => s.replace("Source: x", `Source: ${"x".repeat(200)}`), /plan\.md:\d+ PLAN-09 /],
    ["a table cell over 200 chars", "plan.md", (s) => s.replace(/(## Decisions[\s\S]*?\n\| )x( +\| x +\|)/, `$1${"x".repeat(201)}$2`), /plan\.md:\d+ PLAN-09 /],
    ["a title that leaves the template", "plan.md", (s) => s.replace("# Plan: x", "# Overview: x"), /title must start with "# Plan:"/],
    ["a front matter key the template lacks", "plan.md", (s) => s.replace(/^---\n/, "---\nowner: x\n"), /plan\.md:\d+ PLAN-01 front matter key "owner" is not in the template/],
    ["a plan listing no phase", "plan.md", (s) => s.replace(/^\| [12] +\|.*\n/gm, ""), /plan\.md:\d+ PLAN-03 no row in ## Phases/],
    ["a listed phase missing", "plan.md", (s) => s.replace(/(\| 2 .*\n)/, "$1| 3 | x | x |\n"), /phase-3\.md:\d+ PLAN-03 listed in plan\.md, file missing/],
  ];
  for (const [name, file, edit, expected] of cases) {
    it(`refuses ${name}`, () => {
      const r = run(mutate(file, edit));
      assert.equal(r.code, 1);
      assert.match(r.out, expected);
    });
  }

  it("accepts a table row over 200 chars when each of its cells is under", () => {
    const wide = mutate("plan.md", (s) => s.replace(/(## Decisions[\s\S]*?\n\| )x( +\| )x( +\|)/, `$1${"x".repeat(120)}$2${"x".repeat(120)}$3`));
    assert.deepEqual(run(wide), OK);
  });

  it("accepts a plan in progress with a phase done", () => {
    const files = mutate("plan.md", (s) => s.replace("status: pending", "status: in-progress"));
    files["phase-1.md"] = files["phase-1.md"].replace("status: pending", "status: done");
    assert.deepEqual(run(files), OK);
  });

  it("accepts every plan status the onboard hedge names, in the plan and implement checks", () => {
    const hedge = fs.readFileSync(path.resolve(__dirname, "../../../plugins/aidd-context/skills/00-onboard/references/state/hedge.md"), "utf8");
    const table = hedge.slice(hedge.indexOf("| Plan `status:`"), hedge.indexOf("\n\n", hedge.indexOf("| Plan `status:`")));
    const statuses = [...table.matchAll(/^\| `([a-z-]+)` +\|/gm)].map((m) => m[1]);
    assert.deepEqual(statuses, ["pending", "in-progress", "implemented", "blocked"]);
    const refusals = statuses.map((status) => run(mutate("plan.md", (s) => s.replace("status: pending", `status: ${status}`))).out.trim()).filter(Boolean);
    assert.equal(refusals.length, 0, `onboard expects a plan status the plan check refuses: ${refusals.join("; ")}`);
    const contract = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../plugins/aidd-dev/skills/02-implement/scripts/contract.json"), "utf8"));
    const accepts = new RegExp(contract.rules["IMPLEMENT-01"].regex);
    assert.deepEqual(statuses.filter((status) => !accepts.test(status)), [], "onboard expects a plan status the implement check refuses");
  });

  it("accepts an omitted optional section and a placeholder inside code", () => {
    const files = mutate("plan.md", (s) => s.replace(/## Rules[\s\S]*?(?=## Decisions)/, "").replace("Source: x", "Source: `{{kept}}`"));
    assert.deepEqual(run(files), OK);
  });

  it("accepts a placeholder inside a fenced block", () => {
    assert.deepEqual(run(mutate("plan.md", (s) => `${s}\n\`\`\`txt\n{{kept}}\n\`\`\`\n`)), OK);
  });

  it("accepts a sources table that says none", () => {
    const files = mutate("plan.md", (s) => s.replace(/\| https:\/\/example\.test \|.*\n/, "| `none` | no external doc |\n"));
    assert.deepEqual(run(files), OK);
  });

  it("refuses a phase file the plan does not list", () => {
    refused(run({ ...good(), "phase-3.md": good()["phase-1.md"] }), /phase-3\.md:\d+ PLAN-03 not listed/);
  });

  describe("modules touched", () => {
    const tree = (lines) => lines.join("\n");
    it("resolves a nested tree against the project, the responsibility after two spaces", () => {
      assert.deepEqual(run(good(tree(["└── src/", "    └── lib/ ✏️  owns the parsing"]))), OK);
    });
    it("refuses a module to change that does not exist", () => {
      refused(run(good(tree(["└── src/", "    └── ghost/ ✏️  x"]))), /PLAN-05 src\/ghost\/ is marked changed but does not exist/);
    });
    it("refuses a module to remove that does not exist", () => {
      refused(run(good(tree(["└── ❌ ghost/"]))), /PLAN-05 ghost\/ is marked removed but does not exist/);
    });
    it("accepts an implemented plan whose modules have since moved or gone", () => {
      const files = good(tree(["└── src/", "    └── ghost/ ✏️  x"]), tree(["└── ❌ gone/"]));
      files["plan.md"] = files["plan.md"].replace("status: pending", "status: implemented");
      for (const name of ["phase-1.md", "phase-2.md"]) files[name] = files[name].replace("status: pending", "status: done");
      assert.deepEqual(run(files), OK);
    });
    const started = (plan, first, second, ...trees) => {
      const files = good(...trees);
      const set = (name, status) => (files[name] = files[name].replace("status: pending", `status: ${status}`));
      set("plan.md", plan);
      set("phase-1.md", first);
      set("phase-2.md", second);
      return files;
    };
    for (const [plan, phase] of [["in-progress", "in-progress"], ["in-progress", "done"], ["blocked", "in-progress"], ["blocked", "done"]]) {
      it(`accepts a module its ${phase} phase already removed, the plan ${plan}`, () => {
        assert.deepEqual(run(started(plan, phase, "pending", tree(["└── ❌ gone/"]))), OK);
      });
    }
    it("accepts a module one done phase changed and the next removed", () => {
      assert.deepEqual(run(started("in-progress", "done", "done", tree(["└── ✏️ gone/"]), tree(["└── ❌ gone/"]))), OK);
    });
    it("refuses only the pending phase that changes a module a done phase removed", () => {
      const r = run(started("in-progress", "done", "pending", tree(["└── ❌ gone/"]), tree(["└── ✏️ gone/"])));
      refused(r, /phase-2\.md:\d+ PLAN-05 gone\/ is marked changed but does not exist/);
      assert.doesNotMatch(r.out, /phase-1\.md/);
    });
    it("accepts a new module that is absent", () => {
      assert.deepEqual(run(good(tree(["└── ✅ src/new/  x"]))), OK);
    });
    it("accepts a module an earlier phase creates, changed by a later one", () => {
      assert.deepEqual(run(good(tree(["└── ✅ src/new/"]), tree(["└── ✏️ src/new/"]))), OK);
    });
    it("refuses a module an earlier phase removes, changed by a later one", () => {
      refused(run(good(tree(["└── ❌ src/lib/"]), tree(["└── ✏️ src/lib/"]))), /phase-2\.md:\d+ PLAN-05 src\/lib\/ is marked changed but does not exist/);
    });
    it("refuses a file or a test folder, the tree naming modules only", () => {
      refused(run(good(tree(["└── src/", "    └── a.js ✏️"]))), /PLAN-05 a\.js is not a module/);
      refused(run(good(tree(["└── src/", "    └── tests/ ✅"]))), /PLAN-05 tests\/ is not a module/);
    });
    it("refuses a module named twice", () => {
      refused(run(good(tree(["├── src/ ✏️  x", "└── src/ ✏️  y"]))), /PLAN-05 src\/ appears twice/);
    });
    it("refuses a tree that names no module", () => {
      refused(run(good("")), /PLAN-05 the tree names no module/);
    });
  });

  it("follows the template: a section added there becomes required", () => {
    const copy = path.join(root, "skill");
    fs.cpSync(SKILL, copy, { recursive: true });
    fs.appendFileSync(path.join(copy, "assets/plan-template.md"), "\n## Added\n\nx\n");
    refused(run(good(), copy), /plan\.md:\d+ PLAN-01 section "Added" missing/);
  });

});
