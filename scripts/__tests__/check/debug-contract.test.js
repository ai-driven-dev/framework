const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { fill, validate } = require("./helpers.js");

const skill = path.resolve(__dirname, "../../../plugins/aidd-dev/skills/08-debug");
const script = path.join(skill, "scripts/validate-debug.cjs");
const template = fs.readFileSync(path.join(skill, "assets/debug-template.md"), "utf8");
const filled = fill(template).replace("## Round x", "## Round 1");
const round = filled.slice(filled.indexOf("## Round 1"));

it("accepts a diagnosis and a subsequent round in the same report", () => {
  const report = `${filled.trim()}\n\n${round.replace("## Round 1", "## Round 2")}`;
  assert.deepEqual(validate(script, "debug.md", report), { code: 0, out: "", err: "" });
});

it("accepts a round without broader investigation", () => {
  const direct = filled.replace(/### Additional investigation[\s\S]*?(?=### Conclusion)/u, "");
  assert.deepEqual(validate(script, "debug.md", direct), { code: 0, out: "", err: "" });
});

it("rejects a round that omits the hypothesis evidence section", () => {
  const incomplete = filled.replace(/### Hypotheses and observations[\s\S]*?(?=### Additional investigation)/u, "");
  const result = validate(script, "debug.md", incomplete);
  assert.equal(result.code, 1);
  assert.match(result.out, /DEBUG-01/u);
});
