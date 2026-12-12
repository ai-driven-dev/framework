const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { fillReview } = require("./check/helpers.js");
const { captured, samplesOf, inProject } = require("../lib/captured-payload.cjs");

const REPO = path.resolve(__dirname, "../..");
const RUNTIME = path.join(REPO, "cli/assets/hooks-runtime");
const GENERATOR = path.join(REPO, "plugins/aidd-context/skills/14-flow-generate/scripts");
const SKILL_VALIDATOR = path.join(REPO, "plugins/aidd-context/skills/04-skill-generate/scripts/validate-skill.cjs");
const TASK = "aidd_docs/tasks/2026_12/2026_12_01_cart";
const RAW_REVIEW = fs.readFileSync(path.join(REPO, "plugins/aidd-dev/skills/05-review/assets/review-template.md"), "utf8");

// The project's own git must never be reached from a temp project.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && key !== "CLAUDE_PROJECT_DIR"));

const PLAN = {
  name: "ship-change",
  description: "Builds a change and has it reviewed before it ships.",
  request: "A change to ship",
  phases: [
    { slug: "build", title: "Build", input: "The change to build.", routes: { ready: "review", blocked: "stuck" } },
    { slug: "review", title: "Review", input: "The built change.", routes: { approved: "done", changes: "build", blocked: "stuck" } },
  ],
  ends: [
    { id: "done", label: "Shipped" },
    { id: "stuck", label: "Stopped" },
  ],
};

// What the model draws after the scaffold: the review phase calls a reviewer agent whose report is review.md.
const STEPS = {
  build: { steps: 'make["Make the change"]', edges: ["entry --> make", "make -->|ready| ready", "make -.->|blocked| blocked"], classes: "class make step" },
  review: {
    steps: 'check[["reviewer agent runs /aidd-dev:05-review on the change into review.md"]]',
    edges: ["entry --> check", "check -->|approved| approved", "check -->|changes| changes", "check -.->|blocked| blocked"],
    classes: "class check agent",
  },
};

const made = [];
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix) {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

const run = (args, options = {}) => {
  const result = spawnSync(process.execPath, args, { encoding: "utf8", env: ENV, ...options });
  return { status: result.status, out: result.stdout, err: result.stderr };
};

/** A plugin's shipped hooks with the claude adapter where the build puts it. */
function installHooks(plugin) {
  const dir = path.join(tempDir(`flow-chain-${plugin}-`), "hooks");
  fs.cpSync(path.join(REPO, "plugins", plugin, "hooks"), dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "lib/host.cjs"), fs.readFileSync(path.join(RUNTIME, "host-claude.cjs"), "utf8"));
  return dir;
}

/** A temp git project. */
function gitProject() {
  const root = tempDir("flow-chain-project-");
  assert.equal(spawnSync("git", ["init", "-q", root], { env: ENV }).status, 0);
  return root;
}

