const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const REPO = path.resolve(__dirname, "../..");
const RUNTIME = path.join(REPO, "cli/assets/hooks-runtime");
const FLOW_SCRIPTS = path.join(REPO, "plugins/aidd-context/skills/14-flow-generate/scripts");
// A flow aidd-orchestrator ships: its runtime carries the plugin's name as its owner.
const SHIPPED_SCRIPTS = path.join(REPO, "plugins/aidd-orchestrator/skills/01-sdlc/scripts");
const { RUNTIME_FILES, runtimeSource } = require(path.join(FLOW_SCRIPTS, "scaffold-flow.cjs"));
const { captured } = require("../lib/captured-payload.cjs");
const SESSION = "00000000-0000-4000-8000-000000000000";
const BRIDGED = new Set(["opencode", "kilo"]);

// The project's own git must never be reached from a temp project.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && key !== "CLAUDE_PROJECT_DIR"));

const made = [];
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix) {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

const ROOT_GRAPH = `---
name: check-project
description: Checks a project when asked to verify its setup.
---

# Check project

\`\`\`mermaid
flowchart TD
  entry(["Project root"])
  inspect["actions/01-inspect.md"]
  done([Verified])
  stopped([Stopped])
  entry --> inspect
  inspect -->|ready| done
  inspect -->|retry| inspect
  inspect -.->|stopped| stopped
\`\`\`
`;

const INSPECT = `# 01 - Inspect

\`\`\`mermaid
flowchart TD
  entry(["Project root"])
  review[["reviewer agent runs /aidd-dev:05-review on the setup into review.md"]]
  ask(("Wait for the user's go"))
  ready([Verified])
  retry([Retry])
  entry --> review
  review -->|clean| ready
  review -->|unsure| ask
  ask -->|go| ready
  ask -->|stop| retry
\`\`\`
`;

/** A flow holding the runtime copied from `scripts` at `flow`; a shipped flow's scripts hold each file under its runtime name. */
function writeFlow(flow, scripts, sourceOf = runtimeSource) {
  fs.mkdirSync(path.join(flow, "actions"), { recursive: true });
  fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT_GRAPH);
  fs.writeFileSync(path.join(flow, "actions", "01-inspect.md"), INSPECT);
  for (const file of RUNTIME_FILES) {
    fs.mkdirSync(path.dirname(path.join(flow, "scripts", file)), { recursive: true });
    fs.copyFileSync(path.join(scripts, sourceOf(file)), path.join(flow, "scripts", file));
  }
}

/** A plugin's shipped hooks with one host's adapter where the build puts it, at `dir`. */
function installHooks(plugin, host, dir) {
  fs.cpSync(path.join(REPO, "plugins", plugin, "hooks"), dir, { recursive: true });
  const adapter = BRIDGED.has(host)
    ? fs.readFileSync(path.join(RUNTIME, "host-bridge.cjs"), "utf8").replace('const HOST = "unstamped";', `const HOST = "${host}";`)
    : fs.readFileSync(path.join(RUNTIME, `host-${host}.cjs`), "utf8");
  fs.writeFileSync(path.join(dir, "lib/host.cjs"), adapter);
  return dir;
}

/**
 * A git project with a task folder, aidd-orchestrator holding a flow, aidd-context, and a project flow. The marketplace
 * layout installs each plugin in its own folder; the flat one puts every plugin's hooks and skills in the project, the way
 * Kiro, Cursor and Codex flat builds do.
 */
function setup(host = "claude", layout = "marketplace") {
  const base = tempDir("flow-hold-");
  const project = path.join(base, "project");
  fs.mkdirSync(path.join(project, "task"), { recursive: true });
  spawnSync("git", ["init", "-q", project], { env: ENV });
  const flat = path.join(project, ".kiro");
  const hookDir = (plugin) => (layout === "flat" ? path.join(flat, "hooks", plugin) : path.join(base, "install", plugin, "hooks"));
  const hooks = { orchestrator: installHooks("aidd-orchestrator", host, hookDir("aidd-orchestrator")), context: installHooks("aidd-context", host, hookDir("aidd-context")) };
  const plugin = layout === "flat" ? path.join(flat, "skills", "aidd-orchestrator-01-check") : path.join(base, "install", "aidd-orchestrator", "skills", "01-check");
  const flows = { plugin, project: path.join(project, layout === "flat" ? ".kiro" : ".claude", "skills", "check-project") };
  writeFlow(flows.plugin, SHIPPED_SCRIPTS, (file) => file);
  writeFlow(flows.project, FLOW_SCRIPTS);
  const task = path.join(project, "task");
  const state = () => JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8"));
  const pointerFile = path.join(project, ".git", "aidd-flow-run.json");
  const pointer = () => JSON.parse(fs.readFileSync(pointerFile, "utf8"));
  const flowState = (owner, ...args) => spawnSync(process.execPath, [path.join(flows[owner], "scripts", "flow-state.cjs"), task, ...args], { encoding: "utf8", env: ENV });
  return { base, project, task, hooks, flows, state, flowState, pointer, pointerFile };
}

