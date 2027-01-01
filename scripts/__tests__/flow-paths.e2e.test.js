// Drives each shipped flow with its own runtime along the routes its graph draws, so a route no run can take is caught.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { describe } = test;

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

/** A run of `flow` at `phase` after `route`, with `reports` in its task folder, then the runtime's verdict on `outcome`. */
function routeFrom(flow, phase, route, reports, outcome) {
  const task = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "flow-paths-")));
  made.push(task);
  for (const report of reports) fs.writeFileSync(path.join(task, report), "# report\n");
  fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: path.basename(flow), mode: "auto", at: phase, route }));
  return spawnSync(process.execPath, [path.join(flow, "scripts/flow-state.cjs"), task, "route", outcome], { encoding: "utf8", env: ENV, cwd: task });
}

/** A node label that pushes the branch. */
const PUSH = /\bpush\b/iu;

/** A node label that commits. */
const COMMIT = /\/aidd-vcs:01-commit/u;

/** Whether `target` can be reached from `from` along the edges of a phase graph. */
function reachesAgain(graph, from, target) {
  const seen = new Set([from]);
  for (const id of seen) for (const edge of graph.edges) if (edge.from === id) seen.add(edge.to);
  return seen.has(target);
}

/** Each route from the first phase to the success end that enters no phase more than twice and stops nowhere, as the phases it enters in order. */
function successPaths(graphs, root) {
  const found = [];
  const visit = (phase, seen) => {
    for (const [, next] of root.routes.get(phase)) {
      if (next === graphs.SUCCESS_END) found.push(seen);
      else if (root.phases.has(next) && seen.filter((entered) => entered === next).length < 2) visit(next, [...seen, next]);
    }
  };
  visit(root.first, [root.first]);
  return found;
}

/** The phases from `from` to the success end by the fewest routes, taking none that leads into `avoid` or to a stop. */
function onward(graphs, root, from, avoid) {
  const reached = new Map([[from, []]]);
  const queue = [from];
  for (const phase of queue) {
    for (const [outcome, next] of root.routes.get(phase) ?? []) {
      if (next === avoid || reached.has(next) || (!root.phases.has(next) && next !== graphs.SUCCESS_END)) continue;
      reached.set(next, [...reached.get(phase), { phase, outcome }]);
      queue.push(next);
    }
  }
  return reached.get(graphs.SUCCESS_END);
}

/** The routes from phase `from` to phase `to` by the fewest phases, taking no findings, repeated or stop route. */
function between(root, from, to) {
  const reached = new Map([[from, []]]);
  const queue = [from];
  for (const phase of queue) {
    for (const [outcome, next] of root.routes.get(phase) ?? []) {
      if (["findings", "repeated"].includes(outcome) || reached.has(next) || !root.phases.has(next)) continue;
      reached.set(next, [...reached.get(phase), { phase, outcome }]);
      queue.push(next);
    }
  }
  return reached.get(to);
}

/** Runs `flow` for real along `steps` ({ phase, outcome }), each time with the reports its visited phases declare in the task folder. */
function drive(flow, declared, steps) {
  const task = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "flow-paths-")));
  made.push(task);
  const run = (...args) => spawnSync(process.execPath, [path.join(flow, "scripts/flow-state.cjs"), task, ...args], { encoding: "utf8", env: ENV, cwd: task });
  assert.equal(run("start", "--auto").status, 0);
  const visited = new Set();
  for (const { phase, outcome } of steps) {
    visited.add(phase);
    for (const report of [...visited].flatMap(declared)) fs.writeFileSync(path.join(task, report), "the ticket\n");
    const result = run("route", outcome);
    assert.equal(result.status, 0, `${phase} -${outcome}->: ${result.stderr}`);
  }
  return JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8"));
}

