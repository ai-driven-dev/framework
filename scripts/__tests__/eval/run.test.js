const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, test } = require("node:test");
const {
  MAX_HOLDS,
  runEnded,
  afterReply,
  answerHolds,
  budgetSeconds,
  copyAuth,
  exec,
  grade,
  gradeAll,
  isolatedEnv,
  missingRollout,
  removeAuth,
  rolloutCalls,
  runOnce,
  loadCase,
  mainRollout,
  normalizeCodex,
  failureCause,
  hostCommand,
  hostLogCause,
  loadBranches,
  normalizeOpencode,
  parseArgs,
  scoreRun,
  selectCases,
  findCases,
  caseMatcher,
} = require("../../eval/run.cjs");

const FIXTURES = path.join(__dirname, "fixtures");
const ROOT = path.join(__dirname, "..", "..", "..");
const read = (name) => fs.readFileSync(path.join(FIXTURES, name), "utf8");
const made = [];
const tmp = () => made[made.push(fs.mkdtempSync(path.join(os.tmpdir(), "eval-run-"))) - 1];
after(() => made.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

test("opencode: bash and read become Claude-shaped calls, the last text is the answer", () => {
  const trace = normalizeOpencode(read("opencode-stream.jsonl"));
  assert.deepEqual(
    trace.calls.map((c) => [c.tool, Object.keys(c.input)[0]]),
    [
      ["Bash", "command"],
      ["Read", "file_path"],
      ["Skill", "skill"],
    ],
  );
  assert.equal(trace.calls[2].input.skill, "01-sdlc");
  assert.equal(trace.calls[0].input.command, "ls");
  assert.match(trace.calls[0].output, /a\.txt/);
  assert.equal(trace.lastMessage, "DONE");
});

test("a skill the OpenCode build renamed is read under its plugin's name, and any other name is kept", () => {
  const called = (name) => normalizeOpencode(JSON.stringify({ type: "tool_use", part: { tool: "skill", state: { input: { name } } } })).calls[0].input.skill;
  assert.equal(called("aidd-context-02-project-memory"), "aidd-context:02-project-memory");
  assert.equal(called("aidd-orchestrator-01-sdlc"), "aidd-orchestrator:01-sdlc");
  assert.equal(called("release-video"), "release-video");
});

test("opencode: task becomes Agent with its subagent_type, write and edit keep their paths", () => {
  const line = (part) => JSON.stringify({ type: "tool_use", part: { type: "tool", state: { status: "completed", output: "", ...part.state }, tool: part.tool } });
  const raw = [
    line({ tool: "task", state: { input: { subagent_type: "aidd-orchestrator-executor", prompt: "build it", description: "d" } } }),
    line({ tool: "write", state: { input: { filePath: "/w/a.js", content: "x" } } }),
    line({ tool: "edit", state: { input: { filePath: "/w/a.js", oldString: "x", newString: "y" } } }),
  ].join("\n");
  const [agent, write, edit] = normalizeOpencode(raw).calls;
  assert.deepEqual([agent.tool, agent.input.subagent_type, agent.input.prompt], ["Agent", "aidd-orchestrator-executor", "build it"]);
  assert.deepEqual([write.tool, write.input.file_path], ["Write", "/w/a.js"]);
  assert.deepEqual([edit.tool, edit.input.file_path, edit.input.old_string], ["Edit", "/w/a.js", "x"]);
});

test("codex: a command is Bash, reading a SKILL.md also fires the Skill with its plugin", () => {
  const trace = normalizeCodex(read("codex-stream.jsonl"));
  const tools = trace.calls.map((c) => c.tool);
  assert.equal(tools.filter((t) => t === "Bash").length, 2);
  const skills = trace.calls.filter((c) => c.tool === "Skill").map((c) => c.input.skill);
  assert.deepEqual(skills, ["aidd-orchestrator:01-sdlc", "working-on-cli"]);
  assert.match(trace.calls[0].input.command, /cat .*01-sdlc\/SKILL\.md/);
  assert.match(trace.lastMessage, /^The `--auto` route applies/);
});

test("codex: the saved session gives each spawn as an Agent with its role, in order with the commands", () => {
  const trace = normalizeCodex(read("codex-stream.jsonl"), read("codex-rollout.jsonl"));
  const agents = trace.calls.filter((c) => c.tool === "Agent").map((c) => c.input.subagent_type);
  assert.deepEqual(agents, ["aidd-orchestrator-executor", "aidd-orchestrator-validator", "aidd-orchestrator-reviewer"]);
  const start = trace.calls.findIndex((c) => c.tool === "Bash" && /flow-state\.cjs.*\bstart\b/.test(c.input.command));
  assert.ok(start >= 0 && start < trace.calls.findIndex((c) => c.tool === "Agent"));
  assert.ok(trace.calls.some((c) => c.tool === "Skill" && c.input.skill === "aidd-orchestrator:04-small-change"));
  assert.match(trace.lastMessage, /^The `--auto` route applies/);
});

test("codex: the main session is the one no parent spawned", () => {
  const home = tmp();
  const day = path.join(home, ".codex", "sessions", "2026", "01", "01");
  fs.mkdirSync(day, { recursive: true });
  const meta = (payload) => `${JSON.stringify({ type: "session_meta", payload })}\n`;
  fs.writeFileSync(path.join(day, "rollout-a.jsonl"), meta({ id: "child", parent_thread_id: "main" }));
  fs.writeFileSync(path.join(day, "rollout-b.jsonl"), meta({ id: "main" }));
  assert.match(mainRollout(home), /"id":"main"/);
  assert.equal(mainRollout(tmp()), "");
});

const trace = {
  calls: [
    { tool: "Bash", input: { command: "node flow-state.cjs start --auto" }, output: "stopped => stopped" },
    { tool: "Agent", input: { subagent_type: "x-executor" }, output: "" },
    { tool: "Agent", input: { subagent_type: "x-reviewer" }, output: "" },
  ],
  lastMessage: "the answer is a-b",
  raw: "RAWSTREAM",
};
const g = (type, config, weight) => ({ name: type, type, weight: weight ?? 1, config });
const run = (grader, cwd = tmp()) => grade(grader, { trace, cwd });

test("tool_used: counts calls matching input_match within min and max", () => {
  assert.equal(run(g("tool_used", { tool: "Agent", input_match: "executor" })).passed, true);
  assert.equal(run(g("tool_used", { tool: "Agent", min: 3 })).passed, false);
  assert.equal(run(g("tool_used", { tool: "Agent", max: 1 })).passed, false);
  assert.equal(run(g("tool_used", { tool: "Skill", min: 0, max: 0 })).passed, true);
  assert.equal(run(g("tool_used", { tool: "Skill" })).explanation, "Skill called 0x (expected 1..∞)");
});

test("codex: a file written by patch counts as a write, its content in the trace", () => {
  const input = 'const patch = "*** Begin Patch\\n*** Add File: /t/changes.md\\n+# Changes\\n+- export-notes-to-word\\n*** End Patch"; await tools.apply_patch(patch)';
  const rollout = JSON.stringify({ type: "response_item", payload: { type: "custom_tool_call", name: "exec", call_id: "c", input } });
  const [write] = normalizeCodex("", rollout).calls;
  assert.equal(write?.tool, "Write");
  assert.match(write.input.patch, /changes\.md.*export-notes-to-word/u);
});

test("tool_order: the first before precedes the first after", () => {
  const before = { tool: "Bash", input_match: "start\\b" };
  assert.equal(run(g("tool_order", { before, after: "Agent" })).passed, true);
  assert.equal(run(g("tool_order", { before: "Agent", after: before })).passed, false);
  assert.equal(run(g("tool_order", { before, after: "Skill" })).explanation, '"after" tool Skill never called');
  assert.equal(run(g("tool_order", { before: "Skill", after: "Agent" })).explanation, '"before" tool Skill never called');
  assert.equal(run(g("tool_order", { before, after: "Agent" })).explanation, "Bash@0 precedes Agent@1");
});

test("regex: last message by default, trace over raw and normalized lines, a file, not_contains", () => {
  assert.equal(run(g("regex", { pattern: "a-b" })).passed, true);
  assert.equal(run(g("regex", { pattern: "nope" })).passed, false);
  assert.equal(run(g("regex", { pattern: "a-b", match: "not_contains" })).passed, false);
  assert.equal(run(g("regex", { pattern: "nope", match: "not_contains" })).passed, true);
  assert.equal(run(g("regex", { target: "trace", pattern: "RAWSTREAM" })).passed, true);
  assert.equal(run(g("regex", { target: "trace", pattern: "stopped => stopped" })).passed, true);
  assert.equal(run(g("regex", { target: "trace", pattern: "start --auto" })).passed, true);
  const cwd = tmp();
  fs.mkdirSync(path.join(cwd, "src"));
  fs.writeFileSync(path.join(cwd, "src", "slug.js"), "maxLength");
  const file = (pattern) => g("regex", { target: { source: "file", path: "src/slug.js" }, pattern });
  assert.equal(run(file("maxLength"), cwd).passed, true);
  assert.equal(run(file("other"), cwd).passed, false);
  assert.equal(run(g("regex", { target: { source: "file", path: "absent.js" }, pattern: "x" }), cwd).passed, false);
});

test("file_exists: a glob over the run directory, exists false inverts", () => {
  const cwd = tmp();
  fs.mkdirSync(path.join(cwd, "aidd_docs", "tasks", "a"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "aidd_docs", "tasks", "a", "plan.md"), "");
  assert.equal(run(g("file_exists", { path: "aidd_docs/tasks/**/plan.md" }), cwd).passed, true);
  assert.equal(run(g("file_exists", { path: "aidd_docs/tasks/**/flow.json" }), cwd).passed, false);
  assert.equal(run(g("file_exists", { path: "aidd_docs/tasks/**/flow.json", exists: false }), cwd).passed, true);
  assert.equal(run(g("file_exists", { path: "aidd_docs/tasks/**/plan.md", exists: false }), cwd).passed, false);
  assert.equal(run(g("file_exists", { path: "aidd_docs/*/plan.md" }), cwd).passed, false);
});

test("llm and baseline graders are unscored", () => {
  assert.equal(run(g("llm", { prompt: "x" })).scored, false);
  assert.equal(run(g("baseline", {})).scored, false);
});

test("scoring: weighted share of scored graders, unscored ones ignored", () => {
  const r = (passed, weight, scored = true) => ({ passed, weight, scored });
  assert.deepEqual(scoreRun([r(true, 1), r(false, 1)]), { score: 0.5, passed: false });
  assert.deepEqual(scoreRun([r(true, 3), r(false, 1)]), { score: 0.75, passed: false });
  assert.deepEqual(scoreRun([r(true, 1), r(false, 1, false)]), { score: 1, passed: true });
});

test("scoring: a run with no scored grader fails, it proved nothing", () => {
  assert.deepEqual(scoreRun([]), { score: 0, passed: false });
  assert.deepEqual(scoreRun([{ passed: false, weight: 1, scored: false }]), { score: 0, passed: false });
});

test("scoring: a run that errored or timed out scores 0, whatever its graders say", () => {
  const r = (passed, weight) => ({ passed, weight, scored: true });
  assert.deepEqual(scoreRun([r(true, 1)], "timeout after 1800s"), { score: 0, passed: false });
  assert.deepEqual(scoreRun([r(true, 1)], null), { score: 1, passed: true });
});

test("a host that exits on error names its last error, not only its exit code", () => {
  const codex = [
    '{"type":"turn.started"}',
    '{"type":"turn.failed","error":{"message":"You have hit your usage limit."}}',
  ].join("\n");
  assert.equal(failureCause(codex), "You have hit your usage limit.");
  assert.equal(failureCause("starting\nError: Invalid credential\n"), "Error: Invalid credential");
  assert.equal(failureCause(""), "");
});

test("a host that retries in silence still names why: its last logged error", () => {
  const home = tmp();
  const log = path.join(home, ".local", "share", "opencode", "log");
  fs.mkdirSync(log, { recursive: true });
  fs.writeFileSync(
    path.join(log, "run.log"),
    'level=INFO message="start"\nlevel=ERROR message="stream error" error.error="AI_APICallError: OpenCode Go usage limit reached (monthly)"\n',
  );
  assert.equal(hostLogCause(home), 'AI_APICallError: OpenCode Go usage limit reached (monthly)');
  assert.equal(hostLogCause(tmp()), "");
});

test("a reply goes back into the same session: codex resumes its last one, opencode continues it", () => {
  const [, codex] = hostCommand("codex", "m", "/w", "Approved", true);
  assert.deepEqual(codex.slice(0, 3), ["exec", "resume", "--last"]);
  assert.equal(codex.at(-1), "Approved");
  assert.ok(!codex.includes("-C"));
  const [, opencode] = hostCommand("opencode", "m", "/w", "Approved", true);
  assert.ok(opencode.includes("--continue"));
  assert.equal(opencode.at(-1), "Approved");
});

test("loadBranches reads each resume branch of a real pause case: its reply, its follow-up, its graders", () => {
  const branches = loadBranches(path.join(ROOT, "evals", "sdlc", "pause"));
  const byName = Object.fromEntries(branches.map((b) => [b.name, b]));
  assert.deepEqual(Object.keys(byName), ["abandoned", "approved", "revised"]);
  assert.equal(byName.approved.reply, "Approved, go ahead.");
  assert.equal(byName.approved.then, "Approved, go ahead.");
  assert.ok(byName.revised.graders.some((g) => g.name === "still-held"));
  assert.ok(byName.abandoned.graders.some((g) => g.name === "ended-stopped"));
});

test("a file target with a glob reads every file it matches", () => {
  const cwd = tmp();
  fs.mkdirSync(path.join(cwd, "aidd_docs", "tasks", "t"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "aidd_docs", "tasks", "t", "ticket.md"), "export slug");
  fs.writeFileSync(path.join(cwd, "aidd_docs", "tasks", "t", "source.md"), "also VERSION");
  const target = { source: "file", path: "aidd_docs/tasks/**/*.md" };
  assert.equal(grade({ name: "g", type: "regex", config: { target, pattern: "VERSION" } }, { trace: {}, cwd }).passed, true);
  assert.equal(grade({ name: "g", type: "regex", config: { target, pattern: "RangeError" } }, { trace: {}, cwd }).passed, false);
});

test("loadCase reads a real evals case: scaffold, plugins, timeout, body and graders", () => {
  const c = loadCase(path.join(ROOT, "evals", "guards", "no-flow"));
  assert.equal(c.name, "guards/no-flow");
  assert.equal(c.scaffold, path.join(ROOT, "evals", "guards", "no-flow", "fixture.sh"));
  assert.equal(c.timeoutSeconds, 300);
  assert.match(c.prompt, /^What does `slug` in `src\/slug\.js` return/);
  assert.deepEqual(
    c.plugins.map((p) => path.basename(p)),
    ["aidd-orchestrator", "aidd-dev", "aidd-vcs", "aidd-pm", "aidd-refine", "aidd-context"],
  );
  assert.deepEqual(c.graders.map((x) => x.name).sort(), ["answer", "no-flow-skill", "no-run"]);
  const skill = c.graders.find((x) => x.name === "no-flow-skill");
  assert.equal(skill.type, "tool_used");
  assert.equal(skill.weight, 1);
  assert.equal(skill.config.max, 0);
});

test("regex: flags apply, so an `i` grader matches whatever the case", () => {
  const trace = { calls: [], lastMessage: "Approve the spec?", raw: "" };
  const r = grade({ name: "asks", type: "regex", weight: 1, config: { pattern: "approv", flags: "i" } }, { trace, cwd: tmp() });
  assert.equal(r.passed, true, r.explanation);
});

test("isolatedEnv: the run's own home, no token or API key of the caller, the case's bin first on PATH", () => {
  const saved = { ...process.env };
  Object.assign(process.env, { GH_TOKEN: "a", GITHUB_TOKEN: "b", OPENAI_API_KEY: "c", ANTHROPIC_API_KEY: "d", XDG_CONFIG_HOME: "/x", CODEX_HOME: "/y", KEEP_ME: "1" });
  try {
    const env = isolatedEnv("/h", "/w");
    assert.deepEqual([env.HOME, env.PWD, env.KEEP_ME], ["/h", "/w", "1"]);
    for (const k of ["GH_TOKEN", "GITHUB_TOKEN", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "XDG_CONFIG_HOME", "CODEX_HOME"]) assert.equal(k in env, false, k);
    assert.ok(env.PATH.startsWith(`${path.join("/w", "bin")}${path.delimiter}`));
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});

test("copyAuth copies the host's login into the run home and removeAuth deletes exactly that", () => {
  const from = tmp();
  const to = tmp();
  fs.mkdirSync(path.join(from, ".codex"));
  fs.writeFileSync(path.join(from, ".codex", "auth.json"), "{}");
  fs.writeFileSync(path.join(from, ".codex", "config.toml"), "");
  copyAuth("codex", from, to);
  assert.ok(fs.existsSync(path.join(to, ".codex", "auth.json")));
  fs.writeFileSync(path.join(to, ".codex", "history.jsonl"), "kept");
  removeAuth("codex", to);
  assert.deepEqual(fs.readdirSync(path.join(to, ".codex")), ["history.jsonl"]);
});

const leftovers = () => new Set(fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith("eval-opencode-")));
const fresh = (before) => [...leftovers()].filter((f) => !before.has(f));

test("runOnce removes its directory even when it throws", async () => {
  const before = leftovers();
  await assert.rejects(runOnce({ scaffold: null, plugins: null, timeoutSeconds: 1, graders: [] }, { host: "opencode", model: "m" }));
  assert.deepEqual(fresh(before), []);
});

test("runOnce --keep hands back the directory without the login it copied", async () => {
  const before = leftovers();
  const auth = tmp();
  fs.mkdirSync(path.join(auth, ".local", "share", "opencode"), { recursive: true });
  fs.writeFileSync(path.join(auth, ".local", "share", "opencode", "auth.json"), "{}");
  const scaffold = path.join(auth, "fail.sh");
  fs.writeFileSync(scaffold, "exit 1\n");
  const r = await runOnce({ scaffold, plugins: [], timeoutSeconds: 1, graders: [] }, { host: "opencode", model: "m", home: auth, keep: true });
  try {
    assert.match(r.error, /^scaffold failed/);
    assert.ok(fs.existsSync(r.tracePath));
    assert.equal(fs.existsSync(path.join(r.tracePath, "home", ".local", "share", "opencode", "auth.json")), false);
  } finally {
    for (const f of fresh(before)) fs.rmSync(path.join(os.tmpdir(), f), { recursive: true, force: true });
  }
});

test("exec: a host binary that is missing is named, and no kill timer outlives a finished run", async () => {
  const out = path.join(tmp(), "out.jsonl");
  const missing = await exec("aidd-no-such-host", [], { cwd: tmp(), env: process.env, timeoutMs: 1000, outFile: out });
  assert.equal(missing.spawnError, "ENOENT");
  const timers = () => process.getActiveResourcesInfo().filter((r) => r === "Timeout").length;
  const before = timers();
  const killed = await exec("sleep", ["5"], { cwd: tmp(), env: process.env, timeoutMs: 50, outFile: out });
  assert.equal(killed.timedOut, true);
  assert.equal(timers(), before);
});

test("a codex run without a main rollout is an error, not an empty trace", () => {
  assert.match(missingRollout("codex", tmp()), /rollout/);
  assert.equal(missingRollout("opencode", tmp()), null);
  const home = tmp();
  fs.mkdirSync(path.join(home, ".codex", "sessions"), { recursive: true });
  fs.writeFileSync(path.join(home, ".codex", "sessions", "rollout-a.jsonl"), `${JSON.stringify({ type: "session_meta", payload: { id: "main" } })}\n`);
  assert.equal(missingRollout("codex", home), null);
});

test("a resumed run has twice the case's time, and says so when it times out", () => {
  assert.equal(budgetSeconds({ timeoutSeconds: 300 }, null), 300);
  assert.equal(budgetSeconds({ timeoutSeconds: 300 }, { name: "approved" }), 600);
});

test("rolloutCalls: a tool output may be a plain string as well as a list of text parts", () => {
  const item = (payload) => JSON.stringify({ type: "response_item", payload });
  const call = (id) => item({ type: "custom_tool_call", call_id: id, input: "await tools.exec_command({cmd:\"ls\"})" });
  const rollout = [
    call("a"),
    item({ type: "custom_tool_call_output", call_id: "a", output: "plain" }),
    call("b"),
    item({ type: "custom_tool_call_output", call_id: "b", output: [{ text: "one" }, { text: "two" }] }),
  ].join("\n");
  assert.deepEqual(rolloutCalls(rollout).map((c) => c.output), ["plain", "onetwo"]);
});

test("selectCases: a filter that matches no case, or no resumable one under --resume, is an error", () => {
  const evals = path.join(ROOT, "evals");
  assert.ok(selectCases(evals, { case: "guards/no-flow" }).length === 1);
  assert.throws(() => selectCases(evals, { case: "no-such-*" }), /no case matches no-such-\*/);
  assert.throws(() => selectCases(evals, { case: "guards/no-flow", resume: true }), /no case with resume branches/);
  const resumable = selectCases(evals, { case: "*/pause", resume: true });
  assert.ok(resumable.length > 0 && resumable.every(({ branches }) => branches.length > 0));
  assert.deepEqual(selectCases(evals, { case: "guards/no-flow" })[0].branches, [null]);
});

test("parseArgs: flags with values, numbers, switches, defaults; a missing host or model or an unknown flag throws", () => {
  const saved = process.env.EVAL_AUTH_HOME;
  process.env.EVAL_AUTH_HOME = "/auth";
  try {
    const o = parseArgs(["--host", "codex", "--model", "m", "--runs", "2", "--jobs", "4", "--case", "a-*", "--keep", "--resume", "--json", "out.json", "--threshold", "0.5"]);
    assert.deepEqual(
      [o.host, o.model, o.runs, o.jobs, o.case, o.keep, o.resume, o.json, o.threshold, o.home],
      ["codex", "m", 2, 4, "a-*", true, true, "out.json", 0.5, "/auth"],
    );
    const d = parseArgs(["--host", "opencode", "--model", "m", "--home", "/h"]);
    assert.deepEqual([d.jobs, d.threshold, d.keep, d.case, d.runs, d.home], [1, 1, false, "*", undefined, "/h"]);
    assert.throws(() => parseArgs(["--model", "m"]), /--host/);
    assert.throws(() => parseArgs(["--host", "claude", "--model", "m"]), /--host/);
    assert.throws(() => parseArgs(["--host", "codex"]), /--model/);
    assert.throws(() => parseArgs(["--host", "codex", "--model", "m", "--nope"]), /unknown option --nope/);
  } finally {
    if (saved === undefined) delete process.env.EVAL_AUTH_HOME;
    else process.env.EVAL_AUTH_HOME = saved;
  }
});

const holds = (branch, over) => {
  const replies = [];
  const done = answerHolds(branch, { turn: async (reply) => (replies.push(reply), null), over: () => over(replies) });
  return done.then((error) => ({ error, replies }));
};

test("answerHolds: types the reply, then the follow-up after each turn, until the run is over", async () => {
  const { replies } = await holds({ reply: "go", then: "again" }, (r) => r.length === 3);
  assert.deepEqual(replies, ["go", "again", "again"]);
});

test("answerHolds: a run that never ends is answered at most MAX_HOLDS times", async () => {
  const { replies } = await holds({ reply: "go", then: "again" }, () => false);
  assert.equal(replies.length, MAX_HOLDS);
});

test("answerHolds: no follow-up means one reply, and a failed turn stops the loop with its error", async () => {
  assert.deepEqual((await holds({ reply: "go", then: null }, () => false)).replies, ["go"]);
  const replies = [];
  const error = await answerHolds({ reply: "go", then: "again" }, { turn: async (r) => (replies.push(r), "boom"), over: () => false });
  assert.deepEqual([error, replies], ["boom", ["go"]]);
});

test("runEnded: a run is over once its record reaches any end, a stop end named open included", () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "run-ended-"));
  try {
    const task = path.join(cwd, "aidd_docs/tasks/2026_12/2026_12_01_x");
    fs.mkdirSync(task, { recursive: true });
    assert.equal(runEnded(cwd), false);
    fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "02-backlog", at: "decide", route: [] }));
    assert.equal(runEnded(cwd), false);
    fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "02-backlog", at: "open", route: [], ended: true }));
    assert.equal(runEnded(cwd), true);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});

