const assert = require("node:assert/strict");
const { test } = require("node:test");
const { normalizeTranscript } = require("../../eval/interactive.cjs");

const use = (id, name, input) => ({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input }] } });
const result = (id, text) => ({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content: [{ type: "text", text }] }] } });
const say = (text) => ({ type: "assistant", message: { content: [{ type: "text", text }] } });

test("a transcript becomes Claude calls paired with their output, the last text is the answer", () => {
  const trace = normalizeTranscript([
    use("a", "Skill", { skill: "aidd-orchestrator:01-sdlc" }),
    result("a", "loaded"),
    use("b", "Bash", { command: "node flow-state.cjs start interactive" }),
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
