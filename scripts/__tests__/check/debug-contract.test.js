const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { fill, validate } = require("./helpers.js");

const skill = path.resolve(__dirname, "../../../plugins/aidd-dev/skills/08-debug");
const script = path.join(skill, "scripts/validate-debug.cjs");
const template = fs.readFileSync(path.join(skill, "assets/debug-template.md"), "utf8");
const filled = fill(template)
  .replace("## Round x", "## Round 1")
  .replace("- Status: x", "- Status: confirmed")
  .replace("| x | x | x | x | x |", "| a cause | 7 | a check | a result | confirmed |");
const round = filled.slice(filled.indexOf("## Round 1"));

it("accepts a diagnosis and a subsequent round in the same report", () => {
  const report = `${filled.trim()}\n\n${round.replace("## Round 1", "## Round 2")}`;
  assert.deepEqual(validate(script, "debug.md", report), { code: 0, out: "", err: "" });
});

it("refuses through its own validator a debug.md the template did not shape", () => {
  assert.notEqual(validate(script, "debug.md", "# My notes\n").code, 0);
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

for (const name of ["Source", "Expected", "Observed", "Reproduction", "Cause or blocker", "Handoff", "Status"]) {
  it(`flags a round without its ${name} line`, () => {
    const result = validate(script, "debug.md", filled.replace(new RegExp(`^- ${name}:.*\\n`, "mu"), ""));
    assert.equal(result.code, 1);
    assert.match(result.out, new RegExp(`DEBUG-02 round 1 has no "- ${name}:" line`, "u"));
  });
}

for (const [what, from, to, line] of [
  ["an empty reproduction", "- Reproduction: x", "- Reproduction: ", "Reproduction"],
  ["a handoff left as a slot", "- Handoff: x", "- Handoff: {{next action}}", "Handoff"],
  ["a status outside confirmed and blocked", "- Status: confirmed", "- Status: maybe", "Status"],
]) {
  it(`flags ${what}`, () => {
    const result = validate(script, "debug.md", filled.replace(from, to));
    assert.equal(result.code, 1);
    assert.match(result.out, new RegExp(`DEBUG-02 round 1 "- ${line}:" must be`, "u"));
  });
}

for (const [what, row, column] of [
  ["a confidence above 10", "| a cause | 11 | a check | a result | confirmed |", "Confidence"],
  ["a confidence that is no number", "| a cause | high | a check | a result | confirmed |", "Confidence"],
  ["a hypothesis status outside the three allowed", "| a cause | 7 | a check | a result | likely |", "Status"],
  ["an empty discriminating check", "| a cause | 7 |  | a result | confirmed |", "Discriminating check"],
]) {
  it(`flags ${what}`, () => {
    const result = validate(script, "debug.md", filled.replace("| a cause | 7 | a check | a result | confirmed |", row));
    assert.equal(result.code, 1);
    assert.match(result.out, new RegExp(`DEBUG-02 round 1 hypothesis "a cause" has a ${column} that must be`, "u"));
  });
}

it("flags a confirmed conclusion no hypothesis confirms", () => {
  const result = validate(script, "debug.md", filled.replace("| a result | confirmed |", "| a result | untested |"));
  assert.equal(result.code, 1);
  assert.match(result.out, /DEBUG-02 round 1 concludes confirmed/u);
});

it("accepts a blocked round with untested hypotheses or none", () => {
  const blocked = filled.replace("- Status: confirmed", "- Status: blocked").replace("| a result | confirmed |", "| a result | untested |");
  assert.deepEqual(validate(script, "debug.md", blocked), { code: 0, out: "", err: "" });
  const bare = blocked.replace(/^\| a cause.*\n/mu, "");
  assert.deepEqual(validate(script, "debug.md", bare), { code: 0, out: "", err: "" });
});

it("names the round that lacks its conclusion status, not the first", () => {
  const second = round.replace("## Round 1", "## Round 2").replace(/^- Status:.*\n/mu, "");
  const result = validate(script, "debug.md", `${filled.trim()}\n\n${second}`);
  assert.match(result.out, /DEBUG-02 round 2 has no "- Status:" line/u);
  assert.doesNotMatch(result.out, /round 1/u);
});
