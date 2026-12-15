const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");
const { scratchRoot } = require("./helpers.js");

const GENERATE = path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate");
const { RUNTIME_FILES } = require(path.join(GENERATE, "scripts/scaffold-flow.cjs"));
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
  publish["actions/03-publish.md"]
  done([Verified])
  blocked([Missing input])
  entry --> inspect
  inspect -->|ready| publish
  inspect -->|broken| repair
  inspect -->|blocked| blocked
  repair -->|repaired| inspect
  repair -->|gave-up| blocked
  publish -->|opened| done
  publish -->|stopped| blocked
\`\`\`
`;
const phase = (title, nodes, edges) => `# ${title}\n\n\`\`\`mermaid\nflowchart TD\n  entry(["In"])\n${nodes.map((row) => `  ${row}\n`).join("")}${edges.map((row) => `  ${row}\n`).join("")}\`\`\`\n`;
const PHASES = {
  "actions/01-inspect.md": phase("01 - Inspect", ['look[["/aidd-dev:03-assert on the project into inspect.md"]]', "ready([ready])", "broken([broken])", "blocked([blocked])"], ["entry --> look", "look -->|ok| ready", "look -->|bad| broken", "look -->|none| blocked"]),
  "actions/02-repair.md": phase("02 - Repair", ['fix["Repair what is broken"]', "repaired([repaired])", "gave-up([gave-up])"], ["entry --> fix", "fix -->|fixed| repaired", "fix -->|stuck| gave-up"]),
  "actions/03-publish.md": phase("03 - Publish", ['ship["Write the summary into summary.md"]', "opened([opened])", "stopped([stopped])"], ["entry --> ship", "ship -->|written| opened", "ship -->|failed| stopped"]),
};

/** A flow folder holding the shipped runtime, and an empty task folder, in a git repository unless `git` is false. */
function fixture(name = "check-project", git = true) {
  // The runtime knows a task by its canonical path: on Windows the long, cased form of the scratch root.
  const made = scratchRoot("flow-state-");
  const root = fs.realpathSync.native(made.root);
  if (git) spawnSync("git", ["init", "-q", root], { env: ENV });
  const flow = path.join(root, "skills", name);
  for (const file of RUNTIME_FILES) {
    fs.mkdirSync(path.dirname(path.join(flow, file)), { recursive: true });
    fs.copyFileSync(path.join(GENERATE, file), path.join(flow, file));
  }
  fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT);
  for (const [file, text] of Object.entries(PHASES)) {
    fs.mkdirSync(path.dirname(path.join(flow, file)), { recursive: true });
    fs.writeFileSync(path.join(flow, file), text);
  }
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
  return { root, flow, task, run, runIn, state, report };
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