test("gradeAll: names carry their phase prefix when there is one", () => {
  const graders = [{ name: "built", type: "tool_used", weight: 1, config: { tool: "Bash" } }];
  const ctx = { trace: { calls: [], lastMessage: "", raw: "" }, cwd: "." };
  assert.equal(gradeAll(graders, ctx.trace, ctx.cwd)[0].name, "built");
  assert.equal(gradeAll(graders, ctx.trace, ctx.cwd, "held")[0].name, "held/built");
  assert.equal(gradeAll(graders, ctx.trace, ctx.cwd, "approved")[0].name, "approved/built");
});

test("afterReply: calls after the held ones, the message only from turns after the reply", () => {
  const call = (n) => ({ tool: "Bash", input: { command: n }, output: "" });
  const held = { calls: [call("a")], lastMessage: "Approve the plan?", raw: "h" };
  const full = { calls: [call("a"), call("b")], lastMessage: "Approve the plan?", raw: "h\nr" };
  const silent = afterReply(held, full, { calls: [call("b")], lastMessage: "", raw: "r" });
  assert.deepEqual(silent.calls.map((c) => c.input.command), ["b"]);
  assert.equal(silent.lastMessage, "");
  assert.equal(silent.raw, "r");
  assert.equal(afterReply(held, full, { calls: [], lastMessage: "Done.", raw: "r" }).lastMessage, "Done.");
});

