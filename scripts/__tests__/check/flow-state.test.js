const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { scratchRoot } = require("./helpers.js");

const SCRIPTS = path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate/scripts");

const ROOT = `---
name: check-project
description: Checks a project when asked to verify its setup.
---

# Check project

\`\`\`mermaid
flowchart TD
  entry(["Project root"])
  inspect["actions/01-inspect.md"]
  repair["actions/02-repair.md"]
  done([Verified])
  blocked([Missing input])
  entry --> inspect
  inspect -->|ready| done
  inspect -->|broken| repair
  inspect -->|blocked| blocked
  repair -->|repaired| inspect
\`\`\`
`;

/** A flow folder holding the shipped runtime, and an empty task folder. */
function fixture(name = "check-project") {
  const { root } = scratchRoot("flow-state-");
  const flow = path.join(root, "skills", name);
  fs.mkdirSync(path.join(flow, "scripts", "custom"), { recursive: true });
  fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT);
  fs.copyFileSync(path.join(SCRIPTS, "flow-state.cjs"), path.join(flow, "scripts", "flow-state.cjs"));
  fs.copyFileSync(path.join(SCRIPTS, "custom", "flow-graph.cjs"), path.join(flow, "scripts", "custom", "flow-graph.cjs"));
  const task = path.join(root, "task");
  fs.mkdirSync(task);
  const run = (...args) => {
    const result = spawnSync(process.execPath, [path.join(flow, "scripts", "flow-state.cjs"), task, ...args], { encoding: "utf8" });
    return { status: result.status, out: result.stdout, err: result.stderr };
  };
  const state = () => JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8"));
  const writePhase = (file, text) => {
    fs.mkdirSync(path.join(flow, "actions"), { recursive: true });
    fs.writeFileSync(path.join(flow, file), text);
  };
  return { root, task, run, state, writePhase };
}

/** Runs `test` against a fresh flow and task folder, then removes both. */
function withFlow(test, name) {
  const made = fixture(name);
  try {
    test(made);
  } finally {
    fs.rmSync(made.root, { recursive: true, force: true });
  }
}

it("starts a run at the phase the entry routes to", () =>
  withFlow(({ run, state }) => {
    assert.equal(run("start", "auto").status, 0);
    assert.deepEqual(state(), { flow: "check-project", mode: "auto", at: "inspect", route: [] });
  }));

it("advances along a drawn route and records it", () =>
  withFlow(({ run, state }) => {
    run("start", "auto");
    assert.equal(run("route", "broken").status, 0);
    assert.equal(run("route", "repaired").status, 0);
    const now = state();
    assert.equal(now.at, "inspect");
    assert.deepEqual(now.route, [
      { phase: "inspect", outcome: "broken" },
      { phase: "repair", outcome: "repaired" },
    ]);
  }));

it("refuses an outcome the graph does not draw and lists the drawn ones", () =>
  withFlow(({ run, state }) => {
    run("start", "auto");
    const result = run("route", "repaired");
    assert.equal(result.status, 1);
    assert.match(result.err, /repaired is not a route of inspect: use ready, broken, blocked/u);
    assert.equal(state().at, "inspect");
  }));

it("ends the run at a terminal outcome and refuses any later route", () =>
  withFlow(({ run, state }) => {
    run("start", "auto");
    assert.equal(run("route", "ready").status, 0);
    assert.equal(state().at, "done");
    const result = run("route", "broken");
    assert.equal(result.status, 1);
    assert.match(result.err, /the run ended at done/u);
  }));

it("resumes an existing run instead of restarting it", () =>
  withFlow(({ run, state }) => {
    run("start", "auto");
    run("route", "broken");
    assert.equal(run("start", "interactive").status, 0);
    assert.deepEqual([state().mode, state().at], ["auto", "repair"]);
  }));

it("refuses a route before the run starts and an unknown mode", () =>
  withFlow(({ run }) => {
    assert.match(run("route", "ready").err, /start the run first/u);
    assert.match(run("start", "fast").err, /start takes one mode, auto or interactive/u);
  }));

it("fails on a corrupt flow.json without a stack trace", () =>
  withFlow(({ run, task }) => {
    fs.writeFileSync(path.join(task, "flow.json"), "{");
    const result = run("show");
    assert.equal(result.status, 1);
    assert.match(result.err, /flow\.json is not valid JSON/u);
    assert.doesNotMatch(result.err, /at /u);
  }));

