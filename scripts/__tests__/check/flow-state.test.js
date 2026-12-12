const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { scratchRoot } = require("./helpers.js");

const SCRIPTS = path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate/scripts");
const { RUNTIME_FILES, runtimeSource } = require(path.join(SCRIPTS, "scaffold-flow.cjs"));
// The repository's own git must never be reached from a scratch project.
// No git of this repository and no session of the one running the tests reaches a temp run.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && !["CLAUDE_CODE_SESSION_ID", "CODEX_THREAD_ID"].includes(key)));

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
  repair -->|gave-up| blocked
\`\`\`
`;

/** A flow folder holding the shipped runtime, and an empty task folder, in a git repository unless `git` is false. */
function fixture(name = "check-project", git = true) {
  // The runtime knows a task by its canonical path: on Windows the long, cased form of the scratch root.
  const root = fs.realpathSync.native(scratchRoot("flow-state-").root);
  if (git) spawnSync("git", ["init", "-q", root], { env: ENV });
  const flow = path.join(root, "skills", name);
  fs.mkdirSync(path.join(flow, "scripts", "custom"), { recursive: true });
  fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT);
  for (const file of RUNTIME_FILES) {
    fs.mkdirSync(path.dirname(path.join(flow, "scripts", file)), { recursive: true });
    fs.copyFileSync(path.join(SCRIPTS, runtimeSource(file)), path.join(flow, "scripts", file));
  }
  const task = path.join(root, "task");
  fs.mkdirSync(task);
  const script = path.join(flow, "scripts", "flow-state.cjs");
  const run = (...args) => {
    const result = spawnSync(process.execPath, [script, task, ...args], { encoding: "utf8", env: ENV });
    return { status: result.status, out: result.stdout, err: result.stderr };
  };
  const state = () => JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8"));
  /** What the open run still needs, worded as the turn-end hold words it. */
  const needed = () => {
    const runtime = require(script);
    const { fill } = require(path.join(flow, "scripts", "lib", "message.cjs"));
    const words = runtime.messages();
    return runtime.stillNeeded(task).map(({ case: name, values }) => fill(words[name], values));
  };
  /** The worktree's pointer to its open run. */
  const pointer = path.join(root, ".git", "aidd-flow-run.json");
  const pointed = () => JSON.parse(fs.readFileSync(pointer, "utf8"));
  /** Writes each report into the task folder, as the call declaring it would. */
  const report = (...names) => names.forEach((name) => fs.writeFileSync(path.join(task, name), "# Report\n"));
  const writePhase = (file, text) => {
    fs.mkdirSync(path.join(flow, "actions"), { recursive: true });
    fs.writeFileSync(path.join(flow, file), text);
  };
  /** The same flow run on another task folder of the worktree. */
  const other = (...args) => {
    const second = path.join(root, "second");
    fs.mkdirSync(second, { recursive: true });
    const result = spawnSync(process.execPath, [script, second, ...args], { encoding: "utf8", env: ENV });
    return { status: result.status, out: result.stdout, err: result.stderr, task: second };
  };
  return { root, flow, task, script, run, state, needed, report, writePhase, pointer, pointed, other };
}

/** Runs `test` against a fresh flow and task folder, then removes both. */
function withFlow(test, name, git) {
  const made = fixture(name, git);
  try {
    test(made);
  } finally {
    fs.rmSync(made.root, { recursive: true, force: true });
  }
}

it("starts a run at the phase the entry routes to", () =>
  withFlow(({ run, state }) => {
    assert.equal(run("start", "auto").status, 0);
    assert.deepEqual(state(), { flow: "check-project", mode: "auto", at: "inspect", route: [], attempt: 1, stops: ["blocked"] });
  }));

