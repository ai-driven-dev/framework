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
  const ledgerFile = path.join(project, ".git", "aidd-flow-run.json");
  /** The worktree's ledger: the open run and the proofs of its phase, or undefined. */
  const ledger = () => (fs.existsSync(ledgerFile) ? JSON.parse(fs.readFileSync(ledgerFile, "utf8")) : undefined);
  const flowState = (owner, ...args) => spawnSync(process.execPath, [path.join(flows[owner], "scripts", "flow-state.cjs"), task, ...args], { encoding: "utf8", env: ENV });
  return { base, project, task, hooks, flows, state, flowState, ledger, ledgerFile };
}

/** The shell tool of each host whose captured PreToolUse holds one. */
const SHELL_TOOLS = { claude: "Bash", codex: "Bash", copilot: "Bash", kiro: "execute_bash" };

/** The hook right before the runtime's own shell call on `host` runs, which notes what this host shows. */
function stamp(s, host = "claude", dir = s.hooks.orchestrator, command = `node "${s.flows.plugin}/scripts/flow-state.cjs" task start auto`) {
  const payload = BRIDGED.has(host)
    ? { hook_event_name: "PreToolUse", session_id: SESSION, cwd: s.project, tool_name: "bash", tool_input: { command } }
    : { ...sampleWhere(`${host}-PreToolUse.json`, ({ tool_name }) => tool_name === SHELL_TOOLS[host], s.project), tool_input: { command } };
  hook(dir, "notice", payload, s.project);
}

/** One run of a copy of the hook: the orchestrator's proves its own flows, aidd-context's the project's. */
function hook(dir, goal, payload, cwd) {
  const result = spawnSync(process.execPath, [path.join(dir, "flow-proof.cjs"), goal], { input: JSON.stringify(payload), encoding: "utf8", cwd, env: ENV });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "", "the hook writes nothing but its answer");
  return result.stdout;
}

/** A captured payload, its project path pointed at `root`, escaped as JSON text needs a Windows path. */
const captured = (file, index, root) => JSON.parse(JSON.stringify(JSON.parse(fs.readFileSync(path.join(PAYLOADS, file), "utf8")).samples[index].payload).replaceAll(SCRUBBED_PROJECT, JSON.stringify(root).slice(1, -1)));

/** The first captured payload of a file that `matches`, its project path pointed at `root`. */
function sampleWhere(file, matches, root) {
  const { samples } = JSON.parse(fs.readFileSync(path.join(PAYLOADS, file), "utf8"));
  return captured(file, samples.findIndex(({ payload }) => matches(payload)), root);
}

/** The captured samples of a file whose tool loads a skill or spawns an agent, by index from its end. */
const lastSamples = (file) => JSON.parse(fs.readFileSync(path.join(PAYLOADS, file), "utf8")).samples.length;

/** A bridged tool call as the bridge relays it to a hook (bridge-relay-source.ts). */
function bridged(file, index, root) {
  const { call } = captured(file, index, root);
  return { hook_event_name: "PostToolUse", session_id: SESSION, cwd: root, tool_name: call.tool, tool_input: call.args };
}

const stopPayload = (root, active = false) => ({ ...captured("claude-Stop.json", 0, root), stop_hook_active: active });

/** Each host's captured skill load and agent spawn, with the canonical calls the hook must record. */
const HOST_CASES = [
  { host: "claude", file: "claude-PostToolUse.json", from: 3, calls: [{ kind: "skill", id: "aidd-dev:05-review" }, { kind: "agent", id: "reviewer" }] },
  { host: "codex", file: "codex-PostToolUse.json", from: 2, calls: [{ kind: "skill", id: "aidd-dev:05-review" }, { kind: "agent", id: "aidd-orchestrator-reviewer" }] },
  { host: "opencode", file: "opencode-tool.execute.after.json", from: 2, calls: [{ kind: "skill", id: "aidd-dev:05-review" }, { kind: "agent", id: "", fallback: true }] },
  { host: "kilo", file: "kilo-tool.execute.after.json", from: 2, calls: [{ kind: "skill", id: "probe-skill" }, { kind: "agent", id: "probe-reviewer" }] },
  { host: "kiro", file: "kiro-PostToolUse.json", from: 2, calls: [{ kind: "skill", id: "probe-skill" }, { kind: "agent", id: "probe-reviewer" }] },
];