it("refuses a malformed route call as usage, with exit 2", () =>
  withFlow(({ run }) => {
    run("start", "auto");
    for (const args of [["route"], ["route", "ready", "extra"], ["start", "auto", "extra"], ["jump"]]) {
      const result = run(...args);
      assert.equal(result.status, 2, args.join(" "));
      assert.match(result.err, /usage: flow-state\.cjs/u);
    }
  }));

it("refuses a root graph that breaks its contract, naming the line and the FLOW-01 case", () =>
  withFlow(({ root, run }) => {
    fs.writeFileSync(path.join(root, "skills", "check-project", "SKILL.md"), ROOT.replace("flowchart TD", "flowchart LR"));
    const result = run("start", "auto");
    assert.notEqual(result.status, 0);
    assert.match(result.err, /SKILL\.md: line 1: not-flowchart-td/u);
  }));

it("names a recorded phase the graph no longer draws", () =>
  withFlow(({ run, task }) => {
    run("start", "auto");
    const state = JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8"));
    fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ ...state, at: "gone" }));
    assert.match(run("route", "ready").err, /the recorded phase gone is not in the graph/u);
  }));

it("starts a new run after an ended one, so a stopped run can be run again", () =>
  withFlow(({ run, state }) => {
    run("start", "auto");
    run("route", "blocked");
    assert.equal(run("start", "interactive").status, 0);
    assert.deepEqual([state().mode, state().at, state().route], ["interactive", "inspect", []]);
  }));

it("refuses a task folder holding another flow's unfinished run and leaves it untouched", () =>
  withFlow(({ task, run }) => {
    const foreign = `${JSON.stringify({ flow: "01-sdlc", mode: "auto", at: "inspect", route: [] })}\n`;
    fs.writeFileSync(path.join(task, "flow.json"), foreign);
    const result = run("start", "auto");
    assert.equal(result.status, 1);
    assert.match(result.err, /01-sdlc/u);
    assert.equal(fs.readFileSync(path.join(task, "flow.json"), "utf8"), foreign);
  }));

it("resumes its own run whatever host prefix the flow folder carries", () =>
  withFlow(({ task, run }) => {
    fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "03-check-project", mode: "auto", at: "repair", route: [] }));
    assert.deepEqual(run("start", "auto"), { status: 0, out: "resumed at repair, keeping mode auto\n", err: "" });
  }, "aidd-orchestrator-03-check-project"));

const REPAIR = `# 02 - Repair

\`\`\`mermaid
flowchart TD
  entry(["Broken setup"])
  fix[["executor agent runs /aidd-dev:02-implement on the findings"]]
  read["Read the executor's result"]
  repaired([repaired])
  entry --> fix
  fix --> read
  read --> repaired
\`\`\`
`;

it("names the phase a route enters and each call it draws", () =>
  withFlow(({ run, writePhase }) => {
    writePhase("actions/02-repair.md", REPAIR);
    run("start", "auto");
    assert.deepEqual(run("route", "broken"), {
      status: 0,
      out: "broken => repair\nRead actions/02-repair.md, then run each of these calls on the route you take:\n- executor agent runs /aidd-dev:02-implement on the findings\n",
      err: "",
    });
  }));

it("names the first phase and its calls when a run starts", () =>
  withFlow(({ run, writePhase }) => {
    writePhase("actions/01-inspect.md", REPAIR.replace("# 02 - Repair", "# 01 - Inspect"));
    assert.equal(run("start", "auto").out, "started at inspect\nRead actions/01-inspect.md, then run each of these calls on the route you take:\n- executor agent runs /aidd-dev:02-implement on the findings\n");
  }));

it("names only the phase file when the phase draws no call", () =>
  withFlow(({ run, writePhase }) => {
    writePhase("actions/02-repair.md", REPAIR.replace('  fix[["executor agent runs /aidd-dev:02-implement on the findings"]]\n', '  fix["Fix the setup"]\n'));
    run("start", "auto");
    assert.equal(run("route", "broken").out, "broken => repair\nRead actions/02-repair.md.\n");
  }));
