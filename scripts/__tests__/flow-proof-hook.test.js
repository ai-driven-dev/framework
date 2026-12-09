const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const REPO = path.resolve(__dirname, "../..");
const RUNTIME = path.join(REPO, "cli/assets/hooks-runtime");
const FLOW_SCRIPTS = path.join(REPO, "plugins/aidd-context/skills/14-flow-generate/scripts");
// A flow aidd-orchestrator ships: its runtime carries the plugin's name as its owner.
const SHIPPED_SCRIPTS = path.join(REPO, "plugins/aidd-orchestrator/skills/01-sdlc/scripts");
const { RUNTIME_FILES } = require(path.join(FLOW_SCRIPTS, "scaffold-flow.cjs"));
const PAYLOADS = path.join(__dirname, "fixtures/hook-payloads");
const SCRUBBED_PROJECT = "/Users/user/project";
const SESSION = "00000000-0000-4000-8000-000000000000";
const BRIDGED = new Set(["opencode", "kilo"]);

// The project's own git must never be reached from a temp project.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && key !== "CLAUDE_PROJECT_DIR"));

const made = [];
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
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
  entry --> inspect
  inspect -->|ready| done
\`\`\`
`;

const INSPECT = `# 01 - Inspect

\`\`\`mermaid
flowchart TD
  entry(["Project root"])
  review[["reviewer agent runs /aidd-dev:05-review on the setup"]]
  ask(("Wait for the user's go"))
  ready([Verified])
  entry --> review
  review -->|clean| ready
  review -->|unsure| ask
  ask -->|go| ready
  ask -->|stop| ready
\`\`\`
`;

/** A flow holding the runtime copied from `scripts` at `flow`. */
function writeFlow(flow, scripts) {
  fs.mkdirSync(path.join(flow, "actions"), { recursive: true });
  fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT_GRAPH);
  fs.writeFileSync(path.join(flow, "actions", "01-inspect.md"), INSPECT);
  for (const file of RUNTIME_FILES) {
    fs.mkdirSync(path.dirname(path.join(flow, "scripts", file)), { recursive: true });
    fs.copyFileSync(path.join(scripts, file), path.join(flow, "scripts", file));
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
  const base = tempDir("flow-proof-");
  const project = path.join(base, "project");
  fs.mkdirSync(path.join(project, "task"), { recursive: true });
  spawnSync("git", ["init", "-q", project], { env: ENV });
  const flat = path.join(project, ".kiro");
  const hookDir = (plugin) => (layout === "flat" ? path.join(flat, "hooks", plugin) : path.join(base, "install", plugin, "hooks"));
  const hooks = { orchestrator: installHooks("aidd-orchestrator", host, hookDir("aidd-orchestrator")), context: installHooks("aidd-context", host, hookDir("aidd-context")) };
  const plugin = layout === "flat" ? path.join(flat, "skills", "aidd-orchestrator-01-check") : path.join(base, "install", "aidd-orchestrator", "skills", "01-check");
  const flows = { plugin, project: path.join(project, layout === "flat" ? ".kiro" : ".claude", "skills", "check-project") };
  writeFlow(flows.plugin, SHIPPED_SCRIPTS);
  writeFlow(flows.project, FLOW_SCRIPTS);
  const task = path.join(project, "task");
  const state = () => JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8"));
  const flowState = (owner, ...args) => spawnSync(process.execPath, [path.join(flows[owner], "scripts", "flow-state.cjs"), task, ...args], { encoding: "utf8", env: ENV });
  return { base, project, task, hooks, flows, state, flowState };
}

