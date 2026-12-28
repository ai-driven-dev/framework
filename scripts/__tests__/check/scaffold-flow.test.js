const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { after, describe, it } = require("node:test");
const { lint, scratchRoot } = require("./helpers.js");

const CONTRACT = path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate/scripts/contract.json");

const GENERATE = path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate");
const SCAFFOLD = path.join(GENERATE, "scripts/scaffold-flow.cjs");
const { RUNTIME_FILES } = require(SCAFFOLD);
const flowGraph = require(path.join(GENERATE, "scripts/custom/flow-graph.cjs"));

const PLAN = {
  name: "check-project",
  description: "Checks a project when asked to verify its setup",
  argument: "project | path",
  title: "Check a project",
  request: "Project root",
  phases: [
    { slug: "inspect", title: "Inspect", input: "Project root", routes: { ready: "done", broken: "repair", blocked: "stopped" } },
    { slug: "repair", title: "Repair", input: "What is broken", routes: { repaired: "inspect", "gave-up": "stopped" } },
  ],
  ends: [
    { id: "done", label: "Verified" },
    { id: "stopped", label: "Missing input" },
  ],
};
const FILLED = {
  "actions/01-inspect.md": ['look["Look at the project into inspect.md"]'],
  "actions/02-repair.md": ['fix["Repair what is broken"]'],
};

const scratch = [];
after(() => scratch.forEach(({ root }) => fs.rmSync(root, { recursive: true, force: true })));

/** Runs the scaffold on `plan` into a fresh folder: exit status, stderr, and the folder. */
function scaffold(plan, folder) {
  const made = scratchRoot("scaffold-flow-");
  scratch.push(made);
  const flow = made.at(folder ?? "skills/check-project");
  const run = spawnSync(process.execPath, [SCAFFOLD, "-", flow], { input: JSON.stringify(plan), encoding: "utf8" });
  return { status: run.status, err: run.stderr, flow, made };
}

