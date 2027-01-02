const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");
const { scratchRoot } = require("./helpers.js");

const GENERATE = path.resolve(__dirname, "../../../plugins/aidd-context/skills/15-flow-generate");
const { RUNTIME_FILES } = require(path.join(GENERATE, "scripts/scaffold-flow.cjs"));
const { fill } = require(path.join(GENERATE, "scripts/custom/flow-graph.cjs"));
const MESSAGES = JSON.parse(fs.readFileSync(path.join(GENERATE, "scripts/messages.json"), "utf8"));
/** The sentence `name` of the runtime's messages, its values filled in. */
const said = (name, values) => fill(MESSAGES[name], values);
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
  inspect["read actions/01-inspect.md"]
  repair["read actions/02-repair.md"]
  publish["read actions/03-publish.md"]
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

/** A flow folder holding the shipped runtime, and an empty task folder, in a git repository. */
function fixture(name = "check-project") {
  // The runtime knows a task by its canonical path: on Windows the long, cased form of the scratch root.
  const made = scratchRoot("flow-state-");
  const root = fs.realpathSync.native(made.root);
  spawnSync("git", ["init", "-q", root], { env: ENV });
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
function withFlow(test, name) {
  const made = fixture(name);
  try {
    test(made);
  } finally {
    fs.rmSync(made.root, { recursive: true, force: true });
  }
}

describe("flow state", () => {
  it("starts at the entry's phase, records each drawn route, and refuses any route once ended", () =>
    withFlow(({ run, state, report }) => {
      assert.equal(run("start", "--auto").status, 0);
      assert.deepEqual(state(), { flow: "check-project", mode: "auto", at: "inspect", route: [] });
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

  it("marks the run ended on reaching an end, success or stop, and on no phase", () =>
    withFlow(({ run, state, report }) => {
      run("start", "--auto");
      assert.equal(state().ended, undefined);
      assert.equal(run("route", "blocked").status, 0);
      assert.deepEqual([state().at, state().ended], ["blocked", true]);
      run("start", "--auto");
      assert.equal(state().ended, undefined);
      report("inspect.md", "summary.md");
      run("route", "ready");
      assert.equal(state().ended, undefined);
      run("route", "opened");
      assert.deepEqual([state().at, state().ended], ["done", true]);
    }));

  it("tells the caller once, on reaching the success end and not on a stop end", () =>
    withFlow(({ run, report }) => {
      const sentence = MESSAGES["run-ended"];
      assert.doesNotMatch(sentence, /commit|push|report/u);
      run("start", "--auto");
      report("inspect.md", "summary.md");
      assert.equal(run("route", "ready").out.includes(sentence), false);
      const ended = run("route", "opened");
      assert.equal(ended.out.trim().split("\n").length, 2);
      assert.equal(ended.out.trim().split("\n").at(-1), sentence);
    }));

  it("says nothing more on a stop end", () =>
    withFlow(({ run }) => {
      run("start", "--auto");
      assert.equal(run("route", "blocked").out.trim().split("\n").length, 1);
    }));

  it("lists each call of the phase it enters, so a model sees them before acting", () =>
    withFlow(({ run }) => {
      const started = run("start", "--auto");
      assert.match(started.out, /actions\/01-inspect\.md/u);
      assert.match(started.out, /\/aidd-dev:03-assert on the project into inspect\.md/u);
      assert.doesNotMatch(run("route", "broken").out, /- \//u);
    }));

  it("has each call answer its own questions with an assumption when the run is auto, from the run's mode and not the argument", () =>
    withFlow(({ run, task }) => {
      assert.doesNotMatch(run("start").out, /auto/u);
      fs.rmSync(path.join(task, "flow.json"));
      assert.match(run("start", "--auto").out, /03-assert on the project into inspect\.md, answering its questions with an assumption unless the phase draws an auto route/u);
      assert.match(run("start").out, /answering its questions/u);
    }));

  it("ends each phase brief with the exact command that closes the phase, so a long run still knows how to route on", () =>
    withFlow(({ flow, task, run, report }) => {
      const close = (outcomes) => `End the phase with: node "${path.join(flow, "scripts", "flow-state.cjs")}" "${task}" route <${outcomes}>`;
      assert.equal(run("start", "--auto").out.trimEnd().split("\n").at(-1), close("ready|broken|blocked"));
      report("inspect.md");
      assert.equal(run("route", "broken").out.trimEnd().split("\n").at(-1), close("repaired|gave-up"));
      assert.equal(run("start", "--auto").out.trimEnd().split("\n").at(-1), close("repaired|gave-up"));
    }));

  it("points each call of a phase at the flow's agent brief", () =>
    withFlow(({ flow, run }) => {
      const started = run("start", "--auto").out;

      assert.ok(started.includes(path.join(flow, "assets", "brief.md")), started);
    }));

  it("runs each call through the skill or agent it names, whatever the task's size", () =>
    withFlow(({ run }) => {
      const started = run("start", "--auto").out;

      assert.match(started, /each through what it names: a skill is loaded, an agent is handed the work, never done yourself, even for a small change/u);
    }));

  it("lists the calls of the phase a resumed run stands in", () =>
    withFlow(({ run }) => {
      run("start");
      const resumed = run("start");
      assert.match(resumed.out, /resumed at inspect/u);
      assert.match(resumed.out, /03-assert on the project into inspect\.md/u);
    }));

  it("takes the auto flag a start forgot until the run held or routed, never after", () =>
    withFlow(({ run, state, task }) => {
      run("start");
      assert.equal(run("start", "--auto").status, 0);
      assert.equal(state().mode, "auto");
      run("start");
      assert.equal(state().mode, "auto");

      const held = { ...state(), mode: "interactive", waiting: "Wait for approval" };
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify(held));
      run("start", "--auto");
      assert.equal(state().mode, "interactive");

      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ ...held, waiting: undefined, route: [{ phase: "inspect", outcome: "broken" }] }));
      run("start", "--auto");
      assert.equal(state().mode, "interactive");
    }));

  it("refuses repeated on a phase's first entry, naming why, and takes it once the phase was entered before", () =>
    withFlow(({ flow, run, state, report }) => {
      fs.writeFileSync(path.join(flow, "SKILL.md"), ROOT.replace("inspect -->|broken| repair", "inspect -->|broken| repair\n  inspect -->|repeated| publish"));
      run("start", "--auto");
      report("inspect.md");
      const refused = run("route", "repeated");
      assert.equal(refused.status, 1);
      assert.ok(refused.err.includes(said("run-unrepaired", { phase: "inspect", hint: "route <ready|broken>" })), refused.err);
      assert.equal(state().at, "inspect");
      run("route", "broken");
      run("route", "repaired");
      assert.equal(run("route", "repeated").status, 0);
    }));

  it("refuses an outcome the graph does not draw, listing the drawn ones", () =>
    withFlow(({ run, state }) => {
      run("start", "--auto");
      const result = run("route", "repaired");
      assert.equal(result.status, 1);
      assert.match(result.err, /ready, broken, blocked/u);
      assert.equal(state().at, "inspect");
    }));

  it("refuses a route into a phase entered three times, until a stop outcome ends the run", () =>
    withFlow(({ run, state, report }) => {
      run("start", "--auto");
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

  it("resumes its own run whatever host prefix the flow folder carries, and restarts an ended one keeping its route", () =>
    withFlow(({ task, run, state }) => {
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "03-check-project", mode: "auto", at: "repair", route: [] }));
      const resumed = run("start");
      assert.equal(resumed.status, 0);
      assert.deepEqual([state().mode, state().at], ["auto", "repair"]);
      run("route", "gave-up");
      assert.equal(run("start").status, 0);
      assert.deepEqual([state().mode, state().at, state().route], ["interactive", "inspect", [{ phase: "repair", outcome: "gave-up" }]]);
      assert.equal("attempt" in state(), false);
    }, "aidd-orchestrator-03-check-project"));

  it("restarts a run that reached the success end with an empty route, so earlier runs count for no cap", () =>
    withFlow(({ run, state, report }) => {
      run("start", "--auto");
      report("inspect.md", "summary.md");
      run("route", "ready");
      run("route", "opened");
      assert.equal(state().at, "done");
      assert.equal(run("start", "--auto").status, 0);
      assert.deepEqual(state(), { flow: "check-project", mode: "auto", at: "inspect", route: [] });
    }));

  it("asks a restarted run only for the reports of the phases it entered since the restart", () =>
    withFlow(({ run, report }) => {
      run("start", "--auto");
      report("inspect.md");
      run("route", "ready");
      run("route", "stopped");
      run("start", "--auto");
      const routed = run("route", "ready");
      assert.equal(routed.status, 0, routed.err);
    }));

  it("counts the entries of a phase across restarts, so a stop and a restart do not escape the cap", () =>
    withFlow(({ run, state, report }) => {
      run("start", "--auto");
      report("inspect.md");
      for (let loop = 0; loop < 2; loop++) {
        run("route", "broken");
        run("route", "repaired");
      }
      run("route", "broken");
      run("route", "gave-up");
      run("start", "--auto");
      const capped = run("route", "broken");
      assert.equal(capped.status, 1);
      assert.ok(capped.err.includes(said("run-capped", { phase: "repair", times: "3", stop: "route <ready|broken|blocked>" }).split(":")[0]), capped.err);
      assert.equal(state().at, "inspect");
    }));

  it("leaves a task folder holding another flow's run to that flow", () =>
    withFlow(({ task, run }) => {
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ flow: "01-other", mode: "auto", at: "inspect", route: [] }));
      assert.equal(run("start", "--auto").status, 1);
      assert.equal(run("route", "ready").status, 1);
      assert.equal(JSON.parse(fs.readFileSync(path.join(task, "flow.json"), "utf8")).flow, "01-other");
    }));

  it("refuses as usage, with exit 2, a malformed call, an unknown command or the project root as task folder", () =>
    withFlow(({ run, runIn, root }) => {
      assert.equal(run("route", "ready").status, 1);
      run("start", "--auto");
      for (const args of [["start", "auto"], ["start", "fast"], ["route"], ["route", "ready", "extra"], ["start", "--auto", "extra"], ["hold"], ["wait", "extra"], ["answer"]]) assert.equal(run(...args).status, 2, args.join(" "));
      assert.equal(runIn(root, "start", "--auto").status, 2);
      assert.equal(fs.existsSync(path.join(root, "flow.json")), false);
    }));

  it("names a corrupt flow.json or a lost phase without a stack trace", () =>
    withFlow(({ run, task, state }) => {
      run("start", "--auto");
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
      const result = run("start", "--auto");
      assert.equal(result.status, 1);
      assert.match(result.err, /SKILL\.md/u);
    }));
});