/** One run of a copy of the hook: `plugin` scope for the orchestrator's, `project` for aidd-context's. */
function hook(dir, goal, payload, cwd, scope) {
  const result = spawnSync(process.execPath, [path.join(dir, "flow-proof.cjs"), goal, ...(scope ? [scope] : [])], { input: JSON.stringify(payload), encoding: "utf8", cwd, env: ENV });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

/** A captured payload, its project path pointed at `root`. */
const captured = (file, index, root) => JSON.parse(JSON.stringify(JSON.parse(fs.readFileSync(path.join(PAYLOADS, file), "utf8")).samples[index].payload).replaceAll(SCRUBBED_PROJECT, root));

/** The captured samples of a file whose tool loads a skill or spawns an agent, by index from its end. */
const lastSamples = (file) => JSON.parse(fs.readFileSync(path.join(PAYLOADS, file), "utf8")).samples.length;

/** A bridged tool call as the bridge relays it to a hook (bridge-relay-source.ts). */
function bridged(file, index, root) {
  const { call } = captured(file, index, root);
  return { hook_event_name: "PostToolUse", session_id: SESSION, cwd: root, tool_name: call.tool, tool_input: call.args };
}

const stopPayload = (root, active = false) => ({ ...captured("claude-Stop.json", 0, root), stop_hook_active: active });
const shellPayload = (root, command) => ({ ...captured("claude-PostToolUse.json", 1, root), tool_input: { command } });

/** Each host's captured skill load and agent spawn, with the canonical calls the hook must record. */
const HOST_CASES = [
  { host: "claude", file: "claude-PostToolUse.json", from: 3, calls: [{ kind: "skill", id: "aidd-dev:05-review" }, { kind: "agent", id: "reviewer" }] },
  { host: "codex", file: "codex-PostToolUse.json", from: 2, calls: [{ kind: "skill", id: "aidd-dev:05-review" }, { kind: "agent", id: "aidd-orchestrator-reviewer" }] },
  { host: "opencode", file: "opencode-tool.execute.after.json", from: 2, calls: [{ kind: "skill", id: "aidd-dev:05-review" }, { kind: "agent", id: "", fallback: true }] },
  { host: "kilo", file: "kilo-tool.execute.after.json", from: 2, calls: [{ kind: "skill", id: "probe-skill" }, { kind: "agent", id: "probe-reviewer" }] },
  { host: "kiro", file: "kiro-PostToolUse.json", from: 2, calls: [{ kind: "skill", id: "probe-skill" }, { kind: "agent", id: "probe-reviewer" }] },
];

for (const { host, file, from, calls } of HOST_CASES) {
  test(`${host}: records the captured skill load and agent spawn as canonical calls in the open run`, () => {
    const s = setup(host);
    assert.equal(s.flowState("plugin", "start", "auto").status, 0);
    const count = lastSamples(file);
    for (let index = count - from; index < count - from + calls.length; index++) {
      const payload = BRIDGED.has(host) ? bridged(file, index, s.project) : captured(file, index, s.project);
      assert.equal(hook(s.hooks.orchestrator, "record", payload, s.project), "");
    }
    const run = s.state();
    assert.deepEqual(run.calls.map(({ at: _at, phase: _phase, ...call }) => call), calls);
    assert.deepEqual(run.seen, { kinds: ["skill", "agent"] });
    assert.ok(run.calls.every((call) => call.phase === "inspect"));
  });
}

test("claude: a subagent's own skill load proves nothing of the session that spawned it", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  hook(s.hooks.orchestrator, "record", captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 1, s.project), s.project);
  assert.deepEqual(s.state().calls ?? [], []);
});

test("a host whose adapter shows no call kind never makes route refuse: the calls stay unproven", () => {
  const s = setup("copilot");
  s.flowState("plugin", "start", "auto");
  hook(s.hooks.orchestrator, "record", { ...captured("copilot-PostToolUse.json", 0, s.project), toolName: "bash", toolArgs: { command: "node flow-state.cjs" } }, s.project);
  const routed = s.flowState("plugin", "route", "ready");
  assert.equal(routed.status, 0);
  assert.match(routed.stdout, /^calls unproven on this host: reviewer agent runs/u);
});

test("the runtime's own shell command stamps what the host shows, so a run that skips every call is refused", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  hook(s.hooks.orchestrator, "record", shellPayload(s.project, `node "${s.flows.plugin}/scripts/flow-state.cjs" task start auto`), s.project);
  assert.deepEqual(s.state().seen, { kinds: ["skill", "agent"] });
  const refused = s.flowState("plugin", "route", "ready");
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /ready needs a proof of the call: reviewer agent runs/u);
});

test("stays silent and writes nothing without an open run, and outside git", () => {
  const s = setup("claude");
  const skill = captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 3, s.project);
  assert.equal(hook(s.hooks.orchestrator, "record", skill, s.project), "");
  assert.equal(fs.existsSync(path.join(s.task, "flow.json")), false);
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), "");
  const outside = tempDir("flow-proof-outside-");
  assert.equal(hook(s.hooks.orchestrator, "record", { ...skill, cwd: outside }, outside), "");
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(outside), outside), "");
});

test("continues the turn once on an open run, naming the phase, the missing calls and the next command", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  hook(s.hooks.orchestrator, "record", shellPayload(s.project, "node flow-state.cjs task start auto"), s.project);
  const answer = JSON.parse(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project));
  assert.equal(answer.decision, "block");
  assert.match(answer.reason, /^The 01-check run is open at inspect: finish the phase before ending the turn\.\n- ready still needs: reviewer agent runs \/aidd-dev:05-review on the setup\n/u);
  assert.match(answer.reason, /route <ready>/u);
  assert.match(answer.reason, / wait right before asking the user\.$/u);
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project, true), s.project), "");
});

test("lets the turn end while the run waits for the user, and once it ended", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  assert.equal(s.flowState("plugin", "wait").status, 0);
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), "");
  assert.equal(s.flowState("plugin", "route", "ready").status, 0);
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), "");
});

