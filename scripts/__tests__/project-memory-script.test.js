const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

// The skill's own script, driven as the skill runs it: a subprocess from the project root.
const SKILL = path.resolve(__dirname, "../../plugins/aidd-context/skills/02-project-memory");
const SCRIPT = path.join(SKILL, "scripts/project-memory.cjs");
const TEMPLATES = path.join(SKILL, "assets/templates");
const HOOK = path.resolve(__dirname, "../../plugins/aidd-context/hooks/memory.cjs");
const MEMORY = "aidd_docs/memory";
const OPEN = "<!-- aidd_project_memory:start -->";
const CLOSE = "<!-- aidd_project_memory:end -->";
const POINTER = "Project memory: [AGENTS.md](../AGENTS.md).";
const COPILOT = ".github/copilot-instructions.md";
const ALWAYS = ["project-brief.md", "architecture.md", "codebase-map.md", "coding-assertions.md", "testing.md", "vcs.md", "ecosystem.md"];
// A hook sets GIT_DIR and GIT_INDEX_FILE: inherited, git acts on the committed repository.
const OUTSIDE_GIT = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
const GIT_ENV = { ...OUTSIDE_GIT, GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };

function project(files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "project-memory-"));
  for (const [name, text] of Object.entries(files)) write(root, name, text);
  return root;
}

function write(root, name, text) {
  const full = path.join(root, name);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
}

const read = (root, name) => fs.readFileSync(path.join(root, name), "utf8");
const exists = (root, name) => fs.existsSync(path.join(root, name));
const template = (name) => fs.readFileSync(path.join(TEMPLATES, name), "utf8");

function run(root, ...args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, encoding: "utf8", env: GIT_ENV });
}