describe("flow state reports", () => {
  it("refuses to leave a phase while a report its nodes declare is missing, and takes the route once it is there", () =>
    withFlow(({ run, state, report }) => {
      run("start", "--auto");
      const refused = run("route", "ready");
      assert.equal(refused.status, 1);
      assert.match(refused.err, /inspect\.md/u);
      assert.equal(state().at, "inspect");
      report("inspect.md");
      assert.equal(run("route", "ready").status, 0);
    }));

  it("refuses the publish route while a report of an earlier phase is missing", () =>
    withFlow(({ run, task, report }) => {
      run("start", "--auto");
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
      run("start", "--auto");
      assert.equal(run("route", "blocked").status, 0);
      assert.equal(state().at, "blocked");
    }));
});

describe("flow state copies", () => {
  const COPYING = phase("01 - Inspect", ['note["Write the request verbatim into ticket.md"]', 'copy["Copy ticket.md verbatim into inspect.md, then any refusal"]', "ready([ready])", "broken([broken])", "blocked([blocked])"], ["entry --> note", "note --> copy", "copy -->|ok| ready", "copy -->|bad| broken", "copy -->|none| blocked"]);
  const copying = (test) =>
    withFlow((made) => {
      fs.writeFileSync(path.join(made.flow, "actions/01-inspect.md"), COPYING);
      made.run("start", "--auto");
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

describe("flow state refusals", () => {
  const SKILL = (flow) => path.join(flow, "SKILL.md");
  const graphCases = {
    "a row the graph cannot read": { edit: (text) => text.replace("  entry --> inspect\n", "  entry --> inspect\n  what is this\n"), message: (file) => said("flow-invalid", { file, problem: "line 17: unknown-row" }) },
    "no route from the entry": { edit: (text) => text.replace("  entry --> inspect\n", ""), message: (file) => said("flow-no-route", { file }) },
    "no success end": { edit: (text) => text.replace("  publish -->|opened| done\n", ""), message: (file) => said("flow-invalid", { file, problem: "no-success-end" }) },
    "a phase with no stop outcome": { edit: (text) => text.replace("  publish -->|stopped| blocked\n", "  publish -->|stopped| done\n"), message: (file) => said("flow-invalid", { file, problem: "stopless-phase" }) },
  };
  for (const [name, { edit, message }] of Object.entries(graphCases)) {
    it(`refuses ${name}, naming the file and the case`, () =>
      withFlow(({ flow, run, task }) => {
        fs.writeFileSync(SKILL(flow), edit(ROOT));
        for (const args of [["start", "--auto"], ["route", "ready"]]) {
          const result = run(...args);
          assert.equal(result.status, 1);
          assert.ok(result.err.includes(message(SKILL(flow))), result.err);
        }
        assert.equal(fs.existsSync(path.join(task, "flow.json")), false);
      }));
  }

  it("creates the task folder a start names by its absolute path", () =>
    withFlow(({ runIn, root }) => {
      const task = path.join(root, "2026_12", "new-task");

      assert.equal(runIn(task, "start", "--auto").status, 0);

      assert.ok(fs.existsSync(path.join(task, "flow.json")));
    }));

  it("refuses as usage a missing folder past the start or named relatively, the project root, the skill itself, or a path the printed command cannot quote, naming it", () =>
    withFlow(({ runIn, root, flow }) => {
      fs.mkdirSync(path.join(root, "a$b"));
      fs.writeFileSync(path.join(root, "a-file"), "");
      const absent = path.join(root, "absent");
      const cases = [
        [absent, "misuse-folder", absent, ["route", "ready"]],
        ["absent-relative", "misuse-folder", "absent-relative"],
        [path.join(root, "a-file"), "misuse-folder", path.join(root, "a-file")],
        [root, "misuse-root", root],
        [flow, "misuse-skill", flow],
        [path.join(flow, "actions"), "misuse-skill", path.join(flow, "actions")],
        [path.join(root, "a$b"), "misuse-unquotable", path.join(root, "a$b")],
      ];
      for (const [folder, message, named, args = ["start", "--auto"]] of cases) {
        const result = runIn(folder, ...args);
        assert.equal(result.status, 2, message);
        assert.ok(result.err.includes(said(message, { folder: named })), result.err);
      }
    }));

  it("refuses a flow.json that is not a run, naming the file", () =>
    withFlow(({ run, task, state }) => {
      run("start", "--auto");
      const good = state();
      for (const bad of [null, [], { ...good, at: 1 }, { ...good, mode: undefined }, { ...good, flow: undefined }, { ...good, route: {} }]) {
        fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify(bad));
        for (const args of [["start", "--auto"], ["route", "ready"]]) {
          const result = run(...args);
          assert.equal(result.status, 1, JSON.stringify(bad));
          assert.ok(result.err.includes(said("run-bad-state", { file: path.join(task, "flow.json") })), result.err);
        }
      }
    }));

  it("refuses to start on a run standing in a phase the graph does not draw", () =>
    withFlow(({ run, task, state }) => {
      run("start", "--auto");
      fs.writeFileSync(path.join(task, "flow.json"), JSON.stringify({ ...state(), at: "gone" }));
      const result = run("start", "--auto");
      assert.equal(result.status, 1);
      assert.ok(result.err.includes(said("run-lost-phase", { phase: "gone" })), result.err);
    }));

  it("refuses to leave a phase whose action file is missing, and lets the run stop from it", () =>
    withFlow(({ flow, run, report, state }) => {
      run("start", "--auto");
      report("inspect.md");
      fs.rmSync(path.join(flow, "actions/01-inspect.md"));
      const result = run("route", "ready");
      assert.equal(result.status, 1);
      assert.ok(result.err.includes(said("run-missing-action", { phase: "inspect" })), result.err);
      assert.equal(run("route", "blocked").status, 0);
      assert.equal(state().at, "blocked");
    }));

  it("takes a copy whose lines end in CRLF as holding its original", () =>
    withFlow(({ flow, run, task, state }) => {
      fs.writeFileSync(path.join(flow, "actions/01-inspect.md"), phase("01 - Inspect", ['copy["Copy ticket.md verbatim into inspect.md"]', "ready([ready])", "broken([broken])", "blocked([blocked])"], ["entry --> copy", "copy -->|ok| ready", "copy -->|bad| broken", "copy -->|none| blocked"]));
      run("start", "--auto");
      fs.writeFileSync(path.join(task, "ticket.md"), "Fix the login\nbutton.\n");
      fs.writeFileSync(path.join(task, "inspect.md"), "# Source\r\n\r\nFix the login\r\nbutton.\r\n");
      assert.equal(run("route", "ready").status, 0);
      assert.equal(state().at, "publish");
    }));
});

describe("flow state waits", () => {
  // Inspect holds its ready outcome behind an approval; broken and blocked leave it without one.
  const WAITING = phase(
    "01 - Inspect",
    ['look[["/aidd-dev:03-assert on the project into inspect.md"]]', 'approve(("Wait for findings approval"))', "ready([ready])", "broken([broken])", "blocked([blocked])"],
    ["entry --> look", "look -->|ok| approve", "approve -->|auto| ready", "approve -->|approved| ready", "approve -->|refused| look", "look -->|bad| broken", "look -->|none| blocked"],
  );
  const withWait = (test) =>
    withFlow((made) => {
      fs.writeFileSync(path.join(made.flow, "actions/01-inspect.md"), WAITING);
      made.report("inspect.md");
      test(made);
    });

  it("refuses, interactive, an outcome every path to which crosses the wait, until the user's answer is recorded", () =>
    withWait(({ run, state }) => {
      run("start");
      const early = run("route", "ready");
      assert.equal(early.status, 1);
      assert.match(early.err, /Wait for findings approval/u);
      assert.equal(state().at, "inspect");
      assert.equal(run("wait").status, 0);
      assert.equal(run("answer", "approved").status, 0);
      assert.equal(run("route", "ready").status, 0);
    }));

  it("lets an outcome that can skip the wait, or a stop, leave without an answer", () =>
    withWait(({ run }) => {
      run("start");
      assert.equal(run("route", "broken").status, 0);
      assert.equal(run("route", "repaired").status, 0);
      assert.equal(run("route", "blocked").status, 0);
    }));

  it("takes the auto route without any wait", () =>
    withWait(({ run }) => {
      run("start", "--auto");
      assert.equal(run("route", "ready").status, 0);
    }));

  it("keeps a refusal from opening the outcome, and asks again on each entry", () =>
    withWait(({ run }) => {
      run("start");
      run("wait");
      run("answer", "refused");
      assert.equal(run("route", "ready").status, 1);
      run("wait");
      run("answer", "approved");
      run("route", "ready");
      run("route", "stopped");
      assert.equal(run("start").status, 0);
    }));

  it("tells, while held, that a dropped request is answered refused and that the run then says how to end it", () =>
    withWait(({ run }) => {
      run("start");
      assert.match(run("wait").out, /If the user drops the request, answer refused: the run then tells how to end it\./u);
    }));

  it("sends a refusal back to the step it loops to, and tells how to end the run if the user dropped it", () =>
    withWait(({ run, task, flow }) => {
      run("start");
      assert.ok(!run("wait").out.includes("route blocked"));
      const refused = run("answer", "refused").out;
      assert.ok(refused.includes(said("run-refused", { step: "/aidd-dev:03-assert on the project into inspect.md" })), refused);
      assert.ok(refused.includes(said("run-refused-drop", { script: path.join(flow, "scripts", "flow-state.cjs"), task, stop: "route blocked" })), refused);
      run("wait");
      assert.ok(!run("answer", "approved").out.includes("Back to"));
    }));

  describe("a refusal that leads to an end of the phase", () => {
    const refusing = (edges) => phase("01 - Inspect", ['look[["/aidd-dev:03-assert on the project into inspect.md"]]', 'approve(("Wait for findings approval"))', "ready([ready])", "broken([broken])", "blocked([blocked])"], ["entry --> look", "look -->|ok| approve", "approve -->|auto| ready", "approve -->|approved| ready", "approve -->|refused| broken", "look -->|none| blocked", ...edges]);

    it("tells to route that outcome, not to revise at the end", () =>
      withFlow(({ flow, run, task, report }) => {
        fs.writeFileSync(path.join(flow, "actions/01-inspect.md"), refusing(["look -->|bad| broken"]));
        report("inspect.md");
        run("start");
        run("wait");

        const refused = run("answer", "refused").out;

        assert.doesNotMatch(refused, /Back to/u);
        assert.ok(refused.includes(said("run-refused-end", { script: path.join(flow, "scripts", "flow-state.cjs"), task, outcome: "broken" })), refused);
      }));

    it("lets that outcome leave once the refusal is recorded, never before", () =>
      withFlow(({ flow, run, state, report }) => {
        fs.writeFileSync(path.join(flow, "actions/01-inspect.md"), refusing([]));
        report("inspect.md");
        run("start");
        assert.equal(run("route", "broken").status, 1);
        run("wait");
        run("answer", "refused");

        const routed = run("route", "broken");

        assert.equal(routed.status, 0, routed.err);
        assert.equal(state().at, "repair");
      }));
  });

  it("lets a stop reached only through the wait leave on any recorded answer, never before one", () =>
    withFlow(({ flow, run }) => {
      fs.writeFileSync(
        path.join(flow, "actions/01-inspect.md"),
        phase(
          "01 - Inspect",
          ['look[["/aidd-dev:03-assert on the project into inspect.md"]]', 'approve(("Wait for findings approval"))', "ready([ready])", "broken([broken])", "blocked([blocked])"],
          ["entry --> look", "look -->|ok| approve", "approve -->|auto| ready", "approve -->|approved| ready", "approve -->|refused| look", "approve -->|scope-changed| blocked", "look -->|bad| broken"],
        ),
      );
      run("start");
      assert.equal(run("route", "blocked").status, 1);
      run("wait");
      run("answer", "refused");
      assert.equal(run("route", "ready").status, 1);
      assert.equal(run("route", "blocked").status, 0);
    }));

  it("refuses any route while the wait is held, and an answer with no wait held", () =>
    withWait(({ run }) => {
      run("start");
      assert.equal(run("answer", "approved").status, 1);
      run("wait");
      assert.equal(run("route", "broken").status, 1);
      assert.equal(run("answer", "maybe").status, 2);
    }));

  it("tells an interactive run how to hold at the wait, and, on the answer, the phase again with the command that closes it", () =>
    withWait(({ run, task, flow }) => {
      const entered = run("start").out;
      assert.match(entered, / wait, then end your turn/u);
      run("wait");
      const answered = run("answer", "approved").out;
      assert.match(answered, /actions\/01-inspect\.md/u);
      assert.ok(answered.includes(`End the phase with: node "${path.join(flow, "scripts", "flow-state.cjs")}" "${task}" route`), answered);
      fs.rmSync(path.join(task, "flow.json"));
      assert.doesNotMatch(run("start", "--auto").out, / wait, then end your turn/u);
    }));
});
