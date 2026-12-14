// Drives each shipped flow with its own runtime along the routes its graph draws, so a route no run can take is caught.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const FLOWS = path.resolve(__dirname, "../../plugins/aidd-orchestrator/skills");
const SHIPPED = ["01-sdlc", "03-fix-bug", "04-small-change"];
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && !["CLAUDE_PROJECT_DIR", "CLAUDE_CODE_SESSION_ID", "CODEX_THREAD_ID"].includes(key)));

const made = [];
test.after(() => made.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

/** The graph readers of `flow`'s own copy of the runtime. */
const graphsOf = (flow) => require(path.join(flow, "scripts/custom/flow-graph.cjs"));

/** The phases a run passes, with the route taken to each: the shortest one from the entry. */
function shortestRoutes(root) {
  const reached = new Map([[root.first, []]]);
  const queue = [root.first];
  for (const phase of queue) {
    for (const [outcome, next] of root.routes.get(phase) ?? []) {
      if (reached.has(next) || !root.phases.has(next)) continue;
      reached.set(next, [...reached.get(phase), { phase, outcome }]);
      queue.push(next);
    }
  }
  return reached;
}

/** Each set of ids the simple paths from a phase graph's entry to `outcome` pass through. */
function pathsTo(graph, outcome) {
  const forward = new Map();
  for (const { from, to } of graph.edges) forward.set(from, [...(forward.get(from) ?? []), to]);
  const found = [];
  const visit = (id, seen) => {
    if (id === outcome) return found.push(seen);
    for (const next of forward.get(id) ?? []) if (!seen.includes(next)) visit(next, [...seen, next]);
  };
  visit("entry", ["entry"]);
  return found;
}

/** The ids of the nodes of a phase graph that declare a report. */
const declaringNodes = (graphs, graph) => [...graph.nodes].filter(([, node]) => node.value && graphs.reportOf(node.value)).map(([id]) => id);

/** A run of `flow` at `phase` after `route`, with `reports` in its task folder, then the runtime's verdict on `outcome`. */
function routeFrom(flow, phase, route, reports, outcome) {
  const task = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "flow-paths-")));
  made.push(task);
  for (const report of reports) fs.writeFileSync(path.join(task, report), "# report\n");
  fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: path.basename(flow), mode: "auto", at: phase, route, attempt: 1 }));
  return spawnSync(process.execPath, [path.join(flow, "scripts/flow-state.cjs"), task, "route", outcome], { encoding: "utf8", env: ENV, cwd: task });
}

for (const name of SHIPPED) {
  const flow = path.join(FLOWS, name);
  const graphs = graphsOf(flow);
  const root = graphs.readRoot(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"));
  const text = (phase) => fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8");
  const declared = (phase) => graphs.declaredReports(text(phase));
  const taken = shortestRoutes(root);

  test(`${name}: every path to a route that leaves a phase writes the reports the phase declares`, () => {
    const skipped = [];
    for (const phase of root.phases) {
      const graph = graphs.readGraph(text(phase), graphs.PHASE_KINDS);
      const declaring = declaringNodes(graphs, graph);
      for (const [outcome, next] of root.routes.get(phase)) {
        if (graphs.stopsAt(root, next)) continue;
        const paths = pathsTo(graph, outcome);
        if (!paths.length) skipped.push(`${phase} -${outcome}-> is reached by no path`);
        for (const nodes of paths) {
          const missed = declaring.filter((id) => !nodes.includes(id));
          if (missed.length) skipped.push(`${phase} -${outcome}-> by ${nodes.join(" > ")} skips ${missed.join(", ")}`);
        }
      }
    }
    assert.deepEqual(skipped, []);
  });

  test(`${name}: the runtime takes every route a phase draws once its visited phases wrote their reports`, () => {
    const refused = [];
    for (const [phase, route] of taken) {
      const reports = new Set([...route.map((step) => step.phase), phase].flatMap(declared));
      for (const [outcome] of root.routes.get(phase)) {
        const result = routeFrom(flow, phase, route, reports, outcome);
        if (result.status !== 0) refused.push(`${phase} -${outcome}->: ${result.stderr.trim()}`);
      }
    }
    assert.deepEqual(refused, []);
  });

  test(`${name}: publishing is refused for each report a visited phase declares that the task folder lacks`, () => {
    const last = [...root.phases].find((phase) => [...root.routes.get(phase).values()].includes(graphs.SUCCESS_END));
    const route = taken.get(last);
    const [outcome] = [...root.routes.get(last)].find(([, next]) => next === graphs.SUCCESS_END);
    const reports = new Set([...route.map((step) => step.phase), last].flatMap(declared));
    assert.ok(reports.size > 0, "a flow that publishes holds reports");
    assert.equal(routeFrom(flow, last, route, reports, outcome).status, 0);
    for (const missing of reports) {
      const refused = routeFrom(flow, last, route, [...reports].filter((report) => report !== missing), outcome);
      assert.equal(refused.status, 1, missing);
      assert.ok(refused.stderr.includes(missing), `${missing} named in ${refused.stderr}`);
    }
  });
}