/** One run of a copy of the hook at a turn end: the orchestrator's holds its own flows, aidd-context's the project's. */
function hold(dir, payload, cwd) {
  const result = spawnSync(process.execPath, [path.join(dir, "flow-hold.cjs"), "stop"], { input: JSON.stringify(payload), encoding: "utf8", cwd, env: ENV });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "", "the hook writes nothing but its answer");
  return result.stdout;
}

/** A captured payload, its project path pointed at `root`, escaped as JSON text needs a Windows path. */

const stopPayload = (root, active = false) => ({ ...captured("claude-Stop.json", 0, root), stop_hook_active: active });

test("stays silent and writes nothing without an open run, and outside git", () => {
  const s = setup("claude");
  assert.equal(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), "");
  assert.deepEqual(fs.readdirSync(path.join(s.project, ".git")).filter((name) => name.startsWith("aidd-")), []);
  const outside = tempDir("flow-hold-outside-");
  assert.equal(hold(s.hooks.orchestrator, stopPayload(outside), outside), "");
});

test("a git that hangs is given up on within the hooks' git budget: the turn end is silent and in time", { skip: process.platform === "win32" }, () => {
  const s = setup("claude");
  const bin = tempDir("flow-hold-slow-git-");
  fs.writeFileSync(path.join(bin, "git"), "#!/bin/sh\nexec sleep 10\n", { mode: 0o755 });
  const began = Date.now();
  const result = spawnSync(process.execPath, [path.join(s.hooks.orchestrator, "flow-hold.cjs"), "stop"], { input: JSON.stringify(stopPayload(s.project)), encoding: "utf8", cwd: s.project, env: { ...ENV, PATH: `${bin}${path.delimiter}${ENV.PATH}` } });
  assert.ok(Date.now() - began < 8000, `the turn end took ${Date.now() - began} ms`);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "");
});

test("one turn end's git calls share one budget: a hung git costs the artifact scan and the hold one budget, not two", { skip: process.platform === "win32" }, () => {
  const s = setup("claude");
  fs.mkdirSync(path.join(s.project, "aidd_docs", "tasks"), { recursive: true });
  const bin = tempDir("flow-hold-slow-git-");
  fs.writeFileSync(path.join(bin, "git"), "#!/bin/sh\nexec sleep 10\n", { mode: 0o755 });
  const tmp = tempDir("flow-hold-state-");
  const env = { ...ENV, TMPDIR: tmp, TEMP: tmp, TMP: tmp, PATH: `${bin}${path.delimiter}${ENV.PATH}` };
  const event = (name, extra = {}) => JSON.stringify({ hook_event_name: name, session_id: SESSION, cwd: s.project, ...extra });
  const hook = (script, goal, input) => spawnSync(process.execPath, [path.join(s.hooks.orchestrator, script), goal], { input, encoding: "utf8", cwd: s.project, env });
  hook("artifacts.cjs", "start", event("SessionStart"));
  hook("artifacts.cjs", "mark", event("PostToolUse", { tool_name: "Bash", tool_input: { command: "ls" } }));
  const began = Date.now();
  const result = hook("flow-hold.cjs", "stop", event("Stop"));
  assert.equal(result.status, 0, result.stderr);
  assert.ok(Date.now() - began < 3500, `the turn end took ${Date.now() - began} ms`);
});

test("continues the turn once on an open run, naming the phase, the missing reports, the next command and the one that stops it", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  const answer = JSON.parse(hold(s.hooks.orchestrator, stopPayload(s.project), s.project));
  assert.equal(answer.decision, "block");
  assert.match(answer.reason, /^The 01-check run is open at inspect: finish the phase, or stop the run if the user moved on, before ending the turn\.\n- review\.md from reviewer agent runs \/aidd-dev:05-review on the setup into review\.md: still needed by ready, retry\nNext: /u);
  assert.match(answer.reason, /route <ready\|retry\|stopped> once the phase reaches that outcome\.\nStop: node "[^"]+" "[^"]+" route <stopped> if the user moved on from this run\.$/u);
  assert.equal(answer.systemMessage, answer.reason, "the person sees what the model is asked");
  assert.equal(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), "");
});