// What each host shows: Kiro hides a subagent's skill loads, so it shows its spawns only.
const KINDS = { kiro: ["agent"] };

for (const { host, file, from, calls } of HOST_CASES) {
  test(`${host}: records the captured skill load and agent spawn as canonical calls in the open run`, () => {
    const s = setup(host);
    stamp(s, host);
    assert.equal(s.flowState("plugin", "start", "auto").status, 0);
    const count = lastSamples(file);
    for (let index = count - from; index < count - from + calls.length; index++) {
      const payload = BRIDGED.has(host) ? bridged(file, index, s.project) : captured(file, index, s.project);
      assert.equal(hook(s.hooks.orchestrator, "record", payload, s.project), "");
    }
    assert.deepEqual(s.ledger().calls, calls);
    assert.deepEqual(s.ledger().kinds, KINDS[host] ?? ["skill", "agent"]);
    assert.deepEqual(Object.keys(s.state()), ["flow", "mode", "at", "route"]);
  });
}

test("claude: a skill a subagent loaded proves the call, the subagent's own calls reaching the hook", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  hook(s.hooks.orchestrator, "record", captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 1, s.project), s.project);
  assert.deepEqual(s.ledger().calls, [{ kind: "skill", id: "aidd-vcs:01-commit" }]);
});

test("keeps the proofs out of the task folder: flow.json holds the flow, mode, phase and route only", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  hook(s.hooks.orchestrator, "record", captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 2, s.project), s.project);
  assert.deepEqual(Object.keys(s.state()), ["flow", "mode", "at", "route"]);
  assert.deepEqual(s.ledger().calls, [{ kind: "agent", id: "reviewer" }]);
});

test("a host whose adapter shows no call kind never makes route refuse: the calls stay unproven", () => {
  const s = setup("copilot");
  stamp(s, "copilot");
  s.flowState("plugin", "start", "auto");
  assert.deepEqual(s.ledger().kinds, []);
  const routed = s.flowState("plugin", "route", "ready");
  assert.equal(routed.status, 0);
  assert.match(routed.stdout, /^calls unproven on this host: reviewer agent runs/u);
});

test("notes what the host shows before the runtime's shell call, so a route chained to its start is refused", () => {
  const s = setup("claude");
  const script = `node "${s.flows.plugin}/scripts/flow-state.cjs" task`;
  stamp(s, "claude", s.hooks.orchestrator, `${script} start auto && ${script} route ready`);
  s.flowState("plugin", "start", "auto");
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
  stamp(s);
  s.flowState("plugin", "start", "auto");
  const answer = JSON.parse(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project));
  assert.equal(answer.decision, "block");
  assert.match(answer.reason, /^The 01-check run is open at inspect: finish the phase before ending the turn\.\n- ready still needs: reviewer agent runs \/aidd-dev:05-review on the setup\n/u);
  assert.match(answer.reason, /route <ready>/u);
  assert.match(answer.reason, / wait right before asking the user\.$/u);
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project, true), s.project), "");
});

test("lets the turn end while the run waits for the user, and once it ended", () => {
  const s = setup("claude");
  stamp(s);
  s.flowState("plugin", "start", "auto");
  assert.equal(s.flowState("plugin", "wait").status, 0);
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), "");
  hook(s.hooks.orchestrator, "record", captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 2, s.project), s.project);
  assert.equal(s.flowState("plugin", "route", "ready").status, 0);
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), "");
});

test("each copy acts only on the runs it owns: the plugin's own flows, or a project flow for aidd-context", () => {
  const s = setup("claude");
  const skill = captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 3, s.project);
  s.flowState("plugin", "start", "auto");
  assert.equal(hook(s.hooks.context, "record", skill, s.project), "");
  assert.equal(hook(s.hooks.context, "stop", stopPayload(s.project), s.project), "");
  assert.deepEqual(s.ledger().calls, []);
  fs.rmSync(path.join(s.task, "flow.json"));
  s.flowState("project", "start", "auto");
  assert.equal(hook(s.hooks.orchestrator, "record", skill, s.project), "");
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), "");
  assert.deepEqual(s.ledger().calls, []);
  hook(s.hooks.context, "record", skill, s.project);
  assert.deepEqual(s.ledger().calls.map(({ id }) => id), ["aidd-dev:05-review"]);
});

