const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { fillReview } = require("./check/helpers.js");
const { samplesOf, inProject } = require("../lib/captured-payload.cjs");

const REPO = path.resolve(__dirname, "../..");
const RUNTIME = path.join(REPO, "cli/assets/hooks-runtime");
const CAPTURED_SHELL = "echo done";
const SESSION = "00000000-0000-4000-8000-000000000000";
const TASK = "aidd_docs/tasks/2026_12/2026_12_01_cart";
const REVIEW = `${TASK}/review.md`;
const CHALLENGE = `${TASK}/challenge.md`;
const RAW_REVIEW = fs.readFileSync(path.join(REPO, "plugins/aidd-dev/skills/05-review/assets/review-template.md"), "utf8");
const RAW_CHALLENGE = fs.readFileSync(path.join(REPO, "plugins/aidd-refine/skills/02-challenge/assets/report-template.md"), "utf8");
const FLOW_STATE = "/p/plugins/aidd-orchestrator/skills/01-sdlc/scripts/flow-state.cjs";
const route = (task, outcome = "approved") => `node "${FLOW_STATE}" "${task}" route ${outcome}`;
// The reason spec-lock's captured refusal carried: each host's refusal shape is told by it.
const SPEC_LOCK_REASON = "aidd_docs/tasks/2026_01/2026_01_02_export/spec.md is locked: only the person who approves it sets its status back to draft. Write nothing to it.";
const PLACEHOLDER = "<reason>";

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

// Each host whose refusal before a tool was captured, its shell call among the samples; OpenCode runs through the bridge.
const CAPTURED = { claude: "claude-PreToolUse.json", codex: "codex-PreToolUse.json", copilot: "copilot-PreToolUse.json", antigravity: "antigravity-PreToolUse.json", kiro: "kiro-PreToolUse.json" };
const BRIDGED = "opencode";
const HOSTS = [...Object.keys(CAPTURED), BRIDGED];

/** A plugin's hooks folder with one host's adapter where the build puts it. */
function hooksOf(plugin, host) {
  const dir = path.join(tempDir(`route-gate-${plugin}-${host}-`), "hooks");
  fs.cpSync(path.join(REPO, "plugins", plugin, "hooks"), dir, { recursive: true });
  const adapter = host === BRIDGED
    ? fs.readFileSync(path.join(RUNTIME, "host-bridge.cjs"), "utf8").replace('const HOST = "unstamped";', `const HOST = "${host}";`)
    : fs.readFileSync(path.join(RUNTIME, `host-${host}.cjs`), "utf8");
  fs.writeFileSync(path.join(dir, "lib/host.cjs"), adapter);
  return dir;
}

