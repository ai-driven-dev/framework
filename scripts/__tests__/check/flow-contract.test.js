const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { after, describe, it } = require("node:test");
const { lint, scratchRoot } = require("./helpers.js");

const flowGraph = require(path.join(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate/scripts/custom/flow-graph.cjs"));

const PLUGINS = path.resolve(__dirname, "../../../plugins");
const GENERATE = path.join(PLUGINS, "aidd-context/skills/14-flow-generate");
const FLOWS = path.join(PLUGINS, "aidd-orchestrator/skills");
const SHIPPED = ["01-sdlc", "02-backlog", "03-fix-bug", "04-small-change", "05-answer-review", "06-refactor"];
// The flows that end on a draft pull request; the answer review pushes to an existing one, the backlog opens none.
const DRAFTING = SHIPPED.filter((name) => !["02-backlog", "05-answer-review"].includes(name));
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
    "a root outcome its phase does not draw": ["SKILL.md", (text) => text.replace("frame -->|ready| deliver", "frame -->|go| deliver"), "outcome-mismatch"],
    "a success route that skips the done end": ["SKILL.md", (text) => text.replaceAll("done", "finished"), "no-success-end"],
    "a phase no outcome stops": ["SKILL.md", (text) => text.replace("  publish -->|stopped| stopped\n", ""), "stopless-phase"],
    "a phase file no root phase draws": ["SKILL.md", (text) => text.replace('  publish["actions/07-publish.md"]\n', "").replace(/ {2}publish -->.*\n/gu, "").replace(/-->\|(\w+)\| publish/gu, "-->|$1| done"), "orphan-phase"],
    "a phase action that is missing": ["SKILL.md", (text) => text.replace("actions/07-publish.md", "actions/08-publish.md"), "missing-phase"],
    "a step that names a capability": ["actions/01-frame.md", (text) => text.replace('take["Take the request', 'take["Run /aidd-pm:04-spec on the request'), "step-calls-capability"],
    "a skill call without its slash": ["actions/01-frame.md", (text) => text.replace('[["/aidd-pm:04-spec', '[["aidd-pm:04-spec'), "unaddressed-capability"],
    "a wait with one answer": ["actions/01-frame.md", (text) => text.replace("  approve -->|auto| assume\n", "").replace("  approve -->|refused| take\n", ""), "wait-routes"],
    "a phase with two waits": ["actions/01-frame.md", (text) => text.replace('  ready(["spec.md ready"])\n', '  again(("Wait once more"))\n  ready(["spec.md ready"])\n').replace("  assume -->|undecided| stopped\n", "  assume -->|undecided| stopped\n  take -->|twice| again\n  again -->|auto| stopped\n  again -->|approved| ready\n"), "multiple-waits"],
    "a step nothing reaches": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", '  lonely["Unreached step"]\n  entry --> take\n'), "unreachable"],
    "a step that leads to no end": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", '  dead["Stuck step"]\n  entry --> take\n  take -->|stuck| dead\n'), "no-terminal-path"],
    "a row no node or edge draws": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", "  entry --> take\n  what is this\n"), "unknown-row"],
    "a node declared twice": ["actions/01-frame.md", (text) => text.replace('  take["Take the request without its mode word"]\n', '  take["Take the request without its mode word"]\n  take["Take it again"]\n'), "duplicate-node"],
    "a route drawn twice for one outcome": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", "  entry --> take\n  take -->|ticket| source\n"), "duplicate-route"],
    "a route to a node nobody declares": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", "  entry --> take\n  take -->|lost| nowhere\n"), "undeclared-end"],
    "a route back into the entry": ["actions/01-frame.md", (text) => text.replace("  entry --> take\n", "  entry --> take\n  source --> entry\n"), "misplaced-route"],
    "a slot left unfilled": ["actions/01-frame.md", (text) => text.replace("Take the request", "Take {{the request}}"), "unfilled-slot"],
    "a phase file with prose after its graph": ["actions/01-frame.md", (text) => `${text}\n## Notes\n\nSomething.\n`, "phase-shape"],
    "a phase file two phases draw": ["SKILL.md", (text) => text.replace('  publish["actions/07-publish.md"]\n', '  publish["actions/07-publish.md"]\n  again["actions/07-publish.md"]\n'), "duplicate-phase"],
    "a graph without its entry": ["SKILL.md", (text) => text.replace('  entry(["Request"])\n', ""), "no-entry"],
    "a step that delegates to an agent": ["actions/01-frame.md", (text) => text.replace('take["Take the request', 'take["Ask the reviewer to take the request'), "step-delegates"],
    "a report declared on a step some paths skip": ["actions/02-deliver.md", (text) => text.replace("repairs the failures handed to it,", "repairs the failures handed to it into fixed.md,"), "conditional-report"],
    "a mode route that leaves a call": ["actions/01-frame.md", (text) => text.replace("  spec --> approve\n", "  spec -->|auto| assume\n  spec -->|interactive| approve\n"), "mode-off-wait"],
    "a phase file that is not a graph": ["actions/07-publish.md", () => "# 04 - Publish\n", "not-flowchart-td"],
  };
  Object.assign(graphBreaks, {
    "a bare end label in the root": ["SKILL.md", (text) => text.replace('done(["Draft pull request"])', "done([Draft pull request])"), "unquoted-terminal"],
    "a bare outcome label in a phase": ["actions/01-frame.md", (text) => text.replace('ready(["spec.md ready"])', "ready([spec.md ready])"), "unquoted-terminal"],
    "phase files not numbered in declaration order": ["SKILL.md", (text) => text.replace('  frame["actions/01-frame.md"]\n  deliver["actions/02-deliver.md"]\n', '  deliver["actions/02-deliver.md"]\n  frame["actions/01-frame.md"]\n'), "phase-file-name"],
    "a phase file not named for its node": ["SKILL.md", (text) => text.replace('publish["actions/07-publish.md"]', 'publish["actions/07-release.md"]'), "phase-file-name"],
    "a bare entry label": ["SKILL.md", (text) => text.replace('entry(["Request"])', "entry([Request])"), "unquoted-terminal"],
    "an entry declared after a phase": ["SKILL.md", (text) => text.replace('  entry(["Request"])\n  frame["actions/01-frame.md"]\n', '  frame["actions/01-frame.md"]\n  entry(["Request"])\n'), "declaration-order"],
    "a root edge between declarations": ["SKILL.md", (text) => text.replace('  entry --> frame\n', "").replace('  publish["actions/07-publish.md"]\n', '  publish["actions/07-publish.md"]\n  entry --> frame\n'), "declaration-order"],
    "a phase heading without its number": ["actions/02-deliver.md", (text) => text.replace("# 02 - ", "# "), "phase-shape"],
    "a phase heading with another number": ["actions/02-deliver.md", (text) => text.replace("# 02 - ", "# 03 - "), "phase-shape"],
    "an end declared before a phase": ["SKILL.md", (text) => text.replace('  frame["actions/01-frame.md"]\n', '  done(["Draft pull request"])\n  frame["actions/01-frame.md"]\n').replace(/\n {2}done\(\["Draft pull request"\]\)\n {2}stopped/u, "\n  stopped"), "declaration-order"],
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
    "a phase outside every stage": ["SKILL.md", (text) => text.replace("    repair\n", ""), "unframed-phase"],
    "a phase in two stages": ["SKILL.md", (text) => text.replace("    publish\n", "    publish\n    repair\n"), "unframed-phase"],
    "an end inside a stage": ["SKILL.md", (text) => text.replace("    publish\n", "    publish\n    done\n"), "framed-node"],
    "a step inside an agent frame": ["actions/02-deliver.md", (text) => text.replace("    fix\n", "    fix\n    push\n"), "framed-node"],
    "an agent call outside its agent frame": ["actions/02-deliver.md", (text) => text.replace("    fix\n", ""), "unframed-agent-call"],
    "an agent call in another agent's frame": ["actions/02-deliver.md", (text) => text.replace('["executor agent"]', '["reviewer agent"]'), "unframed-agent-call"],
    "an agent split over two frames": ["actions/02-deliver.md", (text) => text.replace("    fix\n", '  end\n  subgraph executor-again ["executor agent"]\n    fix\n'), "unframed-agent-call"],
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

    edit("actions/03-refine.md", (text) => text.replace("    amigos\n", ""));

    assert.ok(drawingCasesOf(flow).includes("unframed-agent-call"), drawingCasesOf(flow).join());
  });
});

describe("flow root and standard rules", () => {
  const refused = {
    "a root without its argument hint": [(text) => text.replace(/^argument-hint:.*\n/mu, ""), ["FLOW-04", "FLOW-05"]],
    "a blank argument hint": [(text) => text.replace(/^argument-hint:.*$/mu, 'argument-hint: ""'), ["FLOW-04", "FLOW-05"]],
    "an argument hint without the auto flag": [(text) => text.replace(/^argument-hint:.*$/mu, 'argument-hint: "request | ticket"'), ["FLOW-05"]],
    "an argument hint with only the auto flag": [(text) => text.replace(/^argument-hint:.*$/mu, 'argument-hint: "[--auto]"'), ["FLOW-05"]],
    "a root without its title": [(text) => text.replace(/^# .*\n/mu, ""), ["FLOW-04"]],
    "the standard rules out of order": [(text) => text.replace(/^(- Wait for each agent.*\n)(- Keep the run in one task folder.*\n)/mu, "$2$1"), ["FLOW-03"]],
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
