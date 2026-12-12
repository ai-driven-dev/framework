const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { scratchRoot } = require("./helpers.js");
const { readJson, writeAtomic } = require("../../check/engine/hook-state.cjs");

/** Runs `test` in a fresh scratch folder, then removes it. */
function withFolder(test) {
  const { root } = scratchRoot("hook-state-");
  try {
    test(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

it("reads a JSON file, and null when it is missing or not JSON", () =>
  withFolder((root) => {
    fs.writeFileSync(path.join(root, "good.json"), '{"a":1}');
    fs.writeFileSync(path.join(root, "bad.json"), "{");
    assert.deepEqual(readJson(path.join(root, "good.json")), { a: 1 });
    assert.equal(readJson(path.join(root, "bad.json")), null);
    assert.equal(readJson(path.join(root, "gone.json")), null);
  }));

it("writes a file whole, and leaves no temporary file behind when it cannot", () =>
  withFolder((root) => {
    writeAtomic(path.join(root, "state"), "one");
    assert.equal(fs.readFileSync(path.join(root, "state"), "utf8"), "one");
    // a folder in the way makes the rename fail after the temporary file was written
    fs.mkdirSync(path.join(root, "taken", "inside"), { recursive: true });
    assert.throws(() => writeAtomic(path.join(root, "taken"), "two"));
    assert.deepEqual(fs.readdirSync(root).sort(), ["state", "taken"]);
  }));

it("removes the temporary file a killed writer left beside its target, and spares one still being written", () =>
  withFolder((root) => {
    const stale = path.join(root, "state.999.1");
    const fresh = path.join(root, `state.998.${Date.now()}`);
    for (const file of [stale, fresh]) fs.writeFileSync(file, "half");
    fs.utimesSync(stale, new Date(0), new Date(0));
    fs.writeFileSync(path.join(root, "state.notes"), "kept");
    writeAtomic(path.join(root, "state"), "one");
    assert.deepEqual(fs.readdirSync(root).sort(), ["state", path.basename(fresh), "state.notes"].sort());
  }));

it("writes the state private to its user unless asked otherwise", { skip: process.platform === "win32" }, () =>
  withFolder((root) => {
    writeAtomic(path.join(root, "private"), "x");
    writeAtomic(path.join(root, "shared"), "x", 0o644);
    assert.equal(fs.statSync(path.join(root, "private")).mode & 0o777, 0o600);
    assert.equal(fs.statSync(path.join(root, "shared")).mode & 0o777, 0o644 & ~process.umask());
  }));