/** A project holding `files`, each relative path mapped to its text; a run, unless `run` is false, in TASK when it holds a file. */
function project(files, { run = true } = {}) {
  const root = tempDir("route-gate-project-");
  const inTask = Object.keys(files).some((rel) => rel.startsWith(`${TASK}/`));
  const all = run && inTask ? { [`${TASK}/flow.json`]: RUN(), ...files } : files;
  for (const [rel, text] of Object.entries(all)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  return root;
}

const samples = (host) => samplesOf(CAPTURED[host]);

/** The host's captured shell call before it runs, `command` in place of the captured one. */
function shellCall(host, root, command) {
  if (host === BRIDGED) return { hook_event_name: "PreToolUse", session_id: SESSION, cwd: root, tool_name: "bash", tool_input: { command } };
  const sample = samples(host).find((each) => JSON.stringify(each.payload).includes(`"${CAPTURED_SHELL}"`));
  return JSON.parse(JSON.stringify(inProject(sample.payload, root)).replace(`"${CAPTURED_SHELL}"`, JSON.stringify(command)));
}

/** The host's refusal with its reason replaced by a placeholder, as captured for spec-lock. */
function capturedRefusal(host) {
  if (host === BRIDGED) return { status: 2, stdout: "", stderr: PLACEHOLDER };
  const refused = samples(host)[0];
  if (refused.hookExit !== undefined) return { status: refused.hookExit, stdout: "", stderr: refused.hookStderr.replace(SPEC_LOCK_REASON, PLACEHOLDER) };
  return { status: 0, stdout: `${JSON.stringify(refused.hookAnswer).replace(SPEC_LOCK_REASON, PLACEHOLDER)}\n`, stderr: "" };
}

const REASON_KEYS = new Set(["permissionDecisionReason", "reason"]);

/** The reason a host's JSON answer carries, at any depth. */
function reasonIn(value) {
  if (value === null || typeof value !== "object") return undefined;
  for (const [key, item] of Object.entries(value)) {
    if (REASON_KEYS.has(key) && typeof item === "string") return item;
    const found = reasonIn(item);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** A hook run's reason, wherever the host carries it, and the run with that reason replaced by a placeholder. */
function refusalOf(result) {
  const text = (result.status === 2 ? result.stderr : result.stdout && reasonIn(JSON.parse(result.stdout))) || "";
  const hide = (output, reason) => (text === "" ? output : output.replace(reason, PLACEHOLDER));
  const shape = { status: result.status, stdout: hide(result.stdout, JSON.stringify(text).slice(1, -1)), stderr: hide(result.stderr, text) };
  return { text, shape };
}

/** One gate run in its own system temp folder; the folder is returned to tell what the run left there. */
function gate(hooks, root, payload) {
  const tmp = tempDir("route-gate-state-");
  const result = spawnSync(process.execPath, [path.join(hooks, "artifacts.cjs"), "gate"], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    cwd: root,
    env: { ...ENV, TMPDIR: tmp, TEMP: tmp, TMP: tmp },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, left: fs.readdirSync(tmp) };
}

const SILENT = { status: 0, stdout: "", stderr: "" };
const outcome = ({ status, stdout, stderr }) => ({ status, stdout, stderr });

for (const host of HOSTS) {
  test(`${host}: a route is refused while the plugin's own report breaks its contract, naming file:line`, () => {
    const root = project({ [REVIEW]: RAW_REVIEW });
    const result = gate(hooksOf("aidd-dev", host), root, shellCall(host, root, route(TASK)));
    const { text, shape } = refusalOf(result);
    assert.deepEqual(shape, capturedRefusal(host), result.stdout + result.stderr);
    assert.match(text, new RegExp(`^${REVIEW.replaceAll("/", "\\/")}:\\d+ REVIEW-01 `, "mu"));
  });

  test(`${host}: a route passes once the report holds its contract, and any other command passes`, () => {
    const root = project({ [REVIEW]: fillReview(RAW_REVIEW) });
    const hooks = hooksOf("aidd-dev", host);
    assert.deepEqual(outcome(gate(hooks, root, shellCall(host, root, route(TASK)))), SILENT);
    const broken = project({ [REVIEW]: RAW_REVIEW });
    assert.deepEqual(outcome(gate(hooks, broken, shellCall(host, broken, CAPTURED_SHELL))), SILENT);
  });
}

test("each plugin judges only its own reports: another plugin's broken report lets the route through", () => {
  const root = project({ [REVIEW]: fillReview(RAW_REVIEW), [CHALLENGE]: RAW_CHALLENGE });
  assert.deepEqual(outcome(gate(hooksOf("aidd-dev", "claude"), root, shellCall("claude", root, route(TASK)))), SILENT);
  const refused = refusalOf(gate(hooksOf("aidd-refine", "claude"), root, shellCall("claude", root, route(TASK))));
  assert.match(refused.text, new RegExp(`^${CHALLENGE.replaceAll("/", "\\/")}:\\d+ `, "mu"));
  assert.doesNotMatch(refused.text, /review\.md/u);
});

test("a route chained after other commands, to a bare, single-quoted or absolute task folder, is refused", () => {
  const root = project({ [REVIEW]: RAW_REVIEW });
  const hooks = hooksOf("aidd-dev", "claude");
  const commands = [
    `git add -A && ${route(TASK)}`,
    `node ${FLOW_STATE} ${TASK} route approved`,
    `node '${FLOW_STATE}' '${TASK}' route approved`,
    route(path.join(root, TASK)),
    `${route("aidd_docs/tasks/other", "next")}; ${route(TASK, "blocked")}`,
  ];
  for (const command of commands) assert.match(refusalOf(gate(hooks, root, shellCall("claude", root, command))).text, /REVIEW-01/u, command);
});

test("every route of one session is judged again, though the shell sits in the task folder and cds back to the root", () => {
  const root = project({ [REVIEW]: RAW_REVIEW });
  const hooks = hooksOf("aidd-dev", "claude");
  const assertReport = `${TASK}/assert.md`;
  assert.match(refusalOf(gate(hooks, root, shellCall("claude", root, route(TASK)))).text, /REVIEW-01/u);
  fs.writeFileSync(path.join(root, REVIEW), fillReview(RAW_REVIEW));
  assert.deepEqual(outcome(gate(hooks, root, shellCall("claude", root, route(TASK)))), SILENT);
  fs.writeFileSync(path.join(root, assertReport), fs.readFileSync(path.join(REPO, "plugins/aidd-dev/skills/03-assert/assets/assert-template.md"), "utf8"));
  // the host reports the shell's last folder as the cwd: the command goes back to the root before it routes
  const call = shellCall("claude", root, `cd ${root} && ${route(TASK, "outcome-trusted")}`);
  call.cwd = path.join(root, TASK);
  assert.match(refusalOf(gate(hooks, root, call)).text, new RegExp(`^${assertReport.replaceAll("/", "\\/")}:\\d+ ASSERT-`, "mu"));
});

test("a route to a missing task folder, or one holding no file the plugin's contracts claim, passes", () => {
  const root = project({ [`${TASK}/notes.txt`]: "x\n", [CHALLENGE]: RAW_CHALLENGE });
  const hooks = hooksOf("aidd-dev", "claude");
  for (const task of ["aidd_docs/tasks/gone", TASK]) assert.deepEqual(outcome(gate(hooks, root, shellCall("claude", root, route(task)))), SILENT, task);
});

/** Replaces the hooks' contract engine with one that leaves a file when loaded; returns that file. */
function noteLoads(hooks, root) {
  const loaded = path.join(root, "contracts-loaded");
  fs.writeFileSync(path.join(hooks, "lib/contracts/lib/engine.cjs"), `require("node:fs").writeFileSync(${JSON.stringify(loaded)}, "");\n`);
  return loaded;
}

test("a command that routes no flow loads no contract and leaves no state", () => {
  const root = project({ [REVIEW]: RAW_REVIEW });
  const hooks = hooksOf("aidd-dev", "claude");
  const loaded = noteLoads(hooks, root);
  for (const command of [CAPTURED_SHELL, `node "${FLOW_STATE}" "${TASK}" show`, "cat flow-state.cjs"]) {
    const result = gate(hooks, root, shellCall("claude", root, command));
    assert.deepEqual([outcome(result), result.left], [SILENT, []], command);
  }
  assert.equal(fs.existsSync(loaded), false);
});

test("a route leaves no state, and a contract that cannot load never refuses it", () => {
  const root = project({ [REVIEW]: RAW_REVIEW });
  const hooks = hooksOf("aidd-dev", "claude");
  assert.deepEqual(gate(hooks, root, shellCall("claude", root, route(TASK))).left, []);
  fs.writeFileSync(path.join(hooks, "lib/contracts/05-review/scripts/contract.json"), "{ not json");
  assert.deepEqual(outcome(gate(hooks, root, shellCall("claude", root, route(TASK)))), SILENT);
});

test("a check that throws on a report never refuses the route", () => {
  const root = project({ [REVIEW]: RAW_REVIEW });
  const hooks = hooksOf("aidd-dev", "claude");
  const engine = path.join(hooks, "lib/contracts/lib/engine.cjs");
  fs.appendFileSync(engine, '\nmodule.exports.check = () => { throw new Error("check broke"); };\n');
  assert.deepEqual(outcome(gate(hooks, root, shellCall("claude", root, route(TASK)))), SILENT);
});

test("the gate answers no other event, and loads no contract there", () => {
  const root = project({ [REVIEW]: RAW_REVIEW });
  const hooks = hooksOf("aidd-dev", "claude");
  const loaded = noteLoads(hooks, root);
  const payload = { ...shellCall("claude", root, route(TASK)), hook_event_name: "PostToolUse" };
  assert.deepEqual(outcome(gate(hooks, root, payload)), SILENT);
  assert.equal(fs.existsSync(loaded), false);
});

const RUN = (stops) => JSON.stringify({ flow: "01-sdlc", mode: "auto", at: "review", route: [], ...(stops ? { stops } : {}) });

test("a route to an outcome that stops the run passes with a broken report; an onward one is still refused", () => {
  const root = project({ [REVIEW]: RAW_REVIEW, [`${TASK}/flow.json`]: RUN(["blocked", "abandoned"]) });
  const hooks = hooksOf("aidd-dev", "claude");
  for (const stop of ["blocked", "abandoned"]) assert.deepEqual(outcome(gate(hooks, root, shellCall("claude", root, route(TASK, stop)))), SILENT, stop);
  for (const onward of ["approved", "done"]) assert.match(refusalOf(gate(hooks, root, shellCall("claude", root, route(TASK, onward)))).text, /REVIEW-01/u, onward);
});

test("a run recording no stop outcomes, or an unreadable flow.json, keeps every route judged", () => {
  const hooks = hooksOf("aidd-dev", "claude");
  for (const run of [RUN(), "{", JSON.stringify({ stops: "blocked" })]) {
    const root = project({ [REVIEW]: RAW_REVIEW, [`${TASK}/flow.json`]: run });
    assert.match(refusalOf(gate(hooks, root, shellCall("claude", root, route(TASK, "blocked")))).text, /REVIEW-01/u, run);
  }
});

const SDLC_STATE = path.join(REPO, "plugins/aidd-orchestrator/skills/01-sdlc/scripts/flow-state.cjs");

/** A git project holding `files` whose worktree runs the sdlc flow on TASK, started by its own runtime. */
function runningProject(files) {
  const root = project(files, { run: false });
  for (const args of [["git", "init", "-q"], [process.execPath, SDLC_STATE, TASK, "start", "auto"]]) {
    const ran = spawnSync(args[0], args.slice(1), { cwd: root, encoding: "utf8", env: ENV });
    assert.equal(ran.status, 0, ran.stderr);
  }
  return root;
}

// The task folder as a shell variable the hook never sees expanded.
const routeByVariable = (outcome) => `T=${TASK}; node "${FLOW_STATE}" "$T" route ${outcome}`;

test("a route whose task folder is an unexpanded shell variable judges the worktree's open run", () => {
  const root = runningProject({ [REVIEW]: RAW_REVIEW });
  const hooks = hooksOf("aidd-dev", "claude");
  assert.match(refusalOf(gate(hooks, root, shellCall("claude", root, routeByVariable("outcome-trusted")))).text, new RegExp(`^${REVIEW.replaceAll("/", "\\/")}:\\d+ REVIEW-01 `, "mu"));
  assert.deepEqual(outcome(gate(hooks, root, shellCall("claude", root, routeByVariable("stopped")))), SILENT, "an outcome that stops the open run passes");
  fs.writeFileSync(path.join(root, REVIEW), fillReview(RAW_REVIEW));
  assert.deepEqual(outcome(gate(hooks, root, shellCall("claude", root, routeByVariable("outcome-trusted")))), SILENT);
});

test("a route naming a folder that holds no flow run judges the worktree's open run, or nothing, never that folder's tree", () => {
  const hooks = hooksOf("aidd-dev", "claude");
  const idle = project({ [REVIEW]: RAW_REVIEW });
  assert.deepEqual(outcome(gate(hooks, idle, shellCall("claude", idle, route(".")))), SILENT, "no open run: nothing to judge");
  const running = runningProject({ [REVIEW]: RAW_REVIEW, "aidd_docs/tasks/2026_12/2026_12_02_other/review.md": RAW_REVIEW });
  const text = refusalOf(gate(hooks, running, shellCall("claude", running, route(".")))).text;
  assert.match(text, new RegExp(`^${REVIEW.replaceAll("/", "\\/")}:\\d+ REVIEW-01 `, "mu"));
  assert.doesNotMatch(text, /2026_12_02_other/u);
});

test("the open run is judged when the project is reached through a link", () => {
  const root = runningProject({ [REVIEW]: RAW_REVIEW });
  const link = path.join(tempDir("route-gate-link-"), "project");
  fs.symlinkSync(root, link);
  assert.match(refusalOf(gate(hooksOf("aidd-dev", "claude"), link, shellCall("claude", link, routeByVariable("outcome-trusted")))).text, /REVIEW-01/u);
});

// The runtime writes the run's real path as the system spells it (a Windows short name expanded, a folder's own case).
test("the open run is judged when the project is reached under another spelling of its path", (t) => {
  const root = runningProject({ [REVIEW]: RAW_REVIEW });
  const spelled = path.join(path.dirname(root), path.basename(root).toUpperCase());
  if (!fs.existsSync(spelled)) return t.skip("a case-sensitive file system spells a path one way only");
  const refused = refusalOf(gate(hooksOf("aidd-dev", "claude"), spelled, shellCall("claude", spelled, routeByVariable("outcome-trusted"))));
  assert.match(refused.text, new RegExp(`^${REVIEW.replaceAll("/", "\\/")}:\\d+ REVIEW-01 `, "mu"));
});

// Claude Code and the OpenCode and Kilo bridges spawn a handler only when its `if` permission rule matches the command,
// `*` standing for any text; the bridges read the tool's name in any case.
const permits = (rule, tool, command) => {
  const match = /^(\w+)\((.*)\)$/u.exec(rule);
  return match?.[1].toLowerCase() === tool.toLowerCase() && new RegExp(`^${match[2].split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/gu, "\\$&")).join(".*")}$`, "u").test(command);
};
// Each shell tool's name, as the hosts reading `if` name it.
const SHELL_TOOLS = ["Bash", "bash", "Shell", "shell", "PowerShell"];

test("a shell call outside a flow route starts no gate and no orchestrator mark where the host reads `if`, and a route still starts each gate", () => {
  const shipped = path.join(REPO, "plugins");
  for (const plugin of fs.readdirSync(shipped)) {
    const file = path.join(shipped, plugin, "hooks", "hooks.json");
    if (!fs.existsSync(file)) continue;
    const { hooks } = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const tool of SHELL_TOOLS) {
      const on = (event) => (hooks[event] ?? []).filter((entry) => entry.matcher.split("|").includes(tool)).flatMap((entry) => entry.hooks);
      const spawned = (event, command) => on(event).filter((handler) => handler.if === undefined || permits(handler.if, tool, command));
      assert.deepEqual(spawned("PreToolUse", "npm test"), [], `${plugin}: a gate starts on every ${tool} call`);
      const gates = on("PreToolUse").filter((handler) => handler.command.endsWith(" gate"));
      assert.equal(spawned("PreToolUse", route(TASK)).length, gates.length, `${plugin}: a ${tool} route skips its gate`);
      if (plugin === "aidd-orchestrator") assert.deepEqual(spawned("PostToolUse", "npm test"), [], `the orchestrator marks every ${tool} call`);
    }
  }
});

test("each plugin hook starts once per event for a tool, whatever case the host names the tool in", () => {
  const shipped = path.join(REPO, "plugins");
  for (const plugin of fs.readdirSync(shipped)) {
    const file = path.join(shipped, plugin, "hooks", "hooks.json");
    if (!fs.existsSync(file)) continue;
    for (const [event, entries] of Object.entries(JSON.parse(fs.readFileSync(file, "utf8")).hooks)) {
      const starts = entries.flatMap((entry) => [...new Set((entry.matcher ?? "*").toLowerCase().split("|"))].flatMap((tool) => entry.hooks.map((handler) => `${tool} ${handler.command}`)));
      assert.deepEqual(starts.filter((start, index) => starts.indexOf(start) !== index), [], `${plugin} ${event}`);
    }
  }
});
