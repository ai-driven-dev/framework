const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { after, describe, it } = require("node:test");
const { lint, scratchRoot } = require("./helpers.js");

const flowGraph = require(path.join(__dirname, "../../../plugins/aidd-context/skills/15-flow-generate/scripts/custom/flow-graph.cjs"));

const PLUGINS = path.resolve(__dirname, "../../../plugins");
const GENERATE = path.join(PLUGINS, "aidd-context/skills/15-flow-generate");
const FLOWS = path.join(PLUGINS, "aidd-orchestrator/skills");
const SHIPPED = ["01-sdlc", "02-backlog", "03-fix-bug", "04-small-change", "05-pull-request-feedback", "06-refactor", "07-refine", "08-design-system"];
// The flows that end on a draft pull request; the pull request feedback flow pushes to an existing one, the backlog, refine and design system open none.
const DRAFTING = SHIPPED.filter((name) => !["02-backlog", "05-pull-request-feedback", "07-refine", "08-design-system"].includes(name));
const CONTRACT = path.join(GENERATE, "scripts/contract.json");

const scratch = [];
after(() => scratch.forEach(({ root }) => fs.rmSync(root, { recursive: true, force: true })));

/** A copy of `source` in a scratch folder, where `edit(file, replacer)` rewrites one of its files. */
function copyOf(source) {
  const made = scratchRoot("flow-contract-");
  scratch.push(made);
  const flow = made.at("flow");
  fs.cpSync(source, flow, { recursive: true });
  const edit = (file, change) => fs.writeFileSync(path.join(flow, file), change(fs.readFileSync(path.join(flow, file), "utf8")));
  return { flow, edit, made };
}

/** The flow validator's verdict on `flow`: exit status and the rule ids it reports. */
function verdict(flow, contract = CONTRACT) {
  const { status, out } = lint(contract, flow);
  return { status, rules: [...new Set([...out.matchAll(/ (FLOW-\d\d) /gu)].map((found) => found[1]))] };
}

/** The cases `check`, the graph check unless named, finds in a flow folder. */
function casesOf(flow, check = flowGraph) {
  const files = fs.readdirSync(path.join(flow, "actions")).map((name) => `actions/${name}`);
  const text = fs.readFileSync(path.join(flow, "SKILL.md"), "utf8");
  const view = (file) => ({ text: fs.readFileSync(path.join(flow, file), "utf8") });
  return check({ text, lines: text.split("\n"), files, view }).map((hit) => hit.case);
}