for (const name of SHIPPED) {
  const flow = path.join(FLOWS, name);
  const graphs = graphsOf(flow);
  const root = graphs.readRoot(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"));
  const text = (phase) => fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8");
  const declared = (phase) => graphs.declaredReports(text(phase));
  const taken = shortestRoutes(root);

  test(`${name}: the runtime takes every route a phase draws once its visited phases wrote their reports`, () => {
    const refused = [];
    for (const [phase, route] of taken) {
      const reports = new Set([...route.map((step) => step.phase), phase].flatMap(declared));
      for (const [outcome] of root.routes.get(phase)) {
        // A finding repeats only after its repair: the repair's route back is proven by its own test.
        if (outcome === "repeated") continue;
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
  test(`${name}: every stage that sends findings to a repair draws a cleared outcome and a repeated outcome onward, never to a repair or a stop`, () => {
    const wrong = [];
    for (const phase of root.phases) {
      const drawn = root.routes.get(phase);
      const repair = drawn.get("findings");
      if (!repair) continue;
      if (!drawn.has("cleared")) wrong.push(`${phase} draws no cleared outcome`);
      const next = drawn.get("repeated");
      if (next === undefined) wrong.push(`${phase} draws no repeated outcome`);
      else if (next === repair || !root.phases.has(next)) wrong.push(`${phase} -repeated-> ${next}`);
    }
    assert.deepEqual(wrong, []);
  });

  test(`${name}: a finding that returns after its one repair reaches the pull request as a note, and never stops the run`, () => {
    const checked = [];
    for (const [stage, drawn] of root.routes) {
      const repair = drawn.get("findings");
      if (!root.phases.has(stage) || !repair || !drawn.has("repeated")) continue;
      const steps = [...taken.get(stage), { phase: stage, outcome: "findings" }, ...between(root, repair, stage), { phase: stage, outcome: "repeated" }, ...onward(graphs, root, drawn.get("repeated"), repair)];
      const run = drive(flow, declared, steps);
      assert.equal(run.at, graphs.SUCCESS_END);
      assert.ok(run.route.some((step) => step.phase === stage && step.outcome === "repeated"), `${stage} repeated recorded in flow.json`);
      checked.push(stage);
    }
    assert.ok(checked.length > 0, "a flow that repairs has a stage to check");
  });

  test(`${name}: every phase drawing repeated is reached again from where its findings go, without a stop`, () => {
    const wrong = [];
    for (const [phase, drawn] of root.routes) {
      if (!drawn.has("repeated")) continue;
      const repair = drawn.get("findings");
      if (!root.phases.has(repair) || !between(root, repair, phase)) wrong.push(phase);
    }
    assert.deepEqual(wrong, []);
  });

  test(`${name}: publishing takes each repeated outcome of the run as a note before the pull request opens`, () => {
    const publish = [...root.phases].find((phase) => [...root.routes.get(phase).values()].includes(graphs.SUCCESS_END));
    const graph = graphs.readGraph(text(publish), graphs.PHASE_KINDS);
    const noting = graph.nodes.has("notes") ? ["notes"] : [];
    const opening = [...graph.nodes].filter(([, node]) => node.kind === "call" && /pull-request/u.test(node.value)).map(([id]) => id);
    assert.ok(noting.length > 0 && opening.length > 0, "publish notes the repeats and opens the pull request");
    for (const id of opening) assert.ok(noting.every((note) => pathsTo(graph, id).every((nodes) => nodes.includes(note))), `${id} is reached without the notes`);
  });

  test(`${name}: code is pushed once, in Publish before its pull request, and a push hook's refusal goes back to Deliver`, () => {
    const graphOf = (phase) => graphs.readGraph(text(phase), graphs.PHASE_KINDS);
    const pushing = (phase) => [...graphOf(phase).nodes].filter(([, node]) => node.kind === "step" && PUSH.test(node.value)).map(([id]) => id);
    const deliver = [...root.phases].find((phase) => root.routes.get(phase).has("delivered"));
    const publish = [...root.phases].find((phase) => [...root.routes.get(phase).values()].includes(graphs.SUCCESS_END));
    for (const phase of root.phases) if (phase !== publish) assert.deepEqual(pushing(phase), [], `${phase} pushes before Publish`);
    const graph = graphOf(publish);
    const [push, ...more] = pushing(publish);
    assert.ok(push && !more.length, "Publish pushes once");
    const opening = [...graph.nodes].filter(([, node]) => node.kind === "call" && /pull-request/u.test(node.value)).map(([id]) => id);
    assert.ok(opening.every((id) => pathsTo(graph, id).every((nodes) => nodes.includes(push))), "the pull request opens after the push");
    const out = (outcome) => graph.edges.find((edge) => edge.from === push && edge.outcome === outcome);
    assert.equal(root.routes.get(publish).get(out("hook")?.to), deliver, "a push hook's refusal goes back to Deliver");
    assert.ok(out("refused") && graphs.stopsAt(root, root.routes.get(publish).get(out("refused").to)), "any other refusal ends the run");
  });

  test(`${name}: a repeated finding never stops the run from any phase`, () => {
    const wrong = [];
    for (const phase of root.phases) {
      const graph = graphs.readGraph(text(phase), graphs.PHASE_KINDS);
      for (const edge of graph.edges) if (edge.outcome === "repeated" && graph.nodes.get(edge.to).value === undefined && root.routes.get(phase).get(edge.to) !== undefined && graphs.stopsAt(root, root.routes.get(phase).get(edge.to))) wrong.push(`${phase}: ${edge.from} -repeated-> ${edge.to}`);
    }
    assert.deepEqual(wrong, []);
  });

  test(`${name}: a group's build loops back to the build`, () => {
    for (const phase of root.phases) {
      const graph = graphs.readGraph(text(phase), graphs.PHASE_KINDS);
      for (const edge of graph.edges.filter((edge) => edge.outcome === "next-group")) assert.ok(reachesAgain(graph, edge.to, edge.from), `${phase}: next-group leads back to ${edge.from}`);
    }
  });

  test(`${name}: a branch is started before the first commit, on every route`, () => {
    const graphOf = (phase) => graphs.readGraph(text(phase), graphs.PHASE_KINDS);
    const labelled = (graph, pattern) => [...graph.nodes].filter(([, node]) => node.value && pattern.test(node.value)).map(([id]) => id);
    const ends = (graph) => [...graph.nodes.keys()].filter((id) => id !== "stopped" && !graph.edges.some((edge) => edge.from === id));
    const wrong = [];
    for (const phases of successPaths(graphs, root)) {
      let branched = false;
      for (const phase of phases) {
        const graph = graphOf(phase);
        const branching = graph.nodes.has("branch") ? ["branch"] : [];
        const through = (id) => pathsTo(graph, id).every((nodes) => nodes.some((node) => branching.includes(node)));
        for (const id of labelled(graph, COMMIT)) if (!branched && !through(id)) wrong.push(`${phases.join(">")}: ${phase} commits at ${id} before a branch is started`);
        branched ||= ends(graph).every(through);
      }
    }
    assert.deepEqual([...new Set(wrong)], []);
  });

  test(`${name}: leaving frame is refused unless source.md holds the ticket verbatim`, () => {
    const ticket = "TKT-1: the login button\nfails on retry.\n";
    const attempt = (source) => {
      const task = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "flow-paths-")));
      made.push(task);
      for (const report of declared(root.first)) fs.writeFileSync(path.join(task, report), ticket);
      fs.writeFileSync(path.join(task, "source.md"), source);
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: path.basename(flow), mode: "auto", at: root.first, route: [] }));
      return spawnSync(process.execPath, [path.join(flow, "scripts/flow-state.cjs"), task, "route", "ready"], { encoding: "utf8", env: ENV, cwd: task });
    };
    assert.equal(attempt(`# Source\n\n${ticket}\nDone when it works.\n`).status, 0);
    const refused = attempt("# Source\n\nTKT-1: login fails on retry.\n");
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /source\.md/u);
  });
}