/** The scaffolded phase actions with their steps and edges drawn, as a model fills them. */
function fillPhases(flow) {
  const edges = {
    "actions/01-inspect.md": ["entry --> look", "look -->|ok| ready", "look -->|bad| broken", "look -->|none| blocked"],
    "actions/02-repair.md": ["entry --> fix", "fix -->|fixed| repaired", "fix -->|stuck| gave-up"],
  };
  const classes = { "actions/01-inspect.md": "class look step", "actions/02-repair.md": "class fix step" };
  for (const [file, steps] of Object.entries(FILLED)) {
    const full = path.join(flow, file);
    fs.writeFileSync(full, fs.readFileSync(full, "utf8").replace("{{steps}}", steps.join("\n  ")).replace("{{edges}}", [...edges[file], classes[file]].join("\n  ")).replace(/\n## Rules[\s\S]*$/u, "\n"));
  }
}

describe("scaffold flow", () => {
  it("writes the root, one action per phase and the runtime, and the runtime copies equal their source", () => {
    const { status, flow } = scaffold(PLAN);
    assert.equal(status, 0);
    for (const file of ["SKILL.md", "actions/01-inspect.md", "actions/02-repair.md", ...RUNTIME_FILES]) assert.ok(fs.existsSync(path.join(flow, file)), file);
    for (const file of RUNTIME_FILES) assert.equal(fs.readFileSync(path.join(flow, file), "utf8"), fs.readFileSync(path.join(GENERATE, file), "utf8"), file);
  });

  it("writes a flow that the validator accepts once the phases are drawn, and that its own runtime starts", () => {
    const { flow } = scaffold(PLAN);
    assert.equal(lint(path.join(GENERATE, "scripts/contract.json"), flow).status, 1, "slots left unfilled");
    fillPhases(flow);
    assert.deepEqual(lint(path.join(GENERATE, "scripts/contract.json"), flow), { status: 0, out: "", err: "" });
    const task = path.join(path.dirname(flow), "task");
    fs.mkdirSync(task);
    const started = spawnSync(process.execPath, [path.join(flow, "scripts/flow-state.cjs"), task, "start", "interactive"], { encoding: "utf8" });
    assert.equal(started.status, 0, started.stderr);
  });

  it("accepts a name that opens with a number and writes the title, the argument hint and quoted terminals", () => {
    const { status, flow } = scaffold({ ...PLAN, name: "01-check-project" });
    assert.equal(status, 0);
    const root = fs.readFileSync(path.join(flow, "SKILL.md"), "utf8");
    assert.ok(root.includes("name: 01-check-project\n"), root);
    assert.ok(root.includes('argument-hint: "[--auto] project | path"\n'), root);
    assert.ok(root.includes("\n# Check a project\n"), root);
    assert.ok(root.includes('  done(["Verified"])\n') && root.includes('  stopped(["Missing input"])\n'), root);
    assert.ok(fs.readFileSync(path.join(flow, "actions/01-inspect.md"), "utf8").includes('  ready(["ready"])\n'));
  });

  it("frames each phase in a stage of its own, titled as the phase", () => {
    const { flow } = scaffold(PLAN);

    const { frames } = flowGraph.readGraph(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"), flowGraph.ROOT_KINDS);

    assert.deepEqual([...frames].map(([id, { label, members }]) => [id, label, members]), [
      ["inspect-stage", "Inspect", ["inspect"]],
      ["repair-stage", "Repair", ["repair"]],
    ]);
  });

  it("classes a phase outcome as a stop only when it routes to a stop end", () => {
    const { flow } = scaffold(PLAN);

    const { classes } = flowGraph.readGraph(fs.readFileSync(path.join(flow, "actions/01-inspect.md"), "utf8"), flowGraph.PHASE_KINDS);

    assert.deepEqual([classes.get("ready"), classes.get("broken"), classes.get("blocked")], [["success"], ["success"], ["stop"]]);
  });

  it("keeps a file that exists and refreshes the runtime copy", () => {
    const { flow } = scaffold(PLAN);
    fs.writeFileSync(path.join(flow, "SKILL.md"), "mine\n");
    fs.writeFileSync(path.join(flow, "scripts/flow-state.cjs"), "old\n");
    assert.equal(spawnSync(process.execPath, [SCAFFOLD, "-", flow], { input: JSON.stringify(PLAN), encoding: "utf8" }).status, 0);
    assert.equal(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"), "mine\n");
    assert.equal(fs.readFileSync(path.join(flow, "scripts/flow-state.cjs"), "utf8"), fs.readFileSync(path.join(GENERATE, "scripts/flow-state.cjs"), "utf8"));
  });

  it("reports the runtime as created the first time and refreshed once it exists", () => {
    const { flow } = scaffold(PLAN);
    for (const file of RUNTIME_FILES) fs.rmSync(path.join(flow, file));
    const first = spawnSync(process.execPath, [SCAFFOLD, "-", flow], { input: JSON.stringify(PLAN), encoding: "utf8" });
    const again = spawnSync(process.execPath, [SCAFFOLD, "-", flow], { input: JSON.stringify(PLAN), encoding: "utf8" });
    for (const file of RUNTIME_FILES) {
      assert.ok(first.stdout.includes(`created ${path.join(flow, file)}`), first.stdout);
      assert.ok(again.stdout.includes(`refreshed ${path.join(flow, file)}`), again.stdout);
    }
  });

  /** Each plan the scaffold refuses, and what it must leave unwritten. */
  const refused = {
    "a name that is not kebab-case": { ...PLAN, name: "Check Project" },
    "a name that opens with a hyphen": { ...PLAN, name: "-check" },
    "a plan without a title": { ...PLAN, title: undefined },
    "a blank title": { ...PLAN, title: "  " },
    "a title that is not text": { ...PLAN, title: 7 },
    "a plan without an argument": { ...PLAN, argument: undefined },
    "a blank argument": { ...PLAN, argument: " " },
    "an argument that breaks the front matter": { ...PLAN, argument: 'a "b"' },
    "an argument ending in a backslash": { ...PLAN, argument: "project\\" },
    "a title ending in a backslash": { ...PLAN, title: "Check\\" },
    "a phase without a title": { ...PLAN, phases: [{ ...PLAN.phases[0], title: "" }, PLAN.phases[1]] },
    "a label that breaks the diagram": { ...PLAN, request: 'Project "root"' },
    "a description with a colon": { ...PLAN, description: "Checks: a project" },
    "a route to nowhere": { ...PLAN, phases: [{ ...PLAN.phases[0], routes: { ready: "done", broken: "repair", blocked: "nowhere" } }, PLAN.phases[1]] },
    "a flow without its success end": { ...PLAN, ends: [{ id: "stopped", label: "Missing input" }], phases: PLAN.phases.map((phase) => ({ ...phase, routes: Object.fromEntries(Object.entries(phase.routes).map(([outcome, next]) => [outcome, next === "done" ? "stopped" : next])) })) },
    "a phase no outcome stops": { ...PLAN, phases: [{ ...PLAN.phases[0], routes: { ready: "done", broken: "repair" } }, { ...PLAN.phases[1], routes: { repaired: "inspect", escaped: "done" } }] },
    "a plan that is not a list of phases": { ...PLAN, phases: "inspect" },
    "a rule that breaks the diagram": { ...PLAN, rules: ['Never say "no"'] },
    "rules that are not a list of text": { ...PLAN, rules: "Be kind" },
    "a rule that is not text": { ...PLAN, rules: [7] },
    "a task folder that breaks the diagram": { ...PLAN, taskFolder: 'work/"runs"/' },
    "a task folder that is not text": { ...PLAN, taskFolder: 7 },
  };
  for (const [name, plan] of Object.entries(refused)) {
    it(`refuses ${name} and writes nothing`, () => {
      const { status, flow } = scaffold(plan);
      assert.equal(status, 1);
      assert.equal(fs.existsSync(flow), false);
    });
  }

  it("refuses a plan without ends as a flow without its success end, not as a crash", () => {
    const { status, err } = scaffold({ ...PLAN, ends: undefined });
    assert.equal(status, 1);
    assert.doesNotMatch(err, /TypeError/u);
    assert.match(err, /done/u);
  });

  it("refuses a call without its two arguments", () => {
    assert.equal(spawnSync(process.execPath, [SCAFFOLD, "-"], { input: "{}", encoding: "utf8" }).status, 2);
  });

  describe("the rules of a scaffolded flow", () => {
    /** The rule ids the validator reports on `flow`. */
    const rulesOf = (flow, contract = CONTRACT) => [...new Set([...lint(contract, flow).out.matchAll(/ (FLOW-\d\d) /gu)].map((found) => found[1]))];
    const drawn = () => {
      const { flow } = scaffold(PLAN);
      fillPhases(flow);
      return flow;
    };
    const edit = (flow, file, change) => fs.writeFileSync(path.join(flow, file), change(fs.readFileSync(path.join(flow, file), "utf8")));

    it("refuses a rule that carries two instructions", () => {
      const flow = drawn();
      edit(flow, "actions/02-repair.md", (text) => `${text}\n## Rules\n\n- Repair once. Stop on a repeat.\n`);
      assert.deepEqual(rulesOf(flow), ["FLOW-02"]);
    });

    it("writes the opening line between the title and the graph, and one standard rule", () => {
      const lines = fs.readFileSync(path.join(scaffold(PLAN).flow, "SKILL.md"), "utf8").split("\n");
      const opening = lines.findIndex((text) => text.startsWith("Before any other step, start the run"));
      const rules = lines.slice(lines.indexOf("## Transversal rules")).filter((text) => text.startsWith("- "));
      assert.ok(lines.indexOf("# Check a project") < opening && opening < lines.indexOf("```mermaid"), lines.join("\n"));
      assert.deepEqual(rules.map((text) => text.split(" ")[1]), ["Withhold"]);
    });

    it("refuses a flow that drops or rewords its opening line or its standard rule", () => {
      for (const change of [(text) => text.replace(/^Before any other step.*\n/mu, ""), (text) => text.replace("start the run with", "begin with"), (text) => text.replace(/^- Withhold.*\n/mu, ""), (text) => text.replace("reverting cannot undo", "nobody can undo")]) {
        const flow = drawn();
        edit(flow, "SKILL.md", change);
        assert.deepEqual(rulesOf(flow), ["FLOW-03"]);
      }
    });

    it("takes any task folder in the standard rule that names it", () => {
      const flow = drawn();
      edit(flow, "SKILL.md", (text) => text.replace("aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/", "work/runs/<id>/"));
      assert.deepEqual(rulesOf(flow), []);
    });

    it("reads the standard rules from a flow template whose lines end in CRLF", () => {
      const flow = drawn();
      const generate = scratchRoot("scaffold-flow-generate-");
      scratch.push(generate);
      fs.cpSync(GENERATE, generate.at("skill"), { recursive: true });
      edit(generate.at("skill"), "assets/flow-template.md", (text) => text.replace(/\n/gu, "\r\n"));
      assert.deepEqual(rulesOf(flow, generate.at("skill/scripts/contract.json")), []);
      edit(flow, "SKILL.md", (text) => text.replace(/^Before any other step.*\n/mu, ""));
      assert.deepEqual(rulesOf(flow, generate.at("skill/scripts/contract.json")), ["FLOW-03"]);
    });

    it("refuses the standard rule that names the task folder when it names none", () => {
      const flow = drawn();
      edit(flow, "SKILL.md", (text) => text.replace("aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/", ""));
      assert.deepEqual(rulesOf(flow), ["FLOW-03"]);
    });

    it("reads the standard rules from the flow template alone", () => {
      const flow = drawn();
      const generate = scratchRoot("scaffold-flow-generate-");
      scratch.push(generate);
      fs.cpSync(GENERATE, generate.at("skill"), { recursive: true });
      edit(generate.at("skill"), "assets/flow-template.md", (text) => text.replace("start the run with", "begin with"));
      assert.deepEqual(rulesOf(flow, generate.at("skill/scripts/contract.json")), ["FLOW-03"]);
    });
  });
});