describe("flow contract", () => {
  for (const name of SHIPPED) {
    it(`accepts the shipped ${name}`, () => assert.deepEqual(verdict(path.join(FLOWS, name)), { status: 0, rules: [] }));
  }

  /** Each break of the shipped sdlc: the file it edits, and the graph case that must refuse it. */
  const graphBreaks = {
    "a root outcome its phase does not draw": ["SKILL.md", (text) => text.replace("frame -->|ready| plan", "frame -->|go| plan"), "outcome-mismatch"],
    "a success route that skips the done end": ["SKILL.md", (text) => text.replaceAll("done", "finished"), "no-success-end"],
    "a phase no outcome stops": ["SKILL.md", (text) => text.replace("  publish -->|stopped| stopped\n", ""), "stopless-phase"],
    "a phase file no root phase draws": ["SKILL.md", (text) => text.replace('  publish["read actions/06-publish.md"]\n', "").replace(/ {2}publish -->.*\n/gu, "").replace(/-->\|(\w+)\| publish/gu, "-->|$1| done"), "orphan-phase"],
    "a phase action that is missing": ["SKILL.md", (text) => text.replace("actions/06-publish.md", "actions/07-publish.md"), "missing-phase"],
    "a step that names a capability": ["actions/01-frame.md", (text) => text.replace('original["Write the ticket', 'original["Run /aidd-pm:04-spec on the ticket'), "step-calls-capability"],
    "a skill call without its slash": ["actions/01-frame.md", (text) => text.replace('[["/aidd-pm:04-spec', '[["aidd-pm:04-spec'), "unaddressed-capability"],
    "a wait with one answer": ["actions/01-frame.md", (text) => text.replace("  approve -->|auto| assume\n", "").replace("  approve -->|refused| source\n", ""), "wait-routes"],
    "a phase with two waits": ["actions/02-plan.md", (text) => text.replace('  planned(["plan.md approved"])\n', '  again(("Wait once more"))\n  planned(["plan.md approved"])\n').replace("  approve -->|refused| plan\n", "  approve -->|refused| plan\n  plan -->|twice| again\n  again -->|auto| stopped\n  again -->|approved| planned\n"), "multiple-waits"],
    "a step nothing reaches": ["actions/02-plan.md", (text) => text.replace("  entry --> plan\n", '  lonely["Unreached step"]\n  entry --> plan\n'), "unreachable"],
    "a step that leads to no end": ["actions/02-plan.md", (text) => text.replace("  entry --> plan\n", '  dead["Stuck step"]\n  entry --> plan\n  plan -->|stuck| dead\n'), "no-terminal-path"],
    "a row no node or edge draws": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", "  entry --> take\n  what is this\n"), "unknown-row"],
    "a node declared twice": ["actions/01-frame.md", (text) => text.replace('  branch["Branch off', '  original["Write it again"]\n  branch["Branch off'), "duplicate-node"],
    "a route drawn twice for one outcome": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", "  entry --> take\n  take -->|ticket| source\n"), "duplicate-route"],
    "a route to a node nobody declares": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", "  entry --> take\n  original -->|lost| nowhere\n"), "undeclared-end"],
    "a route back into the entry": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", "  entry --> take\n  source --> entry\n"), "misplaced-route"],
    "a slot left unfilled": ["actions/01-frame.md", (text) => text.replace("Write the ticket", "Write {{the ticket}}"), "unfilled-slot"],
    "a phase file with prose after its graph": ["actions/01-frame.md", (text) => `${text}\n## Notes\n\nSomething.\n`, "phase-shape"],
    "a phase file two phases draw": ["SKILL.md", (text) => text.replace('  publish["read actions/06-publish.md"]\n', '  publish["read actions/06-publish.md"]\n  again["read actions/06-publish.md"]\n'), "duplicate-phase"],
    "a graph without its entry": ["SKILL.md", (text) => text.replace('  entry(["Request"])\n', ""), "no-entry"],
    "a step that delegates to an agent": ["actions/01-frame.md", (text) => text.replace('original["Write the ticket', 'original["Ask the reviewer to write the ticket'), "step-delegates"],
    "a report declared on a step some paths skip": ["actions/05-review.md", (text) => text.replace('(("Wait for outcome approval"))', '(("Wait for outcome approval into approval.md"))'), "conditional-report"],
    "a mode route that leaves a call": ["actions/01-frame.md", (text) => text.replace("  spec --> approve\n", "  spec -->|auto| assume\n  spec -->|interactive| approve\n"), "mode-off-wait"],
    "a phase file that is not a graph": ["actions/06-publish.md", () => "# 06 - Publish\n", "not-flowchart-td"],
  };
  Object.assign(graphBreaks, {
    "a bare end label in the root": ["SKILL.md", (text) => text.replace('done(["Draft pull request"])', "done([Draft pull request])"), "unquoted-terminal"],
    "a bare outcome label in a phase": ["actions/01-frame.md", (text) => text.replace('ready(["spec.md ready"])', "ready([spec.md ready])"), "unquoted-terminal"],
    "phase files not numbered in declaration order": ["SKILL.md", (text) => text.replace('  frame["read actions/01-frame.md"]\n  plan["read actions/02-plan.md"]\n', '  plan["read actions/02-plan.md"]\n  frame["read actions/01-frame.md"]\n'), "phase-file-name"],
    "a phase file not named for its node": ["SKILL.md", (text) => text.replace('publish["read actions/06-publish.md"]', 'publish["read actions/06-release.md"]'), "phase-file-name"],
    "a bare entry label": ["SKILL.md", (text) => text.replace('entry(["Request"])', "entry([Request])"), "unquoted-terminal"],
    "an entry declared after a phase": ["SKILL.md", (text) => text.replace('  entry(["Request"])\n  frame["read actions/01-frame.md"]\n', '  frame["read actions/01-frame.md"]\n  entry(["Request"])\n'), "declaration-order"],
    "a root edge between declarations": ["SKILL.md", (text) => text.replace('  entry --> frame\n', "").replace('  publish["read actions/06-publish.md"]\n', '  publish["read actions/06-publish.md"]\n  entry --> frame\n'), "declaration-order"],
    "a phase heading without its number": ["actions/03-deliver.md", (text) => text.replace("# 03 - ", "# "), "phase-shape"],
    "a phase heading with another number": ["actions/03-deliver.md", (text) => text.replace("# 03 - ", "# 04 - "), "phase-shape"],
    "a parallel group whose branches do not join": ["actions/05-review.md", (text) => text.replace("  review & challenge --> merge\n", "  review --> merge\n  challenge --> verdict\n"), "unjoined-fan-out"],
    "a parallel branch with no route on": ["actions/05-review.md", (text) => text.replace("  review & challenge --> merge\n", "  challenge --> merge\n"), "unjoined-fan-out"],
    "a parallel group started by a labeled route": ["actions/05-review.md", (text) => text.replace("  merge -->|findings| findings\n", "  merge -->|findings| findings & stopped\n"), "misdrawn-fan-out"],
    "a parallel group joined by a labeled route": ["actions/05-review.md", (text) => text.replace("  challenge -->|unavailable| stopped\n", "").replace("  review -->|unavailable| stopped", "  review & challenge -->|unavailable| stopped"), "misdrawn-fan-out"],
    "a parallel group of phases": ["SKILL.md", (text) => text.replace("  entry --> frame\n", "  entry --> frame & plan\n"), "root-fan-out"],
    "an end declared before a phase": ["SKILL.md", (text) => text.replace('  frame["read actions/01-frame.md"]\n', '  done(["Draft pull request"])\n  frame["read actions/01-frame.md"]\n').replace(/\n {2}done\(\["Draft pull request"\]\)\n {2}stopped/u, "\n  stopped"), "declaration-order"],
  });
  it("takes every branch of a parallel group as on each path to its join, so each branch's report is required", () => {
    const { flow } = copyOf(path.join(FLOWS, "01-sdlc"));

    const cases = casesOf(flow);

    assert.ok(!cases.includes("conditional-report"), cases.join());
  });

  // A break that adds, drops or renames a node leaves the drawing wrong too.
  const redrawn = new Set(["no-success-end", "stopless-phase", "orphan-phase", "multiple-waits", "unreachable", "no-terminal-path", "duplicate-phase"]);
  for (const [name, [file, change, expected]] of Object.entries(graphBreaks)) {
    it(`refuses ${name} as ${expected}`, () => {
      const { flow, edit } = copyOf(path.join(FLOWS, "01-sdlc"));
      edit(file, change);
      assert.ok(casesOf(flow).includes(expected), casesOf(flow).join());
      const { status, rules } = verdict(flow);
      assert.deepEqual({ status, rules: rules.sort() }, { status: 1, rules: redrawn.has(expected) ? ["FLOW-01", "FLOW-06"] : ["FLOW-01"] });
    });
  }
});