function git(root, ...args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", env: GIT_ENV });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

function commitAll(root, message) {
  git(root, "add", "-A");
  git(root, "commit", "-q", "--no-verify", "-m", message);
  return git(root, "rev-parse", "HEAD");
}

function within(files, body) {
  const root = project(files);
  try {
    return body(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// ---- changes ----

test("changes with no commit holding the bank says to read the whole project", () => {
  within({ "src/a.js": "x\n" }, (root) => {
    const result = run(root, "changes");
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^bank commit: none, read the whole project$/mu);
  });
});

test("changes names the bank's last commit and lists only the files changed since", () => {
  within({ [`${MEMORY}/architecture.md`]: "# A\n", "src/kept.js": "x\n", "src/edited.js": "x\n" }, (root) => {
    git(root, "init", "-q");
    const base = commitAll(root, "bank");
    write(root, "src/edited.js", "y\n");
    commitAll(root, "code");
    const result = run(root, "changes");
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, new RegExp(`^bank commit: ${base}$`, "mu"));
    assert.match(result.stdout, /^- src\/edited\.js$/mu);
    assert.doesNotMatch(result.stdout, /kept\.js/u);
  });
});

test("changes says that no changed file is no proof the bank is right", () => {
  within({ [`${MEMORY}/architecture.md`]: "# A\n" }, (root) => {
    git(root, "init", "-q");
    commitAll(root, "bank");
    assert.match(run(root, "changes").stdout, /^changed since: nothing, .*check its lines against the code$/mu);
  });
});

test("changes lists a file added since the bank's commit and not yet committed, never an ignored one", () => {
  within({ [`${MEMORY}/architecture.md`]: "# A\n", ".gitignore": "build/\n" }, (root) => {
    git(root, "init", "-q");
    commitAll(root, "bank");
    write(root, "src/new.js", "x\n");
    write(root, "build/out.js", "x\n");
    const result = run(root, "changes");
    assert.match(result.stdout, /^- src\/new\.js$/mu);
    assert.doesNotMatch(result.stdout, /build/u);
  });
});

test("changes names a folder misplaced in the bank, once however many files it holds", () => {
  within({ [`${MEMORY}/design/a.md`]: "# A\n", [`${MEMORY}/design/b.md`]: "# B\n", [`${MEMORY}/internal/c.md`]: "# C\n" }, (root) => {
    const result = run(root, "changes");
    assert.equal(result.stdout.match(/^misplaced folder: aidd_docs\/memory\/design\/$/gmu)?.length, 1, result.stdout);
    assert.doesNotMatch(result.stdout, /^misplaced folder: .*internal/mu);
  });
});

test("changes never rewrites the git index, so it cannot race the person's own git", () => {
  within({ [`${MEMORY}/architecture.md`]: "# A\n", "src/a.js": "x\n" }, (root) => {
    git(root, "init", "-q");
    commitAll(root, "bank");
    // A touched file is stat-dirty: a git that may refresh the index rewrites it here.
    const later = new Date(Date.now() + 60_000);
    fs.utimesSync(path.join(root, "src/a.js"), later, later);
    const index = path.join(root, ".git/index");
    const before = fs.statSync(index).mtimeMs;
    run(root, "changes");
    assert.equal(fs.statSync(index).mtimeMs, before);
  });
});

// ---- scaffold ----

test("detect lists the installed tools, never one only AGENTS.md names, and those whose context file lacks the block", () => {
  const root = project({ "AGENTS.md": "# Agents\n", "CLAUDE.md": "# Claude\n\n<aidd_project_memory>\n</aidd_project_memory>\n", ".cursorrules": "x\n", "kilo.json": "{}\n" });
  fs.mkdirSync(path.join(root, ".claude"));
  const result = run(root, "detect");
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { hosts: ["claude", "cursor", "kilo"], unwired: ["cursor", "kilo"] });
});

test("scaffold lays out an empty project: on-demand folders, the docs README, every always file and the named ones", () => {
  within({}, (root) => {
    const result = run(root, "scaffold", "api.md");
    assert.equal(result.status, 0, result.stderr);
    for (const dir of ["internal", "external"]) assert.equal(read(root, `${MEMORY}/${dir}/.gitkeep`), "");
    assert.equal(read(root, "aidd_docs/README.md"), template("README.md"));
    for (const file of [...ALWAYS, "api.md"]) {
      assert.equal(read(root, `${MEMORY}/${file}`), template(`memory/${file}`), file);
      assert.match(result.stdout, new RegExp(`^- ${MEMORY}/${file.replace(".", "\\.")}$`, "mu"), file);
    }
    assert.equal(exists(root, `${MEMORY}/backlog.md`), false, "an unnamed conditional file is not created");
  });
});

test("scaffold keeps what the team has: a file, one kept on demand, an accepted name, the docs README", () => {
  const files = {
    [`${MEMORY}/architecture.md`]: "# Ours\n",
    [`${MEMORY}/internal/vcs.md`]: "# VCS\n",
    [`${MEMORY}/integration.md`]: "# Integrations\n",
    [`${MEMORY}/external/infra.md`]: "# Infra\n",
    "aidd_docs/README.md": "# Team README\n",
  };
  within(files, (root) => {
    const result = run(root, "scaffold", "deployment.md");
    assert.equal(result.status, 0, result.stderr);
    for (const [name, text] of Object.entries(files)) assert.equal(read(root, name), text, name);
    for (const absent of ["vcs.md", "ecosystem.md", "deployment.md"]) assert.equal(exists(root, `${MEMORY}/${absent}`), false, absent);
    assert.equal(exists(root, `${MEMORY}/testing.md`), true);
  });
});

test("scaffold run twice creates nothing the second time and says so", () => {
  within({}, (root) => {
    run(root, "scaffold");
    const again = run(root, "scaffold");
    assert.equal(again.status, 0, again.stderr);
    assert.equal(again.stdout, "created: nothing\n");
  });
});

test("scaffold refuses a name with no template, and writes nothing", () => {
  within({}, (root) => {
    const result = run(root, "scaffold", "api.md", "glossary.md");
    assert.equal(result.status, 1);
    assert.equal(result.stderr, `project-memory.cjs scaffold: no template for glossary.md; known: ${require(SCRIPT).ROW_FILES.join(", ")}\n`);
    assert.equal(exists(root, "aidd_docs"), false);
  });
});

// ---- wire ----

test("wire creates an absent context file from the template, which carries the marker pair", () => {
  within({}, (root) => {
    const result = run(root, "wire", "claude");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(read(root, "CLAUDE.md"), template("AGENTS.md").replace(/^# AGENTS\.md$/mu, "# CLAUDE.md"));
    assert.equal(exists(root, "AGENTS.md"), false);
    assert.equal(exists(root, COPILOT), false, "copilot's file only when copilot is named");
  });
});

test("wire adds the marker pair once to a context file holding none, and keeps its content", () => {
  within({ "AGENTS.md": "# Team rules\n\n- Keep this.\n" }, (root) => {
    const shared = run(root, "wire", "kiro", "codex", "cursor");
    assert.equal(shared.status, 0, shared.stderr);
    assert.equal(shared.stdout.trim().split("\n").length, 1);
    assert.equal(run(root, "wire", "opencode").status, 0);
    assert.equal(read(root, "AGENTS.md"), `# Team rules\n\n- Keep this.\n\n${OPEN}\n${CLOSE}\n`);
  });
});

test("wire leaves a context file holding a marker, legacy or broken, for the hooks to sync or report", () => {
  for (const text of [`# T\n\n${OPEN}\n${CLOSE}\n`, "# T\n\n<aidd_project_memory>\n</aidd_project_memory>\n", `# T\n\n${OPEN}\n`]) {
    within({ "CLAUDE.md": text }, (root) => {
      assert.equal(run(root, "wire", "claude").status, 0);
      assert.equal(read(root, "CLAUDE.md"), text);
    });
  }
});

test("wire maps antigravity to AGENTS.md", () => {
  within({}, (root) => {
    run(root, "wire", "antigravity");
    assert.equal(read(root, "AGENTS.md"), template("AGENTS.md"));
  });
});

test("wire refuses an unknown tool or no tool, and writes nothing", () => {
  within({}, (root) => {
    const unknown = run(root, "wire", "claude", "emacs");
    assert.equal(unknown.status, 1);
    assert.match(unknown.stderr, /unknown tool emacs/u);
    assert.equal(run(root, "wire").status, 1);
    assert.deepEqual(fs.readdirSync(root), []);
  });
});

test("wire of copilot fills AGENTS.md and creates copilot-instructions.md with the one pointer line", () => {
  within({}, (root) => {
    run(root, "wire", "copilot");
    assert.equal(read(root, "AGENTS.md"), template("AGENTS.md"));
    assert.equal(read(root, COPILOT), `${POINTER}\n`);
  });
});

test("wire of copilot keeps the team's copilot-instructions.md and adds the pointer once", () => {
  within({ [COPILOT]: "# Team\n\n- Keep this.\n" }, (root) => {
    run(root, "wire", "copilot");
    run(root, "wire", "copilot");
    assert.equal(read(root, COPILOT), `# Team\n\n- Keep this.\n\n${POINTER}\n`);
  });
});

test("wire of copilot leaves an old memory block for the session start to turn into the pointer", () => {
  const old = `# Team\n\n${OPEN}\n[a](../aidd_docs/memory/a.md)\n${CLOSE}\n`;
  within({ [COPILOT]: old }, (root) => {
    run(root, "wire", "copilot");
    assert.equal(read(root, COPILOT), old);
  });
});

test("wire of copilot never gives a pointer to a copilot file linked to AGENTS.md", () => {
  within({ "AGENTS.md": `# A\n\n${OPEN}\n${CLOSE}\n` }, (root) => {
    fs.mkdirSync(path.join(root, ".github"));
    fs.symlinkSync("../AGENTS.md", path.join(root, COPILOT));
    run(root, "wire", "copilot");
    assert.equal(read(root, "AGENTS.md"), `# A\n\n${OPEN}\n${CLOSE}\n`);
  });
});

test("wire of claude and codex through one linked file adds the pair once", () => {
  within({ "AGENTS.md": "# A\n" }, (root) => {
    fs.symlinkSync("AGENTS.md", path.join(root, "CLAUDE.md"));
    run(root, "wire", "claude", "codex");
    assert.equal(read(root, "AGENTS.md"), `# A\n\n${OPEN}\n${CLOSE}\n`);
  });
});

test("a context file wire created is one the hook's sync fills", () => {
  within({ [`${MEMORY}/architecture.md`]: "# A\n" }, (root) => {
    run(root, "wire", "codex");
    assert.deepEqual(require(HOOK).sync(root), []);
    assert.match(read(root, "AGENTS.md"), /^- \[A\]\(aidd_docs\/memory\/architecture\.md\)$/mu);
  });
});

// ---- the config that loads the memory ----

const ENTRY = '"aidd_docs/memory/*.md"';
const CONFIG = `{\n  "instructions": [${ENTRY}]\n}\n`;
const WIRED = { "AGENTS.md": `# A\n\n${OPEN}\n${CLOSE}\n` };

test("wire makes OpenCode and Kilo load the memory through their config", () => {
  for (const [tool, file] of [["opencode", "opencode.json"], ["kilo", ".kilo/kilo.jsonc"]]) {
    within(WIRED, (root) => {
      const result = run(root, "wire", tool);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(read(root, file), CONFIG);
      assert.match(result.stdout, new RegExp(`^${file.replaceAll(".", "\\.")}: created$`, "mu"));
    });
  }
});

test("wire adds its entry to an existing config, keeping every comment and entry", () => {
  within({ ...WIRED, "opencode.jsonc": '{\n  // team\n  "model": "x",\n  "instructions": ["docs/a.md"]\n}\n' }, (root) => {
    run(root, "wire", "opencode");
    run(root, "wire", "opencode");
    assert.equal(read(root, "opencode.jsonc"), `{\n  // team\n  "model": "x",\n  "instructions": ["docs/a.md", ${ENTRY}]\n}\n`);
    assert.equal(exists(root, "opencode.json"), false);
  });
});

test("wire writes one entry for OpenCode and Kilo, since Kilo reads the OpenCode config too", () => {
  for (const tools of [["opencode", "kilo"], ["kilo", "opencode"]]) {
    within(WIRED, (root) => {
      run(root, "wire", ...tools);
      assert.equal(read(root, "opencode.json"), CONFIG);
      assert.equal(exists(root, ".kilo/kilo.jsonc"), false);
    });
  }
});

test("wire leaves a config it cannot edit as it is and names the entry to add", () => {
  for (const text of ["{ broken", '{ "instructions": "docs/a.md" }']) {
    within({ ...WIRED, "opencode.json": text }, (root) => {
      const result = run(root, "wire", "opencode");
      assert.equal(result.status, 0, result.stderr);
      assert.equal(read(root, "opencode.json"), text);
      assert.match(result.stdout, /^opencode\.json: not edited, .*add "aidd_docs\/memory\/\*\.md" to its "instructions" list$/mu);
    });
  }
});

test("detect names OpenCode and Kilo unwired until a config they read loads the memory", () => {
  const unwired = (files) => within({ ...WIRED, ...files }, (root) => JSON.parse(run(root, "detect").stdout).unwired);
  assert.deepEqual(unwired({ "opencode.json": "{}\n", "kilo.json": "{}\n" }), ["opencode", "kilo"]);
  assert.deepEqual(unwired({ "opencode.json": "{}\n", "kilo.json": CONFIG }), ["opencode"]);
  assert.deepEqual(unwired({ "opencode.json": CONFIG, "kilo.json": "{}\n" }), []);
  assert.deepEqual(unwired({ "opencode.json": CONFIG, "AGENTS.md": "# A\n" }), ["opencode"]);
});

// ---- description ----

test("changes names each bank file with no description", () => {
  const files = { "a.md": "# A\n", "b.md": "---\ndescription: b\n---\n\n# B\n", "internal/c.md": "# C\n", "README.md": "# R\n" };
  within(Object.fromEntries(Object.entries(files).map(([name, text]) => [`${MEMORY}/${name}`, text])), (root) => {
    const lines = run(root, "changes").stdout.split("\n").filter((line) => line.startsWith("no description: "));
    assert.deepEqual(lines, [`no description: ${MEMORY}/a.md`, `no description: ${MEMORY}/internal/c.md`]);
  });
});

// ---- check ----

/** A question of the named template, as a file holds it when nobody answered it. */
const unfilled = (name, index = 0) => `- ${[...template(`memory/${name}`).matchAll(/\{\{[^{}\n]*\}\}/gu)][index][0]}`;
const PLACEHOLDER = unfilled("vcs.md");
const LONG = `- ${Array(40).fill("word").join(" ")}.`;
const M3_AT = (file, line) => new RegExp(`^${MEMORY}/${file}:${line} M3 `, "mu");

test("check outside git lints every line of the bank's root files and fails on an error", () => {
  within({ [`${MEMORY}/vcs.md`]: `# VCS\n\n${PLACEHOLDER}\n` }, (root) => {
    const result = run(root, "check");
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stdout, /^check: 1 error, 0 warnings$/mu);
    assert.match(result.stdout, M3_AT("vcs.md", 3));
  });
});

test("check skips the lines the bank's last commit already held, so the team's own lines draw no finding", () => {
  within({ [`${MEMORY}/vcs.md`]: `# VCS\n\n${PLACEHOLDER}\n${LONG}\n` }, (root) => {
    git(root, "init", "-q");
    commitAll(root, "bank");
    write(root, `${MEMORY}/vcs.md`, `# VCS\n\n${PLACEHOLDER}\n${LONG}\n- One short new line.\n`);
    const result = run(root, "check");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, "check: nothing to fix\n");
  });
});

test("check reports a line written since the bank's last commit, at its line", () => {
  within({ [`${MEMORY}/vcs.md`]: `# VCS\n\n${PLACEHOLDER}\n` }, (root) => {
    git(root, "init", "-q");
    commitAll(root, "bank");
    write(root, `${MEMORY}/vcs.md`, `# VCS\n\n${PLACEHOLDER}\n${unfilled("vcs.md", 1)}\n`);
    const result = run(root, "check");
    assert.equal(result.status, 1);
    assert.match(result.stdout, /^check: 1 error, 0 warnings$/mu);
    assert.match(result.stdout, M3_AT("vcs.md", 4));
  });
});

test("check lints every line of a bank file the last commit did not hold, and a bank never committed", () => {
  within({ [`${MEMORY}/vcs.md`]: "# VCS\n\n- Clean.\n", "src/a.js": "x\n" }, (root) => {
    git(root, "init", "-q");
    commitAll(root, "code only");
    git(root, "rm", "-q", "--cached", "-r", MEMORY);
    git(root, "commit", "-q", "--no-verify", "-m", "no bank");
    write(root, `${MEMORY}/api.md`, `# API\n\n${unfilled("api.md")}\n`);
    assert.match(run(root, "check").stdout, M3_AT("api.md", 3));
    commitAll(root, "bank");
    write(root, `${MEMORY}/cli.md`, `# CLI\n\n${unfilled("cli.md")}\n`);
    const result = run(root, "check");
    assert.match(result.stdout, M3_AT("cli.md", 3));
    assert.doesNotMatch(result.stdout, /api\.md/u);
  });
});

const OLD_GATES = "# Coding Assertions\n\n## Gates\n\n| Command | When | Proves |\n| --- | --- | --- |\n| `make test` | before commit | the suite |\n";
const NEW_GATES = template("memory/coding-assertions.md").replace(/\{\{[^{}\n]*\}\}/gu, "x");

test("check answers nothing for an old-shape coding-assertions.md that a change touched on an unrelated line", () => {
  within({ [`${MEMORY}/coding-assertions.md`]: OLD_GATES }, (root) => {
    git(root, "init", "-q");
    commitAll(root, "bank");
    write(root, `${MEMORY}/coding-assertions.md`, `${OLD_GATES}\n## Prerequisites\n\n- Node.\n`);
    const result = run(root, "check");
    assert.equal(result.status, 0, result.stdout);
    assert.equal(result.stdout, "check: nothing to fix\n");
  });
});

test("check answers nothing for a file the team wrote that only gained a description", () => {
  const long = `# Team notes\n\n${"- one more note of the team\n".repeat(90)}`;
  const files = { "coding-assertions.md": "# Coding Assertions\n\n- Run the tests.\n", "notes.md": long };
  within(Object.fromEntries(Object.entries(files).map(([name, text]) => [`${MEMORY}/${name}`, text])), (root) => {
    git(root, "init", "-q");
    commitAll(root, "bank");
    for (const [name, text] of Object.entries(files)) write(root, `${MEMORY}/${name}`, `---\ndescription: what it holds\n---\n\n${text}`);
    const result = run(root, "check");
    assert.equal(result.stdout, "check: nothing to fix\n");
    assert.equal(result.status, 0);
  });
});

test("changes passes over a bank folder named as a markdown file", () => {
  within({ [`${MEMORY}/external/next.md/page.md`]: "# P\n" }, (root) => {
    const result = run(root, "changes");
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^no description: aidd_docs\/memory\/external\/next\.md\/page\.md$/mu);
    assert.doesNotMatch(result.stdout, /next\.md$/mu);
  });
});

