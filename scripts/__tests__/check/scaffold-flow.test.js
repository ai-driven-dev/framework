const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
// A run from a git hook inherits GIT_DIR, which would point the fixture run at this repository's own run pointer.
const NO_GIT_ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { scratchRoot } = require("./helpers.js");
const { template, runtimeSource, LABEL_WIDTH } = require(path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate/scripts/scaffold-flow.cjs"));
const { PALETTE } = require(path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate/scripts/custom/flow-graph.cjs"));

const SKILL = path.resolve(__dirname, "../../../plugins/aidd-context/skills/14-flow-generate");
const SCAFFOLD = path.join(SKILL, "scripts/scaffold-flow.cjs");
const VALIDATOR = path.join(SKILL, "scripts/validate-flow.cjs");
const RUNTIME = ["flow-state.cjs", "custom/flow-graph.cjs", "lib/message.cjs", "flow-contract.json"];
const SKILL_VALIDATOR = path.join(SKILL, "../04-skill-generate/scripts/validate-skill.cjs");

const PLAN = {
  name: "check-project",
  description: "Checks a project when asked to verify its setup.",
  request: "Project root",
  phases: [
    { slug: "inspect", title: "Inspect", input: "The project root.", routes: { ready: "done", broken: "repair", blocked: "stuck" } },
    { slug: "repair", title: "Repair", input: "The broken setup.", routes: { fixed: "inspect", blocked: "stuck" } },
  ],
  ends: [
    { id: "done", label: "Done (verified)" },
    { id: "stuck", label: "Missing input" },
  ],
  rules: ["Report the observed result."],
};

/** A valid plan with one field changed by `edit`, which receives a deep copy. */
const planWith = (edit) => {
  const plan = structuredClone(PLAN);
  edit(plan);
  return plan;
};

/** A scratch root, the flow folder inside it, and runners for the scaffold and for the node scripts. */
function fixture() {
  const { root, at } = scratchRoot("scaffold-flow-");
  const flow = at("skills/check-project");
  const node = (...args) => {
    const result = spawnSync(process.execPath, args, { encoding: "utf8", env: NO_GIT_ENV });
    return { status: result.status, out: result.stdout, err: result.stderr };
  };
  const scaffold = (plan, folder = flow) => {
    const result = spawnSync(process.execPath, [SCAFFOLD, "-", folder], { encoding: "utf8", input: JSON.stringify(plan) });
    return { status: result.status, out: result.stdout, err: result.stderr };
  };
  return { root, flow, at, node, scaffold, read: (rel) => fs.readFileSync(path.join(flow, rel), "utf8") };
}

function withFixture(test) {
  const made = fixture();
  try {
    test(made);
  } finally {
    fs.rmSync(made.root, { recursive: true, force: true });
  }
}

/** What the model does after the scaffold: one trivial step per phase, drawn to each of its outcomes, and no Rules. */
function fillPhases(flow, plan = PLAN) {
  plan.phases.forEach((phase, index) => {
    const file = path.join(flow, "actions", `${String(index + 1).padStart(2, "0")}-${phase.slug}.md`);
    const stops = new Set(plan.ends.map(({ id }) => id).filter((id) => id !== "done"));
    const edges = ["entry --> work", ...Object.entries(phase.routes).map(([outcome, target]) => `work ${stops.has(target) ? "-.->" : "-->"}|${outcome}| ${outcome}`)];
    const text = fs
      .readFileSync(file, "utf8")
      .replace("{{box id}}", () => "work-stage")
      .replace("{{box title}}", () => "Work")
      .replace("{{steps}}", () => 'work["Do the work"]')
      .replace("{{edges}}", () => edges.join("\n  "))
      .replace("{{step classes}}", () => "class work step")
      .replace(/\n## Rules[\s\S]*$/u, "");
    fs.writeFileSync(file, text);
  });
}

it("scaffolds a flow that validates and runs once the model fills the steps and edges", () =>
  withFixture(({ flow, root, node, scaffold }) => {
    const result = scaffold(PLAN);
    assert.equal(result.status, 0, result.err);
    assert.deepEqual(
      result.out.trim().split("\n"),
      [
        ...["SKILL.md", "actions/01-inspect.md", "actions/02-repair.md"].map((file) => `created ${path.join(flow, file)}`),
        ...RUNTIME.map((file) => `copied ${path.join(flow, "scripts", file)}`),
      ],
    );
    fillPhases(flow);
    assert.deepEqual(node(VALIDATOR, flow), { status: 0, out: "", err: "" });
    assert.deepEqual(node(SKILL_VALIDATOR, flow), { status: 0, out: "", err: "" });
    const task = path.join(root, "task");
    fs.mkdirSync(task);
    const state = (...args) => node(path.join(flow, "scripts/flow-state.cjs"), task, ...args);
    assert.equal(state("start", "auto").out, "started at inspect\nRead actions/01-inspect.md.\n");
    assert.equal(state("route", "broken").out.split("\n")[0], "broken => repair");
  }));

it("draws the root from the plan and pre-declares each phase outcome", () =>
  withFixture(({ read, scaffold }) => {
    scaffold(PLAN);
    const root = read("SKILL.md");
    assert.match(root, /^ {2}entry\(\["Project root"\]\)$/mu);
    assert.match(root, /^ {2}inspect\["actions\/01-inspect\.md"\]$/mu);
    assert.match(root, /^ {2}done\(\["Done \(verified\)"\]\)$/mu);
    assert.match(root, /^ {2}entry --> inspect$/mu);
    assert.match(root, /^ {2}repair -\.->\|blocked\| stuck$/mu);
    assert.match(root, /^ {2}repair -->\|fixed\| inspect$/mu);
    assert.match(root, /^- Report the observed result\.$/mu);
    assert.doesNotMatch(root, /\{\{shared/u);
    const phase = read("actions/02-repair.md");
    assert.match(phase, /^# 02 - Repair$/mu);
    assert.match(phase, /^ {2}entry\(\["The broken setup\."\]\)\n {2}subgraph \{\{box id\}\}\["\{\{box title\}\}"\]\n {4}direction TB\n {4}\{\{steps\}\}\n {2}end\n {2}fixed\(\[fixed\]\)\n {2}blocked\(\[blocked\]\)\n {2}\{\{edges\}\}$/mu);
  }));

it("colors each node by its kind, with the palette defined for each class it uses", () =>
  withFixture(({ read, scaffold }) => {
    scaffold(PLAN);
    const root = read("SKILL.md");
    for (const row of ["class entry input", "class inspect,repair phase", "class done success", "class stuck stop"]) assert.match(root, new RegExp(`^ {2}${row}$`, "mu"));
    for (const name of ["input", "phase", "success", "stop"]) assert.match(root, new RegExp(`^ {2}classDef ${name} ${PALETTE[name]}$`, "mu"));
    const phase = read("actions/01-inspect.md");
    for (const row of ["class entry input", "class ready,broken success", "class blocked stop", "{{step classes}}"]) assert.ok(phase.includes(`\n  ${row}\n`), row);
    for (const name of ["input", "step", "skill", "agent", "wait", "success", "stop"]) assert.match(phase, new RegExp(`^ {2}classDef ${name} ${PALETTE[name]}$`, "mu"));
  }));

it("wraps a long label at word boundaries, keeping its words", () =>
  withFixture(({ read, scaffold, flow, node }) => {
    const request = "Project root with every package that its workspace file declares, read from the checkout";
    scaffold({ ...PLAN, request });
    const label = /^ {2}entry\(\["(.+)"\]\)$/mu.exec(read("SKILL.md"))[1];
    assert.ok(label.includes("<br/>"), label);
    assert.equal(label.replaceAll("<br/>", " "), request);
    for (const line of label.split("<br/>")) assert.ok(line.length <= LABEL_WIDTH, line);
    fillPhases(flow);
    assert.deepEqual(node(VALIDATOR, flow), { status: 0, out: "", err: "" });
    assert.deepEqual(node(SKILL_VALIDATOR, flow), { status: 0, out: "", err: "" });
  }));

it("fills the task folder rule with the plan's folder, default aidd_docs/tasks", () =>
  withFixture(({ read, scaffold, at }) => {
    scaffold(PLAN);
    assert.match(read("SKILL.md"), /^- Keep the run's reports in one task folder, .* under `aidd_docs\/tasks\/<yyyy_mm>\/<yyyy_mm_dd>_<slug>\/`\.$/mu);
    scaffold({ ...PLAN, taskFolder: "docs/runs/<slug>/" }, at("skills/other"));
    assert.match(fs.readFileSync(at("skills/other/SKILL.md"), "utf8"), /created under `docs\/runs\/<slug>\/`\.$/mu);
  }));

it("drops the shared rule line when the plan has no rules", () =>
  withFixture(({ read, scaffold }) => {
    scaffold({ ...PLAN, rules: undefined });
    assert.doesNotMatch(read("SKILL.md"), /shared rule|Report the observed/u);
  }));

it("refuses a plan, naming every reason, and writes nothing", () =>
  withFixture(({ flow, scaffold }) => {
    const result = scaffold({ ...PLAN, name: "Bad_Name", phases: [{ ...PLAN.phases[0], slug: "Do It" }, PLAN.phases[1]] });
    assert.equal(result.status, 1);
    for (const reason of ["Bad_Name: write it in kebab-case", "Do It: write it in kebab-case"]) {
      assert.ok(result.err.includes(reason), `${reason}\n${result.err}`);
    }
    assert.equal(fs.existsSync(flow), false);
  }));

it("refuses a plan whose rendered graph the validator would refuse, naming each row and every reason, and writes nothing", () =>
  withFixture(({ flow, scaffold }) => {
    const result = scaffold(planWith((plan) => {
      plan.phases[0].routes.go = "nowhere";
      plan.phases.push({ slug: "idle", title: "T", input: "I", routes: {} });
      plan.ends.push({ id: "lost", label: "L" });
    }));
    assert.equal(result.status, 1);
    for (const reason of ["inspect -->|go| nowhere: declare both ends of this route", 'idle["actions/03-idle.md"]: give idle a path to a terminal outcome', 'lost(["L"]): make lost reachable from entry']) {
      assert.ok(result.err.includes(reason), `${reason}\n${result.err}`);
    }
    assert.doesNotMatch(result.err, /write the phase action/u);
    assert.equal(fs.existsSync(flow), false);
  }));

it("words a refused plan as the skill's contract words it", () =>
  withFixture(({ root, flow }) => {
    const skill = path.join(root, "generator");
    fs.cpSync(SKILL, skill, { recursive: true });
    const file = path.join(skill, "scripts", "contract.json");
    const contract = JSON.parse(fs.readFileSync(file, "utf8"));
    contract.messages["plan-not-kebab"] = "Reworded: {name} in kebab-case";
    fs.writeFileSync(file, JSON.stringify(contract));
    const result = spawnSync(process.execPath, [path.join(skill, "scripts", "scaffold-flow.cjs"), "-", flow], { encoding: "utf8", input: JSON.stringify({ ...PLAN, name: "Bad_Name" }) });
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes("Reworded: Bad_Name in kebab-case"), result.stderr);
  }));

it("refuses a plan with no name, description, request or phase", () =>
  withFixture(({ scaffold }) => {
    const result = scaffold({});
    assert.equal(result.status, 1);
    assert.match(result.err, /give the plan a name, a description and a request/u);
    assert.match(result.err, /give the plan at least one phase/u);
  }));

it("refuses an unreadable plan", () =>
  withFixture(({ flow }) => {
    const result = spawnSync(process.execPath, [SCAFFOLD, "-", flow], { encoding: "utf8", input: "{" });
    assert.equal(result.status, 1);
  }));

it("keeps an existing skill file and reports it", () =>
  withFixture(({ flow, scaffold }) => {
    scaffold(PLAN);
    fs.writeFileSync(path.join(flow, "SKILL.md"), "edited");
    const result = scaffold(PLAN);
    assert.equal(result.status, 0);
    assert.ok(result.out.includes(`kept ${path.join(flow, "SKILL.md")}`), result.out);
    assert.equal(fs.readFileSync(path.join(flow, "SKILL.md"), "utf8"), "edited");
  }));

it("words what it prints, and why it refuses, from its skill's contract alone", () =>
  withFixture(({ root, flow }) => {
    const skill = path.join(root, "generator");
    fs.cpSync(SKILL, skill, { recursive: true });
    const contract = path.join(skill, "scripts", "contract.json");
    const words = JSON.parse(fs.readFileSync(contract, "utf8"));
    for (const name of Object.keys(words.messages)) words.messages[name] = `<${name}>`;
    fs.writeFileSync(contract, JSON.stringify(words));
    const scaffold = (plan) => spawnSync(process.execPath, [path.join(skill, "scripts", "scaffold-flow.cjs"), "-", flow], { encoding: "utf8", input: JSON.stringify(plan) });
    const lines = new Set(scaffold(PLAN).stdout.trim().split("\n"));
    assert.deepEqual([...lines].sort(), ["<file-copied>", "<file-created>"]);
    assert.ok(scaffold(PLAN).stdout.includes("<file-kept>"));
    assert.equal(scaffold({}).stderr.split("\n")[0], "<scaffold-refused>");
  }));

it("overwrites a stale runtime copy", () =>
  withFixture(({ flow, scaffold }) => {
    scaffold(PLAN);
    for (const file of RUNTIME) fs.writeFileSync(path.join(flow, "scripts", file), "stale");
    const result = scaffold(PLAN);
    assert.equal(result.status, 0);
    for (const file of RUNTIME) {
      assert.ok(fs.readFileSync(path.join(flow, "scripts", file)).equals(fs.readFileSync(path.join(SKILL, "scripts", runtimeSource(file)))));
      assert.ok(result.out.includes(`copied ${path.join(flow, "scripts", file)}`), result.out);
    }
  }));

it("exits 2 on a wrong argument count", () => {
  for (const args of [[], ["-"], ["-", "a", "b"]]) {
    const result = spawnSync(process.execPath, [SCAFFOLD, ...args], { encoding: "utf8" });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /usage: scaffold-flow\.cjs/u);
  }
});

const REFUSED = [
  ["phases is not a list", (plan) => (plan.phases = {}), "phases: give a list"],
  ["ends is not a list", (plan) => (plan.ends = "done"), "ends: give a list"],
  ["a phase is not an object", (plan) => plan.phases.push(null), "phases[2]: give an object"],
  ["a phase slug repeats", (plan) => plan.phases.push({ ...plan.phases[0] }), "declare inspect only once"],
  ["a phase slug is an end id", (plan) => (plan.ends[0].id = "repair"), "declare repair only once"],
  ["entry is a phase slug", (plan) => (plan.phases[1].slug = "entry"), "entry: reserved for the start of the flow"],
  ["entry is an end id", (plan) => (plan.ends[1].id = "entry"), "entry: reserved for the start of the flow"],
  ["entry is an outcome", (plan) => (plan.phases[0].routes.entry = "done"), "entry: reserved for the start of the flow"],
  ["an end has no label", (plan) => delete plan.ends[0].label, "done: give it a label"],
  ["an end label has a quote", (plan) => (plan.ends[0].label = 'Say "hi"'), 'Say "hi": write it without " or ]'],
  ["a phase title has a quote", (plan) => (plan.phases[0].title = 'The "one"'), 'The "one": write it without " or ]'],
  ["a phase input has a quote", (plan) => (plan.phases[0].input = 'A "root"'), 'A "root": write it without " or ]'],
  ["the request has a quote", (plan) => (plan.request = 'The "root"'), 'The "root": write it without " or ]'],
  ["a label has a closing bracket", (plan) => (plan.ends[0].label = "List [a]"), "List [a]: write it without \" or ]"],
  ["a phase is unreachable", (plan) => plan.phases.push({ slug: "orphan", title: "T", input: "I", routes: { done: "done" } }), "make orphan reachable from entry"],
  ["a phase has no title or input", (plan) => ((plan.phases[0].title = ""), delete plan.phases[0].input), "inspect: give it a title and an input"],
  ["an outcome is not kebab-case", (plan) => (plan.phases[0].routes.Not_Kebab = "done"), "Not_Kebab: write it in kebab-case"],
  ["a phase has no slug", (plan) => delete plan.phases[1].slug, "phases[1]: give it a slug"],
  ["a phase gives routes as a list", (plan) => (plan.phases[0].routes = ["done"]), "inspect: give routes as an object"],
  ["a phase input spans lines", (plan) => (plan.phases[0].input = "Line one\nline two"), "write it without \" or ]"],
  ["the description holds a colon", (plan) => (plan.description = "Checks setup: fast."), "Checks setup: fast.: write it without a colon"],
  ["the description spans lines", (plan) => (plan.description = "Checks.\nfoo: bar"), "write it without \" or ]"],
  ["no route ends at done", (plan) => ((plan.ends[0].id = "verified"), (plan.phases[0].routes.ready = "verified")), "end the success route at a root end with the id done"],
  ["a phase has no routes", (plan) => delete plan.phases[1].routes, "give repair a path to a terminal outcome"],
  ["a phase has no outcome that stops the run", (plan) => delete plan.phases[1].routes.blocked, "give repair an outcome that ends the run at a stop end"],
];

for (const [name, edit, reason] of REFUSED) {
  it(`refuses a plan where ${name}`, () =>
    withFixture(({ flow, scaffold }) => {
      const result = scaffold(planWith(edit));
      assert.equal(result.status, 1, result.out);
      assert.ok(result.err.includes(reason), `${reason}\n${result.err}`);
      assert.doesNotMatch(result.err, /\n\s+at /u);
      assert.equal(fs.existsSync(flow), false);
    }));
}

it("names the slot a template lacks", () =>
  withFixture(({ root }) => {
    fs.writeFileSync(path.join(root, "t.md"), "{{a}}");
    assert.equal(template("t.md", ["{{a}}"], root), "{{a}}");
    assert.throws(() => template("t.md", ["{{a}}", "{{b}}"], root), /t\.md lacks the slot \{\{b\}\}/u);
  }));