test("aidd-context answers an open project run within its one Stop answer", () => {
  const s = setup("claude");
  stamp(s, "claude", s.hooks.context);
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
  // The lock is held until every hook started, so they all contend for it once it is freed.
  const lock = path.join(s.project, ".git", "aidd-flow-run.lock");
  fs.writeFileSync(lock, String(process.pid));
  const children = Array.from({ length: parallel }, () => spawn(process.execPath, [path.join(s.hooks.orchestrator, "flow-proof.cjs"), "record"], { cwd: s.project, env: ENV }));
  const closed = children.map((child) => new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
    child.stdin.end(JSON.stringify(spawnPayload));
  }));
  await Promise.all(children.map((child) => new Promise((resolve) => child.once("spawn", resolve))));
  fs.rmSync(lock);
  await Promise.all(closed);
  assert.equal(s.ledger().calls.length, parallel);
});

for (const layout of ["marketplace", "flat"]) {
  test(`${layout}: each copy proves only the runs its plugin owns, by name`, () => {
    const s = setup("kiro", layout);
    const skill = captured("kiro-PostToolUse.json", lastSamples("kiro-PostToolUse.json") - 2, s.project);
    assert.equal(s.flowState("plugin", "start", "auto").status, 0);
    hook(s.hooks.context, "record", skill, s.project);
    assert.deepEqual(s.ledger().calls, [], "aidd-context took the orchestrator's run");
    hook(s.hooks.orchestrator, "record", skill, s.project);
    assert.deepEqual(s.ledger().calls.map(({ id }) => id), ["probe-skill"]);
    fs.rmSync(path.join(s.task, "flow.json"));
    fs.rmSync(s.ledgerFile);
    assert.equal(s.flowState("project", "start", "auto").status, 0);
    hook(s.hooks.orchestrator, "record", skill, s.project);
    assert.deepEqual(s.ledger().calls, [], "the orchestrator took the project's run");
    hook(s.hooks.context, "record", skill, s.project);
    assert.deepEqual(s.ledger().calls.map(({ id }) => id), ["probe-skill"]);
  });
}

test("holds a turn end once per phase on a host that never marks a continued turn end", () => {
  const s = setup("kiro");
  const stop = captured("kiro-Stop.json", 0, s.project);
  stamp(s, "kiro");
  s.flowState("plugin", "start", "auto");
  assert.match(hook(s.hooks.orchestrator, "stop", stop, s.project), /is open at inspect/u);
  assert.equal(hook(s.hooks.orchestrator, "stop", stop, s.project), "");
  assert.equal(hook(s.hooks.orchestrator, "stop", stop, s.project), "");
});

test("claude: an Agent spawn of the host's own subagent is recorded as the default, not by its name", () => {
  const s = setup("claude");
  s.flowState("plugin", "start", "auto");
  const spawnPayload = captured("claude-PostToolUse.json", lastSamples("claude-PostToolUse.json") - 2, s.project);
  hook(s.hooks.orchestrator, "record", { ...spawnPayload, tool_input: { ...spawnPayload.tool_input, subagent_type: "general-purpose" } }, s.project);
  assert.deepEqual(s.ledger().calls, [{ kind: "agent", id: "", fallback: true }]);
});

test("a turn end the host already continued does not use up the phase's hold", () => {
  const s = setup("claude");
  stamp(s);
  s.flowState("plugin", "start", "auto");
  assert.equal(hook(s.hooks.orchestrator, "stop", stopPayload(s.project, true), s.project), "");
  assert.match(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project), /is open at inspect/u);
});

for (const { host, post, stop } of [
  { host: "copilot", post: "copilot-PostToolUse.json", stop: "copilot-Stop.json" },
  { host: "cursor", post: "cursor-postToolUse.json", stop: "cursor-stop.json" },
  { host: "antigravity", post: "antigravity-PostToolUse.json", stop: "antigravity-Stop.json" },
  { host: "kimi", post: "kimi-TurnStarted.json", stop: "kimi-StopFailure.json" },
]) {
  test(`${host}: a host that shows no call lets route pass as unproven and never holds a turn end`, () => {
    const s = setup(host);
    s.flowState("plugin", "start", "auto");
    hook(s.hooks.orchestrator, "record", captured(post, 0, s.project), s.project);
    assert.equal(hook(s.hooks.orchestrator, "stop", captured(stop, 0, s.project), s.project), "");
    const routed = s.flowState("plugin", "route", "ready");
    assert.equal(routed.status, 0, routed.stderr);
    assert.match(routed.stdout, /^calls unproven on this host: reviewer agent runs/u);
  });
}