describe("flow state", () => {
  it("starts at the entry's phase, records each drawn route, and refuses any route once ended", () =>
    withFlow(({ run, state, report }) => {
      assert.equal(run("start", "auto").status, 0);
      assert.deepEqual(state(), { flow: "check-project", mode: "auto", at: "inspect", route: [], attempt: 1 });
      report("inspect.md");
      assert.equal(run("route", "broken").status, 0);
      assert.equal(run("route", "repaired").status, 0);
      assert.equal(run("route", "ready").status, 0);
      report("summary.md");
      assert.equal(run("route", "opened").status, 0);
      assert.deepEqual(state().route, [
        { phase: "inspect", outcome: "broken" },
        { phase: "repair", outcome: "repaired" },
        { phase: "inspect", outcome: "ready" },
        { phase: "publish", outcome: "opened" },
      ]);
      assert.equal(state().at, "done");
      assert.equal(run("route", "broken").status, 1);
    }));

  it("tells the caller once, on reaching the success end and not on a stop end", () =>
    withFlow(({ run, report }) => {
      const sentence = JSON.parse(fs.readFileSync(path.join(GENERATE, "scripts/messages.json"), "utf8"))["run-ended"];
      run("start", "auto");
      report("inspect.md", "summary.md");
      assert.equal(run("route", "ready").out.includes(sentence), false);
      const ended = run("route", "opened");
      assert.equal(ended.out.trim().split("\n").length, 2);
      assert.equal(ended.out.trim().split("\n").at(-1), sentence);
    }));

  it("says nothing more on a stop end", () =>
    withFlow(({ run }) => {
      run("start", "auto");
      assert.equal(run("route", "blocked").out.trim().split("\n").length, 1);
    }));

  it("lists each call of the phase it enters, so a model sees them before acting", () =>
    withFlow(({ run }) => {
      const started = run("start", "auto");
      assert.match(started.out, /actions\/01-inspect\.md/u);
      assert.match(started.out, /\/aidd-dev:03-assert on the project into inspect\.md/u);
      assert.doesNotMatch(run("route", "broken").out, /- \//u);
    }));

  it("has each call answer its own questions with an assumption when the run is auto, from the run's mode and not the argument", () =>
    withFlow(({ run, task }) => {
      assert.doesNotMatch(run("start", "interactive").out, /auto/u);
      fs.rmSync(path.join(task, "flow.json"));
      assert.match(run("start", "auto").out, /03-assert on the project into inspect\.md, answering any question it asks with an assumption/u);
      assert.match(run("start", "interactive").out, /answering any question/u);
    }));

  it("ends each phase brief with the exact command that closes the phase, so a long run still knows how to route on", () =>
    withFlow(({ flow, task, run, report }) => {
      const close = (outcomes) => `End the phase with: node "${path.join(flow, "scripts", "flow-state.cjs")}" "${task}" route <${outcomes}>`;
      assert.equal(run("start", "auto").out.trimEnd().split("\n").at(-1), close("ready|broken|blocked"));
      report("inspect.md");
      assert.equal(run("route", "broken").out.trimEnd().split("\n").at(-1), close("repaired|gave-up"));
      assert.equal(run("start", "auto").out.trimEnd().split("\n").at(-1), close("repaired|gave-up"));
    }));

  it("lists the calls of the phase a resumed run stands in", () =>
    withFlow(({ run }) => {
      run("start", "interactive");
      const resumed = run("start", "interactive");
      assert.match(resumed.out, /resumed at inspect/u);
      assert.match(resumed.out, /03-assert on the project into inspect\.md/u);
    }));

  it("refuses repeated on a phase's first entry, naming why, and takes it once the phase was entered before", () =>
    withFlow(({ flow, run, state, report }) => {
      fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT.replace("inspect -->|broken| repair", "inspect -->|broken| repair\n  inspect -->|repeated| publish"));
      run("start", "auto");
      report("inspect.md");
      const refused = run("route", "repeated");
      assert.equal(refused.status, 1);
      assert.match(refused.err, /inspect was not repaired yet/u);
      assert.equal(state().at, "inspect");
      run("route", "broken");
      run("route", "repaired");
      assert.equal(run("route", "repeated").status, 0);
    }));

  it("refuses an outcome the graph does not draw, listing the drawn ones", () =>
    withFlow(({ run, state }) => {
      run("start", "auto");
      const result = run("route", "repaired");
      assert.equal(result.status, 1);
      assert.match(result.err, /ready, broken, blocked/u);
      assert.equal(state().at, "inspect");
    }));

  it("refuses a route into a phase entered three times, until a stop outcome ends the run", () =>
    withFlow(({ run, state, report }) => {
      run("start", "auto");
      report("inspect.md");
      for (let loop = 0; loop < 2; loop++) {
        assert.equal(run("route", "broken").status, 0);
        assert.equal(run("route", "repaired").status, 0);
      }
      assert.equal(run("route", "broken").status, 0);
      const capped = run("route", "repaired");
      assert.equal(capped.status, 1);
      assert.match(capped.err, /route <gave-up>|route gave-up/u);
      assert.equal(state().at, "repair");
      assert.equal(run("route", "gave-up").status, 0);
      assert.equal(state().at, "blocked");
    }));

  it("resumes its own run whatever host prefix the flow folder carries, and restarts an ended one as a new attempt", () =>
    withFlow(({ task, run, state }) => {
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "03-check-project", mode: "auto", at: "repair", route: [], attempt: 1 }));
      const resumed = run("start", "interactive");
      assert.equal(resumed.status, 0);
      assert.deepEqual([state().mode, state().at, state().attempt], ["auto", "repair", 1]);
      run("route", "gave-up");
      assert.equal(run("start", "interactive").status, 0);
      assert.deepEqual([state().mode, state().at, state().route, state().attempt], ["interactive", "inspect", [], 2]);
    }, "aidd-orchestrator-03-check-project"));

  it("leaves a task folder holding another flow's run to that flow", () =>
    withFlow(({ task, run }) => {
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "01-other", mode: "auto", at: "inspect", route: [], attempt: 1 }));
      assert.equal(run("start", "auto").status, 1);
      assert.equal(run("route", "ready").status, 1);
      assert.equal(JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8")).flow, "01-other");
    }));

  it("refuses as usage, with exit 2, a malformed call, an unknown command or the project root as task folder", () =>
    withFlow(({ run, runIn, root }) => {
      assert.equal(run("route", "ready").status, 1);
      run("start", "auto");
      for (const args of [["start", "fast"], ["route"], ["route", "ready", "extra"], ["start", "auto", "extra"], ["wait"]]) assert.equal(run(...args).status, 2, args.join(" "));
      assert.equal(runIn(root, "start", "auto").status, 2);
      assert.equal(fs.existsSync(path.join(root, "flow.json")), false);
    }));

  it("names a corrupt flow.json or a lost phase without a stack trace", () =>
    withFlow(({ run, task, state }) => {
      run("start", "auto");
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ ...state(), at: "gone" }));
      assert.equal(run("route", "ready").status, 1);
      fs.writeFileSync(path.join(task, "flow.json"), "{");
      const result = run("route", "ready");
      assert.equal(result.status, 1);
      assert.doesNotMatch(result.err, /\n\s+at /u);
    }));

  it("refuses a flow whose graph cannot be run, naming the file and the row", () =>
    withFlow(({ flow, run }) => {
      fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT.replace("  publish -->|opened| done\n", ""));
      const result = run("start", "auto");
      assert.equal(result.status, 1);
      assert.match(result.err, /SKILL\.md/u);
    }));
});

