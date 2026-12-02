const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { scratchRoot } = require("./helpers.js");

const SKILL = path.resolve(__dirname, "../../../plugins/aidd-orchestrator/skills/03-flow-generate");
const VALIDATOR = path.join(SKILL, "scripts/validate-flow.cjs");
const SKILL_VALIDATOR = path.resolve(SKILL, "../../../aidd-context/skills/04-skill-generate/scripts/validate-skill.cjs");
const template = (name) => fs.readFileSync(path.join(SKILL, "assets", name), "utf8");
const fill = (source, values) =>
  source.replace(/\{\{([^}]+)\}\}/gu, (_, slot) => values[slot]).replace(/^> Fill .*\n/mu, "");

const flow = fill(template("flow-template.md"), {
  name: "check-project",
  description: "Checks a project when asked to verify its setup.",
  title: "Check project",
  "accepted request": "Project root",
  "phase and terminal declarations": 'inspect("references/01-inspect.md")\n  done([Verified])',
  edges: "entry --> inspect\n  inspect -->|ready| done\n  inspect -->|retry| inspect",
  "shared rule if needed": "Report the observed result.",
});

const phase = fill(template("phase-template.md"), {
  "phase title": "Inspect",
  input: "The project root.",
  "step and outcome declarations": 'check["Ask for a read-only report"]\n  ready([Setup verified])\n  retry([User supplied the missing input])',
  edges: "entry --> check\n  check -->|pass| ready\n  check -->|new-input| retry",
  "phase rule if needed": "Keep the project files unchanged.",
});

function validateFlow(folder, validator = VALIDATOR) {
  const run = spawnSync(process.execPath, [validator, folder], { encoding: "utf8" });
  return { status: run.status, out: run.stdout, err: run.stderr };
}

function trial(graph, protocol, validator = VALIDATOR) {
  const fixture = scratchRoot("flow-contract-");
  try {
    fixture.write("check-project/SKILL.md", graph);
    if (protocol !== undefined) fixture.write("check-project/references/01-inspect.md", protocol);
    return validateFlow(fixture.at("check-project"), validator);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
}

it("validates the shipped bug flow", () => {
  assert.deepEqual(validateFlow(path.resolve(SKILL, "../04-fix-bug")), { status: 0, out: "", err: "" });
});

it("accepts a phase with a repair loop and a terminal outcome", () => {
  assert.deepEqual(trial(flow, phase), { status: 0, out: "", err: "" });
  assert.deepEqual(trial(flow, phase, SKILL_VALIDATOR), { status: 0, out: "", err: "" });
});

it("reports a missing phase protocol", () => {
  const result = trial(flow);
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*write the phase protocol/u);
});

it("reports a transition without a matching phase outcome", () => {
  const result = trial(flow, phase.replaceAll("retry", "blocked"));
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
  const result = trial(flow, phase.replace("check -->|pass| ready", "check -->|pass| check").replace("check -->|new-input| retry", "check -->|new-input| check"));
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*give check a path to a terminal outcome/u);
});

it("reports a phase whose retry loop cannot reach an outcome", () => {
  const result = trial(flow.replace("inspect -->|ready| done", "inspect -->|ready| inspect"), phase);
  assert.equal(result.status, 1);
  assert.match(result.out, /FLOW-01 .*give inspect a path to a terminal outcome/u);
});
