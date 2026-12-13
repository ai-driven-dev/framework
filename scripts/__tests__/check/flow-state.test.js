const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { scratchRoot } = require("./helpers.js");

const SCRIPTS = path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate/scripts");
const { RUNTIME_FILES, runtimeSource } = require(path.join(SCRIPTS, "scaffold-flow.cjs"));
// No git of this repository reaches a temp run.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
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
  for (const file of RUNTIME_FILES) {
    fs.mkdirSync(path.dirname(path.join(flow, "scripts", file)), { recursive: true });
    fs.copyFileSync(path.join(SCRIPTS, runtimeSource(file)), path.join(flow, "scripts", file));
  }
  fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT);
  const task = path.join(root, "task");
  fs.mkdirSync(task);
  const script = path.join(flow, "scripts", "flow-state.cjs");
  const runIn = (folder, ...args) => {
    const result = spawnSync(process.execPath, [script, folder, ...args], { encoding: "utf8", env: ENV });
    return { status: result.status, out: result.stdout, err: result.stderr };
  };
  const run = (...args) => runIn(task, ...args);
  const state = () => JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8"));
  const report = (...names) => names.forEach((name) => fs.writeFileSync(path.join(task, name), "# Report\n"));
  const writeFile = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(flow, file)), { recursive: true });
    fs.writeFileSync(path.join(flow, file), text);
  };
  return { root, flow, task, script, run, runIn, state, report, writeFile };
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

it("starts at the entry's phase, records each drawn route, and refuses any route once ended", () =>
  withFlow(({ run, state }) => {
    assert.equal(run("start", "auto").status, 0);
    assert.deepEqual(state(), { flow: "check-project", mode: "auto", at: "inspect", route: [], attempt: 1 });
    assert.equal(run("route", "broken").status, 0);
    assert.equal(run("route", "repaired").status, 0);
    assert.deepEqual(state().route, [
      { phase: "inspect", outcome: "broken" },
      { phase: "repair", outcome: "repaired" },
    ]);
    assert.equal(run("route", "ready").status, 0);
    assert.equal(state().at, "done");
    assert.match(run("route", "broken").err, /the run ended at done/u);
  }));

it("refuses an outcome the graph does not draw, listing the drawn ones", () =>
  withFlow(({ run, state }) => {
    run("start", "auto");
    const result = run("route", "repaired");
    assert.equal(result.status, 1);
    assert.match(result.err, /repaired is not a route of inspect: use ready, broken, blocked/u);
    assert.equal(state().at, "inspect");
  }));

it("resumes its own run whatever host prefix the flow folder carries, and restarts an ended one as a new attempt", () =>
  withFlow(({ task, run, state }) => {
    fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "03-check-project", mode: "auto", at: "repair", route: [], attempt: 1 }));
    assert.deepEqual(run("start", "interactive"), { status: 0, out: "resumed at repair, keeping mode auto\n", err: "" });
    run("route", "gave-up");
    assert.equal(run("start", "interactive").status, 0);
    assert.deepEqual([state().mode, state().at, state().route, state().attempt], ["interactive", "inspect", [], 2]);
  }, "aidd-orchestrator-03-check-project"));

it("refuses as usage, with exit 2, a malformed call, an unknown command or the project root as task folder", () =>
  withFlow(({ run, runIn, root }) => {
    assert.match(run("route", "ready").err, /start the run first/u);
    run("start", "auto");
    for (const args of [["start", "fast"], ["route"], ["route", "ready", "extra"], ["start", "auto", "extra"], ["wait"]]) {
      const result = run(...args);
      assert.equal(result.status, 2, args.join(" "));
      assert.match(result.err, /usage: flow-state\.cjs/u);
    }
    assert.match(runIn(root, "start", "auto").err, /not a task folder/u);
    assert.equal(fs.existsSync(path.join(root, "flow.json")), false);
  }));

it("names a corrupt flow.json or a lost phase without a stack trace", () =>
  withFlow(({ run, task, state }) => {
    run("start", "auto");
    fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ ...state(), at: "gone" }));
    assert.match(run("route", "ready").err, /the recorded phase gone is not in the graph/u);
    fs.writeFileSync(path.join(task, "flow.json"), "{");
    const result = run("route", "ready");
    assert.equal(result.status, 1);
    assert.match(result.err, /flow\.json is not valid JSON/u);
    assert.doesNotMatch(result.err, /at /u);
  }));

for (const args of [["start", "auto"], ["route", "broken"]]) {
  it(`refuses ${args[0]} on another flow's run and leaves it untouched`, () =>
    withFlow(({ task, run }) => {
      const foreign = `${JSON.stringify({ flow: "01-sdlc", mode: "auto", at: "inspect", route: [] })}\n`;
      fs.writeFileSync(path.join(task, "flow.json"), foreign);
      const result = run(...args);
      assert.equal(result.status, 1);
      assert.match(result.err, /holds a run of 01-sdlc/u);
      assert.equal(fs.readFileSync(path.join(task, "flow.json"), "utf8"), foreign);
    }));
}

