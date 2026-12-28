const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { afterEach, describe, test } = require("node:test");
const { digestRuns } = require("../../eval/digest-runs.cjs");

const bases = [];
const base = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "digest-runs-"));
  bases.push(d);
  return d;
};
afterEach(() => {
  for (const d of bases.splice(0)) {
    spawnSync("chmod", ["-R", "u+rwx", d]);
    fs.rmSync(d, { recursive: true, force: true });
  }
});
const event = (type, content) => JSON.stringify({ type, message: { content } });
const trace = [
  event("assistant", [{ type: "tool_use", id: "a", name: "Bash", input: { command: "node flow-state.cjs route frame approved" } }]),
  event("user", [{ type: "tool_result", tool_use_id: "a", content: "frame => plan" }]),
  event("assistant", [{ type: "tool_use", id: "b", name: "Agent", input: { subagent_type: "executor", description: "deliver" } }]),
  event("assistant", [{ type: "text", text: "stuck at plan" }]),
].join("\n");

/** A kept temp as `claude plugin eval --keep-temp` leaves it: the trace in out/, the project in a sealed folder. */
function keptTemp(parent, { flow, traceText = trace } = {}) {
  const root = fs.mkdtempSync(path.join(parent, "e-"));
  fs.mkdirSync(path.join(root, "out"));
  if (traceText !== null) fs.writeFileSync(path.join(root, "out", "trace.jsonl"), traceText);
  const task = path.join(root, "sealed", "home", "cwd", "aidd_docs", "tasks", "t");
  fs.mkdirSync(task, { recursive: true });
  fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify(flow ?? { at: "plan", waiting: "plan approval", route: [{ phase: "frame", outcome: "approved" }] }));
  fs.chmodSync(path.join(root, "sealed"), 0o000);
  fs.chmodSync(root, 0o500);
  return root;
}

const run = (root, passed, name = "g") => ({
  passed,
  tracePath: path.join(root, "out", "trace.jsonl"),
  graders: [{ name, scored: true, passed }],
});
const aggregate = (parent, runs) => {
  const file = path.join(parent, "aggregate-result.json");
  fs.writeFileSync(file, JSON.stringify({ cases: [{ name: "refactor/auto", arms: { with: runs } }] }));
  return file;
};
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8")).cases[0].arms.with;

describe("digest of a kept run", () => {
  test("is written on each run of the result, from its trace and its project", () => {
    const parent = base();
    const file = aggregate(parent, [run(keptTemp(parent), false, "routed")]);
    digestRuns(file, () => {});
    const { digest } = read(file)[0];
    assert.equal(digest.flow.waiting, "plan approval");
    assert.deepEqual(digest.runtime, [{ args: "route frame approved", output: "frame => plan" }]);
    assert.deepEqual(digest.agents, [{ type: "executor", description: "deliver" }]);
    assert.equal(digest.last, "stuck at plan");
    assert.deepEqual(digest.failed, ["routed"]);
  });

  test("is printed for a failed run only", () => {
    const parent = base();
    const file = aggregate(parent, [run(keptTemp(parent), true), run(keptTemp(parent), false)]);
    const out = [];
    digestRuns(file, (l) => out.push(l));
    assert.equal(out.length, 1);
    assert.match(out[0], /refactor\/auto.*route frame:approved \| at plan/u);
  });
});

describe("kept temp folders", () => {
  test("are deleted once digested, sealed folder and credentials included", () => {
    const parent = base();
    const roots = [keptTemp(parent), keptTemp(parent)];
    digestRuns(aggregate(parent, roots.map((r) => run(r, false))), () => {});
    for (const r of roots) assert.equal(fs.existsSync(r), false);
  });

  test("are deleted when the digest cannot be built", () => {
    const parent = base();
    const root = keptTemp(parent, { traceText: null });
    const file = aggregate(parent, [run(root, false)]);
    digestRuns(file, () => {});
    assert.equal(fs.existsSync(root), false);
    assert.match(read(file)[0].digest.error, /trace\.jsonl/u);
  });

  test("a failing run does not keep the next ones", () => {
    const parent = base();
    const bad = keptTemp(parent, { traceText: null });
    const good = keptTemp(parent);
    digestRuns(aggregate(parent, [run(bad, false), run(good, false)]), () => {});
    assert.equal(fs.existsSync(good), false);
  });

  test("leave what is not a kept temp alone", () => {
    const parent = base();
    const bystander = path.join(parent, "bystander");
    fs.mkdirSync(path.join(bystander, "out"), { recursive: true });
    fs.writeFileSync(path.join(bystander, "out", "trace.jsonl"), trace);
    const sibling = keptTemp(parent);
    const foreign = { passed: false, tracePath: path.join(bystander, "out", "trace.jsonl"), graders: [] };
    const elsewhere = { passed: false, tracePath: path.join(bystander, "trace.jsonl"), graders: [] };
    digestRuns(aggregate(parent, [foreign, elsewhere]), () => {});
    assert.equal(fs.existsSync(path.join(bystander, "out", "trace.jsonl")), true);
    assert.equal(fs.existsSync(sibling), true);
  });
});