test("changes passes over a bank link to nothing", { skip: process.platform === "win32" }, () => {
  within({ [`${MEMORY}/architecture.md`]: "---\ndescription: x\n---\n\n# A\n" }, (root) => {
    fs.symlinkSync("gone.md", path.join(root, MEMORY, "link.md"));
    const result = run(root, "changes");
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, /link\.md/u);
  });
});

test("check refuses a newly written coding-assertions.md without an Agent table, and accepts the template's shape", () => {
  within({ [`${MEMORY}/coding-assertions.md`]: OLD_GATES }, (root) => {
    const result = run(root, "check");
    assert.equal(result.status, 1);
    assert.match(result.stdout, new RegExp(`^${MEMORY}/coding-assertions\\.md:3 M8 "### Agent"`, "mu"));
    write(root, `${MEMORY}/coding-assertions.md`, NEW_GATES);
    assert.equal(run(root, "check").stdout, "check: nothing to fix\n");
  });
});

test("check leaves out an on-demand file", () => {
  within({ [`${MEMORY}/internal/notes.md`]: `# N\n\n${PLACEHOLDER}\n` }, (root) => {
    assert.equal(run(root, "check").stdout, "check: nothing to fix\n");
  });
});

test("check keeps a file over the word limit that a change made longer, though its title line was the team's", () => {
  const filler = Array.from({ length: 55 }, (_, index) => `- Fact ${index} holds eight plain words here.`).join("\n");
  within({ [`${MEMORY}/vcs.md`]: `# VCS\n\n${filler}\n` }, (root) => {
    git(root, "init", "-q");
    commitAll(root, "bank");
    write(root, `${MEMORY}/vcs.md`, `# VCS\n\n${filler}\n- One more fact holds eight plain words here.\n`);
    const result = run(root, "check");
    assert.equal(result.status, 0, "a warning alone does not fail");
    assert.match(result.stdout, /^aidd_docs\/memory\/vcs\.md:1 M6 warning /mu);
  });
});