/** The flow scaffolded into the project's host skills folder, its phases drawn, then validated. */
function scaffoldFlow(root) {
  const flow = path.join(root, ".claude/skills", PLAN.name);
  const planFile = path.join(root, "plan.json");
  fs.writeFileSync(planFile, JSON.stringify(PLAN));
  const scaffolded = run([path.join(GENERATOR, "scaffold-flow.cjs"), planFile, flow]);
  assert.equal(scaffolded.status, 0, scaffolded.err);
  PLAN.phases.forEach(({ slug }, index) => {
    const file = path.join(flow, "actions", `${String(index + 1).padStart(2, "0")}-${slug}.md`);
    const draw = STEPS[slug];
    const text = fs
      .readFileSync(file, "utf8")
      .replace("{{box id}}", `${slug}-stage`)
      .replace("{{box title}}", `Work the ${slug}`)
      .replace("{{steps}}", draw.steps)
      .replace("{{edges}}", draw.edges.join("\n  "))
      .replace("{{step classes}}", draw.classes)
      .replace(/\n## Rules[\s\S]*$/u, "");
    fs.writeFileSync(file, text);
  });
  return flow;
}

const CAPTURED_SHELL = "echo done";

/** A shell call before it runs, the captured one with `command` in place of its command. */
function shellCall(root, command) {
  const sample = samplesOf("claude-PreToolUse.json").find((each) => JSON.stringify(each.payload).includes(`"${CAPTURED_SHELL}"`));
  return JSON.parse(JSON.stringify(inProject(sample.payload, root)).replace(`"${CAPTURED_SHELL}"`, JSON.stringify(command)));
}

const stopPayload = (root) => captured("claude-Stop.json", 0, root);

/** The aidd-dev artifacts hook at PreToolUse: the refusal text it gives, or "" when it lets the call through. */
function gate(hooks, root, command) {
  const result = run([path.join(hooks, "artifacts.cjs"), "gate"], { input: JSON.stringify(shellCall(root, command)), cwd: root });
  const text = result.status === 2 ? result.err : result.out.trim() ? JSON.parse(result.out).hookSpecificOutput?.permissionDecisionReason ?? result.out : "";
  return { ...result, text };
}

/** aidd-context's one Stop answer, as the host wires it. */
function turnEnd(hooks, root) {
  const result = run([path.join(hooks, "memory.cjs"), "sync"], { input: JSON.stringify(stopPayload(root)), cwd: root });
  assert.equal(result.status, 0, result.err);
  return result.out.trim() ? JSON.parse(result.out) : undefined;
}

const aiddFiles = (root) => fs.readdirSync(path.join(root, ".git")).filter((name) => name.startsWith("aidd-"));

test("a flow scaffolded into a project is validated, gated on its report, and holds its turn end once per phase", () => {
  const root = gitProject();
  const flow = scaffoldFlow(root);
  const task = path.join(root, TASK);
  fs.mkdirSync(task, { recursive: true });
  const state = (...args) => run([path.join(flow, "scripts/flow-state.cjs"), task, ...args], { cwd: root });
  const route = (outcome) => `node "${path.join(flow, "scripts/flow-state.cjs")}" "${TASK}" route ${outcome}`;
  const dev = installHooks("aidd-dev");
  const context = installHooks("aidd-context");

  // 3. The scaffolded flow validates as a flow and as a skill.
  assert.deepEqual(run([path.join(GENERATOR, "validate-flow.cjs"), flow]), { status: 0, out: "", err: "" });
  assert.deepEqual(run([SKILL_VALIDATOR, flow]), { status: 0, out: "", err: "" });

  // 5. An open run holds the turn end once, naming the next step and the command that stops it.
  assert.equal(state("start", "auto").status, 0);
  const held = turnEnd(context, root);
  assert.equal(held.decision, "block");
  assert.match(held.reason, /The ship-change run is open at build/u);
  assert.match(held.reason, /Next: node "[^"]+" "[^"]+" route <ready\|blocked> once the phase reaches that outcome/u);
  assert.match(held.reason, /Stop: node "[^"]+" "[^"]+" route <blocked> if the user moved on/u);
  assert.equal(turnEnd(context, root), undefined, "a second turn end in the same phase is not held");

  // 4. Routing into the phase that calls for the report; routing onward without it is refused.
  assert.equal(state("route", "ready").status, 0);
  const missing = state("route", "approved");
  assert.equal(missing.status, 1);
  assert.match(missing.err, /approved needs review\.md in the task folder/u);

  // The report breaks the aidd-dev review contract: one heading is not in the template.
  const review = path.join(task, "review.md");
  const valid = fillReview(RAW_REVIEW);
  const broken = valid.replace("### Findings", "### Notes");
  assert.notEqual(broken, valid);
  fs.writeFileSync(review, broken);
  const refused = gate(dev, root, route("approved"));
  assert.match(refused.text, new RegExp(`${TASK}/review\\.md:\\d+ REVIEW-\\d+ `, "u"));
  assert.match(gate(dev, root, route("changes")).text, /REVIEW-\d+/u, "a loop back is onward too");
  assert.deepEqual(gate(dev, root, route("blocked")), { status: 0, out: "", err: "", text: "" }, "an outcome that stops the run is never held");

  // The fixed report lets the route through, the loop re-enters the build, and the review ends the run.
  fs.writeFileSync(review, valid);
  assert.equal(gate(dev, root, route("approved")).text, "");
  assert.equal(gate(dev, root, route("changes")).text, "");
  assert.equal(state("route", "changes").status, 0);
  assert.match(turnEnd(context, root).reason, /is open at build/u, "re-entering a phase holds its turn end again");
  assert.equal(state("route", "ready").status, 0);
  assert.match(turnEnd(context, root).reason, /is open at review/u);
  assert.equal(turnEnd(context, root), undefined);
  const done = state("route", "approved");
  assert.equal(done.status, 0, done.err);
  assert.match(done.out, /^approved => done/u);
  assert.equal(turnEnd(context, root), undefined, "an ended run is never held");
});

test("without an open run the turn end and a route are left alone, and nothing is written", () => {
  const root = gitProject();
  const context = installHooks("aidd-context");
  const dev = installHooks("aidd-dev");
  assert.equal(turnEnd(context, root), undefined);
  const result = gate(dev, root, `node "/p/skills/ship-change/scripts/flow-state.cjs" "${TASK}" route approved`);
  assert.equal(result.status, 0);
  assert.equal(result.out, "");
  assert.equal(result.err, "");
  assert.deepEqual(aiddFiles(root), []);
});
