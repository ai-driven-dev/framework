const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { resumableCases, forgetRuns, isPermissionPrompt, isUsageLimit, normalizeTranscript, transcriptFinder, withScreenTail } = require("../../eval/interactive.cjs");

const use = (id, name, input) => ({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input }] } });
const result = (id, text) => ({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content: [{ type: "text", text }] }] } });
const say = (text) => ({ type: "assistant", message: { content: [{ type: "text", text }] } });

test("a transcript becomes Claude calls paired with their output, the last text is the answer", () => {
  const trace = normalizeTranscript([
    use("a", "Skill", { skill: "aidd-orchestrator:01-sdlc" }),
    result("a", "loaded"),
    use("b", "Bash", { command: "node flow-state.cjs start" }),
    result("b", "started at frame"),
    say("Approve the spec?"),
  ]);
  assert.deepEqual(trace.calls.map((c) => [c.tool, c.output]), [["Skill", "loaded"], ["Bash", "started at frame"]]);
  assert.equal(trace.lastMessage, "Approve the spec?");
  assert.equal(trace.pending, false);
});

test("a call without its result is pending: the session is still working", () => {
  const trace = normalizeTranscript([use("a", "Agent", { subagent_type: "executor" })]);
  assert.equal(trace.pending, true);
});

test("the turn is over only once the last assistant message ended its turn, not between two tool calls", () => {
  const between = normalizeTranscript([
    { ...use("a", "Bash", { command: "ls" }), message: { stop_reason: "tool_use", content: [{ type: "tool_use", id: "a", name: "Bash", input: {} }] } },
    result("a", "ok"),
  ]);
  assert.equal(between.ended, false);
  const done = normalizeTranscript([{ type: "assistant", message: { stop_reason: "end_turn", content: [{ type: "text", text: "Approve?" }] } }]);
  assert.equal(done.ended, true);
});

test("a reply typed after an ended turn opens a new turn: not over until the model answers it", () => {
  const trace = normalizeTranscript([
    { type: "assistant", message: { stop_reason: "end_turn", content: [{ type: "text", text: "Approve?" }] } },
    { type: "user", message: { content: "Approved, go ahead." } },
  ]);
  assert.equal(trace.ended, false);
});

test("a turn that ends while a background agent runs is not a hold: it waits for the agent's notification", () => {
  const launched = { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "a", content: [{ type: "text", text: "Async agent launched successfully.\nagentId: abc123 (internal ID)" }] }] } };
  const ended = { type: "assistant", message: { stop_reason: "end_turn", content: [{ type: "text", text: "Waiting on the executor." }] } };
  const running = normalizeTranscript([use("a", "Agent", { subagent_type: "executor" }), launched, ended]);
  assert.equal(running.background, 1);
  const notified = { type: "user", message: { content: "<task-notification>\n<task-id>abc123</task-id>\n</task-notification>" } };
  const back = normalizeTranscript([use("a", "Agent", {}), launched, ended, notified, ended]);
  assert.equal(back.background, 0);
  assert.equal(back.ended, true);
});

test("a command the host moved to the background past its time limit keeps the turn open until it reports back", () => {
  const moved = result("a", "Command did not complete within its 120s timeout and was moved to the background (ID: bmsjx18). Output is being written to: /tmp/t");
  const ended = { type: "assistant", message: { stop_reason: "end_turn", content: [{ type: "text", text: "Waiting on the push." }] } };
  assert.equal(normalizeTranscript([use("a", "Bash", { command: "git push" }), moved, ended]).background, 1);
  const notified = { type: "queue-operation", content: "<task-notification> <task-id>bmsjx18</task-id> </task-notification>" };
  assert.equal(normalizeTranscript([use("a", "Bash", {}), moved, ended, notified]).background, 0);
});

test("an agent resumed with a message keeps the turn open until it reports back", () => {
  const resumed = result("a", '{"success":true,"message":"Resuming agent ad150e1","resumedAgentId":"ad150e14dd36c4de2"}');
  const ended = { type: "assistant", message: { stop_reason: "end_turn", content: [{ type: "text", text: "Waiting on the executor." }] } };
  assert.equal(normalizeTranscript([use("a", "SendMessage", { to: "ad150e14dd36c4de2" }), resumed, ended]).background, 1);
  const notified = { type: "user", message: { content: "<task-notification>\n<task-id>ad150e14dd36c4de2</task-id>\n</task-notification>" } };
  assert.equal(normalizeTranscript([use("a", "SendMessage", {}), resumed, ended, notified]).background, 0);
});

test("an agent that reports back in the middle of a turn is done: its notification comes as an attachment", () => {
  const trace = normalizeTranscript([
    use("a", "Agent", { subagent_type: "Explore" }),
    result("a", "Async agent launched successfully.\nagentId: x1"),
    { type: "attachment", attachment: { type: "queued_command", prompt: "<task-notification>\n<task-id>x1</task-id>\n</task-notification>" } },
    { type: "assistant", message: { stop_reason: "end_turn", content: [{ type: "text", text: "Approve the plan?" }] } },
  ]);
  assert.equal(trace.background, 0);
  assert.equal(trace.ended, true);
});

