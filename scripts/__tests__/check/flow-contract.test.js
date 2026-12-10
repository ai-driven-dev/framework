const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { scratchRoot } = require("./helpers.js");

const SKILL = path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate");
const VALIDATOR = path.join(SKILL, "scripts/validate-flow.cjs");
const SKILL_VALIDATOR = path.resolve(SKILL, "../04-skill-generate/scripts/validate-skill.cjs");
const template = (name) => fs.readFileSync(path.join(SKILL, "assets", name), "utf8");
const { PALETTE } = require(path.join(SKILL, "scripts/custom/flow-graph.cjs"));
const fill = (source, values) =>
  source.replace(/\{\{([^}]+)\}\}/gu, (_, slot) => values[slot] ?? "").replace(/^> Fill .*\n/mu, "");

// The class each node shape draws, first match wins: the oracle the validator's own mapping is checked against.
const SHAPES = [
  [/^ {2}(entry)\(\[/u, "input"],
  [/^ {2}(done)\(\[/u, "success"],
  [/^ {2}([a-z][a-z0-9-]*)\(\[/u, "stop"],
  [/^ {2}([a-z][a-z0-9-]*)\["actions\//u, "phase"],
  [/^ {2}([a-z][a-z0-9-]*)\[\[/u, "capability"],
  [/^ {2}([a-z][a-z0-9-]*)\(\(/u, "wait"],
  [/^ {2}([a-z][a-z0-9-]*)\["/u, "step"],
];

/** The graph with its class rows replaced by one per node, drawn from its shape, and the palette it uses; `done` succeeds only in a root graph. */
function colored(text) {
  const rows = text.split("\n").filter((row) => !/^ {2}class(?:Def)? /u.test(row));
  const root = rows.some((row) => /\["actions\//u.test(row));
  /** @type {Map<string, string[]>} */
  const classes = new Map();
  for (const row of rows) {
    const shape = SHAPES.find(([pattern, name]) => pattern.test(row) && (root || name !== "success"));
    const [pattern, name] = shape ?? [];
    if (pattern) classes.set(name, [...(classes.get(name) ?? []), pattern.exec(row)[1]]);
  }
  const added = [...classes].flatMap(([name, ids]) => [`  classDef ${name} ${PALETTE[name]}`, `  class ${ids.join(",")} ${name}`]);
  const end = rows.lastIndexOf("```");
  return [...rows.slice(0, end), ...added, ...rows.slice(end)].join("\n");
}

const flow = fill(template("flow-template.md"), {
  name: "check-project",
  description: "Checks a project when asked to verify its setup.",
  title: "Check project",
  "accepted request": "Project root",
  "phase and terminal declarations": 'inspect["actions/01-inspect.md"]\n  done([Verified])\n  blocked([No input])',
  edges: "entry --> inspect\n  inspect -->|ready| done\n  inspect -->|retry| inspect\n  inspect -->|blocked| blocked",
  "shared rule if needed": "Report the observed result.",
});

const phase = fill(template("phase-template.md"), {
  NN: "01",
  "phase title": "Inspect",
  input: "The project root.",
  "step and outcome declarations": 'check["Ask for a read-only report"]\n  ready([Setup verified])\n  retry([User supplied the missing input])\n  blocked([No input])',
  edges: "entry --> check\n  check -->|pass| ready\n  check -->|new-input| retry\n  check -->|no-input| blocked",
  "phase rule if needed": "Keep the project files unchanged.",
});

function validateFlow(folder, validator = VALIDATOR) {
  const run = spawnSync(process.execPath, [validator, folder], { encoding: "utf8" });
  return { status: run.status, out: run.stdout, err: run.stderr };
}

/** Validates the flow and its phase, each colored by its shapes unless `paint` is false. */
function trial(graph, phaseAction, validator = VALIDATOR, paint = true) {
  const fixture = scratchRoot("flow-contract-");
  const painted = (text) => (paint ? colored(text) : text);
  try {
    fixture.write("skills/check-project/SKILL.md", painted(graph));
    if (phaseAction !== undefined) fixture.write("skills/check-project/actions/01-inspect.md", painted(phaseAction));
    return validateFlow(fixture.at("skills/check-project"), validator);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
}

// Every flow a plugin ships: a skill holding the flow runtime.
const SHIPPED = path.resolve(SKILL, "../../../aidd-orchestrator/skills");
const shippedFlows = fs.readdirSync(SHIPPED).filter((name) => fs.existsSync(path.join(SHIPPED, name, "scripts/flow-state.cjs")));

it("finds a shipped flow to validate", () => assert.ok(shippedFlows.length > 0));

for (const name of shippedFlows) {
  it(`validates the shipped flow ${name} as a flow`, () => {
    assert.deepEqual(validateFlow(path.join(SHIPPED, name)), { status: 0, out: "", err: "" });
  });

  it(`lets the shipped flow ${name} route through its state script instead of read-next links`, () => {
    assert.deepEqual(validateFlow(path.join(SHIPPED, name), SKILL_VALIDATOR), { status: 0, out: "", err: "" });
  });
}

it("accepts a phase with a repair loop and a terminal outcome", () => {
  assert.deepEqual(trial(flow, phase), { status: 0, out: "", err: "" });
  assert.deepEqual(trial(flow, phase, SKILL_VALIDATOR), { status: 0, out: "", err: "" });
});

it("reports a missing phase action", () => {
  const result = trial(flow);
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*write the phase action/u);
});

it("reports a transition without a matching phase outcome", () => {
  const result = trial(flow, phase.replaceAll("retry", "lost"));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*match its named root routes/u);
});

it("rejects prose in place of a phase Mermaid diagram", () => {
  const result = trial(flow, phase.replace(/```mermaid[\s\S]*?```/u, "Ask the checker for a report."));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*write a Mermaid flowchart TD/u);
});

it("keeps phase input in the entry node", () => {
  const result = trial(flow, phase.replace("```mermaid", "## Input\n\nThe project root.\n\n```mermaid"));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*use a title, the phase Mermaid and optional Rules bullets/u);
});

it("rejects more than one instruction in a phase rule", () => {
  const result = trial(flow, phase.replace("Keep the project files unchanged.", "Keep project files unchanged. Report the result."));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-02/u);
});

it("rejects an internal step that cannot reach a phase outcome", () => {
  const result = trial(flow, phase.replace("check -->|pass| ready", "check -->|pass| check").replace("check -->|new-input| retry", "check -->|new-input| check").replace("check -->|no-input| blocked", "check -->|no-input| check"));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*give check a path to a terminal outcome/u);
});

it("reports a phase whose retry loop cannot reach an outcome", () => {
  const result = trial(flow.replace("inspect -->|ready| done", "inspect -->|ready| inspect").replace("inspect -->|blocked| blocked", "inspect -->|blocked| inspect"), phase);
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*give inspect a path to a terminal outcome/u);
});

const withStep = (node) => phase.replace('check["Ask for a read-only report"]', node);

it("accepts a skill call and an agent call by role", () => {
  assert.deepEqual(trial(flow, withStep('check[["/aidd-dev:03-assert on the project"]]')), { status: 0, out: "", err: "" });
  assert.deepEqual(trial(flow, withStep('check[["reviewer agent runs /aidd-dev:05-review"]]')), { status: 0, out: "", err: "" });
});

it("rejects a capability named inside a plain step", () => {
  const result = trial(flow, withStep('check["Invoke aidd-dev:03-assert on the project"]'));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*draw the call to aidd-dev:03-assert as a call node/u);
});

it("accepts a skill and an agent of the user's own ecosystem", () => {
  assert.deepEqual(trial(flow, withStep('check[["/my-deploy with the release tag"]]')), { status: 0, out: "", err: "" });
  assert.deepEqual(trial(flow, withStep('check[["security-auditor agent checks the project"]]')), { status: 0, out: "", err: "" });
});

it("accepts a call that describes its capability in words", () => {
  assert.deepEqual(trial(flow, withStep('check[["Review the diff in a fresh context"]]')), { status: 0, out: "", err: "" });
});

it("rejects a call with no description", () => {
  const result = trial(flow, withStep('check[["   "]]'));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*name or describe the capability check calls/u);
});

it("rejects a call to another flow", () => {
  const result = trial(flow, withStep('check[["/aidd-orchestrator:01-sdlc"]]'));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*call a skill or an agent, never another flow/u);
});

const waiting = (refused) =>
  phase
    .replace('check["Ask for a read-only report"]', 'check["Ask for a read-only report"]\n  approve(("Wait for approval"))')
    .replace("check -->|pass| ready", "check -->|pass| approve\n  approve -->|approved| ready")
    .replace("check -->|new-input| retry", `check -->|new-input| retry\n  approve -->|refused| ${refused}`);

it("accepts a human wait with labeled answers", () => {
  assert.deepEqual(trial(flow, waiting("retry")), { status: 0, out: "", err: "" });
});

it("rejects a human wait with a single answer", () => {
  const result = trial(flow, waiting("retry").replace("  approve -->|refused| retry\n", ""));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*give approve one labeled route per answer, at least two/u);
});

it("requires the standard route rule in every flow", () => {
  const result = trial(flow.replace(/^- Read each phase before acting.*\n/mu, ""), phase);
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-03 .*Read each phase before acting/u);
});

it("rejects an agent role delegated inside a plain step", () => {
  const result = trial(flow, withStep('check["Ask the validator to verify the setup"]'));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*draw the delegation to the validator as a call node/u);
});

const twoPhaseFlow = flow
  .replace('inspect["actions/01-inspect.md"]', 'inspect["actions/01-inspect.md"]\n  ship["actions/02-ship.md"]\n  stopped([Stopped by the user])')
  .replace("inspect -->|ready| done", "inspect -->|ready| ship\n  ship -->|shipped| done\n  ship -->|refused| stopped\n  ship -->|rework| inspect");

const shipPhase = fill(template("phase-template.md"), {
  "phase title": "Ship",
  input: "The verified project.",
  "step and outcome declarations":
    'scan[["explorer agent per module, in parallel, maps its risks"]]\n  merge["Merge the risk maps"]\n  approve(("Wait for release approval"))\n  deploy[["/my-deploy with the release tag"]]\n  shipped([Release deployed])\n  refused([Release refused])\n  rework([Risk needs a fix])',
  edges:
    "entry --> scan\n  scan -->|mapped| merge\n  merge -->|clear| approve\n  merge -->|risky| rework\n  approve -->|approved| deploy\n  approve -->|refused| refused\n  deploy -->|deployed| shipped\n  deploy -->|failed| rework",
  "phase rule if needed": "Deploy only the approved tag.",
});

it("accepts a multi-phase flow with parallel delegation, a human wait and a loop back", () => {
  const fixture = scratchRoot("flow-contract-");
  try {
    fixture.write("skills/check-project/SKILL.md", colored(twoPhaseFlow));
    fixture.write("skills/check-project/actions/01-inspect.md", colored(phase));
    fixture.write("skills/check-project/actions/02-ship.md", colored(shipPhase));
    assert.deepEqual(validateFlow(fixture.at("skills/check-project")), { status: 0, out: "", err: "" });
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

it("reports a flow outside a host skills folder", () => {
  for (const place of [".codex/flows/check-project", "plugins/aidd-orchestrator/check-project"]) {
    const fixture = scratchRoot("flow-contract-");
    try {
      fixture.write(`${place}/SKILL.md`, flow);
      fixture.write(`${place}/actions/01-inspect.md`, phase);
      const result = validateFlow(fixture.at(place));
      assert.equal(result.status, 1);
      assert.match(result.out, /FLOW-04 move the flow under a host skills folder/u);
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  }
});

it("requires the root graph to end its success route at done", () => {
  const result = trial(flow.replaceAll("done", "verified"), phase);
  assert.equal(result.status, 1);
  assert.match(result.out, /SKILL\.md:\d+ FLOW-06 end the success route at a root end with the id done/u);
});

it("requires every phase on a loop to offer an outcome that stops the run", () => {
  const result = trial(flow.replace("  inspect -->|blocked| blocked\n", "").replace("  blocked([No input])\n", ""), phase.replace("  check -->|no-input| blocked\n", "").replace("  blocked([No input])\n", ""));
  assert.equal(result.status, 1);
  assert.match(result.out, /SKILL\.md:\d+ FLOW-07 give inspect, on a loop, an outcome that ends the run at a stop end/u);
});

const PAINTED = colored(phase);

it("requires every node to carry only the class of its kind", () => {
  const unclassed = trial(flow, PAINTED.replace("  class check step\n", ""), VALIDATOR, false);
  assert.match(unclassed.out, /01-inspect\.md:\d+ FLOW-08 give check only the class step/u);
  const miscast = trial(flow, PAINTED.replace("class check step", "class check capability"), VALIDATOR, false);
  assert.match(miscast.out, /01-inspect\.md:\d+ FLOW-08 give check only the class step/u);
  const rootMiscast = trial(colored(flow).replace("class done success", "class done stop"), PAINTED, VALIDATOR, false);
  assert.match(rootMiscast.out, /SKILL\.md:\d+ FLOW-08 give done only the class success/u);
});

it("requires every class definition to match the palette", () => {
  const off = trial(flow, PAINTED.replace(`classDef step ${PALETTE.step}`, "classDef step fill:#000000"), VALIDATOR, false);
  assert.match(off.out, new RegExp(`FLOW-08 define step as ${PALETTE.step}`, "u"));
  const unknown = trial(flow, PAINTED.replace("  class check step", "  classDef loud fill:#FF0000\n  class check step"), VALIDATOR, false);
  assert.match(unknown.out, /FLOW-08 define only the palette classes, not loud/u);
  const undefinedClass = trial(flow, PAINTED.replace(`  classDef step ${PALETTE.step}\n`, ""), VALIDATOR, false);
  assert.match(undefinedClass.out, /FLOW-08 define the class step with classDef/u);
});
