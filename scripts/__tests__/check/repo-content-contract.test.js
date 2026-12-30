const assert = require("node:assert/strict");
const cp = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { describe, it, beforeEach, afterEach } = require("node:test");
const engine = require("../../check/engine/engine.cjs");

const CONTRACT = path.resolve(__dirname, "../../check/contracts/repo.json");
const LIBRARY = "module.exports = { rules: true };\n";

/** The contract with only the content rules: the others read anchor files a scratch repo lacks. */
function contentContract() {
  const contract = engine.loadContract(CONTRACT);
  for (const id of Object.keys(contract.rules)) if (!/^REPO-(0[45678]|09|1[012])$/u.test(id)) delete contract.rules[id];
  return contract;
}

/** In a git hook GIT_DIR and GIT_INDEX_FILE point here: a scratch repo must not inherit them. */
const CLEAN_ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));

const PLUGIN = { name: "a", source: "./plugins/a", description: "d", strict: true, metadata: { recommended: true } };
const marketplace = (plugin) => JSON.stringify({ name: "m", version: "1", description: "d", owner: { name: "o" }, plugins: [plugin] });

/** A small tracked repository: REPO-04 to REPO-08 are silent on it. */
const CLEAN = {
  ".claude-plugin/marketplace.json": marketplace(PLUGIN),
  "notes.md": "Nothing from a machine here.\n",
  "data.json": '{"a":1}\n',
  "plugins/a/hooks/h.cjs": 'require("./lib/common-rules.cjs");\n',
  "plugins/a/hooks/lib/common-rules.cjs": LIBRARY,
};

let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "repo-content-"));
  put(CLEAN);
  cp.execFileSync("git", ["init", "-q"], { cwd: dir, env: CLEAN_ENV });
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function put(files) {
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  }
}

/** Ids found once the files are written and tracked. */
function ids(files = {}) {
  put(files);
  cp.execFileSync("git", ["add", "-A"], { cwd: dir, env: CLEAN_ENV });
  const inherited = Object.keys(process.env).filter((key) => key.startsWith("GIT_"));
  const saved = Object.fromEntries(inherited.map((key) => [key, process.env[key]]));
  for (const key of inherited) delete process.env[key];
  try {
    return [...new Set(engine.check(contentContract(), path.join(dir, ".claude-plugin/marketplace.json")).map((f) => f.id))];
  } finally {
    Object.assign(process.env, saved);
  }
}

describe("repo content rules", () => {
  it("REPO-04 flags a tracked file holding a path from a machine", () => {
    assert.deepEqual(ids({ "notes.md": `see /${"Users"}/realperson/work\n` }), ["REPO-04"]);
  });

  it("REPO-04 lets a placeholder account through", () => {
    assert.deepEqual(ids({ "notes.md": `see /${"Users"}/alice/work\n` }), []);
  });

  it("REPO-05 flags a JSON file that does not parse", () => {
    assert.deepEqual(ids({ "data.json": "{" }), ["REPO-05"]);
  });

  it("REPO-05 leaves plugin manifests to PLUGIN-01, and flags a marketplace source that does not exist", () => {
    assert.deepEqual(ids({ "plugins/a/.claude-plugin/plugin.json": "{}" }), []);
    const marketplace = { name: "m", version: "1", description: "d", owner: { name: "o" }, plugins: [{ name: "a", source: "./nowhere", description: "d", strict: true, metadata: { recommended: true } }] };
    assert.deepEqual(ids({ ".claude-plugin/marketplace.json": JSON.stringify(marketplace), }), ["REPO-05"]);
  });

  it("REPO-09 flags a marketplace that breaks the official schema, REPO-10 a settings file", () => {
    assert.deepEqual(ids({ ".claude-plugin/marketplace.json": marketplace({ ...PLUGIN, source: 3 }) }), ["REPO-09"]);
    assert.deepEqual(ids({ ".claude-plugin/marketplace.json": marketplace(PLUGIN), ".claude/settings.json": '{"cleanupPeriodDays":"x"}' }), ["REPO-10"]);
    assert.deepEqual(ids({ ".claude/settings.json": '{"cleanupPeriodDays":30,"enabledPlugins":{"a@m":true}}' }), []);
    assert.deepEqual(ids({ "cli/tests/fixtures/.claude/settings.json": '{"cleanupPeriodDays":"x"}' }), []);
  });

  it("REPO-05 skips fixture trees", () => {
    assert.deepEqual(ids({ "cli/tests/fixtures/broken.json": "{" }), []);
  });

  it("REPO-07 flags a tracked source file holding a NUL byte", () => {
    assert.deepEqual(ids({ "notes.md": "a\u0000b\n" }), ["REPO-07"]);
  });

  it("REPO-08 flags a bundled skill or agent that sets a model", () => {
    assert.deepEqual(ids({ "plugins/a/skills/s/SKILL.md": "---\nname: s\nmodel: opus\n---\n" }), ["REPO-08"]);
    assert.deepEqual(ids({ "plugins/a/agents/x.md": "---\nname: x\nmodel:\n---\n" }), ["REPO-08"]);
  });

  it("REPO-08 flags a bundled skill that sets a reasoning effort", () => {
    assert.deepEqual(ids({ "plugins/a/skills/s/SKILL.md": "---\nname: s\neffort: high\n---\n" }), ["REPO-08"]);
  });

  it("REPO-11 flags a path in a skill file that climbs out of its skill", () => {
    assert.deepEqual(ids({ "plugins/a/skills/s/references/engine.md": "Run `node ../../hooks/e.cjs` from here.\n" }), ["REPO-11"]);
  });

  it("REPO-11 lets a path that stays inside its skill through", () => {
    assert.deepEqual(ids({ "plugins/a/skills/s/actions/01-go.md": "Fill `../assets/t.md`, then run `node scripts/e.cjs`.\n" }), []);
  });

  it("REPO-12 flags a skill writing from a template with no contract", () => {
    assert.deepEqual(ids({ "plugins/a/skills/s/assets/epic-template.md": "# Epic: {{x}}\n" }), ["REPO-12"]);
  });

  it("REPO-12 lets a skill whose template a contract checks through", () => {
    assert.deepEqual(ids({ "plugins/a/skills/s/assets/epic-template.md": "# Epic: {{x}}\n", "plugins/a/skills/s/scripts/contract.json": "{}\n" }), []);
  });

  it("REPO-12 ignores an asset that is not a template", () => {
    assert.deepEqual(ids({ "plugins/a/skills/s/assets/brief.md": "# Brief\n" }), []);
  });

  it("REPO-06 flags a library copy no hook requires", () => {
    assert.deepEqual(ids({ "plugins/a/hooks/h.cjs": "module.exports = {};\n" }), ["REPO-06"]);
  });
});