test("the hold and the runtime's next word the run from the one contract the flow carries", () => {
  const s = setup("claude");
  const contract = path.join(s.flows.plugin, "scripts", "flow-contract.json");
  const words = JSON.parse(fs.readFileSync(contract, "utf8"));
  words.messages["run-open"] = "Reworded: {flow} at {phase}.";
  fs.writeFileSync(contract, JSON.stringify(words));
  s.flowState("plugin", "start", "auto");
  const next = s.flowState("plugin", "next");
  assert.equal(next.status, 0, next.stderr);
  assert.match(next.stdout, /^Reworded: 01-check at inspect\.\n/u);
  assert.equal(JSON.parse(hold(s.hooks.orchestrator, stopPayload(s.project), s.project)).reason, next.stdout.trimEnd());
});

test("a turn end the host already continued does not use up the phase's hold", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  assert.equal(hold(s.hooks.orchestrator, stopPayload(s.project, true), s.project), "");
  assert.match(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), /is open at inspect/u);
});

test("holds again once a route enters a phase anew, even the same phase", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  assert.match(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), /is open at inspect/u);
  fs.writeFileSync(path.join(s.task, "review.md"), "# Review\n");
  assert.equal(s.flowState("plugin", "route", "retry").status, 0);
  assert.match(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), /is open at inspect/u);
  assert.equal(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), "");
});

test("lets the turn end while the run waits for the user, and once it ended", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "interactive");
  assert.equal(s.flowState("plugin", "wait").status, 0);
  assert.equal(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), "");
  fs.writeFileSync(path.join(s.task, "review.md"), "# Review\n");
  assert.equal(s.flowState("plugin", "route", "ready").status, 0);
  assert.equal(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), "");
});

test("holds a run started again after its end, once the hook saw the end", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  assert.match(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), /is open at inspect/u);
  fs.writeFileSync(path.join(s.task, "review.md"), "# Review\n");
  s.flowState("plugin", "route", "ready");
  assert.equal(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), "");
  s.flowState("plugin", "start", "auto");
  assert.match(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), /is open at inspect/u);
});

test("holds a run started again in its task folder within the turn its last run ended", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  assert.match(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), /is open at inspect/u);
  fs.writeFileSync(path.join(s.task, "review.md"), "# Review\n");
  s.flowState("plugin", "route", "ready");
  s.flowState("plugin", "start", "auto");
  assert.match(hold(s.hooks.orchestrator, stopPayload(s.project), s.project), /is open at inspect/u);
});

for (const layout of ["marketplace", "flat"]) {
  test(`${layout}: each copy holds only the runs its plugin owns, by name`, () => {
    const s = setup("kiro", layout);
    const stop = captured("kiro-Stop.json", 0, s.project);
    assert.equal(s.flowState("plugin", "start", "auto").status, 0);
    assert.equal(hold(s.hooks.context, stop, s.project), "", "aidd-context held the orchestrator's run");
    assert.match(hold(s.hooks.orchestrator, stop, s.project), /The 01-check run is open/u);
    fs.rmSync(path.join(s.task, "flow.json"));
    assert.equal(s.flowState("project", "start", "auto").status, 0);
    assert.equal(hold(s.hooks.orchestrator, stop, s.project), "", "the orchestrator held the project's run");
    assert.match(hold(s.hooks.context, stop, s.project), /The check-project run is open/u);
  });
}

test("aidd-context answers an open project run within its one Stop answer", () => {
  const s = setup("claude");
  s.flowState("project", "start", "auto");
  const result = spawnSync(process.execPath, [path.join(s.hooks.context, "memory.cjs"), "sync"], { input: JSON.stringify(stopPayload(s.project)), encoding: "utf8", cwd: s.project, env: ENV });
  const lines = result.stdout.trim().split("\n");
  assert.equal(lines.length, 1);
  assert.match(JSON.parse(lines[0]).reason, /The check-project run is open at inspect/u);
});

test("aidd-context keeps the phase's hold when its memory sync fails", () => {
  const s = setup("claude");
  s.flowState("project", "start", "auto");
  // A folder where the sync reads a file makes it throw.
  fs.mkdirSync(path.join(s.project, "aidd_docs", "memory"), { recursive: true });
  fs.mkdirSync(path.join(s.project, "CLAUDE.md"));
  spawnSync(process.execPath, [path.join(s.hooks.context, "memory.cjs"), "sync"], { input: JSON.stringify(stopPayload(s.project)), encoding: "utf8", cwd: s.project, env: ENV });
  assert.equal(fs.existsSync(path.join(s.project, ".git", "aidd-flow-held.json")), false);
});

