const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");

const CLI = path.resolve(__dirname, "../writer-kit/cli.cjs");

/** Runs a writer whose main throws `thrown`, as the model would call it. */
function runThrowing(thrown) {
  const script = `require(${JSON.stringify(CLI)}).runWriter(() => { throw ${thrown}; });`;
  const result = spawnSync(process.execPath, ["-e", script], { encoding: "utf8" });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

test("a writer bug ends in one JSON error the model can read, never a stack trace", () => {
  const { code, out, err } = runThrowing('new TypeError("boom")');
  assert.equal(code, 4);
  assert.equal(err, "");
  assert.deepEqual(JSON.parse(out), {
    error: { code: "INTERNAL", message: "Writer bug: boom. Report it; changing the request will not fix it." },
  });
});