for (const [broken, graph, refusal] of [
  ["not TD", (root) => root.replace("flowchart TD", "flowchart LR"), /SKILL\.md: line 1: write a Mermaid flowchart TD\n$/u],
  ["a node declared twice", (root) => root.replace("  done([Verified])", "  done([Verified])\n  done([Again])"), /SKILL\.md: line \d+: declare done only once\n$/u],
  ["no done end", (root) => root.replaceAll("done", "shipped"), /SKILL\.md: end the success route at a root end with the id done\n$/u],
  ["a phase no outcome stops", (root) => root.replace("  inspect -->|blocked| blocked\n", ""), /SKILL\.md: give inspect an outcome that ends the run at a stop end\n$/u],
  ["an entry routing nowhere", (root) => root.replace("  entry --> inspect\n", ""), /SKILL\.md: no route from entry\n$/u],
]) {
  it(`refuses to run a flow whose root graph has ${broken}, in the contract's words`, () =>
    withFlow(({ flow, run }) => {
      fs.writeFileSync(path.join(flow, "SKILL.md"), graph(ROOT));
      const refused = run("start", "auto");
      assert.equal(refused.status, 1);
      assert.match(refused.err, refusal);
    }));
}

it("names the missing SKILL.md when the runtime sits outside a flow", () =>
  withFlow(({ flow, run }) => {
    fs.rmSync(path.join(flow, "SKILL.md"));
    assert.equal(run("start", "auto").err, `${path.join(flow, "SKILL.md")}: place the runtime in a flow folder holding its SKILL.md\n`);
  }));

it("words what it prints, and how it was misused, from the flow's contract alone", () =>
  withFlow(({ flow, run }) => {
    const contract = path.join(flow, "scripts", "flow-contract.json");
    const words = JSON.parse(fs.readFileSync(contract, "utf8"));
    for (const name of Object.keys(words.messages)) words.messages[name] = `<${name}>`;
    fs.writeFileSync(contract, JSON.stringify(words));
    assert.equal(run("start", "auto").out, "<run-started>\n");
    assert.equal(run("start").err, "<misuse-start>\n<usage>\n");
    assert.equal(run("route", "sideways").err, "<run-unknown-outcome>\n");
    assert.equal(run("route", "broken").out, "<run-routed>\n");
  }));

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

it("names the phase a route enters and each call it draws, one wrapped label as one line", () =>
  withFlow(({ run, writeFile }) => {
    writeFile("actions/01-inspect.md", REPAIR.replace("# 02 - Repair", "# 01 - Inspect").replace(" on the findings", "<br/>on the findings"));
    writeFile("actions/02-repair.md", REPAIR.replace('  fix[["executor agent runs /aidd-dev:02-implement on the findings"]]\n', '  fix["Fix the setup"]\n'));
    assert.equal(run("start", "auto").out, "started at inspect\nRead actions/01-inspect.md, then run each of these calls on the route you take:\n- executor agent runs /aidd-dev:02-implement on the findings\n");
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

for (const git of [true, false]) {
  it(`refuses an outcome while a report a call on every path to it declares is missing, naming each, ${git ? "in" : "outside"} git`, () =>
    withFlow(({ run, writeFile, report, state, task }) => {
      writeFile("actions/01-inspect.md", INSPECT);
      run("start", "auto");
      assert.deepEqual(run("route", "ready").err.trim().split("\n"), [
        "ready needs review.md in the task folder: reviewer agent runs /aidd-dev:05-review on the setup into review.md",
        "ready needs challenge.md in the task folder: reviewer agent runs /aidd-refine:02-challenge on the outcome into challenge.md",
      ]);
      report("review.md");
      assert.equal(run("route", "ready").status, 1);
      report("challenge.md");
      assert.equal(run("route", "ready").status, 0);
      assert.equal(state().at, "done");
      // ticket.md is drawn on only one path to ready, so it is never required
      assert.equal(fs.existsSync(path.join(task, "ticket.md")), false);
    }, undefined, git));
}

it("needs nothing from a call that declares no report", () =>
  withFlow(({ run, writeFile }) => {
    writeFile("actions/01-inspect.md", INSPECT.replaceAll(/ into [a-z]+\.md/gu, ""));
    run("start", "auto");
    assert.equal(run("route", "ready").status, 0);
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

const VERIFY = INSPECT.replace("# 01 - Inspect", "# 02 - Verify").replaceAll("ready", "verified");

it("gates every route to the done end, a shortcut too, and lets any other end stop the run without reports", () =>
  withFlow(({ flow, run, writeFile }) => {
    fs.writeFileSync(path.join(flow, "SKILL.md"), SHORTCUT);
    writeFile("actions/01-inspect.md", INSPECT);
    writeFile("actions/02-verify.md", VERIFY);
    run("start", "auto");
    assert.match(run("route", "ready").err, /^ready needs review\.md in the task folder/u);
    assert.equal(run("route", "blocked").status, 0);
    assert.match(run("route", "verified").err, /^verified needs review\.md in the task folder/u);
    assert.equal(run("route", "blocked").status, 0);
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

it("keeps a run in its task folder alone, writing nothing to the git dir", () =>
  withFlow(({ root, run }) => {
    run("start", "interactive");
    run("route", "broken");
    assert.deepEqual(fs.readdirSync(path.join(root, ".git")).filter((name) => name.startsWith("aidd-")), []);
  }));

// A case-folding file system (macOS, Windows) lets one task folder be named in two spellings.
const FOLDS_CASE = fs.existsSync(__filename.toUpperCase());

it("knows its own run under a task path spelled in another case", { skip: !FOLDS_CASE && "this file system is case-sensitive" }, () =>
  withFlow(({ runIn, run, task, state }) => {
    run("start", "auto");
    const respelled = path.join(path.dirname(task), "TASK");
    assert.equal(runIn(respelled, "route", "broken").status, 0);
    assert.equal(state().at, "repair");
  }));
