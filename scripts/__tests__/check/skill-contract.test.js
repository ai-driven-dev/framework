const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { describe, it, beforeEach, afterEach } = require("node:test");

const ENGINE = path.resolve(__dirname, "../../../plugins/aidd-context/skills/04-skill-generate/scripts/validate-skill.cjs");


const CLEAN = {
  "SKILL.md": [
    "---",
    "name: demo",
    "description: Demonstrates a skill, when the user wants a demo.",
    "---",
    "",
    "# Demo",
    "",
    "```mermaid",
    "flowchart LR",
    '  entry([request]) --> first["read actions/01-first.md"] --> second["read actions/02-second.md"]',
    "  second --> done((done))",
    "```",
    "",
    "## Transversal rules",
    "",
    "- Speak only to ask.",
    "",
  ].join("\n"),
  "actions/01-first.md": [
    "# 01 - First",
    "",
    "Gather the request.",
    "",
    "## Input",
    "",
    "The request.",
    "",
    "## Process",
    "",
    "1. Read the request against [the rubric](../references/rubric.md).",
    "2. Read [second](02-second.md).",
    "",
    "## Output",
    "",
    "The gathered request.",
    "",
  ].join("\n"),
  "actions/02-second.md": ["# 02 - Second", "", "Answer.", "", "## Process", "", "1. Answer per the rubric.", "", "## Output", "", "The answer.", ""].join("\n"),
  "references/rubric.md": ["# Rubric", "", "| Case | Answer |", "| --- | --- |", "| any | yes |", ""].join("\n"),
};

let base;
let root;

function write(files) {
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
}

