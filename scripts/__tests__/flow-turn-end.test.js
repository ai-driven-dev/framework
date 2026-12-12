// An open flow run never holds a turn end: only a broken report does, as on any turn.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const REPO = path.resolve(__dirname, "../..");
const RUNTIME = path.join(REPO, "cli/assets/hooks-runtime");
const SHIPPED = path.join(REPO, "plugins/aidd-orchestrator/skills/01-sdlc");
const { captured } = require("../lib/captured-payload.cjs");

// The project's own git must never be reached from a temp project, nor the session running these tests named to its runs.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && !["CLAUDE_PROJECT_DIR", "CLAUDE_CODE_SESSION_ID", "CODEX_THREAD_ID"].includes(key)));

const made = [];
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix) {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

/** Each Stop command a plugin's hooks.json wires, run with its claude hooks copy on one payload; their outputs joined. */
function turnEnd(plugin, project) {
  const dir = path.join(tempDir("flow-turn-end-hooks-"), "hooks");
  fs.cpSync(path.join(REPO, "plugins", plugin, "hooks"), dir, { recursive: true });
  fs.copyFileSync(path.join(RUNTIME, "host-claude.cjs"), path.join(dir, "lib/host.cjs"));
  const tmp = tempDir("flow-turn-end-state-");
  const wired = JSON.parse(fs.readFileSync(path.join(dir, "hooks.json"), "utf8")).hooks.Stop.flatMap((entry) => entry.hooks);
  return wired
    .map(({ command }) => {
      const [, script, goal] = /hooks\/([^"]+)" (\S+)$/u.exec(command);
      const result = spawnSync(process.execPath, [path.join(dir, script), goal], { input: JSON.stringify(captured("claude-Stop.json", 0, project)), encoding: "utf8", cwd: project, env: { ...ENV, TMPDIR: tmp, TEMP: tmp, TMP: tmp } });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout;
    })
    .join("");
}

test("no plugin holds a turn end for an open flow run", () => {
  const project = tempDir("flow-turn-end-");
  spawnSync("git", ["init", "-q", project], { env: ENV });
  const task = path.join(project, "aidd_docs", "tasks", "2026_12", "2026_12_01_cart");
  fs.mkdirSync(task, { recursive: true });
  const started = spawnSync(process.execPath, [path.join(SHIPPED, "scripts/flow-state.cjs"), task, "start", "auto"], { encoding: "utf8", env: ENV, cwd: project });
  assert.equal(started.status, 0, started.stderr);
  for (const plugin of ["aidd-orchestrator", "aidd-context"]) assert.equal(turnEnd(plugin, project), "", plugin);
});
