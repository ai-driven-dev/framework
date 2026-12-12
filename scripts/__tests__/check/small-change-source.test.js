const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { validate } = require("./helpers.js");

const SHIPPED = path.resolve(__dirname, "../../../plugins/aidd-orchestrator/skills");
const FRAME = fs.readFileSync(path.join(SHIPPED, "04-small-change/actions/01-frame.md"), "utf8");
const SOURCE_VALIDATOR = path.join(SHIPPED, "01-sdlc/scripts/validate-source.cjs");

// The plugin's route gate judges every source.md by 01-sdlc's contract, so the shape small-change writes must pass it.
it("writes a source.md that the plugin's source contract accepts", () => {
  const rule = FRAME.split("\n").find((line) => line.startsWith("- Write source.md as "));
  assert.ok(rule, "the Frame rule names the shape of source.md");
  const [title, origin, request, assumptions, answer] = [...rule.matchAll(/`([^`]+)`/gu)].map((match) => match[1]);
  const source = [title.replace("<title>", "rename a flag"), "", origin, "", request, "", "Rename --dry to --dry-run.", "", assumptions, "", answer.replace("<gap>", "alias").replace("<answer>", "keep --dry as an alias"), ""].join("\n");
  assert.deepEqual(validate(SOURCE_VALIDATOR, "source.md", source), { code: 0, out: "", err: "" });
});