test("every command run from the skill's own folder is refused, and writes nothing", () => {
  within({}, (root) => {
    fs.cpSync(SKILL, path.join(root, "skill"), { recursive: true });
    const script = path.join(root, "skill/scripts/project-memory.cjs");
    for (const folder of ["skill", "skill/references"]) {
      for (const args of [["changes"], ["detect"], ["scaffold"], ["wire", "claude"], ["check"]]) {
        const result = spawnSync(process.execPath, [script, ...args], { cwd: path.join(root, folder), encoding: "utf8", env: GIT_ENV });
        assert.equal(result.status, 1, `${folder} ${args[0]}`);
        assert.equal(result.stderr, `project-memory.cjs ${args[0]}: this is the skill's folder; run it from the project root\n`);
      }
      assert.ok(!exists(root, `${folder}/aidd_docs`) && !exists(root, `${folder}/CLAUDE.md`));
    }
  });
});

test("every command run from inside aidd_docs/ is refused, so none answers for a bank it cannot see", () => {
  within({ [`${MEMORY}/vcs.md`]: `# VCS\n\n${PLACEHOLDER}\n` }, (root) => {
    for (const folder of ["aidd_docs", MEMORY]) {
      for (const args of [["changes"], ["detect"], ["scaffold"], ["wire", "claude"], ["check"]]) {
        const result = run(path.join(root, folder), ...args);
        assert.equal(result.status, 1, `${folder} ${args[0]}`);
        assert.equal(result.stderr, `project-memory.cjs ${args[0]}: this folder is inside aidd_docs/; run it from the project root\n`);
      }
    }
  });
});

