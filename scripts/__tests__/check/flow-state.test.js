const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { scratchRoot } = require("./helpers.js");

const SCRIPTS = path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate/scripts");
const { RUNTIME_FILES } = require(path.join(SCRIPTS, "scaffold-flow.cjs"));
// The repository's own git must never be reached from a scratch project.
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
  const root = fs.realpathSync(scratchRoot("flow-state-").root);
  if (git) spawnSync("git", ["init", "-q", root], { env: ENV });
  const flow = path.join(root, "skills", name);
  fs.mkdirSync(path.join(flow, "scripts", "custom"), { recursive: true });
  fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT);
  for (const file of RUNTIME_FILES) {
    fs.mkdirSync(path.dirname(path.join(flow, "scripts", file)), { recursive: true });
    fs.copyFileSync(path.join(SCRIPTS, file), path.join(flow, "scripts", file));
  }
  const task = path.join(root, "task");
  fs.mkdirSync(task);
  const script = path.join(flow, "scripts", "flow-state.cjs");
  const run = (...args) => {
    const result = spawnSync(process.execPath, [script, task, ...args], { encoding: "utf8", env: ENV });
    return { status: result.status, out: result.stdout, err: result.stderr };
  };
  const state = () => JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8"));
  /** Writes the run as the hook would: what the host shows and the calls it saw. */
  const pointer = path.join(root, ".git", "aidd-flow-run.json");
  /** The worktree's ledger: the open run and the proofs of its phase. */
  const ledger = () => JSON.parse(fs.readFileSync(pointer, "utf8"));
  /** Writes the ledger as the hook would: the kinds of call the host shows, then the calls it saw. */
  const prove = (kinds, ...calls) => {
    const now = ledger();
    const proofs = calls.map(([kind, id, fallback]) => ({ kind, id, ...(fallback ? { fallback } : {}) }));
    fs.writeFileSync(pointer, JSON.stringify({ ...now, kinds, calls: [...now.calls, ...proofs] }));
  };
  /** Notes what the host shows as the hook does right before a runtime command runs. */
  const shown = (kinds) => fs.writeFileSync(path.join(root, ".git", "aidd-flow-host.json"), JSON.stringify(kinds));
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
  return { root, flow, task, script, run, state, prove, shown, writePhase, pointer, ledger, other };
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

it("resumes an existing run instead of restarting it, keeping its proofs and ending its wait", () =>
  withFlow(({ run, state, prove, ledger, pointer }) => {
    run("start", "auto");
    run("route", "broken");
    prove(["skill", "agent"], ["agent", "reviewer"]);
    fs.writeFileSync(pointer, JSON.stringify({ ...ledger(), waiting: true }));
    assert.equal(run("start", "interactive").status, 0);
    assert.deepEqual([state().mode, state().at], ["auto", "repair"]);
    assert.deepEqual([ledger().calls, ledger().waiting], [[{ kind: "agent", id: "reviewer" }], undefined]);
  }));

