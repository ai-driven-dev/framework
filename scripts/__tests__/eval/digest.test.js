const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { afterEach, describe, test } = require("node:test");
const { digest, digestLine, normalizeCodex, normalizeOpencode, rolloutCalls, runOnce } = require("../../eval/run.cjs");
const { normalizeTranscript } = require("../../eval/interactive.cjs");

const dirs = [];
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "digest-"));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

const writeFlow = (cwd, record, name = "2026_12_01_x") => {
  const task = path.join(cwd, "aidd_docs/tasks/2026_12", name);
  fs.mkdirSync(task, { recursive: true });
  fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify(record));
};
const trace = (calls = [], lastMessage = "") => ({ calls, lastMessage, raw: "" });
const bash = (command, output = "") => ({ tool: "Bash", input: { command }, output });
const failing = [{ name: "held/routed", scored: true, passed: false }, { name: "ok", scored: true, passed: true }, { name: "llm", scored: false, passed: false }];

describe("digest of the run record", () => {
  test("holds where the run stands, and nothing else the record carries", () => {
    const cwd = tmp();
    writeFlow(cwd, { flow: "01-sdlc", mode: "interactive", at: "plan", waiting: "plan approval", answer: "approved", route: [{ phase: "frame", outcome: "approved" }], note: "ghp_abcdefghijklmnopqrstuvwxyz0123456789" });
    const { flow } = digest(trace(), cwd, []);
    assert.deepEqual(flow, { at: "plan", waiting: "plan approval", answer: "approved", ended: undefined, route: [{ phase: "frame", outcome: "approved" }] });
  });

  test("is null when the run left no record", () => {
    assert.equal(digest(trace(), tmp(), []).flow, null);
  });

  test("is the most recently written record when the run left several", () => {
    const cwd = tmp();
    writeFlow(cwd, { at: "old", route: [] }, "a");
    fs.utimesSync(path.join(cwd, "aidd_docs/tasks/2026_12/a/flow.json"), 1, 1);
    writeFlow(cwd, { at: "new", route: [] }, "b");
    assert.equal(digest(trace(), cwd, []).flow.at, "new");
  });
});

describe("digest of the runtime calls", () => {
  test("lists each flow-state command by its arguments with its output", () => {
    const calls = [bash("ls"), bash("node /x/scripts/flow-state.cjs route approved\n", "routed to plan\nbrief"), bash("cd y && node flow-state.cjs wait contract approval", "held")];
    const { runtime } = digest(trace(calls), tmp(), []);
    assert.deepEqual(runtime, [
      { args: "route approved", output: "routed to plan\nbrief" },
      { args: "wait contract approval", output: "held" },
    ]);
  });

  test("caps each output, and keeps the last entries of a long list", () => {
    const calls = Array.from({ length: 70 }, (_, i) => bash(`node flow-state.cjs route o${i}`, "x".repeat(2000)));
    const { runtime } = digest(trace(calls), tmp(), []);
    assert.equal(runtime.length, 60);
    assert.equal(runtime[0].args, "route o10");
    assert.equal(runtime.at(-1).args, "route o69");
    assert.equal(runtime[0].output.length, 600);
  });
});

describe("digest of the agents, the last message and the failures", () => {
  test("lists each launch with its type and description", () => {
    const calls = [{ tool: "Agent", input: { subagent_type: "executor", description: "deliver", prompt: "SECRET PROMPT" }, output: "" }, bash("ls")];
    assert.deepEqual(digest(trace(calls), tmp(), []).agents, [{ type: "executor", description: "deliver" }]);
  });

  test("caps the last message", () => {
    assert.equal(digest(trace([], "m".repeat(5000)), tmp(), []).last.length, 1500);
  });

  test("names the scored graders that failed", () => {
    assert.deepEqual(digest(trace(), tmp(), failing).failed, ["held/routed"]);
  });
});