// The flows that deliver code: each fix goes back to deliver, then assert, before review reads again.
const FIXING = ["01-sdlc", "03-fix-bug", "04-small-change", "05-pull-request-feedback", "06-refactor"];

// The flow whose change is large enough for a second reviewer to challenge it.
const CHALLENGED = ["01-sdlc"];

for (const name of FIXING) {
  describe(`${name} fix rounds`, () => {
    const flow = path.join(FLOWS, name);
    const graphs = graphsOf(flow);
    const root = graphs.readRoot(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"));
    const declared = (phase) => graphs.declaredReports(fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8"));
    const BUILT = [...shortestRoutes(root).get("deliver"), { phase: "deliver", outcome: "delivered" }];
    const FIXED = [...BUILT, { phase: "assert", outcome: "cleared" }, { phase: "review", outcome: "findings" }, { phase: "deliver", outcome: "delivered" }, { phase: "assert", outcome: "cleared" }];
    const runIn = (task) => (...args) => spawnSync(process.execPath, [path.join(flow, "scripts/flow-state.cjs"), task, ...args], { encoding: "utf8", env: ENV, cwd: task });
    /** A task folder holding every report the flow declares. */
    const reported = () => {
      const task = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "flow-paths-")));
      made.push(task);
      for (const report of [...root.phases].flatMap(declared)) fs.writeFileSync(path.join(task, report), "the ticket\n");
      return task;
    };

    test("every finding goes back to deliver", () => {
      const elsewhere = [...root.routes].filter(([, drawn]) => drawn.has("findings") && drawn.get("findings") !== "deliver").map(([phase]) => phase);

      assert.deepEqual(elsewhere, []);
    });

    const reviewers = () => {
      const graph = graphs.readGraph(fs.readFileSync(path.join(flow, root.files.get("review")), "utf8"), graphs.PHASE_KINDS);
      return { graph, calls: [...graph.nodes].filter(([, node]) => node.kind === "call").map(([id]) => id) };
    };

    if (CHALLENGED.includes(name))
      test("review starts its two reviewer calls at once and joins them before merging their findings", () => {
        const { graph, calls } = reviewers();

        const started = graph.edges.filter((edge) => edge.from === "entry" && edge.fan);
        const joined = calls.map((id) => graph.edges.find((edge) => edge.from === id && !edge.outcome)?.to);

        assert.equal(calls.length, 2);
        assert.deepEqual(started.map((edge) => edge.to), calls);
        assert.deepEqual(new Set(joined), new Set(["merge"]));
      });
    else
      test("review calls one reviewer, who can also stop the run on a wrong starting point", () => {
        const { graph, calls } = reviewers();

        const stops = graph.edges.filter((edge) => edge.from === calls[0] && edge.to === "stopped").map((edge) => edge.outcome);

        assert.equal(calls.length, 1);
        assert.ok(stops.some((outcome) => outcome.endsWith("-wrong")), `stops: ${stops}`);
      });

    test("a finding of review is answered by deliver, then proven by assert, before review reads again", () => {
      const run = drive(flow, declared, FIXED);

      assert.equal(run.at, "review");
      assert.deepEqual(run.route.slice(-3).map((step) => step.phase), ["review", "deliver", "assert"]);
    });

    test("interactive, a finding back after its fix publishes only once the user approved the outcome", () => {
      const task = reported();
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: name, mode: "interactive", at: "review", route: FIXED }));
      const run = runIn(task);

      const unanswered = run("route", "repeated");

      assert.equal(unanswered.status, 1);
      assert.match(unanswered.stderr, /repeated needs the user's answer at "Wait for outcome approval"/u);
      assert.equal(run("wait").status, 0);
      assert.equal(run("answer", "approved").status, 0);
      assert.equal(run("route", "repeated").status, 0);
    });

    test("deliver builds once and answers two rounds of findings; a third round is refused and the run stops", () => {
      const round = [{ phase: "assert", outcome: "findings" }, { phase: "deliver", outcome: "delivered" }];
      const run = runIn(reported());
      run("start", "--auto");
      for (const { phase, outcome } of [...BUILT, ...round, ...round]) assert.equal(run("route", outcome).status, 0, `${phase} -${outcome}->`);

      const capped = run("route", "findings");

      assert.equal(capped.status, 1);
      assert.match(capped.stderr, /deliver was entered 3 times: stop the run with route stopped/u);
      assert.equal(run("route", "stopped").status, 0);
    });
  });
}