describe("flow graph drawing", () => {
  /** The cases the drawing check finds in a flow folder. */
  const drawingCasesOf = (flow) => casesOf(flow, require(path.join(GENERATE, "scripts/custom/graph-drawing.cjs")));

  /** Each break of the shipped sdlc: the file it edits, and the drawing case that must refuse it. */
  const drawingBreaks = {
    "a node without its class": ["SKILL.md", (text) => text.replace("  class entry input\n", ""), "unclassed-node"],
    "a class drawn off the palette": ["SKILL.md", (text) => text.replace(/classDef phase \S+/u, "classDef phase fill:#000000"), "off-palette"],
    "a class outside the palette": ["SKILL.md", (text) => text.replace("  class entry input\n", "  classDef extra fill:#000000\n  class entry input\n"), "unknown-class"],
    "a class nothing defines": ["SKILL.md", (text) => text.replace(/ {2}classDef stop .*\n/u, ""), "undefined-class"],
    "a frame left open": ["SKILL.md", (text) => text.replace(/(\n {4}publish\n) {2}end\n/u, "$1"), "unclosed-frame"],
    "an end with no frame open": ["SKILL.md", (text) => text.replace("  class entry input\n", "  end\n  class entry input\n"), "stray-end"],
    "a frame inside another": ["SKILL.md", (text) => text.replace('    publish\n', '    subgraph inner ["Inner"]\n    publish\n    end\n'), "nested-frame"],
    "a frame named as a node": ["SKILL.md", (text) => text.replace("subgraph publish-stage", "subgraph publish"), "frame-clash"],
    "two frames with one id": ["SKILL.md", (text) => text.replace("subgraph publish-stage", "subgraph check-stage"), "frame-clash"],
    "a phase outside every stage": ["SKILL.md", (text) => text.replace("    review\n", ""), "unframed-phase"],
    "a phase in two stages": ["SKILL.md", (text) => text.replace("    publish\n", "    publish\n    review\n"), "unframed-phase"],
    "an end inside a stage": ["SKILL.md", (text) => text.replace("    publish\n", "    publish\n    done\n"), "framed-node"],
    "a step inside an agent frame": ["actions/03-deliver.md", (text) => text.replace("    build\n", "    build\n    group\n"), "framed-node"],
    "an agent call outside its agent frame": ["actions/03-deliver.md", (text) => text.replace("    build\n", ""), "unframed-agent-call"],
    "an agent call in another agent's frame": ["actions/03-deliver.md", (text) => text.replace('["executor agent"]', '["reviewer agent"]'), "unframed-agent-call"],
    "an agent split over two frames": ["actions/05-review.md", (text) => text.replace("    challenge\n", '  end\n  subgraph reviewer-again ["reviewer agent"]\n    challenge\n'), "unframed-agent-call"],
  };
  for (const [name, [file, change, expected]] of Object.entries(drawingBreaks)) {
    it(`refuses ${name} as ${expected}`, () => {
      const { flow, edit } = copyOf(path.join(FLOWS, "01-sdlc"));
      edit(file, change);
      assert.ok(drawingCasesOf(flow).includes(expected), drawingCasesOf(flow).join());
      assert.deepEqual(verdict(flow), { status: 1, rules: ["FLOW-06"] });
    });
  }

  it("reads a direction inside a frame as drawing only", () => {
    const { flow, edit } = copyOf(path.join(FLOWS, "01-sdlc"));

    edit("SKILL.md", (text) => text.replace('subgraph check-stage ["Check"]\n', 'subgraph check-stage ["Check"]\n    direction LR\n'));

    assert.deepEqual(verdict(flow), { status: 0, rules: [] });
  });

  it("frames an agent call whose label opens with a count of that agent", () => {
    const { flow, edit } = copyOf(path.join(FLOWS, "02-backlog"));

    edit("actions/03-refine.md", (text) => text.replace('product[["reviewer agent runs', 'product[["three reviewer agents run').replace("    product\n", ""));

    assert.ok(drawingCasesOf(flow).includes("unframed-agent-call"), drawingCasesOf(flow).join());
  });
});