// Every host whose Stop the CLI wires: a host with no continuation marker still holds once per phase, never in a loop.
for (const { host, stop } of [
  { host: "claude", stop: "claude-Stop.json" },
  { host: "codex", stop: "codex-Stop.json" },
  { host: "copilot", stop: "copilot-Stop.json" },
  { host: "cursor", stop: "cursor-stop.json" },
  { host: "antigravity", stop: "antigravity-Stop.json" },
  { host: "kiro", stop: "kiro-Stop.json" },
]) {
  test(`${host}: holds a turn end on an open run once per phase`, () => {
    const s = setup(host);
    const payload = captured(stop, 0, s.project);
    s.flowState("plugin", "start", "auto");
    assert.match(hold(s.hooks.orchestrator, payload, s.project), /is open at inspect/u);
    assert.equal(hold(s.hooks.orchestrator, payload, s.project), "");
  });
}

// The bridge is generated from cli/src/contexts/tools/domain/bridges/bridge-relay-source.ts; this is the Stop payload it builds there.
test("opencode: the Stop payload its bridge builds is held once per phase", () => {
  const s = setup("opencode");
  s.flowState("plugin", "start", "auto");
  const stop = { hook_event_name: "Stop", session_id: SESSION, cwd: s.project };
  assert.match(JSON.parse(hold(s.hooks.orchestrator, stop, s.project)).reason, /is open at inspect/u);
  assert.equal(hold(s.hooks.orchestrator, stop, s.project), "");
});

test("holds the turn end of a run whose plugin an upgrade moved, through the same flow of the plugin as it is now", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  fs.writeFileSync(s.pointerFile, JSON.stringify({ ...s.pointer(), flow: path.join(s.base, "gone", "skills", path.basename(s.flows.plugin)) }));
  assert.match(JSON.parse(hold(s.hooks.orchestrator, stopPayload(s.project), s.project)).reason, /is open at inspect/u);
});

/** One goal of a hook script on `payload`, its state in the system temp folder `tmp`; its output. */
function runHook(dir, script, goal, payload, cwd, tmp) {
  const result = spawnSync(process.execPath, [path.join(dir, script), goal], { input: JSON.stringify(payload), encoding: "utf8", cwd, env: { ...ENV, TMPDIR: tmp, TEMP: tmp, TMP: tmp } });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

/** Each Stop command a plugin's hooks.json wires, run in turn on one payload; their outputs joined. */
function turnEnd(plugin, dir, payload, cwd, tmp) {
  const wired = JSON.parse(fs.readFileSync(path.join(REPO, "plugins", plugin, "hooks", "hooks.json"), "utf8")).hooks.Stop.flatMap((entry) => entry.hooks);
  return wired
    .map(({ command }) => {
      const [, script, goal] = /hooks\/([^"]+)" (\S+)$/u.exec(command);
      return runHook(dir, script, goal, payload, cwd, tmp);
    })
    .join("");
}

test("aidd-orchestrator answers its broken report and its open run in one Stop answer, blocked once", () => {
  const s = setup("claude");
  const tmp = tempDir("flow-hold-state-");
  const artifacts = (goal, payload) => runHook(s.hooks.orchestrator, "artifacts.cjs", goal, payload, s.project, tmp);
  const source = path.join(s.project, "aidd_docs", "tasks", "x", "source.md");
  const stop = stopPayload(s.project);
  assert.equal(turnEnd("aidd-orchestrator", s.hooks.orchestrator, stop, s.project, tmp), "", "no run and no report: silent");
  artifacts("start", captured("claude-SessionStart.json", 0, s.project));
  fs.mkdirSync(path.dirname(source), { recursive: true });
  fs.copyFileSync(path.join(REPO, "plugins/aidd-orchestrator/skills/01-sdlc/assets/source-template.md"), source);
  artifacts("mark", { ...captured("claude-PostToolUse.json", 0, s.project), tool_input: { file_path: source } });
  s.flowState("plugin", "start", "auto");
  const lines = turnEnd("aidd-orchestrator", s.hooks.orchestrator, stop, s.project, tmp).trim().split("\n");
  assert.equal(lines.length, 1, "one answer per turn end");
  const answer = JSON.parse(lines[0]);
  assert.equal(answer.decision, "block");
  assert.match(answer.reason, /^These files break their AIDD contract\. /u);
  assert.match(answer.reason, /source\.md:\d+ SOURCE-01 /u);
  assert.match(answer.reason, /The 01-check run is open at inspect/u);
  assert.equal(turnEnd("aidd-orchestrator", s.hooks.orchestrator, stop, s.project, tmp), "", "the phase and the findings are held once");
});
