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
// A route run from a git hook inherits GIT_DIR, which would point the fixture run at this repository's own run pointer.
const NO_GIT_ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
const fill = (source, values) =>
  source.replace(/\{\{([^}]+)\}\}/gu, (_, slot) => values[slot] ?? "").replace(/^> Fill .*\n/mu, "");

// The class each node shape draws, first match wins: the oracle the validator's own mapping is checked against.
const SHAPES = [
  [/^ +(entry)\(\[/u, "input"],
  [/^ +([a-z][a-z0-9-]*)\(\[/u, "end"],
  [/^ +([a-z][a-z0-9-]*)\["actions\//u, "phase"],
  [/^ +([a-z][a-z0-9-]*)\[\["[a-z][a-z0-9-]* agent\b/u, "agent"],
  [/^ +([a-z][a-z0-9-]*)\[\[/u, "skill"],
  [/^ +([a-z][a-z0-9-]*)\(\(/u, "wait"],
  [/^ +([a-z][a-z0-9-]*)\["/u, "step"],
];

/** The graph with its class rows replaced by one per node, drawn from its shape, and the palette it uses; an end stops the run when its route is dotted, else succeeds. */
function colored(text) {
  const rows = text.split("\n").filter((row) => !/^ {2}class(?:Def)? /u.test(row));
  const stops = new Set(rows.flatMap((row) => / -\.->(?:\|[^|]+\|)? ([a-z][a-z0-9-]*)$/u.exec(row)?.slice(1) ?? []));
  /** @type {Map<string, string[]>} */
  const classes = new Map();
  for (const row of rows) {
    const [pattern, shape] = SHAPES.find(([candidate]) => candidate.test(row)) ?? [];
    if (!pattern) continue;
    const id = pattern.exec(row)[1];
    const name = shape === "end" ? (stops.has(id) ? "stop" : "success") : shape;
    classes.set(name, [...(classes.get(name) ?? []), id]);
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
  edges: "entry --> inspect\n  inspect -->|ready| done\n  inspect -->|retry| inspect\n  inspect -.->|blocked| blocked",
  "shared rule if needed": "Report the observed result.",
});

const phase = fill(template("phase-template.md"), {
  NN: "01",
  "phase title": "Inspect",
  input: "The project root.",
  "box id": "inspect-stage",
  "box title": "Inspect the setup",
  "step declarations": 'check["Ask for a read-only report"]',
  "outcome declarations": "ready([Setup verified])\n  retry([User supplied the missing input])\n  blocked([No input])",
  edges: "entry --> check\n  check -->|pass| ready\n  check -->|new-input| retry\n  check -.->|no-input| blocked",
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

  it(`names the modes of the shipped flow ${name} in its argument hint, and never sends publish back to check, since publish changes no code`, () => {
    const root = fs.readFileSync(path.join(SHIPPED, name, "SKILL.md"), "utf8");
    assert.match(root, /^argument-hint: request \| interactive request$/mu);
    assert.doesNotMatch(root, /^ {2}publish -->\|candidate-changed\|/mu);
  });

  it(`lets the shipped flow ${name} route through its state script instead of read-next links`, () => {
    assert.deepEqual(validateFlow(path.join(SHIPPED, name), SKILL_VALIDATOR), { status: 0, out: "", err: "" });
  });
}

it("lets the shipped Fix Bug implement a planned phase through the implement skill, into run.md, as SDLC does", () => {
  const implement = fs.readFileSync(path.join(SHIPPED, "03-fix-bug", "actions", "03-implement.md"), "utf8").replace(/<br\/>/gu, " ");
  assert.match(implement, /\/aidd-dev:02-implement on the next plan\.md phase, into run\.md/u);
});

it("lets the shipped Fix Bug check hand a finding already acted on to the user instead of looping until the cap", () => {
  const { readRoot, stopOutcomes } = require(path.join(SKILL, "scripts/custom/flow-graph.cjs"));
  const root = readRoot(fs.readFileSync(path.join(SHIPPED, "03-fix-bug/SKILL.md"), "utf8"));
  assert.ok(stopOutcomes(root, "check").includes("decision-needed"));
});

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
  const result = trial(flow, phase.replace("check -->|pass| ready", "check -->|pass| check").replace("check -->|new-input| retry", "check -->|new-input| check").replace("check -.->|no-input| blocked", "check -->|no-input| check"));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*give check a path to a terminal outcome/u);
});

it("reports a phase whose retry loop cannot reach an outcome", () => {
  const result = trial(flow.replace("inspect -->|ready| done", "inspect -->|ready| inspect").replace("inspect -.->|blocked| blocked", "inspect -->|blocked| inspect"), phase);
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

it("rejects a call to another flow, known by the flow runtime it ships, whatever plugin ships it", () => {
  const result = trial(flow, withStep('check[["/aidd-orchestrator:01-sdlc"]]'));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-11 .*\/aidd-orchestrator:01-sdlc is a flow: call a skill or an agent, never another flow/u);
  const fixture = scratchRoot("flow-contract-other-flow-");
  try {
    const skills = fixture.at("skills");
    fs.cpSync(SKILL, path.join(skills, "aidd-context-14-flow-generate"), { recursive: true });
    fs.mkdirSync(path.join(skills, "aidd-dev-99-ship", "scripts"), { recursive: true });
    fs.writeFileSync(path.join(skills, "aidd-dev-99-ship", "scripts", "flow-state.cjs"), "");
    const validator = path.join(skills, "aidd-context-14-flow-generate/scripts/validate-flow.cjs");
    assert.match(trial(flow, withStep('check[["/aidd-dev:99-ship"]]'), validator).out, /FLOW-11 .*\/aidd-dev:99-ship is a flow/u);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
  assert.deepEqual(trial(flow, withStep('check[["/aidd-orchestrator:00-async-dev"]]')), { status: 0, out: "", err: "" }, "a skill of the flows' plugin that is no flow");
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

it("requires every flow to word its task folder, mode and last commit as the template does", () => {
  for (const rule of ["Keep the run's reports in one task folder", "Run `auto` unless", "Once the route to `done` is accepted"]) {
    const result = trial(flow.replace(new RegExp(`^- ${rule}.*\n`, "mu"), ""), phase);
    assert.equal(result.status, 1, rule);
    assert.ok(result.out.includes(`FLOW-03 keep the standard rule of flow-template.md: ${rule}`), result.out);
  }
});

it("requires every flow to stop and ask before an action that spends money, is irreversible or needs user authority, in every acting agent's brief too", () => {
  const result = trial(flow.replace(/^- In every mode and phase.*\n/mu, ""), phase);
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-03 .*In every mode and phase, and in the brief of every agent that acts, commit and push this run's own task branch through \/aidd-vcs:01-commit and open its draft pull request as the phases draw them without asking, but withhold any other action that spends money, is irreversible or needs user authority, such as merging, deleting a branch or force-pushing, even when the request asks for it: ask for it, carry on with the rest, say what was withheld and what would release it, and treat such an action already applied as a critical finding\./u);
});

for (const [name, rule] of [
  ["a fresh agent for each call", "Start a fresh agent for each call of each round, and wait for its notification, never polling it."],
  ["one report amended, never a second", "Amend a report already in the task folder, never write a second one."],
  ["a missing report asked for once", "Take a phase's stop outcome when flow.json shows it already routed back for a missing report."],
  ["the run's artifacts listed at its end", "End every run by listing the draft pull request's URL if opened, each task folder artifact by path or why it is missing, and at a stopped or decision outcome what would resume the run."],
]) {
  it(`requires every flow to hold the standard rule on ${name}`, () => {
    const escaped = rule.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    const result = trial(flow.replace(new RegExp(`^- ${escaped}\n`, "mu"), ""), phase);
    assert.equal(result.status, 1);
    assert.match(result.out, new RegExp(`FLOW-03 .*${escaped}`, "u"));
  });
}

it("requires every flow to run an installed skill even on a host with no skill tool", () => {
  const result = trial(flow.replace(/^- Run a called skill through.*\n/mu, ""), phase);
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-03 .*Run a called skill through the host's skill tool, or by reading and following its installed SKILL\.md where the host has none, and stop the run only when that SKILL\.md is not installed\./u);
});

it("requires every flow to run each call through the skill it names, never writing its report by hand", () => {
  const result = trial(flow.replace("through the skill it names, never writing its report by hand, ", ""), phase);
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-03 .*run every call it draws through the skill it names, never writing its report by hand/u);
});

it("accepts any task folder in the standard rule and refuses a reworded rule", () => {
  const folder = (value) => flow.replace(/created under `[^`]*`/u, `created under \`${value}\``);
  assert.equal(trial(folder("docs/runs/<slug>/"), phase).status, 0);
  const reworded = trial(flow.replace("Keep the run's reports in one task folder,", "Always keep the run's reports in one task folder,"), phase);
  assert.equal(reworded.status, 1);
  assert.match(reworded.out, /FLOW-03 .*Keep the run's reports in one task folder/u);
});

it("rejects an agent role delegated inside a plain step", () => {
  const result = trial(flow, withStep('check["Ask the validator to verify the setup"]'));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*draw the delegation to the validator as a call node/u);
});

const twoPhaseFlow = flow
  .replace('inspect["actions/01-inspect.md"]', 'inspect["actions/01-inspect.md"]\n  ship["actions/02-ship.md"]\n  stopped([Stopped by the user])')
  .replace("inspect -->|ready| done", "inspect -->|ready| ship\n  ship -->|shipped| done\n  ship -.->|refused| stopped\n  ship -->|rework| inspect");

const shipPhase = fill(template("phase-template.md"), {
  "phase title": "Ship",
  input: "The verified project.",
  "box id": "ship-stage",
  "box title": "Ship the release",
  "step declarations":
    'scan[["explorer agent per module, in parallel, maps its risks"]]\n    merge["Merge the risk maps"]\n    approve(("Wait for release approval"))\n    deploy[["/my-deploy with the release tag"]]',
  "outcome declarations": "shipped([Release deployed])\n  refused([Release refused])\n  rework([Risk needs a fix])",
  edges:
    "entry --> scan\n  scan -->|mapped| merge\n  merge -->|clear| approve\n  merge -->|risky| rework\n  approve -->|approved| deploy\n  approve -.->|refused| refused\n  deploy -->|deployed| shipped\n  deploy -->|failed| rework",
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

it("requires every phase to offer an outcome that stops the run, even off a loop", () => {
  const linear = flow
    .replace('inspect["actions/01-inspect.md"]', 'inspect["actions/01-inspect.md"]\n  report["actions/02-report.md"]')
    .replace("inspect -->|ready| done", "inspect -->|ready| report\n  report -->|ready| done")
    .replace("  inspect -->|retry| inspect\n", "");
  const result = trial(linear, phase);
  assert.equal(result.status, 1);
  assert.match(result.out, /SKILL\.md:\d+ FLOW-07 give report an outcome that ends the run at a stop end/u);
});

const PAINTED = colored(phase);

it("requires every node to carry only the class of its kind", () => {
  const unclassed = trial(flow, PAINTED.replace("  class check step\n", ""), VALIDATOR, false);
  assert.match(unclassed.out, /01-inspect\.md:\d+ FLOW-08 give check only the class step/u);
  const miscast = trial(flow, PAINTED.replace("class check step", "class check skill"), VALIDATOR, false);
  assert.match(miscast.out, /01-inspect\.md:\d+ FLOW-08 give check only the class step/u);
  const rootMiscast = trial(colored(flow).replace("class done success", "class done stop"), PAINTED, VALIDATOR, false);
  assert.match(rootMiscast.out, /SKILL\.md:\d+ FLOW-08 give done only the class success/u);
  const onwardMiscast = trial(flow, PAINTED.replace("class ready,retry success", "class ready success\n  class retry stop"), VALIDATOR, false);
  assert.match(onwardMiscast.out, /01-inspect\.md:\d+ FLOW-08 give retry only the class success/u);
});

it("requires every class definition to match the palette", () => {
  const off = trial(flow, PAINTED.replace(`classDef step ${PALETTE.step}`, "classDef step fill:#000000"), VALIDATOR, false);
  assert.match(off.out, new RegExp(`FLOW-08 define step as ${PALETTE.step}`, "u"));
  const unknown = trial(flow, PAINTED.replace("  class check step", "  classDef loud fill:#FF0000\n  class check step"), VALIDATOR, false);
  assert.match(unknown.out, /FLOW-08 define only the palette classes, not loud/u);
  const undefinedClass = trial(flow, PAINTED.replace(`  classDef step ${PALETTE.step}\n`, ""), VALIDATOR, false);
  assert.match(undefinedClass.out, /FLOW-08 define the class step with classDef/u);
});

const { readGraph, PHASE_KINDS } = require(path.join(SKILL, "scripts/custom/flow-graph.cjs"));
const BOX_ROWS = /^ *(?:subgraph .*|direction TB|end)\n/gmu;

/** The nodes and routes a graph draws, without the lines they sit on. */
function drawn(text) {
  const graph = readGraph(text, PHASE_KINDS, () => {});
  const nodes = [...graph.nodes].map(([id, { kind, value, routes }]) => [id, kind, value, [...routes]]);
  return { nodes, edges: graph.edges.map(({ from, outcome, to }) => [from, outcome, to]) };
}

it("groups phase steps in a box without changing a node or a route", () => {
  assert.match(phase, /subgraph inspect-stage\["Inspect the setup"\]/u);
  assert.deepEqual(drawn(phase), drawn(phase.replace(BOX_ROWS, "")));
});

it("rejects a box left open", () => {
  const result = trial(flow, phase.replace(/^ *end\n/mu, ""));
  assert.equal(result.status, 1);
  assert.match(result.out, /01-inspect\.md:\d+ FLOW-01 close the box inspect-stage with end/u);
});

it("rejects an end with no box open", () => {
  const result = trial(flow, phase.replace(/^ *end\n/mu, "  end\n  end\n"));
  assert.equal(result.status, 1);
  assert.match(result.out, /01-inspect\.md:\d+ FLOW-01 open a box before this end/u);
});

it("rejects a box whose id a node or another box already uses", () => {
  const beforeNode = trial(flow, phase.replaceAll("inspect-stage", "check"));
  assert.match(beforeNode.out, /01-inspect\.md:\d+ FLOW-01 give the box check an id no node or other box uses/u);
  const afterNode = trial(flow, phase.replaceAll("inspect-stage", "entry"));
  assert.match(afterNode.out, /01-inspect\.md:\d+ FLOW-01 give the box entry an id no node or other box uses/u);
  const twice = trial(flow, phase.replace(/^( *end\n)/mu, '$1  subgraph inspect-stage["Again"]\n  end\n'));
  assert.match(twice.out, /01-inspect\.md:\d+ FLOW-01 give the box inspect-stage an id no node or other box uses/u);
});

it("colors a skill call and an agent call apart, by the agent its label names", () => {
  const skill = colored(withStep('check[["/aidd-dev:03-assert on the project"]]'));
  const asAgent = trial(flow, skill.replace(/^( {2}class check) skill$/mu, "$1 agent").replace("  classDef skill", `  classDef agent ${PALETTE.agent}\n  classDef skill`), VALIDATOR, false);
  assert.match(asAgent.out, /01-inspect\.md:\d+ FLOW-08 give check only the class skill/u);
  const agent = colored(withStep('check[["reviewer agent runs /aidd-dev:05-review"]]'));
  const asSkill = trial(flow, agent.replace(/^( {2}class check) agent$/mu, "$1 skill").replace("  classDef agent", `  classDef skill ${PALETTE.skill}\n  classDef agent`), VALIDATOR, false);
  assert.match(asSkill.out, /01-inspect\.md:\d+ FLOW-08 give check only the class agent/u);
});

it("reads a dotted route like a solid one", () => {
  assert.deepEqual(drawn(phase), drawn(phase.replace("-.->", "-->")));
});

it("draws a route into a stop end dotted and every other route solid", () => {
  const solidStop = trial(flow, phase.replace("check -.->|no-input| blocked", "check -->|no-input| blocked"));
  assert.match(solidStop.out, /01-inspect\.md:\d+ FLOW-09 draw the route to blocked dotted, as -\.->/u);
  const dottedOn = trial(flow, phase.replace("check -->|pass| ready", "check -.->|pass| ready"));
  assert.match(dottedOn.out, /01-inspect\.md:\d+ FLOW-09 draw the route to ready solid, as -->/u);
  const rootSolidStop = trial(flow.replace("inspect -.->|blocked| blocked", "inspect -->|blocked| blocked"), phase);
  assert.match(rootSolidStop.out, /SKILL\.md:\d+ FLOW-09 draw the route to blocked dotted, as -\.->/u);
  const rootDottedOn = trial(flow.replace("inspect -->|ready| done", "inspect -.->|ready| done"), phase);
  assert.match(rootDottedOn.out, /SKILL\.md:\d+ FLOW-09 draw the route to done solid, as -->/u);
});

it("sets a direction only inside a box", () => {
  const result = trial(flow, phase.replace("  entry([", "  direction LR\n  entry(["));
  assert.match(result.out, /01-inspect\.md:\d+ FLOW-01 use a node or edge from the template/u);
});

// A call's report outside its skill's contract scope is a file no route gate and no turn-end check ever judge.
const reportCall = (report) => withStep(`check[["/aidd-refine:03-shadow-areas on the idea, into ${report}"]]`);

it("rejects a call whose report its skill's contract scope does not hold", () => {
  const result = trial(flow, reportCall("shadow-report.md"));
  assert.equal(result.status, 1);
  assert.match(result.out, /actions[\\/]01-inspect\.md:\d+ FLOW-10 name the report shadow-report\.md so the contract of aidd-refine:03-shadow-areas holds it \(\*\*\/\*-shadow-report\.md\)/u);
});

it("accepts a call naming several skills when one of their contracts holds its report", () => {
  assert.deepEqual(trial(flow, withStep('check[["executor runs /aidd-dev:02-implement, never /aidd-dev:03-assert, into run.md"]]')), { status: 0, out: "", err: "" });
});

it("accepts a call whose report its skill's contract scope holds, or whose skill has no contract", () => {
  assert.deepEqual(trial(flow, reportCall("idea-shadow-report.md")), { status: 0, out: "", err: "" });
  assert.deepEqual(trial(flow, withStep('check[["/aidd-vcs:01-commit the notes, into notes.md"]]')), { status: 0, out: "", err: "" });
});

it("finds the called skill's contract in a flat install, beside the flow generator", () => {
  const fixture = scratchRoot("flow-contract-flat-");
  try {
    const skills = fixture.at("skills");
    fs.cpSync(SKILL, path.join(skills, "aidd-context-14-flow-generate"), { recursive: true });
    fs.cpSync(path.resolve(SKILL, "../../../aidd-refine/skills/03-shadow-areas"), path.join(skills, "aidd-refine-03-shadow-areas"), { recursive: true });
    const result = trial(flow, reportCall("shadow-report.md"), path.join(skills, "aidd-context-14-flow-generate/scripts/validate-flow.cjs"));
    assert.equal(result.status, 1);
    assert.match(result.out, /FLOW-10 name the report shadow-report\.md/u);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

it("holds no report in a called skill's contract that does not declare it judges flow reports", () => {
  const fixture = scratchRoot("flow-contract-unflagged-");
  try {
    const skills = fixture.at("skills");
    fs.cpSync(SKILL, path.join(skills, "aidd-context-14-flow-generate"), { recursive: true });
    const called = path.join(skills, "aidd-refine-03-shadow-areas");
    fs.cpSync(path.resolve(SKILL, "../../../aidd-refine/skills/03-shadow-areas"), called, { recursive: true });
    const contract = path.join(called, "scripts/contract.json");
    const { flowReports, ...unflagged } = JSON.parse(fs.readFileSync(contract, "utf8"));
    assert.equal(flowReports, true);
    fs.writeFileSync(contract, JSON.stringify(unflagged));
    const result = trial(flow, reportCall("idea-shadow-report.md"), path.join(skills, "aidd-context-14-flow-generate/scripts/validate-flow.cjs"));
    assert.equal(result.status, 1);
    assert.match(result.out, /FLOW-10 declare "flowReports": true in the contract of aidd-refine:03-shadow-areas, or no route gate or turn-end check judges the report idea-shadow-report\.md/u);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

it("finds the called skill's contract in a cached install, each plugin under its version", () => {
  const fixture = scratchRoot("flow-contract-cache-");
  try {
    const marketplace = fixture.at("cache/aidd");
    fs.cpSync(SKILL, path.join(marketplace, "aidd-context/1.0.0/skills/14-flow-generate"), { recursive: true });
    fs.cpSync(path.resolve(SKILL, "../../../aidd-refine/skills/03-shadow-areas"), path.join(marketplace, "aidd-refine/2.0.0/skills/03-shadow-areas"), { recursive: true });
    const result = trial(flow, reportCall("shadow-report.md"), path.join(marketplace, "aidd-context/1.0.0/skills/14-flow-generate/scripts/validate-flow.cjs"));
    assert.equal(result.status, 1);
    assert.match(result.out, /FLOW-10 name the report shadow-report\.md/u);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

it("holds the shipped SDLC deliver until the executor's run.md is in the task folder", () => {
  const fixture = scratchRoot("flow-contract-deliver-");
  try {
    const sdlc = fixture.at("skills/01-sdlc");
    fs.cpSync(path.join(SHIPPED, "01-sdlc"), sdlc, { recursive: true });
    const task = fixture.at("task");
    fs.mkdirSync(task, { recursive: true });
    fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "01-sdlc", mode: "auto", at: "deliver", route: [{ phase: "frame", outcome: "contract-ready" }] }));
    for (const report of ["source.md", "spec.md", "plan.md", "assert.md"]) fs.writeFileSync(path.join(task, report), "# x\n");
    const deliver = () => spawnSync(process.execPath, [path.join(sdlc, "scripts/flow-state.cjs"), task, "route", "candidate-committed"], { encoding: "utf8", env: NO_GIT_ENV });
    const missing = deliver();
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /candidate-committed needs run\.md in the task folder/u);
    fs.writeFileSync(path.join(task, "run.md"), "# x\n");
    const passed = deliver();
    assert.equal(passed.status, 0, passed.stderr);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

it("gates the shipped SDLC on its one full route and drops the small one", () => {
  const fixture = scratchRoot("flow-contract-small-");
  try {
    const sdlc = fixture.at("skills/01-sdlc");
    fs.cpSync(path.join(SHIPPED, "01-sdlc"), sdlc, { recursive: true });
    const task = fixture.at("task");
    fs.mkdirSync(task, { recursive: true });
    /** Routes `outcome` from `phase` with only `reports` in the task folder. */
    const routeWith = (phase, outcome, reports) => {
      for (const name of fs.readdirSync(task)) fs.rmSync(path.join(task, name));
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "01-sdlc", mode: "auto", at: phase, route: [] }));
      for (const report of reports) fs.writeFileSync(path.join(task, report), "# x\n");
      return spawnSync(process.execPath, [path.join(sdlc, "scripts/flow-state.cjs"), task, "route", outcome], { encoding: "utf8", env: NO_GIT_ENV });
    };
    for (const [phase, outcome] of [["frame", "small-ready"], ["deliver", "small-committed"], ["check", "small-trusted"]]) {
      assert.match(routeWith(phase, outcome, ["source.md", "run.md", "review.md"]).stderr, new RegExp(`${outcome} is not a route of ${phase}`, "u"));
    }
    assert.match(routeWith("frame", "contract-ready", ["source.md"]).stderr, /contract-ready needs spec\.md/u);
    assert.match(routeWith("deliver", "candidate-committed", ["source.md", "run.md"]).stderr, /candidate-committed needs assert\.md/u);
    assert.match(routeWith("check", "outcome-trusted", ["source.md", "review.md"]).stderr, /outcome-trusted needs challenge\.md/u);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

it("gates the shipped small-change on its assert and review reports, never a run.md", () => {
  const fixture = scratchRoot("flow-contract-small-change-");
  try {
    const flowDir = fixture.at("skills/04-small-change");
    fs.cpSync(path.join(SHIPPED, "04-small-change"), flowDir, { recursive: true });
    const task = fixture.at("task");
    fs.mkdirSync(task, { recursive: true });
    /** Routes `outcome` from `phase` with only `reports` in the task folder. */
    const routeWith = (phase, outcome, reports) => {
      for (const name of fs.readdirSync(task)) fs.rmSync(path.join(task, name));
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "04-small-change", mode: "auto", at: phase, route: [] }));
      for (const report of reports) fs.writeFileSync(path.join(task, report), "# x\n");
      return spawnSync(process.execPath, [path.join(flowDir, "scripts/flow-state.cjs"), task, "route", outcome], { encoding: "utf8", env: NO_GIT_ENV });
    };
    assert.equal(routeWith("frame", "framed", ["source.md"]).status, 0);
    assert.match(routeWith("deliver", "candidate-committed", ["source.md"]).stderr, /candidate-committed needs assert\.md/u);
    assert.equal(routeWith("deliver", "candidate-committed", ["source.md", "assert.md"]).status, 0);
    assert.match(routeWith("check", "outcome-trusted", ["source.md", "assert.md"]).stderr, /outcome-trusted needs review\.md/u);
    assert.equal(routeWith("deliver", "needs-sdlc", ["source.md"]).status, 0);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
