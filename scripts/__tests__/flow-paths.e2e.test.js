// Walks every route of each shipped flow with its own runtime, so a route its graph draws but no run can take is caught.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const REPO = path.resolve(__dirname, "../..");
const FLOWS = path.join(REPO, "plugins/aidd-orchestrator/skills");
const SHIPPED = ["01-sdlc", "03-fix-bug", "04-small-change"];
const SKILL_CALL = /\/([a-z0-9-]+):([0-9]{2}-[a-z0-9-]+)/u;
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && !["CLAUDE_PROJECT_DIR", "CLAUDE_CODE_SESSION_ID", "CODEX_THREAD_ID"].includes(key)));

const made = [];
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

function tempDir() {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "flow-paths-")));
  made.push(dir);
  return dir;
}

/**
 * The folder marker a called skill's contract needs before it claims a report: its report exists only where the marker does.
 * @param {string} call
 */
function markerOf(call) {
  const [, plugin, skill] = SKILL_CALL.exec(call) ?? [];
  const file = plugin && path.join(REPO, "plugins", plugin, "skills", skill, "scripts/contract.json");
  if (!file || !fs.existsSync(file)) return undefined;
  const contract = JSON.parse(fs.readFileSync(file, "utf8"));
  return contract.unit === "folder" ? contract.marker : undefined;
}

/**
 * Each set of reports a phase leaves on its way to `outcome`, walking every node path from its entry once per node.
 * @param {object} graph the phase graph @param {string} outcome @param {Set<string>} held the reports already in the task folder
 * @param {(call: string) => string | undefined} reportOf @returns {Set<string>[]}
 */
function phaseWalks(graph, outcome, held, reportOf) {
  const forward = new Map();
  for (const { from, to } of graph.edges) forward.set(from, [...(forward.get(from) ?? []), to]);
  const walks = [];
  const visit = (id, seen, reports) => {
    if (id === outcome) return walks.push(reports);
    const node = graph.nodes.get(id);
    const report = node?.kind === "call" && node.value ? reportOf(node.value) : undefined;
    const marker = node?.kind === "call" && node.value ? markerOf(node.value) : undefined;
    const produced = report && (!marker || marker === report || reports.has(marker)) ? new Set([...reports, report]) : reports;
    for (const next of forward.get(id) ?? []) if (!seen.has(next)) visit(next, new Set([...seen, next]), produced);
  };
  visit("entry", new Set(["entry"]), held);
  return walks;
}

/** Routes `outcome` from `phase` with the flow's runtime, in a task folder holding only `reports`. */
function routeWith(flow, phase, outcome, reports) {
  const task = tempDir();
  for (const report of reports) fs.writeFileSync(path.join(task, report), "# report\n");
  const runtime = path.join(flow, "scripts/flow-state.cjs");
  const started = spawnSync(process.execPath, [runtime, task, "start", "auto"], { encoding: "utf8", env: ENV, cwd: task });
  assert.equal(started.status, 0, started.stderr);
  const state = path.join(task, "flow.json");
  fs.writeFileSync(state, JSON.stringify({ ...JSON.parse(fs.readFileSync(state, "utf8")), at: phase }));
  return spawnSync(process.execPath, [runtime, task, "route", outcome], { encoding: "utf8", env: ENV, cwd: task });
}

/** Every route refused on a path through `flow`, and the ends no accepted path reaches. */
function walk(flow) {
  const graphs = require(path.join(flow, "scripts/custom/flow-graph.cjs"));
  const root = graphs.readRoot(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"));
  const refused = [];
  const reached = new Set();
  const tried = new Set();
  const visit = (phase, seen, reports) => {
    const text = fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8");
    const graph = graphs.readGraph(text, graphs.PHASE_KINDS);
    for (const [outcome, next] of root.routes.get(phase)) {
      const key = `${phase}\0${outcome}\0${[...reports].sort().join(",")}`;
      if (tried.has(key)) continue;
      tried.add(key);
      // Some step path to the outcome must pass: a phase entered with these reports may branch on what it carries.
      const walks = [...new Map(phaseWalks(graph, outcome, reports, graphs.reportOf).map((set) => [[...set].sort().join(","), set])).values()];
      const results = walks.map((produced) => ({ produced, result: routeWith(flow, phase, outcome, produced) }));
      const accepted = results.filter(({ result }) => result.status === 0);
      if (!accepted.length) {
        const { result } = results[0] ?? { result: { stdout: "no step path reaches it", stderr: "" } };
        refused.push(`${[...seen, phase].join(" > ")} -${outcome}-> with ${[...reports].sort().join(", ") || "no report"}: ${result.stdout}${result.stderr}`.trim());
        continue;
      }
      if (root.ends.has(next)) reached.add(next);
      else if (!seen.includes(next) && next !== phase) for (const { produced } of accepted) visit(next, [...seen, phase], produced);
    }
  };
  visit(root.first, [], new Set());
  return { refused, unreached: [...root.ends].filter((end) => !reached.has(end)) };
}

for (const name of SHIPPED) {
  test(`${name}: every route a path draws is accepted, and every end is reached`, () => {
    const { refused, unreached } = walk(path.join(FLOWS, name));
    assert.deepEqual(refused, []);
    assert.deepEqual(unreached, []);
  });
}
