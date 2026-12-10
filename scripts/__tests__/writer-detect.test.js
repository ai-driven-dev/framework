const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");

const SKILLS = path.resolve(__dirname, "../../plugins/aidd-context/skills");
const WRITERS = {
  skill: "04-skill-generate/scripts/write-skill.cjs",
  rule: "05-rule-generate/scripts/write-rule.cjs",
  agent: "06-agent-generate/scripts/write-agent.cjs",
  command: "07-command-generate/scripts/write-command.cjs",
  hook: "08-hook-generate/scripts/write-hook.cjs",
};

const run = (writer, args, input) => {
  const result = spawnSync(process.execPath, [path.join(SKILLS, WRITERS[writer]), ...args], { encoding: "utf8", input });
  return { code: result.status, json: JSON.parse(result.stdout) };
};

function project(entries) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "aidd-detect-")));
  for (const entry of entries) {
    const target = path.join(dir, entry);
    if (entry.endsWith("/")) fs.mkdirSync(target, { recursive: true });
    else {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, "");
    }
  }
  return dir;
}

const detect = (writer, dir) => run(writer, ["--detect", "--project", dir]);

test("detects each host whose own signal exists, writing nothing", () => {
  const dir = project([".claude/", ".cursor/", ".github/copilot-instructions.md", ".codex/", "kilo.jsonc", "opencode.json", ".agents/rules/", ".kiro/", ".kimi-code/"]);
  assert.deepEqual(detect("skill", dir).json, { hosts: ["claude", "cursor", "opencode", "copilot", "codex", "kilo", "antigravity", "kiro", "kimi"] });
  assert.equal(detect("skill", dir).code, 0);
  assert.deepEqual(fs.readdirSync(dir).sort(), [".agents", ".claude", ".codex", ".cursor", ".github", ".kimi-code", ".kiro", "kilo.jsonc", "opencode.json"]);
});

test("a legacy folder or file still signals its host", () => {
  const dir = project([".kilocode/", ".cursorrules", ".agents/plugins/"]);
  assert.deepEqual(detect("skill", dir).json, { hosts: ["cursor", "kilo", "antigravity"] });
});

test("a parent folder alone signals no host", () => {
  assert.deepEqual(detect("skill", project([".agents/skills/", ".github/"])).json, { hosts: [] });
  assert.deepEqual(detect("skill", project([".agent/"])).json, { hosts: [] });
});

test("a folder signal is not met by a file of that name, nor a file signal by a folder", () => {
  assert.deepEqual(detect("skill", project([".claude"])).json, { hosts: [] });
  assert.deepEqual(detect("skill", project(["CLAUDE.md/"])).json, { hosts: [] });
});

test("AGENTS.md alone signals none", () => {
  assert.deepEqual(detect("rule", project(["AGENTS.md"])).json, { hosts: [] });
});

test("every writer reports every installed host, even one it cannot write for", () => {
  const dir = project([".claude/", ".codex/", ".agents/rules/", ".kimi-code/", ".kiro/"]);
  for (const writer of ["skill", "rule", "agent", "command", "hook"]) {
    assert.deepEqual(detect(writer, dir).json, { hosts: ["claude", "codex", "antigravity", "kiro", "kimi"] }, writer);
  }
});

test("the plugin target is never detected", () => {
  const dir = project([".claude/", "agents/", "commands/"]);
  assert.deepEqual(detect("agent", dir).json, { hosts: ["claude"] });
  assert.deepEqual(detect("command", dir).json, { hosts: ["claude"] });
});

test("--detect takes --project and nothing else", () => {
  const dir = project([]);
  for (const args of [["--detect"], ["--detect", "--project", dir, "--plan"], ["--detect", "--tools", "claude", "--project", dir]]) {
    const { code, json } = run("agent", args);
    assert.equal(code, 2);
    assert.equal(json.error.code, "USAGE");
  }
  assert.equal(run("agent", ["--detect", "--project", "relative"]).code, 1);
});

const AGENT = { name: "scout", description: "Finds files. Use to locate code.", model: "haiku", tools: "Read", body: "# Role\n\nFind.\n\n# Behavior\n\nRead only.\n\n# Output\n\nPaths.\n" };
const COMMAND = { name: "ship", description: "Ships.", "argument-hint": "version", body: "# Ship\n\nTag $ARGUMENTS.\n" };
const BREAKING = { agent: { description: "Reviews a diff for defects." }, command: { body: "Tag version $ARGUMENTS.\n" } };

for (const [writer, request, folder] of [["agent", AGENT, "agents"], ["command", COMMAND, "commands"]]) {
  test(`${writer}: the plugin target writes ${folder}/<name>.md as the claude file`, () => {
    const body = JSON.stringify(request);
    const plugin = project([]);
    const claude = project([]);
    assert.equal(run(writer, ["--project", plugin, "--tools", "plugin", "--input", "-"], body).code, 0);
    assert.equal(run(writer, ["--project", claude, "--tools", "claude", "--input", "-"], body).code, 0);
    const written = fs.readFileSync(path.join(plugin, folder, `${request.name}.md`), "utf8");
    assert.equal(written, fs.readFileSync(path.join(claude, ".claude", folder, `${request.name}.md`), "utf8"));
    assert.deepEqual(fs.readdirSync(plugin), [folder]);
  });

  test(`${writer}: a request breaking the contract is refused for the plugin target too`, () => {
    const dir = project([]);
    const { code, json } = run(writer, ["--project", dir, "--tools", "plugin", "--input", "-"], JSON.stringify({ ...request, ...BREAKING[writer] }));
    assert.equal(code, 1);
    assert.equal(json.error.code, "REFUSED");
    assert.deepEqual(fs.readdirSync(dir), []);
  });
}

test("onboard prints the installed tools and those whose context file lacks the memory block", () => {
  const dir = project([".claude/", ".cursor/", ".kiro/"]);
  fs.writeFileSync(path.join(dir, "CLAUDE.md"), "# Claude\n\n<!-- aidd_project_memory:start -->\n<!-- aidd_project_memory:end -->\n");
  fs.writeFileSync(path.join(dir, "AGENTS.md"), "# Agents\n");
  const result = spawnSync(process.execPath, [path.join(SKILLS, "00-onboard/scripts/detect-hosts.cjs")], { cwd: dir, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { hosts: ["claude", "cursor", "kiro"], unwired: ["cursor", "kiro"] });
});
