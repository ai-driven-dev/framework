const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const AGENTS = path.resolve(__dirname, "../../plugins/aidd-orchestrator/agents");

// A small model read "keep the work unchanged" as forbidding the report a flow asked it to write.
for (const agent of ["reviewer", "validator"]) {
  test(`${agent} keeps the work unchanged yet writes the report its caller names`, () => {
    const text = fs.readFileSync(path.join(AGENTS, `${agent}.md`), "utf8");
    assert.match(text, /write only the report the caller names/u);
  });
}
