const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");
const { fill, validate } = require("./helpers.js");

const SKILLS = path.resolve(__dirname, "../../../plugins/aidd-pm/skills");
const OK = { code: 0, out: "", err: "" };

/** Drops a level-2 section, heading and text, from a filled document. */
const drop = (text, name) => text.replace(new RegExp(`## ${name}\\n[\\s\\S]*?(?=\\n## |$)`, "u"), "");
/** Leaves a level-2 section's heading with no text under it. */
const empty = (text, name) => text.replace(new RegExp(`(## ${name}\\n)[\\s\\S]*?(?=\\n## |$)`, "u"), "$1");

/** One pm kind: its validator, its template filled, the file name it checks. */
function kind(skill, template, name) {
  const raw = fs.readFileSync(path.join(SKILLS, skill, "assets", template), "utf8");
  const script = path.join(SKILLS, skill, `scripts/validate-${name}.cjs`);
  return { raw, filled: fill(raw), check: (text) => validate(script, `${name}.md`, text) };
}

/** The finding for one rule, or a failed assertion. */
function fires(result, pattern) {
  assert.equal(result.code, 1, result.out);
  assert.match(result.out, pattern);
}

const CASES = [
  { skill: "07-epic", template: "epic-template.md", name: "epic", id: "EPIC", optional: ["Cancellation"], status: "proposed", lines: ["- Includes:", "- Excludes:"], required: "Success Evidence", extra: "goal: aidd_docs/product/p.md" },
  { skill: "09-defect", template: "defect-template.md", name: "defect", id: "DEFECT", optional: ["Context", "Reproduction", "Evidence", "Verification", "Cancellation"], status: "reported", lines: [], required: "Impact", extra: "estimate: 3" },
  { skill: "10-task", template: "task-template.md", name: "task", id: "TASK", optional: ["Completion Evidence", "Cancellation"], status: "proposed", lines: ["- Includes:", "- Excludes:"], required: "Done When", extra: "work_kind: technical" },
  { skill: "05-spike", template: "spike-template.md", name: "spike", id: "SPIKE", optional: ["Investigation", "Outcome", "Follow-up", "Cancellation"], status: "open", lines: ["- Evidence needed:", "- Stop when:"], required: "Question", extra: "parents: [aidd_docs/backlog/epics/e.md]" },
  { skill: "03-prd", template: "prd-template.md", name: "prd", id: "PRD", optional: [], lines: [], required: "Goals" },
  { skill: "06-product-brief", template: "product-brief.md", name: "brief", id: "BRIEF", optional: ["Product View"], lines: ["- Addresses:", "- Leaves out:"], required: "Product Bet", extra: "supersedes: aidd_docs/product/old.md" },
];

for (const c of CASES) {
  describe(`${c.name} contract`, () => {
    const k = kind(c.skill, c.template, c.name);
    const first = `${c.id}-01`;

    it("flags the raw template", () => fires(k.check(k.raw), new RegExp(`${first} (placeholder|comment) left`, "u")));

    it("accepts the template filled", () => assert.deepEqual(k.check(k.filled), OK));

    it("accepts the filled template without its optional sections", () => {
      const lean = c.optional.reduce(drop, k.filled);
      assert.equal(c.optional.every((name) => !lean.includes(`## ${name}\n`)), true);
      assert.deepEqual(k.check(lean), OK);
    });

    it("flags a required section that is missing", () => fires(k.check(drop(k.filled, c.required)), new RegExp(`${first} section "${c.required}" missing`, "u")));

    it("flags a required section left without text", () => fires(k.check(empty(k.filled, c.required)), new RegExp(`${first} section "${c.required}" holds no text, fill it`, "u")));

    if (c.status) {
      it("flags a status outside the lifecycle", () => fires(k.check(k.filled.replace(`status: ${c.status}`, "status: banana")), new RegExp(`${first} front matter "status" must be one of`, "u")));
    }

    if (c.extra) {
      it("accepts a relation field the skill stores", () => {
        const related = k.filled.replace(/\n---\n/u, `\n${c.extra}\n---\n`);
        assert.notEqual(related, k.filled);
        assert.deepEqual(k.check(related), OK);
      });
    }

    c.lines.forEach((line, index) => {
      const id = `${c.id}-${String(index + 2).padStart(2, "0")}`;
      it(`${id} flags ${line} left without a value`, () => {
        const blanked = k.filled.replace(`${line} x`, line);
        assert.notEqual(blanked, k.filled);
        fires(k.check(blanked), new RegExp(`${id} `, "u"));
      });
    });
  });
}

describe("brief contract front matter", () => {
  const k = kind("06-product-brief", "product-brief.md", "brief");

  it("flags an empty objective", () => fires(k.check(k.filled.replace('objective: "x"', 'objective: ""')), /BRIEF-01 front matter "objective" empty/u));

  it("flags a revision outside current and superseded", () => fires(k.check(k.filled.replace("revision: current", "revision: draft")), /BRIEF-01 front matter "revision" must be one of current, superseded/u));
});

describe("brief contract scope", () => {
  const { globRegex } = require("../../check/engine/engine.cjs");
  const contract = JSON.parse(fs.readFileSync(path.join(SKILLS, "06-product-brief/scripts/contract.json"), "utf8"));
  const judged = (rel) => contract.scope.some((glob) => globRegex(glob).test(rel));

  it("judges the file the skill writes", () => assert.equal(judged("aidd_docs/product/acme-brief.md"), true));

  it("leaves another product document alone", () => {
    for (const rel of ["aidd_docs/product/ui-limits.md", "aidd_docs/product/usage-contract.md"]) assert.equal(judged(rel), false, rel);
  });
});