it("points a resumed run's ledger at the flow as it is now, after a plugin upgrade moved it", () =>
  withFlow(({ run, ledger, pointer, flow }) => {
    run("start", "auto");
    fs.writeFileSync(pointer, JSON.stringify({ ...ledger(), flow: path.join(flow, "..", "gone") }));
    assert.equal(run("start", "auto").status, 0);
    assert.equal(ledger().flow, flow);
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

const INSPECT = `# 01 - Inspect

\`\`\`mermaid
flowchart TD
  entry(["Project root"])
  ticket[["/aidd-pm:01-ticket-info with the referenced ticket"]]
  review[["reviewer agent runs /aidd-dev:05-review on the setup"]]
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the outcome"]]
  audit[["/aidd-dev:04-audit on the project"]]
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

it("refuses an outcome while a call every path to it draws has no proof, naming each call", () =>
  withFlow(({ run, writePhase, prove, state }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"]);
    const result = run("route", "ready");
    assert.equal(result.status, 1);
    assert.deepEqual(result.err.trim().split("\n"), [
      "ready needs a proof of the call: reviewer agent runs /aidd-dev:05-review on the setup",
      "ready needs a proof of the call: reviewer agent runs /aidd-refine:02-challenge on the outcome",
    ]);
    assert.equal(state().at, "inspect");
  }));

it("accepts the outcome once the run holds a proof of each required call, one per call node", () =>
  withFlow(({ run, writePhase, prove, state }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"], ["agent", "reviewer"]);
    assert.equal(run("route", "ready").status, 1);
    prove(["skill", "agent"], ["agent", "aidd-orchestrator-reviewer"]);
    assert.equal(run("route", "ready").status, 0);
    assert.equal(state().at, "done");
  }));

it("never requires a call drawn on only some paths to the outcome", () =>
  withFlow(({ run, writePhase, prove }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "04-audit"], ["agent", "reviewer"], ["agent", "reviewer"]);
    assert.equal(run("route", "ready").status, 0);
  }));

it("accepts the host's default subagent for an agent call, never for a skill call", () =>
  withFlow(({ run, writePhase, prove }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["agent", "", true], ["agent", "", true]);
    assert.equal(run("route", "ready").err, "ready needs a proof of the call: /aidd-dev:04-audit on the project\n");
    prove(["skill", "agent"], ["skill", "aidd-dev-04-audit"]);
    assert.equal(run("route", "ready").status, 0);
  }));

it("enters each phase with no proof and no hold of its own", () =>
  withFlow(({ run, writePhase, prove, ledger, pointer }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"], ["agent", "reviewer"], ["agent", "reviewer"]);
    fs.writeFileSync(pointer, JSON.stringify({ ...ledger(), held: true, waiting: true }));
    assert.equal(run("route", "broken").status, 0);
    assert.deepEqual([ledger().calls, ledger().held, ledger().waiting], [[], undefined, undefined]);
  }));

it("routes as before and says the calls are unproven where the host showed no call kind", () =>
  withFlow(({ run, writePhase, shown }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    shown([]);
    run("start", "auto");
    const result = run("route", "ready");
    assert.equal(result.status, 0);
    assert.equal(result.out.split("\n")[0], "calls unproven on this host: reviewer agent runs /aidd-dev:05-review on the setup; reviewer agent runs /aidd-refine:02-challenge on the outcome; /aidd-dev:04-audit on the project");
  }));

it("routes with every call unproven where no hook ran at all", () =>
  withFlow(({ run, writePhase }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    const result = run("route", "ready");
    assert.equal(result.status, 0, result.err);
    assert.match(result.out, /^calls unproven on this host: /u);
  }));

it("reads what the host showed before the command ran, so a route chained to its start in one shell call is refused", () =>
  withFlow(({ run, writePhase, shown, root }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    shown(["skill", "agent"]);
    run("start", "auto");
    assert.match(run("route", "ready").err, /^ready needs a proof of the call: /u);
    assert.equal(fs.existsSync(path.join(root, ".git", "aidd-flow-host.json")), false, "a later command must not read a stale note");
  }));

it("re-claims a run whose ledger was lost, so its route has to prove its calls again", () =>
  withFlow(({ run, writePhase, prove, shown, pointer, task, ledger }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"], ["agent", "reviewer"], ["agent", "reviewer"]);
    fs.rmSync(pointer);
    shown(["skill", "agent"]);
    assert.match(run("route", "ready").err, /^ready needs a proof of the call: /u);
    assert.deepEqual([ledger().task, ledger().calls], [task, []]);
  }));

it("refuses route, wait and next of a run whose worktree another task's open run took over", () =>
  withFlow(({ run, other, task }) => {
    run("start", "auto");
    fs.renameSync(task, `${task}.away`);
    const started = other("start", "auto");
    assert.equal(started.status, 0, started.err);
    fs.renameSync(`${task}.away`, task);
    for (const args of [["route", "ready"], ["wait"], ["next"]]) {
      const refused = run(...args);
      assert.equal(refused.status, 1, args.join(" "));
      assert.ok(refused.err.startsWith(`${started.task} holds this worktree's open check-project run at inspect`), refused.err);
    }
  }));