test("check is refused where there is no bank, never answered as clean", () => {
  within({ "src/main.js": "" }, (root) => {
    const result = run(path.join(root, "src"), "check");
    assert.equal(result.status, 1);
    assert.equal(result.stderr, `project-memory.cjs check: no ${MEMORY}/ here; run it from the project root\n`);
  });
});

test("an unknown subcommand prints the usage and fails", () => {
  within({}, (root) => {
    const result = run(root, "nope");
    assert.equal(result.status, 1);
    assert.equal(result.stderr, "usage: project-memory.cjs changes | detect | scaffold [file...] | wire <tool...> | check\n");
  });
});

// ---- tables ----

const tableRows = (file) =>
  fs
    .readFileSync(path.join(SKILL, "references", file), "utf8")
    .split(/\r?\n/u)
    .filter((line) => line.startsWith("| `") || /^\| [a-z]+ \|/u.test(line))
    .map((line) => line.split("|").map((cell) => cell.trim()));
const namesIn = (cell) => [...cell.matchAll(/`([^`]+\.md)`/gu)].map((match) => match[1]);

test("the script's row files, always files and accepted names are the capability table's", () => {
  const { ROW_FILES, ALWAYS_WRITTEN, ACCEPTED_NAMES } = require(SCRIPT);
  const rows = tableRows("capabilities.md").filter((cells) => cells.length === 6);
  assert.deepEqual([...ROW_FILES].sort(), rows.flatMap((cells) => namesIn(cells[2])).sort());
  assert.deepEqual([...ALWAYS_WRITTEN].sort(), rows.filter((cells) => cells[3] === "always").flatMap((cells) => namesIn(cells[2])).sort());
  const accepted = Object.fromEntries(rows.filter((cells) => namesIn(cells[4]).length > 0).map((cells) => [namesIn(cells[2])[0], namesIn(cells[4])]));
  assert.deepEqual(ACCEPTED_NAMES, accepted);
  for (const name of Object.values(accepted).flat()) assert.ok(!ROW_FILES.includes(name), `${name} is accepted and also a row file`);
});

test("the script and the hook spell the markers and the copilot pointer alike", () => {
  const script = require(SCRIPT);
  const hook = require(HOOK);
  for (const name of ["BLOCK_OPEN", "BLOCK_CLOSE", "LEGACY_BLOCK_OPEN", "LEGACY_BLOCK_CLOSE", "COPILOT_FILE", "COPILOT_POINTER"]) {
    assert.equal(typeof script[name], "string", name);
    assert.equal(script[name], hook[name], name);
  }
});