describe("flow graph size", () => {
  /** The cases the size check finds in a flow folder. */
  const sizeCasesOf = (flow) => casesOf(flow, require(path.join(GENERATE, "scripts/custom/graph-size.cjs")));
  const BUILD = "executor agent runs /aidd-dev:02-implement on one plan group, or fixes the findings handed back, committing with /aidd-vcs:01-commit auto, into run.md";
  /** The sdlc with its 20-word build label grown by `extra` words. */
  const grown = (extra) => {
    const { flow, edit } = copyOf(path.join(FLOWS, "01-sdlc"));
    edit("actions/03-deliver.md", (text) => text.replace(BUILD, `${BUILD}${" now".repeat(extra)}`));
    return flow;
  };

  it("accepts a label of 20 words", () => assert.deepEqual(verdict(grown(0)), { status: 0, rules: [] }));

  it("refuses a label of 21 words as long-label", () => {
    const flow = grown(1);

    assert.deepEqual(sizeCasesOf(flow), ["long-label"]);
    assert.deepEqual(verdict(flow), { status: 1, rules: ["FLOW-07"] });
  });

  it("refuses a root label of 21 words as long-label", () => {
    const { flow, edit } = copyOf(path.join(FLOWS, "01-sdlc"));

    edit("SKILL.md", (text) => text.replace('done(["Draft pull request"])', `done(["Draft pull request${" now".repeat(18)}"])`));

    assert.deepEqual(sizeCasesOf(flow), ["long-label"]);
  });

  it("refuses a phase graph of 13 nodes, entry and ends included, as crowded-phase", () => {
    const { flow, edit } = copyOf(path.join(FLOWS, "01-sdlc"));

    edit("actions/01-frame.md", (text) => text.replace("  branch --> source\n", '  branch --> check\n  check --> source\n').replace('  source["', '  check["Check the branch"]\n  source["').replace("class take,original,branch,source,assume step", "class take,original,branch,check,source,assume step"));

    assert.deepEqual(sizeCasesOf(flow), ["crowded-phase"]);
    assert.deepEqual(verdict(flow), { status: 1, rules: ["FLOW-07"] });
  });
});