it("keeps holding the worktree for another task's run whose flow it cannot read", () =>
  withFlow(({ run, other, ledger, pointer, flow }) => {
    run("start", "auto");
    fs.writeFileSync(pointer, JSON.stringify({ ...ledger(), flow: path.join(flow, "..", "gone") }));
    const refused = other("start", "auto");
    assert.equal(refused.status, 1);
    assert.match(refused.err, /holds this worktree's open run/u);
  }));

it("leaves unproven, never missing, a call of a kind the host does not show", () =>
  withFlow(({ run, writePhase, prove }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill"], ["skill", "aidd-dev:04-audit"]);
    const result = run("route", "ready");
    assert.equal(result.status, 0);
    assert.match(result.out, /^calls unproven on this host: reviewer agent runs \/aidd-dev:05-review on the setup; reviewer agent runs/u);
  }));

it("points the repository at the open run, and a terminal route clears it", () =>
  withFlow(({ run, pointer, task, flow }) => {
    run("start", "auto");
    assert.deepEqual(JSON.parse(fs.readFileSync(pointer, "utf8")), { task, flow, owner: "project", calls: [] });
    run("route", "broken");
    assert.ok(fs.existsSync(pointer));
    run("route", "repaired");
    run("route", "ready");
    assert.equal(fs.existsSync(pointer), false);
  }));

it("runs outside git, with no pointer to write", () =>
  withFlow(({ run, root }) => {
    assert.equal(run("start", "auto").status, 0);
    assert.equal(run("route", "ready").status, 0);
    assert.equal(fs.existsSync(path.join(root, ".git")), false);
  }, undefined, false));

it("marks the run waiting only in a phase that draws a wait, until the next route", () =>
  withFlow(({ run, writePhase, ledger }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    writePhase("actions/02-repair.md", REPAIR);
    run("start", "auto");
    assert.equal(run("wait").status, 0);
    assert.equal(ledger().waiting, true);
    run("route", "broken");
    assert.equal(ledger().waiting, undefined);
    const refused = run("wait");
    assert.equal(refused.status, 1);
    assert.match(refused.err, /repair draws no wait for the user/u);
  }));

it("tells a phase drawing a wait to run wait before asking the user", () =>
  withFlow(({ run, writePhase, script, task }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    const out = run("start", "auto").out.trim().split("\n");
    assert.equal(out.at(-1), `Right before asking the user, run node "${script}" "${task}" wait.`);
  }));

it("names, for an open run, what each outcome still needs and the command that ends the phase", () =>
  withFlow(({ run, writePhase, prove, script, task }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"]);
    assert.deepEqual(run("next").out.trim().split("\n"), [
      "The check-project run is open at inspect: finish the phase before ending the turn.",
      "- ready still needs: reviewer agent runs /aidd-dev:05-review on the setup; reviewer agent runs /aidd-refine:02-challenge on the outcome",
      "- broken still needs: reviewer agent runs /aidd-dev:05-review on the setup; reviewer agent runs /aidd-refine:02-challenge on the outcome",
      `Next: node "${script}" "${task}" route <ready|broken|blocked> once the phase reaches that outcome, or node "${script}" "${task}" wait right before asking the user.`,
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
  inspect -->|blocked| blocked
  verify -->|verified| done
  verify -->|blocked| blocked
\`\`\`
`;

const VERIFY = INSPECT.replace("# 01 - Inspect", "# 02 - Verify").replaceAll("ready", "verified");

/** The staged flow: `done` is reached through both phases, `blocked` from the first. */
function staged({ flow, writePhase }) {
  fs.writeFileSync(path.join(flow, "SKILL.md"), STAGED);
  writePhase("actions/01-inspect.md", INSPECT);
  writePhase("actions/02-verify.md", VERIFY);
}

it("lets a run stop at a stopping end with no proof, while its success end keeps every required proof", () =>
  withFlow((made) => {
    staged(made);
    const { run, prove, state } = made;
    run("start", "auto");
    prove(["skill", "agent"]);
    assert.equal(run("route", "ready").status, 1);
    const stopped = run("route", "blocked");
    assert.equal(stopped.status, 0, stopped.err);
    assert.equal(state().at, "blocked");
  }));

it("keeps gating the success end, reached from the last phase", () =>
  withFlow((made) => {
    staged(made);
    const { run, prove } = made;
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"], ["agent", "reviewer"], ["agent", "reviewer"]);
    assert.equal(run("route", "ready").status, 0);
    prove(["skill", "agent"]);
    assert.match(run("route", "verified").err, /verified needs a proof of the call/u);
    assert.equal(run("route", "blocked").status, 0);
  }));

it("lists no missing call for an outcome that stops the run", () =>
  withFlow((made) => {
    staged(made);
    const { run, prove } = made;
    run("start", "auto");
    prove(["skill", "agent"]);
    const lines = run("next").out.trim().split("\n");
    assert.ok(lines.some((line) => line.startsWith("- ready still needs:")));
    assert.ok(!lines.some((line) => line.startsWith("- blocked")));
  }));

it("drops the ledger of a run whose task folder is gone, so a new start claims the worktree and proves its calls", () =>
  withFlow(({ run, other, ledger, prove, writePhase, task }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    fs.rmSync(task, { recursive: true });
    const started = other("start", "auto");
    assert.equal(started.status, 0, started.err);
    assert.equal(ledger().task, started.task);
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"]);
    assert.match(other("route", "ready").err, /ready needs a proof of the call: reviewer agent runs \/aidd-dev:05-review/u);
    prove(["skill", "agent"], ["agent", "reviewer"], ["agent", "reviewer"]);
    assert.equal(other("route", "ready").status, 0);
  }));

it("drops the ledger of another task's run once it ended, so a new start claims the worktree", () =>
  withFlow(({ run, other, ledger, pointer, state }) => {
    run("start", "auto");
    const left = ledger();
    run("route", "blocked");
    assert.equal(state().at, "blocked");
    // A ledger an ended run left behind, as a writer killed before it dropped it would.
    fs.writeFileSync(pointer, JSON.stringify(left));
    const started = other("start", "auto");
    assert.equal(started.status, 0, started.err);
    assert.equal(ledger().task, started.task);
  }));

it("never takes a user agent named like a host default for a default subagent", () =>
  withFlow(({ run, writePhase, prove }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"], ["agent", "general"], ["agent", "worker"]);
    assert.equal(run("route", "ready").status, 1);
  }));

it("proves an agent call by its exact name or its plugin-qualified name, never by a name merely ending with it", () =>
  withFlow(({ run, writePhase, prove }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"], ["agent", "code-reviewer"], ["agent", "peer-reviewer"]);
    assert.equal(run("route", "ready").status, 1);
    prove(["skill", "agent"], ["agent", "aidd-orchestrator-reviewer"], ["agent", "reviewer"]);
    assert.equal(run("route", "ready").status, 0);
  }));

const BARE = INSPECT.replace("/aidd-dev:04-audit on the project", "/04-audit on the project");

it("proves a call to a skill named without its plugin by the host's plugin-joined id", () =>
  withFlow(({ run, writePhase, prove }) => {
    writePhase("actions/01-inspect.md", BARE);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev-04-audit"], ["agent", "reviewer"], ["agent", "reviewer"]);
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
  verify -->|verified| done
  verify -->|blocked| failed
\`\`\`
`;

it("keeps gating every route to the done end, even a shortcut, and lets any other end stop the run", () =>
  withFlow(({ flow, run, writePhase, prove }) => {
    fs.writeFileSync(path.join(flow, "SKILL.md"), SHORTCUT);
    writePhase("actions/01-inspect.md", INSPECT);
    writePhase("actions/02-verify.md", VERIFY);
    run("start", "auto");
    prove(["skill", "agent"]);
    assert.match(run("route", "ready").err, /ready needs a proof of the call/u);
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"]);
    assert.equal(run("route", "blocked").status, 0);
    assert.equal(run("route", "blocked").status, 0);
  }));

it("refuses to start a run while another task's open run holds the worktree, naming how to stop it", () =>
  withFlow(({ run, other, task, script }) => {
    run("start", "auto");
    const refused = other("start", "auto");
    assert.equal(refused.status, 1);
    assert.ok(refused.err.includes(`${task} holds this worktree's open check-project run at inspect`), refused.err);
    assert.ok(refused.err.includes(`node "${script}" "${task}" route <blocked>`), refused.err);
  }));

/** The lock every flow write of the worktree takes, in its git dir so a crash never leaves it in the task folder. @param {string} root */
const lockOf = (root) => path.join(root, ".git", "aidd-flow-run.lock");

it("takes over a lock whose writer died", () =>
  withFlow(({ run, root }) => {
    const dead = spawnSync(process.execPath, ["-e", ""]).pid;
    fs.writeFileSync(lockOf(root), String(dead));
    assert.equal(run("start", "auto").status, 0);
  }));

it("takes over a lock naming no writer: a writer of the runtime creates it whole", () =>
  withFlow(({ run, root }) => {
    fs.writeFileSync(lockOf(root), "");
    assert.equal(run("start", "auto").status, 0);
    assert.equal(fs.existsSync(lockOf(root)), false);
  }));

// Signalling pid 1 as a user answers EPERM: a live process of another user. Windows and root have no such pid.
const OTHER_USERS_PID = 1;
const live = [["a live writer", process.pid]];
if (process.platform !== "win32" && process.getuid?.() !== 0) live.push(["another user's live writer", OTHER_USERS_PID]);
for (const [held, pid] of live) {
  it(`waits on a lock held by ${held}, then refuses naming it`, () =>
    withFlow(({ run, root }) => {
      fs.writeFileSync(lockOf(root), String(pid));
      const refused = run("start", "auto");
      assert.equal(refused.status, 1);
      // On Windows git names the git dir by its long path, the scratch root may be its short one.
      assert.ok(refused.err.includes(`${path.basename(lockOf(root))} is held by another writer`), refused.err);
      assert.equal(fs.readFileSync(lockOf(root), "utf8"), String(pid), "a live writer's lock stays");
    }));
}

const REPORTED = INSPECT.replace("reviewer agent runs /aidd-dev:05-review on the setup", "reviewer agent runs /aidd-dev:05-review on the setup into review.md");

it("refuses a proven call whose declared report is not in the task folder, then accepts it once written", () =>
  withFlow(({ run, writePhase, prove, task }) => {
    writePhase("actions/01-inspect.md", REPORTED);
    run("start", "auto");
    prove(["skill", "agent"], ["skill", "aidd-dev:04-audit"], ["agent", "reviewer"], ["agent", "reviewer"]);
    assert.equal(run("route", "ready").err, "ready needs its report review.md in the task folder: reviewer agent runs /aidd-dev:05-review on the setup into review.md\n");
    fs.writeFileSync(path.join(task, "review.md"), "# Review\n");
    assert.equal(run("route", "ready").status, 0);
  }));

it("requires a declared report even on a host that shows no call", () =>
  withFlow(({ run, writePhase }) => {
    writePhase("actions/01-inspect.md", REPORTED);
    run("start", "auto");
    assert.match(run("route", "ready").err, /^ready needs its report review\.md in the task folder: /u);
  }));

it("never waives a missing skill proof because an agent ran", () =>
  withFlow(({ run, writePhase, prove }) => {
    writePhase("actions/01-inspect.md", INSPECT);
    run("start", "auto");
    prove(["skill", "agent"], ["agent", "reviewer"], ["agent", "reviewer"]);
    assert.equal(run("route", "ready").err, "ready needs a proof of the call: /aidd-dev:04-audit on the project\n");
  }));

it("accepts wait in any phase of an interactive run, and offers it at the turn end", () =>
  withFlow(({ run, writePhase, script, task }) => {
    writePhase("actions/02-repair.md", REPAIR);
    run("start", "interactive");
    run("route", "broken");
    assert.equal(run("wait").status, 0);
    assert.ok(run("next").out.includes(`or node "${script}" "${task}" wait right before asking the user`));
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
    assert.equal(refused.err, "inspect was entered 3 times: stop the run with route <gave-up>\n");
  }));