test("opencode: through its bridge payloads, a skipped call is refused and the turn end is held", () => {
  const s = setup("opencode");
  stamp(s, "opencode");
  s.flowState("plugin", "start", "auto");
  const refused = s.flowState("plugin", "route", "ready");
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /ready needs a proof of the call: reviewer agent runs/u);
  const stop = { hook_event_name: "Stop", session_id: SESSION, cwd: s.project };
  assert.match(JSON.parse(hook(s.hooks.orchestrator, "stop", stop, s.project)).reason, /is open at inspect/u);
  hook(s.hooks.orchestrator, "record", bridged("opencode-tool.execute.after.json", lastSamples("opencode-tool.execute.after.json") - 1, s.project), s.project);
  assert.equal(s.flowState("plugin", "route", "ready").status, 0);
});

test("codex: a skill a subagent read proves the call, its shell read reaching the parent's hook", () => {
  const s = setup("codex");
  stamp(s, "codex");
  s.flowState("plugin", "start", "auto");
  hook(s.hooks.orchestrator, "record", sampleWhere("codex-PostToolUse.json", (payload) => payload.agent_id !== undefined, s.project), s.project);
  assert.deepEqual(s.ledger().calls, [{ kind: "skill", id: "probe-skill" }]);
});

test("opencode: a skill a child session loaded proves the call", () => {
  const s = setup("opencode");
  stamp(s, "opencode");
  s.flowState("plugin", "start", "auto");
  const { samples } = JSON.parse(fs.readFileSync(path.join(PAYLOADS, "opencode-tool.execute.after.json"), "utf8"));
  const child = samples.findIndex(({ payload }) => payload.call?.sessionID !== SESSION);
  hook(s.hooks.orchestrator, "record", bridged("opencode-tool.execute.after.json", child, s.project), s.project);
  assert.deepEqual(s.ledger().calls, [{ kind: "skill", id: "probe-skill" }]);
});

test("holds the turn end of a run whose plugin an upgrade moved, through the same flow of the plugin as it is now", () => {
  const s = setup("claude");
  stamp(s);
  s.flowState("plugin", "start", "auto");
  fs.writeFileSync(s.ledgerFile, JSON.stringify({ ...s.ledger(), flow: path.join(s.base, "gone", "skills", path.basename(s.flows.plugin)) }));
  assert.match(JSON.parse(hook(s.hooks.orchestrator, "stop", stopPayload(s.project), s.project)).reason, /is open at inspect/u);
});

// Runs the hook in a process whose every ledger write first finds the ledger replaced by another task's run.
const REPLACED_MID_HOOK = `
const fs = require("node:fs");
const [hooks, ledgerFile, replacement, goal, payload] = process.argv.slice(1);
const run = require(hooks + "/flow-run.cjs");
const update = run.updateLedger;
run.updateLedger = (repository, change) => {
  fs.writeFileSync(ledgerFile, replacement);
  return update(repository, change);
};
const proof = require(hooks + "/flow-proof.cjs");
const event = JSON.parse(payload);
process.stdout.write(goal === "record" ? String(proof.record(event) ?? "") : proof.atStop(event));
`;

test("records and holds nothing for a ledger another run replaced while the hook ran", () => {
  const s = setup("claude");
  stamp(s);
  s.flowState("plugin", "start", "auto");
  const own = JSON.stringify(s.ledger());
  const replacement = JSON.stringify({ ...s.ledger(), task: path.join(s.project, "other") });
  const events = { record: { event: "PostToolUse", cwd: s.project, calls: [{ kind: "agent", id: "reviewer" }] }, stop: { event: "Stop", cwd: s.project } };
  for (const [goal, event] of Object.entries(events)) {
    fs.writeFileSync(s.ledgerFile, own);
    const result = spawnSync(process.execPath, ["-e", REPLACED_MID_HOOK, s.hooks.orchestrator, s.ledgerFile, replacement, goal, JSON.stringify(event)], { encoding: "utf8", cwd: s.project, env: ENV });
    assert.equal(result.stderr, "");
    assert.equal(result.stdout, "", goal);
    assert.equal(fs.readFileSync(s.ledgerFile, "utf8"), replacement, goal);
  }
});
