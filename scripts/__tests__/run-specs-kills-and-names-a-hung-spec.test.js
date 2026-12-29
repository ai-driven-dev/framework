const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");

const runner = path.resolve(__dirname, "../run-specs.js");

const write = (dir, name, body) => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, body);
  return file;
};

test("a spec whose child never exits is killed at the deadline and named, the others still pass", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "run-specs-"));
  try {
    const hung = write(
      dir,
      "hung.test.js",
      `const test = require("node:test");
const { spawn } = require("node:child_process");
test("never exits", async () => {
  const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"]);
  await new Promise((resolve) => child.on("exit", resolve));
});`
    );
    const fine = write(
      dir,
      "fine.test.js",
      `require("node:test")("passes", () => {});`
    );

    // Under `node --test` this variable makes a nested node exit at once, so the spec would not hang.
    const { NODE_TEST_CONTEXT: _context, ...env } = process.env;
    const result = spawnSync(process.execPath, [runner, hung, fine], {
      encoding: "utf8",
      env: { ...env, SPEC_TIMEOUT_MS: "2000" },
      timeout: 40_000,
    });

    assert.equal(result.status, 1, `runner must fail, not hang: ${result.stdout}${result.stderr}`);
    assert.match(result.stdout, new RegExp(`still running after 2000 ms, killed: .*hung\\.test\\.js`));
    assert.match(result.stdout, /ok .*fine\.test\.js/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
