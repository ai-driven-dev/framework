const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const {
  grade,
  loadCase,
  mainRollout,
  normalizeCodex,
  failureCause,
  hostCommand,
  hostLogCause,
  loadBranches,
  normalizeOpencode,
  scoreRun,
} = require("../../eval/run.cjs");

const FIXTURES = path.join(__dirname, "fixtures");
const ROOT = path.join(__dirname, "..", "..", "..");
const read = (name) => fs.readFileSync(path.join(FIXTURES, name), "utf8");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "eval-run-"));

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
  const start = trace.calls.findIndex((c) => c.tool === "Bash" && /flow-state\.cjs.*\bstart auto\b/.test(c.input.command));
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

test("a started item is not counted twice", () => {
  const trace = normalizeCodex(read("codex-stream.jsonl"));
  assert.equal(trace.calls.filter((c) => c.tool === "Bash").length, 2);
});

const trace = {
  calls: [
    { tool: "Bash", input: { command: "node flow-state.cjs start auto" }, output: "stopped => stopped" },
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

test("tool_order: the first before precedes the first after", () => {
  const before = { tool: "Bash", input_match: "start (auto|interactive)" };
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
  assert.equal(run(g("regex", { target: "trace", pattern: "start auto" })).passed, true);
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
  assert.deepEqual(scoreRun([r(false, 1, false)]), { score: 1, passed: true });
});

test("scoring: a run that errored or timed out never passes, whatever its graders say", () => {
  const r = (passed, weight) => ({ passed, weight, scored: true });
  assert.deepEqual(scoreRun([r(true, 1)], "timeout after 1800s"), { score: 1, passed: false });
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
  const branches = loadBranches(path.join(ROOT, "evals", "sdlc-pause"));
  assert.deepEqual(branches.map((b) => b.name), ["approved", "revised"]);
  assert.equal(branches[0].reply, "Approved, go ahead.");
  assert.equal(branches[0].then, "Approved, go ahead.");
  assert.ok(branches[1].graders.some((g) => g.name === "still-held"));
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
  const c = loadCase(path.join(ROOT, "evals", "no-flow"));
  assert.equal(c.name, "no-flow");
  assert.equal(c.scaffold, path.join(ROOT, "evals", "no-flow", "fixture.sh"));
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