// The flows that plan a fix only when it is large.
for (const [name, first, large] of [["03-fix-bug", "frame", "ready"], ["05-pull-request-feedback", "collect", "triaged"]]) {
  describe(`${name} size`, () => {
    const flow = path.join(FLOWS, name);
    const graphs = graphsOf(flow);
    const root = graphs.readRoot(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"));
    const declared = (phase) => graphs.declaredReports(fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8"));
    const REST = [["deliver", "delivered"], ["assert", "cleared"], ["review", "cleared"], ["publish", name === "03-fix-bug" ? "opened" : "published"]].map(([phase, outcome]) => ({ phase, outcome }));

    test("a small fix is delivered and published without a plan", () => {
      const run = drive(flow, declared, [{ phase: first, outcome: "small" }, ...REST]);

      assert.equal(run.at, graphs.SUCCESS_END);
      assert.ok(!run.route.some((step) => step.phase === "plan"));
    });

    test("a large fix is planned before it is delivered", () => {
      const run = drive(flow, declared, [{ phase: first, outcome: large }, { phase: "plan", outcome: "planned" }, ...REST]);

      assert.equal(run.at, graphs.SUCCESS_END);
    });

    test("interactive, a small fix still waits for the user before it is built", () => {
      const { before } = graphs.waitsOf(fs.readFileSync(path.join(flow, root.files.get(first)), "utf8"), "small");

      assert.equal(before.length, 1);
    });
  });
}

describe("05-pull-request-feedback publish", () => {
  const flow = path.join(FLOWS, "05-pull-request-feedback");
  const graphs = graphsOf(flow);
  const root = graphs.readRoot(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"));
  const declared = (phase) => graphs.declaredReports(fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8"));
  const CHECKED = [{ phase: "collect", outcome: "triaged" }, { phase: "plan", outcome: "planned" }, { phase: "deliver", outcome: "delivered" }, { phase: "assert", outcome: "cleared" }, { phase: "review", outcome: "cleared" }];

  for (const outcome of ["hook", "ci-red"]) {
    test(`a ${outcome} at publish is answered by deliver, then proven by assert, before review reads again`, () => {
      const run = drive(flow, declared, [...CHECKED, { phase: "publish", outcome }, { phase: "deliver", outcome: "delivered" }, { phase: "assert", outcome: "cleared" }]);

      assert.equal(run.at, "review");
    });
  }

  test("a triage with only answers to give publishes without delivering", () => {
    const run = drive(flow, declared, [{ phase: "collect", outcome: "answers-only" }, { phase: "publish", outcome: "published" }]);

    assert.equal(run.at, graphs.SUCCESS_END);
  });
});

describe("02-backlog", () => {
  const flow = path.join(FLOWS, "02-backlog");
  const graphs = graphsOf(flow);
  const root = graphs.readRoot(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"));
  const graphOf = (phase) => graphs.readGraph(fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8"), graphs.PHASE_KINDS);

  test("interactive, triage hands its proposals to refine only once the user approved them", () => {
    const task = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "flow-paths-")));
    made.push(task);
    for (const report of ["snapshot.md", "proposals.md"]) fs.writeFileSync(path.join(task, report), "# report\n");
    fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "02-backlog", mode: "interactive", at: "triage", route: [{ phase: "collect", outcome: "collected" }] }));
    const run = (...args) => spawnSync(process.execPath, [path.join(flow, "scripts/flow-state.cjs"), task, ...args], { encoding: "utf8", env: ENV, cwd: task });

    const unanswered = run("route", "triaged");

    assert.equal(unanswered.status, 1);
    assert.match(unanswered.stderr, /triaged needs the user's answer at "Wait for triage approval"/u);
    assert.equal(run("wait").status, 0);
    assert.equal(run("answer", "approved").status, 0);
    assert.equal(run("route", "triaged").status, 0);
  });

  test("refine starts its three amigos at once and joins them before reconciling their reports", () => {
    const graph = graphOf("refine");
    const amigos = [...graph.nodes].filter(([, node]) => node.kind === "call" && /06-three-amigos as /u.test(node.value)).map(([id]) => id);

    const started = graph.edges.filter((edge) => edge.from === "pick" && edge.fan).map((edge) => edge.to);
    const joined = amigos.map((id) => graph.edges.find((edge) => edge.from === id && !edge.outcome)?.to);

    assert.equal(amigos.length, 3);
    assert.deepEqual(started, amigos);
    assert.deepEqual(new Set(joined), new Set(["reconcile"]));
  });
});

describe("07-refine", () => {
  const flow = path.join(FLOWS, "07-refine");
  const graphs = graphsOf(flow);
  const root = graphs.readRoot(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"));
  const graphOf = (phase) => graphs.readGraph(fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8"), graphs.PHASE_KINDS);
  /** A run at `at`, every report of the flow in its folder, and the runtime bound to it. */
  const runAt = (at, mode = "interactive") => {
    const task = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "flow-paths-")));
    made.push(task);
    for (const phase of root.phases) for (const report of graphs.declaredReports(fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8"))) fs.writeFileSync(path.join(task, report), "# report\n");
    fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "07-refine", mode, at, route: shortestRoutes(root).get(at) }));
    return (...args) => spawnSync(process.execPath, [path.join(flow, "scripts/flow-state.cjs"), task, ...args], { encoding: "utf8", env: ENV, cwd: task });
  };

  for (const [phase, outcome] of [["clarify", "clear"], ["decide", "kept"], ["decide", "dropped"], ["check", "approved"]])
    test(`${phase} leaves by ${outcome} only once the user answered`, () => {
      const run = runAt(phase);

      assert.match(run("route", outcome).stderr, /needs the user's answer/u);
      assert.equal(run("wait").status, 0);
      assert.equal(run("answer", outcome === "dropped" ? "refused" : "approved").status, 0);
      assert.equal(run("route", outcome).status, 0);
    });

  test("a refused decision goes back to clarify the need", () => {
    const run = runAt("decide");

    run("wait");
    run("answer", "refused");

    assert.match(run("route", "changed").stdout, /changed => clarify/u);
  });

  test("the answers accepted at the final approval are written without another check", () => {
    const { edges } = graphOf("check");
    const accepted = edges.find((edge) => edge.from === "approve" && edge.outcome === "approved").to;

    assert.equal(graphOf("check").nodes.get(accepted).kind, "step");
    assert.deepEqual(edges.filter((edge) => edge.from === accepted).map((edge) => edge.to), ["approved"]);
  });

  test("the three views run once: no later phase leads back to them", () => {
    const back = [...root.routes].filter(([phase, drawn]) => phase !== "decide" && [...drawn.values()].includes("assess")).map(([phase]) => phase);

    assert.deepEqual(back, []);
  });

  test("an --auto run ends on a proposal and never saves", () => {
    assert.match(runAt("check", "auto")("route", "proposed").stdout, /proposed => proposed/u);
    const autos = [...root.phases].flatMap((phase) => graphOf(phase).edges.filter((edge) => edge.outcome === "auto").map((edge) => edge.to));
    assert.ok(!autos.includes("approved"), `auto leads to: ${autos}`);
  });

  for (const [phase, count, join] of [["assess", 3, "reconcile"], ["check", 2, "merge"]])
    test(`${phase} starts its ${count} reviewers at once and joins them before ${join}`, () => {
      const graph = graphOf(phase);
      const reviewers = [...graph.nodes].filter(([id, node]) => id !== join && node.kind === "call" && node.value.startsWith("reviewer agent")).map(([id]) => id);

      assert.equal(reviewers.length, count);
      assert.deepEqual(graph.edges.filter((edge) => edge.from === "entry" && edge.fan).map((edge) => edge.to), reviewers);
      assert.deepEqual(new Set(reviewers.map((id) => graph.edges.find((edge) => edge.from === id && !edge.outcome)?.to)), new Set([join]));
    });
});