const nestedEvals = () => {
  const evals = tmp();
  for (const name of ["sdlc/auto", "sdlc/pause", "guards/no-flow", "solo"]) {
    const dir = path.join(evals, name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "case.yaml"), `name: ${name}\n`);
    fs.writeFileSync(path.join(dir, "prompt.md"), "---\nplugins: []\n---\nhi\n");
  }
  fs.mkdirSync(path.join(evals, "_shared"));
  fs.mkdirSync(path.join(evals, "results", "run"), { recursive: true });
  fs.writeFileSync(path.join(evals, "results", "run", "case.yaml"), "name: stale\n");
  return evals;
};

test("findCases: every case.yaml under the evals dir, nested or not, results excluded", () => {
  const evals = nestedEvals();
  const found = findCases(evals).map((d) => path.relative(evals, d).split(path.sep).join("/"));
  assert.deepEqual(found.sort(), ["guards/no-flow", "sdlc/auto", "sdlc/pause", "solo"]);
});

test("caseMatcher: a star spans folders like claude plugin eval's --case, a flow glob picks its cases", () => {
  assert.ok(caseMatcher("*").test("sdlc/auto"));
  assert.ok(caseMatcher("sdlc/*").test("sdlc/pause"));
  assert.ok(!caseMatcher("sdlc/*").test("guards/no-flow"));
  assert.ok(!caseMatcher("sdlc").test("sdlc/auto"));
});

test("selectCases: a flow glob selects the nested cases of that flow, by their name", () => {
  const names = selectCases(nestedEvals(), { case: "sdlc/*" }).map(({ c }) => c.name);
  assert.deepEqual(names.sort(), ["sdlc/auto", "sdlc/pause"]);
  assert.equal(selectCases(nestedEvals(), { case: "*" }).length, 4);
});