function run(skill = root, ...extra) {
  const result = spawnSync(process.execPath, [ENGINE, skill, ...extra], { encoding: "utf8" });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

function mutate(file, from, to) {
  const full = path.join(root, file);
  const text = fs.readFileSync(full, "utf8");
  assert.ok(text.includes(from), `fixture lacks ${from}`);
  fs.writeFileSync(full, text.replace(from, to));
}

const RULES = {"description": "SKILL-0[1-4]", "router": "SKILL-05", "diagram": "SKILL-06", "edge": "SKILL-07", "heading": "SKILL-0[89]", "read-next": "SKILL-10", "sentence": "SKILL-11", "rule-line": "SKILL-12", "length": "SKILL-13", "slot": "SKILL-1[45]", "bold": "SKILL-16", "citation": "SKILL-17", "folder name": "SKILL-18", "no name": "SKILL-18", "no description": "SKILL-20", "outside link": "SKILL-21", "sibling": "SKILL-22"};

function expectError(rule) {
  const { code, out } = run();
  assert.equal(code, 1, out);
  assert.match(out, new RegExp(` ${RULES[rule]} `, "u"), out);
}

describe("skill check", () => {
  beforeEach(() => {
    base = fs.mkdtempSync(path.join(os.tmpdir(), "skill-check-"));
    root = path.join(base, "plugins/aidd-demo/skills/demo");
    write(CLEAN);
  });
  afterEach(() => fs.rmSync(base, { recursive: true, force: true }));

  it("passes a clean skill silently", () => {
    assert.deepEqual(run(), { code: 0, out: "", err: "" });
  });

  it("asks a skill with no diagram and no action to move its steps into an action file", () => {
    fs.rmSync(path.join(root, "actions"), { recursive: true });
    write({ "SKILL.md": ["---", "name: demo", "description: Demonstrates a skill, when the user wants a demo.", "---", "", "Reply with the request.", ""].join("\n") });
    const { code, out } = run();
    assert.equal(code, 1, out);
    assert.match(out, / SKILL-06 move the steps into actions\/<NN>-<slug>\.md/u);
  });

  it("refuses a folder with no SKILL.md with exit 2, so a usage error never reads as findings", () => {
    const { code, err } = run(path.join(root, "actions"));
    assert.equal(code, 2);
    assert.match(err, /SKILL\.md: missing/u);
  });

  it("refuses a call with no folder with exit 2", () => {
    const result = spawnSync(process.execPath, [ENGINE], { encoding: "utf8" });
    assert.equal(result.status, 2);
  });

  const SKILL = "SKILL.md";
  const FIRST = "actions/01-first.md";
  const SECOND = "actions/02-second.md";
  const RUBRIC = "references/rubric.md";
  const THIRD = { "actions/03-third.md": "# 03 - Third\n\nEnd.\n\n## Process\n\n1. End.\n" };
  const STEP = "1. Answer per the rubric.";
  const DONE = "second --> done((done))";
  const NEXT = "2. Read [second](02-second.md).";

  /** Each case: its title, the rule that names it or null for a skill that passes, then the files it writes and the edits it makes, in order. */
  const CASES = [
    ["description: a description over 150 characters", "description", [SKILL, "wants a demo.", `wants a demo${" and more".repeat(20)}.`]],
    ["description: a colon in the description", "description", [SKILL, "Demonstrates a skill,", "Demonstrates: a skill,"]],
    ["description: a dash separator in the description", "description", [SKILL, "Demonstrates a skill,", "Demonstrates a skill -"]],
    ["description: two sentences in the description", "description", [SKILL, "wants a demo.", "wants a demo. Not for prod."]],
    ["router: a heading besides the transversal rules", "router", [SKILL, "## Transversal rules", "## Actions\n\n## Transversal rules"]],
    ["diagram: an action file the diagram does not draw", "diagram", THIRD, [SECOND, STEP, `${STEP}\n2. Read [third](03-third.md).`]],
    ["diagram: a diagram that is neither flowchart LR nor TD", "diagram", [SKILL, "flowchart LR", "flowchart RL"]],
    ["diagram: a flowchart TD passes", null, [SKILL, "flowchart LR", "flowchart TD"]],
    ["edge: an edge between actions needs no link in a skill holding the flow runtime", null, { "scripts/flow-state.cjs": "// runtime\n", "actions/01-first.md": "# 01 - First\n\nGather.\n\n## Output\n\nGathered.\n" }],
    ["edge: the same unlinked edge is a finding without the flow runtime", "edge", { "actions/01-first.md": "# 01 - First\n\nGather.\n\n## Output\n\nGathered.\n" }],
    ["diagram: an action box that does not say read", "diagram", [SKILL, 'first["read actions/01-first.md"]', 'first["actions/01-first.md"]']],
    ["diagram: a case starting from its own entry", "diagram", [SKILL, DONE, `other([other case]) --> second\n  ${DONE}`]],
    ["diagram: a case leaving the one entry by a labelled edge passes", null, [SKILL, DONE, `entry -->|"other case"| second\n  ${DONE}`]],
    ["diagram: a reference drawn as a box", "diagram", [SKILL, DONE, 'second --> persist["persistence"] --> done((done))']],
    ["diagram: a file path drawn as a bare node", "diagram", [SKILL, DONE, "second --> references/rubric.md --> done((done))"]],
    ["edge: a node leaving by two edges without a condition", "edge", [SKILL, DONE, `${DONE}\n  second --> stopped((stopped))`]],
    ["edge: an edge between actions that the source action never takes", "edge", [FIRST, NEXT, "2. Stop."]],
    ...["-.->", "==>", '-.->|"next"|', '==>|"next"|'].map((arrow) => [`edge: a ${arrow} edge between actions is held to the same link`, "edge", [SKILL, 'first["read actions/01-first.md"] -->', `first["read actions/01-first.md"] ${arrow}`], [FIRST, NEXT, "2. Stop."]]),
    ["edge: an unlabeled two-way edge leaves both of its nodes", "edge", [SKILL, DONE, `user((user)) <--> second\n  ${DONE}`]],
    ["edge: an edge drawn in a grouped source passes when each source links its target", null, { [SECOND]: "# 02 - Second\n\nAnswer.\n\n## Process\n\n1. Answer, or read [third](03-third.md).\n", ...THIRD }, [FIRST, NEXT, "2. Read [second](02-second.md), or [third](03-third.md)."], [SKILL, DONE, `first & second -->|"skip"| third["read actions/03-third.md"]\n  ${DONE}`]],
    ["edge: an edge a transversal rule takes passes without a link in the source action", null, THIRD, [SECOND, STEP, `${STEP}\n2. Read [third](03-third.md).`], [SKILL, DONE, 'second --> third["read actions/03-third.md"] --> done((done))\n  first -->|"user stops"| third'], [SKILL, "- Speak only to ask.", "- Speak only to ask.\n- When the user stops, go to third."]],
    ["edge: a self-loop needs no link", null, [SKILL, DONE, `second -->|"again"| second\n  ${DONE}`]],
    ["heading: a section outside the fixed set", "heading", [SECOND, "## Output", "## Test\n\nIt works.\n\n## Output"]],
    ["heading: sections out of order", "heading", [FIRST, "## Input\n\nThe request.\n\n", ""], [FIRST, "## Output\n\nThe gathered request.\n", "## Output\n\nThe gathered request.\n\n## Input\n\nThe request.\n"]],
    ["heading: a title without its number", "heading", [FIRST, "# 01 - First", "# First"]],
    ["read-next: a non-terminal action whose last step does not read the next", "read-next", [FIRST, NEXT, "2. Stop here."]],
    ["read-next: a last step linking the next action with a ./ prefix passes", null, [FIRST, "(02-second.md)", "(./02-second.md)"]],
    ["read-next: an action the diagram only ends needs no read-next step, wherever it sorts", null, [SKILL, `  entry([request]) --> first["read actions/01-first.md"] --> second["read actions/02-second.md"]\n  ${DONE}`, '  entry([request]) -->|"one"| first["read actions/01-first.md"] --> done((done))\n  entry -->|"two"| second["read actions/02-second.md"] --> done'], [FIRST, NEXT, "2. Answer."]],
    ["length: an action of 100 lines or more", "length", [SECOND, "The answer.", `The answer.${"\n".repeat(100)}`]],
    ["length: a reference of 100 lines or more", "length", [RUBRIC, "| any | yes |", Array.from({ length: 100 }, (_, i) => `| c${i} | yes |`).join("\n")]],
    ["citation: a link to a file that does not exist", "citation", [FIRST, "../references/rubric.md", "../references/missing.md"]],
    ["citation: a dead link in an asset is no finding", null, { "assets/answer.md": "# Answer\n\n[next](./phase-1.md)\n" }],
    ["folder name: a name other than the folder's", "folder name", [SKILL, "name: demo", "name: other"]],
    ["no name: an empty name", "no name", [SKILL, "name: demo", "name:"]],
    ["no description: an empty description", "no description", [SKILL, "description: Demonstrates a skill, when the user wants a demo.", "description:"]],
    ["outside link: a link leaving the skill, even in an asset", "outside link", { "assets/answer.md": "# Answer\n\n[out](../../../README.md)\n" }],
    ["a second link to the same file is no finding", null, [FIRST, "1. Read", "1. Check [the rubric](../references/rubric.md).\n2. Read"]],
    ["a date or a ticket id is no finding, the skill's content is its owner's", null, [RUBRIC, "| any | yes |", "| any | yes, since 2026-11, see #1234 |"]],
    ["slot: a comment outside an asset", "slot", [SECOND, STEP, `${STEP}\n<!-- answer briefly -->`]],
    ["slot: a comment closed the way HTML also accepts, --!>", "slot", [SECOND, STEP, `${STEP}\n<!-- answer briefly --!>`]],
    ["slot: a template slot left unfilled outside an asset", "slot", [SECOND, STEP, "1. {{step}}"]],
    ["slot: a comment shown inside a code block passes", null, [RUBRIC, "| any | yes |", "| any | yes |\n\n```\n<!-- example -->\n```"]],
    ["slot: a comment inside an asset passes", null, { "assets/answer.md": "# Answer\n\n<!-- one line per finding -->\n" }],
    ["a boundary kept with never is no finding", null, [SECOND, STEP, "1. Never answer outside the rubric."]],
    ["bold: bold", "bold", [SECOND, STEP, "1. **Answer** per the rubric."]],
    ["a long sentence is no finding", null, [SECOND, STEP, `1. Answer ${"word ".repeat(30)}per the rubric.`]],
    ["sentence: two sentences in a case of a step", "sentence", [SECOND, STEP, `${STEP}\n   - No rubric: ask for one. Then stop.`]],
    ["sentence: two clauses joined by a semicolon in a step", "sentence", [SECOND, STEP, "1. Answer per the rubric; write nothing else."]],
    ["sentence: two sentences in a transversal rule", "sentence", [SKILL, "- Speak only to ask.", "- Speak only to ask. Wait after."]],
    ["sentence: two sentences in an action rule", "sentence", [SECOND, "The answer.\n", "The answer.\n\n## Rules\n\n- Answer once; never twice.\n"]],
    ["sentence: an abbreviation like e.g. ends no sentence", null, [SECOND, STEP, "1. Answer per a rubric (e.g. the team's, i.e. the shared one)."]],
    ["sentence: a period inside inline code or a link target is no finding", null, [SECOND, STEP, "1. Answer per [the rubric](../references/rubric.md) with `a. b`."]],
    ["sentence: several sentences outside the process are no finding", null, [SECOND, "Answer.", "Answer. Then stop."]],
    ["rule-line: a sub-item under a transversal rule", "rule-line", [SKILL, "- Speak only to ask.", "- Speak only to ask.\n  - In a subagent: ask the caller."]],
    ["rule-line: a sub-item under an action rule", "rule-line", [SECOND, "The answer.\n", "The answer.\n\n## Rules\n\n- Answer once.\n  - Asked twice: repeat it.\n"]],
    ["a case of a step as a dash sub-item is no finding", null, [SECOND, STEP, `${STEP}\n   - No rubric: ask for one.`]],
    ["skips code: fenced blocks and inline code hold no finding", null, [RUBRIC, "| any | yes |", "| any | `**never** 2026-11` |\n\n```\n**never** [x](missing.md)\n```"]],
  ];

  for (const [title, rule, ...steps] of CASES) {
    it(title, () => {
      for (const step of steps) Array.isArray(step) ? mutate(...step) : write(step);
      if (rule) expectError(rule);
      else assert.deepEqual(run(), { code: 0, out: "", err: "" });
    });
  }

  it("sentence: two sentences in a step, with a way out for text kept exact", () => {
    mutate(SECOND, STEP, `${STEP} Write nothing else.`);
    expectError("sentence");
    assert.match(run().out, /backticks/u);
  });

  it("sibling: a skill of a sibling plugin named in a reference, but not the plugin's own or an asset's", () => {
    mutate(RUBRIC, "| any | yes |", "| any | /aidd-demo:02-own |");
    assert.deepEqual(run(), { code: 0, out: "", err: "" });
    write({ "assets/answer.md": "Run /aidd-dev:01-plan.\n" });
    assert.deepEqual(run(), { code: 0, out: "", err: "" });
    mutate(RUBRIC, "/aidd-demo:02-own", "/aidd-dev:01-plan");
    expectError("sibling");
  });

  it("sibling: a user's skill outside plugins/ may name any plugin's skill", () => {
    const user = path.join(base, ".claude/skills/demo");
    fs.cpSync(root, user, { recursive: true });
    fs.writeFileSync(path.join(user, RUBRIC), "# Rubric\n\n| Case | Answer |\n| --- | --- |\n| any | /aidd-dev:01-plan |\n");
    assert.deepEqual(run(user), { code: 0, out: "", err: "" });
    mutate(RUBRIC, "| any | yes |", "| any | /aidd-dev:01-plan |");
    expectError("sibling");
  });

  it("quotes an excerpt as JSON so it reads back exactly", () => {
    mutate(SECOND, STEP, '1. **a\\"b**');
    const quoted = run().out.match(/ SKILL-16 .* ("1\. .*")$/mu);
    assert.ok(quoted);
    assert.equal(JSON.parse(quoted[1]), '1. **a\\"b**');
  });

  it("reads a skill saved with CRLF line endings like one saved with LF", () => {
    for (const file of Object.keys(CLEAN)) fs.writeFileSync(path.join(root, file), CLEAN[file].replace(/\n/gu, "\r\n"));
    assert.deepEqual(run(), { code: 0, out: "", err: "" });
    mutate(SECOND, "Answer per", "**Answer** per");
    const { code, out } = run();
    assert.equal(code, 1, out);
    assert.match(out, / SKILL-16 /u);
    assert.doesNotMatch(out, / SKILL-06 /u);
  });

  it("exits 2, not 1, when a file of the skill cannot be read, so a crash never reads as findings", () => {
    fs.symlinkSync(path.join(root, "missing.md"), path.join(root, "references/broken.md"));
    const { code, out, err } = run();
    assert.equal(code, 2, out);
    assert.match(err, /broken\.md/u);
  });
});