test("a usage limit is the host's banner, not a model writing about one", () => {
  assert.equal(isUsageLimit("\u276f \n  \u26a0 Usage limit reached \u00b7 limit resets 10pm\n    Continuing automatically at 10pm \u00b7 esc to cancel"), true);
  assert.equal(isUsageLimit("\u23fa The API answers 429 once its usage limit is reached.\n\u276f "), false);
});

test("a permission prompt is the dialog, not a model writing the same question", () => {
  const dialog = " Bash command\n   rm -rf build\n Do you want to proceed?\n \u276f 1. Yes\n   2. No\n Esc to cancel";
  assert.equal(isPermissionPrompt(dialog), true);
  assert.equal(isPermissionPrompt("The plan is ready. Do you want to proceed?\n\n\u276f \n shift+tab to cycle"), false);
  assert.equal(isPermissionPrompt("Do you want to proceed?"), false);
});

test("the transcript is searched for once: a later call returns the path found", () => {
  const config = fs.mkdtempSync(path.join(os.tmpdir(), "eval-config-"));
  const project = path.join(config, "projects", "-work-cwd");
  fs.mkdirSync(project, { recursive: true });
  const file = path.join(project, "s.jsonl");
  const find = transcriptFinder(config, "/work/cwd");
  assert.equal(find(), null);
  fs.writeFileSync(file, `${JSON.stringify({ type: "user", cwd: "/work/cwd" })}\n`);
  assert.equal(find(), file);
  fs.rmSync(path.join(config, "projects"), { recursive: true });
  assert.equal(find(), file);
  fs.rmSync(config, { recursive: true, force: true });
});

test("the transcript is looked for in the run's own project folder, never read from another", () => {
  const config = fs.mkdtempSync(path.join(os.tmpdir(), "config-"));
  // Read as a file, a folder throws, as a transcript too long for a string does.
  fs.mkdirSync(path.join(config, "projects", "-other-cwd", "huge.jsonl"), { recursive: true });
  assert.equal(transcriptFinder(config, "/work/my_cwd")(), null);
  const file = path.join(config, "projects", "-work-my-cwd", "s.jsonl");
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, `${JSON.stringify({ type: "user", cwd: "/work/my_cwd" })}\n`);
  assert.equal(transcriptFinder(config, "/work/my_cwd")(), file);
  fs.rmSync(config, { recursive: true, force: true });
});

test("a failed run carries the tail of its screen, as the directory holding it is deleted", () => {
  const view = ["a", "b", "", "c", "d", ""].join("\n");
  assert.equal(withScreenTail("timeout", view, 2), "timeout\n--- screen ---\nc\nd");
});

test("forgetting a run deletes its directory and its transcript's whole project folder, and nothing of another run", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "forget-"));
  try {
    const run = (id) => {
      const dir = path.join(root, `eval-tmux-${id}`);
      const project = path.join(root, "config/projects", `-x-eval-tmux-${id}-cwd`);
      fs.mkdirSync(path.join(dir, "cwd"), { recursive: true });
      fs.mkdirSync(path.join(project, "session/subagents"), { recursive: true });
      fs.writeFileSync(path.join(project, "session.jsonl"), "{}");
      return { dir, transcript: () => path.join(project, "session.jsonl"), project };
    };
    const gone = run("aaa");
    const kept = run("bbb");
    forgetRuns(new Set([gone]));
    assert.deepEqual([fs.existsSync(gone.dir), fs.existsSync(gone.project)], [false, false]);
    assert.deepEqual([fs.existsSync(kept.dir), fs.existsSync(kept.project)], [true, true]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("resumableCases: nested cases holding a resume folder, filtered by name like claude plugin eval", () => {
  const evals = fs.mkdtempSync(path.join(os.tmpdir(), "eval-interactive-"));
  for (const [name, resume] of [["sdlc/auto", false], ["sdlc/pause", true], ["fix-bug/pause", true]]) {
    const dir = path.join(evals, name);
    fs.mkdirSync(path.join(dir, resume ? "resume" : "graders"), { recursive: true });
    fs.writeFileSync(path.join(dir, "case.yaml"), `name: ${name}\n`);
    fs.writeFileSync(path.join(dir, "prompt.md"), "---\nplugins: []\n---\nhi\n");
  }
  try {
    assert.deepEqual(resumableCases(evals, "*").map((d) => path.relative(evals, d).split(path.sep).join("/")).sort(), ["fix-bug/pause", "sdlc/pause"]);
    assert.deepEqual(resumableCases(evals, "sdlc/*").map((d) => path.relative(evals, d).split(path.sep).join("/")), ["sdlc/pause"]);
  } finally {
    fs.rmSync(evals, { recursive: true, force: true });
  }
});
