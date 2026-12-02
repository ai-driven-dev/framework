const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");
const { fill, validate } = require("./helpers.js");

const SKILL = path.resolve(__dirname, "../../../plugins/aidd-pm/skills/02-user-stories");
const SCRIPT = path.join(SKILL, "scripts/validate-story.cjs");
const TEMPLATE = fs.readFileSync(path.join(SKILL, "assets/user-story-template.md"), "utf8");
const FILLED = fill(TEMPLATE);

describe("story contract", () => {
  it("flags the raw template", () => {
    const { code, out } = validate(SCRIPT, "story.md", TEMPLATE);
    assert.equal(code, 1);
    assert.match(out, / STORY-01 placeholder left/u);
  });

  it("accepts the template filled", () => {
    assert.deepEqual(validate(SCRIPT, "story.md", FILLED), { code: 0, out: "", err: "" });
  });

  it("accepts the relation fields the skill stores", () => {
    const related = FILLED.replace(
      "status: proposed\n",
      "status: proposed\nsource: aidd_docs/product/brief.md\nparent: aidd_docs/backlog/epics/example.md\ndepends_on: []\nrelated_to: []\nsupersedes: []\norder: 10\nestimate: 3\n",
    );
    assert.notEqual(related, FILLED);
    assert.deepEqual(validate(SCRIPT, "story.md", related), { code: 0, out: "", err: "" });
  });

  it("accepts a standalone story with no relation field", () => {
    const bare = FILLED.replace(/^(source|parent|depends_on|related_to|supersedes|order|estimate):.*\n/gmu, "");
    assert.notEqual(bare, FILLED);
    assert.deepEqual(validate(SCRIPT, "story.md", bare), { code: 0, out: "", err: "" });
  });

  it("refuses a field the skill does not store", () => {
    const { code, out } = validate(SCRIPT, "story.md", FILLED.replace("status: proposed\n", "status: proposed\nblocked_by: []\n"));
    assert.equal(code, 1);
    assert.match(out, /STORY-01 front matter key "blocked_by" is not in the template/u);
  });
});
