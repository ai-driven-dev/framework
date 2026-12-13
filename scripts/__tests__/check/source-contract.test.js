const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { fill, validate } = require("./helpers.js");

const skill = path.resolve(__dirname, "../../../plugins/aidd-orchestrator/skills/01-sdlc");
const script = path.join(skill, "scripts/validate-source.cjs");
const template = fs.readFileSync(path.join(skill, "assets/source-template.md"), "utf8");
const filled = fill(template).replace("- Origin: x", "- Origin: #123");
const name = "source.md";

for (const [what, text] of [
  ["the filled template", filled],
  ["a source without refusals or assumptions", filled.replace(/## Handed back[\s\S]*$/u, "")],
  ["a request origin", filled.replace("#123", "request")],
]) {
  it(`accepts ${what}`, () => assert.deepEqual(validate(script, name, text), { code: 0, out: "", err: "" }));
}

for (const [what, text, finding] of [
  ["the raw template", template, /SOURCE-0/u],
  ["a source without its request", filled.replace(/## Request\n\nx\n\n/u, ""), /SOURCE-01/u],
  ["a source whose request is empty", filled.replace("## Request\n\nx", "## Request\n"), /SOURCE-02 write the request under Request/u],
  ["a source without its origin line", filled.replace(/^- Origin:.*\n/mu, ""), /SOURCE-02 has no "- Origin:" line/u],
  ["an empty origin", filled.replace("- Origin: #123", "- Origin: "), /SOURCE-02 "- Origin:" is empty or still a placeholder/u],
  ["an origin left as a slot", filled.replace("- Origin: #123", "- Origin: {{ticket reference, or request}}"), /SOURCE-02 "- Origin:" is empty or still a placeholder/u],
]) {
  it(`flags ${what}`, () => {
    const result = validate(script, name, text);
    assert.equal(result.code, 1);
    assert.match(result.out, finding);
  });
}