describe("digest redaction", () => {
  const secrets = ["sk-ant-api03-abcdefghijklmnopqrstuvwx", "ghp_abcdefghijklmnopqrstuvwxyz0123456789", "github_pat_11ABCDEFG0abcdefghijklmnop", "xoxb-1234567890-abcdefgh", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcDEF123_-xyz", "aGVsbG8gd29ybGQgdGhpcyBpcyBhIGxvbmcgYmFzZTY0IHN0cmluZyAxMjM0NTY3OA=="];

  test("removes tokens from the output, the command, the last message and the agent description", () => {
    for (const secret of secrets) {
      const calls = [bash(`node flow-state.cjs route ${secret}`, `auth ${secret} end`), { tool: "Agent", input: { subagent_type: "t", description: secret }, output: "" }];
      const out = JSON.stringify(digest(trace(calls, `said ${secret}`), tmp(), []));
      assert.equal(out.includes(secret), false, secret);
      assert.match(out, /\[redacted\]/);
    }
  });

  test("keeps a long path and a long slug readable", () => {
    const slug = "/Users/a/orca/workspaces/framework/backlog-flow/aidd_docs/tasks/2026_12/2026_12_01_add-a-rather-long-feature-slug-here";
    assert.match(digest(trace([bash("node flow-state.cjs show", slug)]), tmp(), []).runtime[0].output, /add-a-rather-long-feature-slug-here/);
  });

  test("a credential file read by the model reaches the digest only redacted, and the home is never read", () => {
    const home = tmp();
    fs.writeFileSync(path.join(home, "auth.json"), JSON.stringify({ access_token: secrets[1] }));
    const raw = fs.readFileSync(path.join(home, "auth.json"), "utf8");
    const out = JSON.stringify(digest(trace([bash(`node flow-state.cjs show ${home}/auth.json`, raw)]), tmp(), []));
    assert.equal(out.includes(secrets[1]), false);
  });
});

describe("digest from each host's parsed trace", () => {
  test("Claude Code transcript", () => {
    const list = [
      { type: "assistant", message: { content: [{ type: "tool_use", id: "a", name: "Bash", input: { command: "node flow-state.cjs start interactive" } }] } },
      { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "a", content: [{ type: "text", text: "started" }] }] } },
      { type: "assistant", message: { content: [{ type: "tool_use", id: "b", name: "Agent", input: { subagent_type: "executor", description: "deliver" } }] } },
      { type: "assistant", message: { content: [{ type: "text", text: "Approve?" }] } },
    ];
    const d = digest(normalizeTranscript(list), tmp(), []);
    assert.deepEqual([d.runtime, d.agents, d.last], [[{ args: "start interactive", output: "started" }], [{ type: "executor", description: "deliver" }], "Approve?"]);
  });

  test("OpenCode stream", () => {
    const raw = [
      { type: "tool_use", part: { tool: "bash", state: { input: { command: "node flow-state.cjs route ok" }, output: "routed" } } },
      { type: "tool_use", part: { tool: "task", state: { input: { subagent_type: "reviewer", description: "review", prompt: "p" } } } },
      { type: "text", part: { text: "done" } },
    ].map((e) => JSON.stringify(e)).join("\n");
    const d = digest(normalizeOpencode(raw), tmp(), []);
    assert.deepEqual([d.runtime, d.agents, d.last], [[{ args: "route ok", output: "routed" }], [{ type: "reviewer", description: "review" }], "done"]);
  });

  test("Codex session", () => {
    const rollout = [
      { type: "response_item", payload: { type: "function_call", name: "spawn_agent", arguments: JSON.stringify({ agent_type: "validator", task_name: "assert" }) } },
    ].map((e) => JSON.stringify(e)).join("\n");
    const d = digest(normalizeCodex("", rollout), tmp(), []);
    assert.deepEqual(d.agents, [{ type: "validator", description: "assert" }]);
    assert.equal(rolloutCalls(rollout).length, 1);
  });
});

describe("digest line of a failed run", () => {
  test("tells the route and where the run stopped", () => {
    const flow = { at: "plan", waiting: "plan approval", route: [{ phase: "frame", outcome: "approved" }, { phase: "plan", outcome: "refused" }] };
    assert.equal(digestLine({ flow }), "route frame:approved > plan:refused | at plan (waiting plan approval)");
    assert.equal(digestLine({ flow: { at: "open", ended: true, route: [] } }), "route - | at open (ended)");
    assert.equal(digestLine({ flow: null }), "no run record");
  });
});

describe("digest of a run that fails before cleanup", () => {
  test("is in the result although the run directory is deleted", async () => {
    const dir = tmp();
    const scaffold = path.join(dir, "scaffold.sh");
    fs.writeFileSync(scaffold, `mkdir -p aidd_docs/tasks/t && echo '{"at":"frame","route":[]}' > aidd_docs/tasks/t/flow.json\nexit 1\n`);
    const r = await runOnce({ scaffold, plugins: [], timeoutSeconds: 1, graders: [] }, { host: "opencode", model: "m" });
    assert.equal(r.digest.flow.at, "frame");
    assert.deepEqual(r.digest.failed, []);
  });
});

describe("digest of the tokens", () => {
  const raw = (...events) => ({ calls: [], lastMessage: "", raw: events.map((e) => JSON.stringify(e)).join("\n") });

  test("sums a Claude Code session, counting each message once and cache reads as input", () => {
    const usage = { input_tokens: 10, cache_read_input_tokens: 100, cache_creation_input_tokens: 5, output_tokens: 7 };
    const message = { id: "m1", usage };

    const { tokens } = digest(raw({ type: "assistant", message }, { type: "assistant", message }, { type: "assistant", message: { id: "m2", usage } }), tmp(), []);

    assert.deepEqual(tokens, { input: 230, output: 14 });
  });

  test("takes a Claude Code result's totals over its messages, its subagents included", () => {
    const message = { id: "m1", usage: { input_tokens: 10, output_tokens: 1 } };
    const modelUsage = { a: { inputTokens: 1, cacheReadInputTokens: 100, cacheCreationInputTokens: 10, outputTokens: 50 }, b: { inputTokens: 2, cacheReadInputTokens: 0, cacheCreationInputTokens: 0, outputTokens: 5 } };

    const { tokens } = digest(raw({ type: "assistant", message }, { type: "result", modelUsage }), tmp(), []);

    assert.deepEqual(tokens, { input: 113, output: 55 });
  });

  test("sums each Codex turn", () => {
    const usage = { input_tokens: 16709, cached_input_tokens: 11392, output_tokens: 5 };

    const { tokens } = digest(raw({ type: "turn.completed", usage }, { type: "turn.completed", usage }), tmp(), []);

    assert.deepEqual(tokens, { input: 33418, output: 10 });
  });

  test("sums each OpenCode step, with its cache reads and writes as input", () => {
    const part = { type: "step-finish", tokens: { input: 179, output: 77, reasoning: 3, cache: { write: 1, read: 7808 } } };

    const { tokens } = digest(raw({ type: "step_finish", part }), tmp(), []);

    assert.deepEqual(tokens, { input: 7988, output: 80 });
  });

  test("is null when the trace reports no usage", () => {
    assert.equal(digest(raw({ type: "text" }), tmp(), []).tokens, null);
  });
});