test("each copy acts only on the runs it owns: the plugin's own flows, or a project flow for aidd-context", () => {
  const s = setup("claude");
  const skill = captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 3, s.project);
  s.flowState("plugin", "start", "auto");
  assert.equal(hook(s.hooks.context, "record", skill, s.project, "project"), "");
  assert.equal(hook(s.hooks.context, "stop", stopPayload(s.project), s.project, "project"), "");
  assert.equal(s.state().calls, undefined);
  fs.rmSync(path.join(s.task, "flow.json"));
  s.flowState("project", "start", "auto");
  assert.equal(hook(s.hooks.orchestrator, "record", skill, s.project), "");
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), "");
  assert.equal(s.state().calls, undefined);
  hook(s.hooks.context, "record", skill, s.project, "project");
  assert.deepEqual(s.state().calls.map(({ id }) => id), ["aidd-dev:05-review"]);
});

test("aidd-context answers an open project run within its one Stop answer", () => {
  const s = setup("claude");
  s.flowState("project", "start", "auto");
  const result = spawnSync(process.execPath, [path.join(s.hooks.context, "memory.cjs"), "sync"], { input: JSON.stringify(stopPayload(s.project)), encoding: "utf8", cwd: s.project, env: ENV });
  const lines = result.stdout.trim().split("\n");
  assert.equal(lines.length, 1);
  assert.match(JSON.parse(lines[0]).reason, /The check-project run is open at inspect/u);
});

test("keeps every call when hooks run at once", async () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  const spawnPayload = captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 2, s.project);
  const parallel = 8;
  await Promise.all(
    Array.from({ length: parallel }, () => new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [path.join(s.hooks.orchestrator, "flow-proof.cjs"), "record"], { cwd: s.project, env: ENV });
      child.on("error", reject);
      child.on("close", resolve);
      child.stdin.end(JSON.stringify(spawnPayload));
    }))
  );
  assert.equal(s.state().calls.length, parallel);
});

test("ignores and removes the pointer of a run idle for a day, at the next tool call or turn end", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  const pointer = path.join(s.project, ".git", "aidd-flow-run.json");
  const old = new Date(Date.now() - 25 * 60 * 60 * 1000);
  fs.utimesSync(path.join(s.task, "flow.json"), old, old);
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), "");
  assert.equal(fs.existsSync(pointer), false);
  const skill = captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 3, s.project);
  hook(s.hooks.orchestrator, "record", skill, s.project);
  assert.equal(s.state().calls, undefined);
});

for (const layout of ["marketplace", "flat"]) {
  test(`${layout}: each copy proves only the runs its plugin owns, by name`, () => {
    const s = setup("kiro", layout);
    const skill = captured("kiro-PostToolUse.json", lastSamples("kiro-PostToolUse.json") - 2, s.project);
    assert.equal(s.flowState("plugin", "start", "auto").status, 0);
    hook(s.hooks.context, "record", skill, s.project, "project");
    assert.equal(s.state().calls, undefined, "aidd-context took the orchestrator's run");
    hook(s.hooks.orchestrator, "record", skill, s.project);
    assert.deepEqual(s.state().calls.map(({ id }) => id), ["probe-skill"]);
    fs.rmSync(path.join(s.task, "flow.json"));
    assert.equal(s.flowState("project", "start", "auto").status, 0);
    hook(s.hooks.orchestrator, "record", skill, s.project);
    assert.equal(s.state().calls, undefined, "the orchestrator took the project's run");
    hook(s.hooks.context, "record", skill, s.project, "project");
    assert.deepEqual(s.state().calls.map(({ id }) => id), ["probe-skill"]);
  });
}

test("holds a turn end once per phase on a host that never marks a continued turn end", () => {
  const s = setup("kiro");
  const stop = captured("kiro-Stop.json", 0, s.project);
  s.flowState("plugin", "start", "auto");
  assert.match(hook(s.hooks.orchestrator, "stop", stop, s.project), /is open at inspect/u);
  assert.equal(hook(s.hooks.orchestrator, "stop", stop, s.project), "");
  assert.equal(hook(s.hooks.orchestrator, "stop", stop, s.project), "");
});

test("holds again once the run enters a new phase", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project);
  const { since } = s.state();
  fs.writeFileSync(path.join(s.task, "flow.json"), JSON.stringify({ ...s.state(), since: new Date(Date.parse(since) + 1000).toISOString() }));
  assert.match(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), /is open at inspect/u);
});

test("claude: an Agent spawn of the host's own subagent is recorded as the default, not by its name", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  const spawnPayload = captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 2, s.project);
  hook(s.hooks.orchestrator, "record", { ...spawnPayload, tool_input: { ...spawnPayload.tool_input, subagent_type: "general-purpose" } }, s.project);
  assert.deepEqual(s.state().calls.map(({ kind, id, fallback }) => ({ kind, id, fallback })), [{ kind: "agent", id: "", fallback: true }]);
});

test("a turn end the host already continued does not use up the phase's hold", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project, true), s.project), "");
  assert.match(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), /is open at inspect/u);
});