describe("flow root and standard rules", () => {
  const refused = {
    "a root without its argument hint": [(text) => text.replace(/^argument-hint:.*\n/mu, ""), ["FLOW-04", "FLOW-05"]],
    "a blank argument hint": [(text) => text.replace(/^argument-hint:.*$/mu, 'argument-hint: ""'), ["FLOW-04", "FLOW-05"]],
    "an argument hint without the auto flag": [(text) => text.replace(/^argument-hint:.*$/mu, 'argument-hint: "request | ticket"'), ["FLOW-05"]],
    "an argument hint with only the auto flag": [(text) => text.replace(/^argument-hint:.*$/mu, 'argument-hint: "[--auto]"'), ["FLOW-05"]],
    "a root without its title": [(text) => text.replace(/^# .*\n/mu, ""), ["FLOW-04"]],
    "a root without its opening line": [(text) => text.replace(/^Before any other step.*\n/mu, ""), ["FLOW-03"]],
  };
  for (const [name, [change, rules]] of Object.entries(refused)) {
    it(`refuses ${name}`, () => {
      const { flow, edit } = copyOf(path.join(FLOWS, "01-sdlc"));
      edit("SKILL.md", change);
      assert.deepEqual(verdict(flow), { status: 1, rules });
    });
  }
});

describe("shipped publish", () => {
  const CALL = { commit: "/aidd-vcs:01-commit", pullRequest: "/aidd-vcs:02-pull-request" };
  const publishOf = (name) => {
    const file = fs.readdirSync(path.join(FLOWS, name, "actions")).find((entry) => entry.endsWith("-publish.md"));
    const graph = flowGraph.readGraph(fs.readFileSync(path.join(FLOWS, name, "actions", file), "utf8"), flowGraph.PHASE_KINDS);
    const callOf = (ref) => [...graph.nodes].find(([, node]) => node.kind === "call" && node.value.includes(ref))?.[0];
    return { graph, commit: callOf(CALL.commit), pullRequest: callOf(CALL.pullRequest) };
  };
  const rootOf = (name) => flowGraph.readRoot(fs.readFileSync(path.join(FLOWS, name, "SKILL.md"), "utf8"));
  /** The ids a path from `from` can reach through the edges that are not stops. */
  const after = (graph, from) => {
    const reached = new Set([from]);
    for (const id of reached) for (const edge of graph.edges) if (edge.from === id && edge.outcome !== "failed") reached.add(edge.to);
    return reached;
  };

  for (const name of DRAFTING) {
    it(`${name} opens the draft last, straight into the success end, after the reports are committed`, () => {
      const { graph, commit, pullRequest } = publishOf(name);
      const [successOutcome] = [...rootOf(name).routes.get("publish")].find(([, target]) => target === flowGraph.SUCCESS_END);
      const opening = graph.edges.filter((edge) => edge.from === pullRequest && edge.outcome === "opened");
      assert.equal(opening.length, 1);
      assert.equal(opening[0].to, successOutcome);
      assert.equal(graph.nodes.get(successOutcome).value, undefined);
      assert.ok(after(graph, commit).has(pullRequest));
      assert.ok(!after(graph, pullRequest).has(commit));
    });
  }
});

describe("run record", () => {
  const RUN_CONTRACT = path.join(FLOWS, "01-sdlc/scripts/contract.json");
  const record = (state) => {
    const made = scratchRoot("flow-run-");
    scratch.push(made);
    const file = made.at("flow.json");
    fs.writeFileSync(file, `${JSON.stringify({ flow: "01-sdlc", mode: "auto", at: "deliver", route: [], ...state }, null, 2)}\n`);
    return lint(RUN_CONTRACT, file);
  };

  it("names the phase of a run left between two phases as RUN-01, on the line of `at`", () => {
    const { status, out } = record({});
    assert.equal(status, 1);
    assert.match(out, /flow\.json:4 RUN-01 the run is at deliver: /u);
  });

  it("accepts a run at an end or held at a wait", () => {
    for (const state of [{ at: "done", ended: true }, { waiting: "Approve" }]) assert.equal(record(state).status, 0);
  });
});