it("records the outcomes that stop the run from its current phase, on start and after each route", () =>
  withFlow(({ run, state }) => {
    run("start", "auto");
    assert.deepEqual(state().stops, ["blocked"]);
    run("route", "broken");
    assert.deepEqual(state().stops, ["gave-up"]);
    run("route", "repaired");
    assert.deepEqual(state().stops, ["blocked"]);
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

it("resumes an existing run instead of restarting it, ending its wait", () =>
  withFlow(({ run, state, pointed, pointer }) => {
    run("start", "auto");
    run("route", "broken");
    fs.writeFileSync(pointer, JSON.stringify({ ...pointed(), waiting: true }));
    assert.equal(run("start", "interactive").status, 0);
    assert.deepEqual([state().mode, state().at], ["auto", "repair"]);
    assert.equal(pointed().waiting, undefined);
  }));

it("points a resumed run at the flow as it is now, after a plugin upgrade moved it", () =>
  withFlow(({ run, pointed, pointer, flow }) => {
    run("start", "auto");
    fs.writeFileSync(pointer, JSON.stringify({ ...pointed(), flow: path.join(flow, "..", "gone") }));
    assert.equal(run("start", "auto").status, 0);
    assert.equal(pointed().flow, flow);
  }));

it("refuses a route before the run starts and an unknown mode", () =>
  withFlow(({ run }) => {
    assert.match(run("route", "ready").err, /start the run first/u);
    assert.match(run("start", "fast").err, /start takes one mode, auto or interactive/u);
  }));

it("fails on a corrupt flow.json without a stack trace", () =>
  withFlow(({ run, task }) => {
    fs.writeFileSync(path.join(task, "flow.json"), "{");
    const result = run("route", "ready");
    assert.equal(result.status, 1);
    assert.match(result.err, /flow\.json is not valid JSON/u);
    assert.doesNotMatch(result.err, /at /u);
  }));

it("words a refusal as the contract beside the runtime words it", () =>
  withFlow(({ run, flow }) => {
    const file = path.join(flow, "scripts", "flow-contract.json");
    const contract = JSON.parse(fs.readFileSync(file, "utf8"));
    contract.messages["run-unknown-outcome"] = "Reworded: {outcome} at {phase}, take {outcomes}";
    fs.writeFileSync(file, JSON.stringify(contract));
    run("start", "auto");
    assert.equal(run("route", "sideways").err, "Reworded: sideways at inspect, take ready, broken, blocked\n");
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

it("refuses a root graph that breaks its contract, naming the line and the contract's sentence for it", () =>
  withFlow(({ root, run }) => {
    fs.writeFileSync(path.join(root, "skills", "check-project", "SKILL.md"), ROOT.replace("flowchart TD", "flowchart LR"));
    const result = run("start", "auto");
    assert.notEqual(result.status, 0);
    assert.match(result.err, /SKILL\.md: line 1: write a Mermaid flowchart TD\n$/u);
  }));

it("fills the contract's sentence with the values of the finding", () =>
  withFlow(({ root, run }) => {
    fs.writeFileSync(path.join(root, "skills", "check-project", "SKILL.md"), ROOT.replace('  done([Verified])', '  done([Verified])\n  done([Again])'));
    assert.match(run("start", "auto").err, /SKILL\.md: line \d+: declare done only once\n$/u);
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
    assert.deepEqual([state().mode, state().at, state().route, state().attempt], ["interactive", "inspect", [], 2]);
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

for (const args of [["route", "broken"], ["wait"]]) {
  it(`refuses ${args[0]} on another flow's run, leaving it and the worktree pointer untouched`, () =>
    withFlow(({ task, run, pointer }) => {
      const foreign = `${JSON.stringify({ flow: "01-sdlc", mode: "interactive", at: "inspect", route: [] })}\n`;
      fs.writeFileSync(path.join(task, "flow.json"), foreign);
      const result = run(...args);
      assert.equal(result.status, 1, result.out);
      assert.match(result.err, /holds a run of 01-sdlc/u);
      assert.equal(fs.readFileSync(path.join(task, "flow.json"), "utf8"), foreign);
      assert.equal(fs.existsSync(pointer), false);
    }));
}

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

const INSPECT = `# 01 - Inspect

\`\`\`mermaid
flowchart TD
  entry(["Project root"])
  ticket[["/aidd-pm:01-ticket-info with the referenced ticket into ticket.md"]]
  review[["reviewer agent runs /aidd-dev:05-review on the setup into review.md"]]
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the outcome into challenge.md"]]
  audit[["/aidd-dev:04-audit on the project, reporting in the chat"]]
  ask(("Wait for the user's decision"))
  ready([Verified])
  broken([Broken])
  blocked([Missing input])
  entry -->|ticket| ticket
  entry -->|no-ticket| audit
  ticket --> audit
  audit -->|clean| review
  audit -->|unsure| ask
  ask -->|go| review
  ask -->|stop| blocked
  review --> challenge
  challenge -->|trusted| ready
  challenge -->|findings| broken
\`\`\`
`;

it("refuses an outcome while a report a call on every path to it declares is missing, naming each", () =>
  withFlow(({ run, writePhase, state }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    const result = run("route", "ready");
    assert.equal(result.status, 1);
    assert.deepEqual(result.err.trim().split("\n"), [
      "ready needs review.md in the task folder: reviewer agent runs /aidd-dev:05-review on the setup into review.md",
      "ready needs challenge.md in the task folder: reviewer agent runs /aidd-refine:02-challenge on the outcome into challenge.md",
    ]);
    assert.equal(state().at, "inspect");
  }));

it("reads a label wrapped across lines as the one line a model is given", () =>
  withFlow(({ run, writePhase }) => {
    writePhase("actions/01-inspect.md", INSPECT.replaceAll(" on the setup into review.md", " on the setup<br/>into<br/>review.md"));
    assert.match(run("start", "auto").out, /\n- reviewer agent runs \/aidd-dev:05-review on the setup into review\.md\n/u);
    assert.match(run("route", "ready").err, /^ready needs review\.md in the task folder: reviewer agent runs \/aidd-dev:05-review on the setup into review\.md$/mu);
  }));

it("accepts the outcome once every required report is in the task folder", () =>
  withFlow(({ run, writePhase, report, state }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    report("review.md");
    assert.equal(run("route", "ready").status, 1);
    report("challenge.md");
    assert.equal(run("route", "ready").status, 0);
    assert.equal(state().at, "done");
  }));

it("never requires the report of a call drawn on only some paths to the outcome", () =>
  withFlow(({ run, writePhase, report, task }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    report("review.md", "challenge.md");
    assert.equal(run("route", "ready").status, 0);
    assert.equal(fs.existsSync(path.join(task, "ticket.md")), false);
  }));

for (const [where, git] of [["in git", true], ["outside git", false]]) {
  it(`refuses a route while a declared report is missing on every host, since the runtime reads no hook: ${where}`, () =>
    withFlow(({ run, writePhase, report }) => {
      writePhase("actions/01-inspect.md", INSPECT);
      run("start", "auto");
      assert.match(run("route", "ready").err, /^ready needs review\.md in the task folder: /u);
      report("review.md", "challenge.md");
      assert.equal(run("route", "ready").status, 0);
    }, undefined, git));
}

it("re-points a run whose pointer was lost at its next route", () =>
  withFlow(({ run, pointer, pointed, task }) => {
    run("start", "auto");
    fs.rmSync(pointer);
    assert.equal(run("route", "broken").status, 0);
    assert.equal(pointed().task, task);
  }));

it("refuses route and wait of a run whose worktree another task's open run took over", () =>
  withFlow(({ run, other, task }) => {
    run("start", "auto");
    fs.renameSync(task, `${task}.away`);
    const started = other("start", "auto");
    assert.equal(started.status, 0, started.err);
    fs.renameSync(`${task}.away`, task);
    for (const args of [["route", "ready"], ["wait"]]) {
      const refused = run(...args);
      assert.equal(refused.status, 1, args.join(" "));
      assert.ok(refused.err.startsWith(`${started.task} holds this worktree's open check-project run at inspect`), refused.err);
    }
  }));

it("keeps holding the worktree for another task's run whose flow it cannot read", () =>
  withFlow(({ run, other, pointed, pointer, flow }) => {
    run("start", "auto");
    fs.writeFileSync(pointer, JSON.stringify({ ...pointed(), flow: path.join(flow, "..", "gone") }));
    const refused = other("start", "auto");
    assert.equal(refused.status, 1);
    assert.match(refused.err, /holds this worktree's open run, which cannot be read here: finish it, or stop it with node ".+" route <an outcome that stops it>/u);
    const contract = path.join(flow, "scripts", "flow-contract.json");
    const words = JSON.parse(fs.readFileSync(contract, "utf8"));
    words.messages["any-stop-outcome"] = "<reworded>";
    fs.writeFileSync(contract, JSON.stringify(words));
    assert.match(other("start", "auto").err, /route <reworded>/u);
    assert.doesNotMatch(refused.err, /remove/u);
  }));

it("names the stop route of another task's run whose plugin an upgrade moved, through the flow of the same name here", () =>
  withFlow(({ run, other, pointed, pointer, root, script, task }) => {
    run("start", "auto");
    fs.writeFileSync(pointer, JSON.stringify({ ...pointed(), flow: path.join(root, "moved", "skills", "check-project") }));
    const refused = other("start", "auto");
    assert.equal(refused.status, 1);
    assert.ok(refused.err.includes(`open check-project run at inspect: finish it, or stop it with node "${script}" "${task}" route blocked`), refused.err);
  }));

it("points the repository at the open run, and a terminal route clears it", () =>
  withFlow(({ run, pointer, task, flow }) => {
    run("start", "auto");
    assert.deepEqual(JSON.parse(fs.readFileSync(pointer, "utf8")), { task, flow, owner: "project" });
    run("route", "broken");
    assert.ok(fs.existsSync(pointer));
    run("route", "repaired");
    run("route", "ready");
    assert.equal(fs.existsSync(pointer), false);
  }));

it("names in the pointer the session its host gives the shell, so the turn-end hook holds that session alone", () =>
  withFlow(({ pointer, task, script }) => {
    spawnSync(process.execPath, [script, task, "start", "auto"], { encoding: "utf8", env: { ...ENV, CODEX_THREAD_ID: "thread-a" } });
    assert.equal(JSON.parse(fs.readFileSync(pointer, "utf8")).session, "thread-a");
  }));

it("words what it prints, and how it was misused, from the flow's contract alone", () =>
  withFlow(({ flow, run }) => {
    const contract = path.join(flow, "scripts", "flow-contract.json");
    const words = JSON.parse(fs.readFileSync(contract, "utf8"));
    for (const name of Object.keys(words.messages)) words.messages[name] = `<${name}>`;
    fs.writeFileSync(contract, JSON.stringify(words));
    assert.equal(run("start", "auto").out, "<run-started>\n");
    const misused = run("start");
    assert.equal(misused.err, "<misuse-start>\n<usage>\n");
    assert.equal(misused.status, 2);
    assert.equal(run("route", "broken").out, "<run-routed>\n");
  }));

it("refuses as a task folder the project root, whose whole tree the route gate would judge", () =>
  withFlow(({ root, script }) => {
    const result = spawnSync(process.execPath, [script, root, "start", "auto"], { encoding: "utf8", env: ENV });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /not a task folder/u);
    assert.equal(fs.existsSync(path.join(root, "flow.json")), false);
  }));

it("runs outside git, with no pointer to write", () =>
  withFlow(({ run, root }) => {
    assert.equal(run("start", "auto").status, 0);
    assert.equal(run("route", "ready").status, 0);
    assert.equal(fs.existsSync(path.join(root, ".git")), false);
  }, undefined, false));

it("never lets an auto run wait, even in a phase drawing a wait, and never offers it", () =>
  withFlow(({ run, needed, writePhase, pointed }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    assert.doesNotMatch(run("start", "auto").out, /wait/u);
    assert.doesNotMatch(needed().join("\n"), /wait/u);
    const refused = run("wait");
    assert.equal(refused.status, 1);
    assert.equal(refused.err, "an auto run never waits for the user: run the phase's calls and route its outcome\n");
    assert.equal(pointed().waiting, undefined);
  }));

it("route ends the wait of an interactive run", () =>
  withFlow(({ run, pointed }) => {
    run("start", "interactive");
    assert.match(run("wait").out, /until its next command but wait/u);
    assert.equal(pointed().waiting, true);
    assert.equal(run("route", "broken").status, 0);
    assert.equal(pointed().waiting, undefined);
  }));

it("names, for an open run, each missing report once with the outcomes that need it, and the command that ends the phase", () =>
  withFlow(({ run, needed, writePhase, report, script, task }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    report("review.md");
    assert.deepEqual(needed(), [
      "The check-project run is open at inspect: finish the phase, or stop the run if the user moved on, before ending the turn.",
      "- challenge.md from reviewer agent runs /aidd-refine:02-challenge on the outcome into challenge.md: still needed by ready, broken",
      `Next: node "${script}" "${task}" route <ready|broken|blocked> once the phase reaches that outcome.`,
      `Stop: node "${script}" "${task}" route blocked if the user moved on from this run.`,
    ]);
  }));

const STAGED = `---
name: check-project
description: Checks a project when asked to verify its setup.
---

# Check project

\`\`\`mermaid
flowchart TD
  entry(["Project root"])
  inspect["actions/01-inspect.md"]
  verify["actions/02-verify.md"]
  done([Verified])
  blocked([Missing input])
  entry --> inspect
  inspect -->|ready| verify
  inspect -->|broken| blocked
  inspect -->|blocked| blocked
  verify -->|verified| done
  verify -->|blocked| blocked
\`\`\`
`;

const VERIFY = INSPECT.replace("# 01 - Inspect", "# 02 - Verify").replaceAll("ready", "verified");

/** The staged flow: `done` is reached through both phases, `blocked` from either, by `broken` past the reporting calls. */
function staged({ flow, writePhase }) {
  fs.writeFileSync(path.join(flow, "SKILL.md"), STAGED);
  writePhase("actions/01-inspect.md", INSPECT);
  writePhase("actions/02-verify.md", VERIFY);
}

it("lets a run stop at a stopping end with no report, while its success route keeps every required report", () =>
  withFlow((made) => {
    staged(made);
    const { run, state } = made;
    run("start", "auto");
    assert.equal(run("route", "ready").status, 1);
    const stopped = run("route", "broken");
    assert.equal(stopped.status, 0, stopped.err);
    assert.equal(state().at, "blocked");
  }));

it("keeps gating the success end, reached from the last phase", () =>
  withFlow((made) => {
    staged(made);
    const { run, report, task } = made;
    run("start", "auto");
    report("review.md", "challenge.md");
    assert.equal(run("route", "ready").status, 0);
    fs.rmSync(path.join(task, "challenge.md"));
    assert.match(run("route", "verified").err, /^verified needs challenge\.md in the task folder/u);
    assert.equal(run("route", "blocked").status, 0);
  }));

it("lists no missing report for an outcome that stops the run", () =>
  withFlow((made) => {
    staged(made);
    const { run, needed } = made;
    run("start", "auto");
    const lines = needed();
    const missing = lines.filter((line) => line.includes(": still needed by "));
    assert.ok(missing.some((line) => line.endsWith("still needed by ready")), lines.join("\n"));
    assert.ok(!missing.some((line) => line.includes("broken")));
  }));

it("frees the worktree of a run whose task folder is gone, so a new start takes it", () =>
  withFlow(({ run, other, pointed, task }) => {
    run("start", "auto");
    fs.rmSync(task, { recursive: true });
    const started = other("start", "auto");
    assert.equal(started.status, 0, started.err);
    assert.equal(pointed().task, started.task);
  }));

it("frees the worktree of another task's run once it ended, so a new start takes it", () =>
  withFlow(({ run, other, pointed, pointer, state }) => {
    run("start", "auto");
    const left = pointed();
    run("route", "blocked");
    assert.equal(state().at, "blocked");
    // A pointer an ended run left behind, as a writer killed before it dropped it would.
    fs.writeFileSync(pointer, JSON.stringify(left));
    const started = other("start", "auto");
    assert.equal(started.status, 0, started.err);
    assert.equal(pointed().task, started.task);
  }));

const SHORTCUT = `---
name: check-project
description: Checks a project when asked to verify its setup.
---

# Check project

\`\`\`mermaid
flowchart TD
  entry(["Project root"])
  inspect["actions/01-inspect.md"]
  verify["actions/02-verify.md"]
  done([Shipped])
  failed([Abandoned])
  entry --> inspect
  inspect -->|ready| done
  inspect -->|blocked| verify
  inspect -->|abandoned| failed
  verify -->|verified| done
  verify -->|blocked| failed
\`\`\`
`;

it("keeps gating every route to the done end, even a shortcut, and lets any other end stop the run", () =>
  withFlow(({ flow, run, writePhase }) => {
    fs.writeFileSync(path.join(flow, "SKILL.md"), SHORTCUT);
    writePhase("actions/01-inspect.md", INSPECT);
    writePhase("actions/02-verify.md", VERIFY);
    run("start", "auto");
    assert.match(run("route", "ready").err, /^ready needs review\.md in the task folder/u);
    assert.equal(run("route", "blocked").status, 0);
    assert.equal(run("route", "blocked").status, 0);
  }));

it("refuses to start a run while another task's open run holds the worktree, naming how to stop it", () =>
  withFlow(({ run, other, task, script }) => {
    run("start", "auto");
    const refused = other("start", "auto");
    assert.equal(refused.status, 1);
    assert.ok(refused.err.includes(`${task} holds this worktree's open check-project run at inspect`), refused.err);
    assert.ok(refused.err.includes(`node "${script}" "${task}" route blocked`), refused.err);
  }));

it("needs nothing from a call that declares no report", () =>
  withFlow(({ run, writePhase }) => {
    writePhase("actions/01-inspect.md", INSPECT.replaceAll(/ into [a-z]+\.md/gu, ""));
    run("start", "auto");
    assert.equal(run("route", "ready").status, 0);
  }));

it("accepts wait in any phase of an interactive run, and offers it at the turn end", () =>
  withFlow(({ run, needed, writePhase, script, task }) => {
    writePhase("actions/02-repair.md", REPAIR);
    run("start", "interactive");
    run("route", "broken");
    assert.equal(run("wait").status, 0);
    assert.ok(needed().join("\n").includes(`or node "${script}" "${task}" wait right before asking the user`));
  }));

it("refuses entering a phase a fourth time, naming the outcome that stops the run", () =>
  withFlow(({ run }) => {
    run("start", "auto");
    for (let round = 0; round < 2; round++) {
      assert.equal(run("route", "broken").status, 0);
      assert.equal(run("route", "repaired").status, 0);
    }
    assert.equal(run("route", "broken").status, 0);
    const refused = run("route", "repaired");
    assert.equal(refused.status, 1);
    assert.equal(refused.err, "inspect was entered 3 times: stop the run with route gave-up\n");
  }));

it("offers no outcome the loop cap would refuse", () =>
  withFlow(({ run, needed, script, task }) => {
    run("start", "auto");
    for (let round = 0; round < 2; round++) {
      run("route", "broken");
      run("route", "repaired");
    }
    run("route", "broken");
    assert.equal(needed().at(-2), `Next: node "${script}" "${task}" route gave-up once the phase reaches that outcome.`);
  }));

it("refuses to run a flow whose root graph has no done end, so a success route never goes unchecked", () =>
  withFlow(({ flow, run }) => {
    fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT.replaceAll("done", "shipped"));
    const refused = run("start", "auto");
    assert.equal(refused.status, 1);
    assert.match(refused.err, /SKILL\.md: end the success route at a root end with the id done\n$/u);
  }));

it("refuses to run a flow with a phase no outcome stops, so no open run can trap its worktree", () =>
  withFlow(({ flow, run }) => {
    fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT.replace("  inspect -->|blocked| blocked\n", ""));
    const refused = run("start", "auto");
    assert.equal(refused.status, 1);
    assert.match(refused.err, /SKILL\.md: give inspect an outcome that ends the run at a stop end\n$/u);
  }));

it("names the missing SKILL.md when the runtime sits outside a flow, not the task's flow.json", () =>
  withFlow(({ flow, run }) => {
    fs.rmSync(path.join(flow, "SKILL.md"));
    const refused = run("start", "auto");
    assert.equal(refused.status, 1);
    assert.equal(refused.err, `${path.join(flow, "SKILL.md")}: place the runtime in a flow folder holding its SKILL.md\n`);
  }));

it("refuses to run a flow whose entry routes nowhere", () =>
  withFlow(({ flow, run }) => {
    fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT.replace("  entry --> inspect\n", ""));
    const refused = run("start", "auto");
    assert.equal(refused.status, 1);
    assert.match(refused.err, /SKILL\.md: no route from entry\n$/u);
  }));

// A case-folding file system (macOS, Windows) lets one task folder be named in two spellings.
const FOLDS_CASE = fs.existsSync(__filename.toUpperCase());

it("knows its own run under a task path spelled in another case", { skip: !FOLDS_CASE && "this file system is case-sensitive" }, () =>
  withFlow(({ run, script, task, pointer }) => {
    run("start", "auto");
    const respelled = (...args) => spawnSync(process.execPath, [script, path.join(path.dirname(task), "TASK"), ...args], { encoding: "utf8", env: ENV });
    const routed = respelled("route", "broken");
    assert.equal(routed.status, 0, routed.stderr);
    assert.equal(respelled("route", "gave-up").status, 0);
    assert.equal(fs.existsSync(pointer), false);
  }));