describe("flow state reports", () => {
  it("refuses to leave a phase while a report its nodes declare is missing, and takes the route once it is there", () =>
    withFlow(({ run, state, report }) => {
      run("start", "auto");
      const refused = run("route", "ready");
      assert.equal(refused.status, 1);
      assert.match(refused.err, /inspect\.md/u);
      assert.equal(state().at, "inspect");
      report("inspect.md");
      assert.equal(run("route", "ready").status, 0);
    }));

  it("refuses the publish route while a report of an earlier phase is missing", () =>
    withFlow(({ run, task, report }) => {
      run("start", "auto");
      report("inspect.md");
      run("route", "ready");
      report("summary.md");
      fs.rmSync(path.join(task, "inspect.md"));
      const refused = run("route", "opened");
      assert.equal(refused.status, 1);
      assert.match(refused.err, /inspect\.md/u);
      assert.doesNotMatch(refused.err, /summary\.md/u);
      report("inspect.md");
      assert.equal(run("route", "opened").status, 0);
    }));

  it("lets a run stop from a phase without its reports", () =>
    withFlow(({ run, state }) => {
      run("start", "auto");
      assert.equal(run("route", "blocked").status, 0);
      assert.equal(state().at, "blocked");
    }));
});

describe("flow state copies", () => {
  const COPYING = phase("01 - Inspect", ['note["Write the request verbatim into ticket.md"]', 'copy["Copy ticket.md verbatim into inspect.md, then any refusal"]', "ready([ready])", "broken([broken])", "blocked([blocked])"], ["entry --> note", "note --> copy", "copy -->|ok| ready", "copy -->|bad| broken", "copy -->|none| blocked"]);
  const copying = (test) =>
    withFlow((made) => {
      fs.writeFileSync(path.join(made.flow, "actions/01-inspect.md"), COPYING);
      made.run("start", "auto");
      test(made);
    });
  const write = (task, name, text) => fs.writeFileSync(path.join(task, name), text);

  it("takes the route once the copy holds the original verbatim, and nothing but it", () =>
    copying(({ run, task, state }) => {
      write(task, "ticket.md", "Fix the login\nbutton.\n");
      write(task, "inspect.md", "# Source\n\nFix the login\nbutton.\n\nDone when it works.\n");
      assert.equal(run("route", "ready").status, 0);
      assert.equal(state().at, "publish");
    }));

  it("refuses the route while the copy rewords or drops the original, naming both files", () =>
    copying(({ run, task, state }) => {
      write(task, "ticket.md", "Fix the login\nbutton.\n");
      for (const copy of ["# Source\n\nFix the login button.\n", "# Source\n\nFix the login\n", ""]) {
        write(task, "inspect.md", copy);
        const refused = run("route", "ready");
        assert.equal(refused.status, 1, JSON.stringify(copy));
        assert.match(refused.err, /ticket\.md/u);
        assert.match(refused.err, /inspect\.md/u);
        assert.equal(state().at, "inspect");
      }
    }));

  it("refuses a copy of an empty original, which proves nothing", () =>
    copying(({ run, task }) => {
      write(task, "ticket.md", "\n");
      write(task, "inspect.md", "# Source\n");
      assert.equal(run("route", "ready").status, 1);
    }));

  it("lets a run stop without its copy", () =>
    copying(({ run, task, state }) => {
      write(task, "ticket.md", "Fix it\n");
      write(task, "inspect.md", "other\n");
      assert.equal(run("route", "blocked").status, 0);
      assert.equal(state().at, "blocked");
    }));
});