describe("08-design-system", () => {
  const flow = path.join(FLOWS, "08-design-system");
  const graphs = graphsOf(flow);
  const root = graphs.readRoot(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"));
  const phaseOf = (phase) => fs.readFileSync(path.join(flow, root.files.get(phase)), "utf8");
  const declared = (phase) => graphs.declaredReports(phaseOf(phase));

  test("nothing is designed before the user approves the work list", () => {
    const { before } = graphs.waitsOf(phaseOf("plan"), "approved");

    assert.deepEqual(before, ["Wait for work list approval"]);
  });

  test("nothing ends as published before the user's verdicts", () => {
    const { before } = graphs.waitsOf(phaseOf("review"), "published");

    assert.deepEqual(before, ["Wait for the verdicts"]);
  });

  test("a row reopened at review is designed, then judged again", () => {
    const run = drive(flow, declared, [{ phase: "plan", outcome: "approved" }, { phase: "design", outcome: "designed" }, { phase: "review", outcome: "left" }, { phase: "design", outcome: "designed" }, { phase: "review", outcome: "published" }]);

    assert.equal(run.at, graphs.SUCCESS_END);
  });

  test("no design ends the run without a review", () => {
    assert.deepEqual([...root.routes.get("design").keys()], ["designed", "stopped"]);
    assert.equal(root.routes.get("design").get("designed"), "review");
  });

  test("every row returns to the work list, so none is skipped", () => {
    const { edges, nodes } = graphs.readGraph(phaseOf("design"), graphs.PHASE_KINDS);
    const calls = [...nodes].filter(([, node]) => node.kind === "call").map(([id]) => id);

    assert.equal(calls.length, 5);
    for (const id of calls) assert.deepEqual(edges.filter((edge) => edge.from === id).map((edge) => edge.to), ["close"], id);
    assert.deepEqual(edges.filter((edge) => edge.from === "close").map((edge) => edge.to), ["next", "ask"]);
    assert.deepEqual(new Set(edges.filter((edge) => edge.from === "ask").map((edge) => edge.to)), new Set(["next"]));
  });
});
