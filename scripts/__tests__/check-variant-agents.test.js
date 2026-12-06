const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { after, test } = require("node:test");

const SCRIPT = resolve(__dirname, "../check-variant-agents.sh");
const ROLES = ["explorer", "executor", "validator", "reviewer"];
const WITH_MODEL = { claude: "---\nname: 'x'\nmodel: 'opus'\n---\n", codex: 'name = "x"\nmodel = "gpt-6.1-sol"\n' };
const WITHOUT_MODEL = { claude: "---\nname: 'x'\n---\n", codex: 'name = "x"\n' };
const AGENT_PATH = { claude: (role) => `plugins/p/agents/${role}.md`, codex: (role) => `plugins/p/codex-agents/${role}.toml` };

/** A hook runs with GIT_DIR and GIT_INDEX_FILE set: the repositories built here must never see them. */
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));

const roots = [];
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })));

const git = (cwd, ...args) => {
  const run = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd, env, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
};

/** A bare remote holding a `<tool>-models-v0.0.1` tag per tool, whose role agents are `agents[tool]`. */
function remoteOf(agents) {
  const root = mkdtempSync(join(tmpdir(), "variant-agents-"));
  roots.push(root);
  const work = join(root, "work");
  mkdirSync(work);
  git(work, "init", "-q");
  for (const [tool, files] of Object.entries(agents)) {
    git(work, "checkout", "-q", "--orphan", `b-${tool}`);
    git(work, "rm", "-rqf", "--ignore-unmatch", ".");
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(work, path)), { recursive: true });
      writeFileSync(join(work, path), text);
    }
    git(work, "add", "-A");
    git(work, "commit", "-qm", tool);
    git(work, "tag", `${tool}-models-v0.0.1`);
  }
  const bare = join(root, "bare.git");
  git(root, "clone", "-q", "--bare", work, bare);
  return bare;
}

const agentsOf = (tool, text, omit = {}) =>
  Object.fromEntries(ROLES.map((role) => [AGENT_PATH[tool](role), omit[role] ?? text]));
const check = (bare, ...tools) => spawnSync("bash", [SCRIPT, bare, "v0.0.1", ...tools], { env, encoding: "utf8" });

test("every role agent of each variant carries a model", () => {
  const bare = remoteOf({ claude: agentsOf("claude", WITH_MODEL.claude), codex: agentsOf("codex", WITH_MODEL.codex) });
  assert.equal(check(bare, "claude", "codex").status, 0);
});

test("a role agent without a model fails the check, naming its file", () => {
  const bare = remoteOf({
    claude: agentsOf("claude", WITH_MODEL.claude),
    codex: agentsOf("codex", WITH_MODEL.codex, { reviewer: WITHOUT_MODEL.codex }),
  });
  const run = check(bare, "claude", "codex");
  assert.equal(run.status, 1);
  assert.match(run.stderr, /codex-models-v0\.0\.1: plugins\/p\/codex-agents\/reviewer\.toml carries no model/);
});

test("a model written only in the body or under a table is not the agent's model", () => {
  const bare = remoteOf({
    claude: agentsOf("claude", WITH_MODEL.claude, { reviewer: "---\nname: 'x'\n---\nmodel: opus\n" }),
    codex: agentsOf("codex", WITH_MODEL.codex, { reviewer: 'name = "x"\n[tools]\nmodel = "y"\n' }),
  });
  const run = check(bare, "claude", "codex");
  assert.equal(run.status, 1);
  assert.match(run.stderr, /claude-models-v0\.0\.1: plugins\/p\/agents\/reviewer\.md carries no model/);
  assert.match(run.stderr, /codex-models-v0\.0\.1: plugins\/p\/codex-agents\/reviewer\.toml carries no model/);
});

test("a variant with no role agent fails instead of passing vacuously", () => {
  const bare = remoteOf({ claude: { "README.md": "x" } });
  const run = check(bare, "claude");
  assert.equal(run.status, 1);
  assert.match(run.stderr, /claude-models-v0\.0\.1: no role agent found/);
});

test("a variant whose tag was never published fails, naming the tag", () => {
  const bare = remoteOf({ claude: agentsOf("claude", WITH_MODEL.claude) });
  const run = check(bare, "claude", "codex");
  assert.equal(run.status, 1);
  assert.match(run.stderr, /codex-models-v0\.0\.1: tag not published/);
});
