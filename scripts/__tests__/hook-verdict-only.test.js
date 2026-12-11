const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const PLUGINS = path.resolve(__dirname, "../../plugins");
// The adapter alone answers the host; the contract engine copies are the skills' validators, run as CLIs.
const ADAPTER = /^lib\/host\.cjs$/u;
const ENGINE = /^lib\/contracts\//u;
// aidd-ui's engine is also the CLI its skills run; it adopts the hook contract in its own change (docs/ARCHITECTURE.md, Hooks).
const ADOPTS_LATER = new Set(["aidd-ui"]);
const ANSWERS_THE_HOST = /process\.stdout\.write|process\.exitCode|process\.exit\s*\(|console\.(?:log|info)\s*\(/u;
// The adapter's own answers, which only its `run` gives a verdict through.
const CALLS_AN_ANSWER = /\b(?:readEvent|answer|continueTurn|refuse)\s*\(/u;

/** Every hook script a framework plugin ships, but its adapter and the engine copies. */
function hookScripts() {
  return fs
    .readdirSync(PLUGINS)
    .filter((plugin) => !ADOPTS_LATER.has(plugin) && fs.existsSync(path.join(PLUGINS, plugin, "hooks")))
    .flatMap((plugin) => {
      const hooks = path.join(PLUGINS, plugin, "hooks");
      return fs
        .readdirSync(hooks, { recursive: true })
        .map((rel) => rel.split(path.sep).join("/"))
        .filter((rel) => rel.endsWith(".cjs") && !ADAPTER.test(rel) && !ENGINE.test(rel))
        .map((rel) => path.join(hooks, rel));
    });
}

test("a hook returns its verdict and never answers the host itself", () => {
  const scripts = hookScripts();
  assert.ok(scripts.length > 0);
  const answering = scripts
    .filter((file) => ANSWERS_THE_HOST.test(fs.readFileSync(file, "utf8")))
    .map((file) => path.relative(PLUGINS, file));
  assert.deepEqual(answering, []);
});

test("a hook reaches its host through the adapter's run alone", () => {
  const calling = hookScripts()
    .filter((file) => CALLS_AN_ANSWER.test(fs.readFileSync(file, "utf8")))
    .map((file) => path.relative(PLUGINS, file));
  assert.deepEqual(calling, []);
});

// The host's own payload is the adapter's to read: a hook that reads it works on one host alone.
const READS_THE_PAYLOAD = /\bevent\.raw\b/u;

test("a hook reads the host's payload only through the adapter's event", () => {
  const reading = [...hookScripts(), ...fs.readdirSync(path.join(PLUGINS, "aidd-ui", "hooks", "lib")).map((name) => path.join(PLUGINS, "aidd-ui", "hooks", "lib", name))]
    .filter((file) => file.endsWith(".cjs") && !ADAPTER.test(path.relative(path.join(PLUGINS, "aidd-ui", "hooks"), file)))
    .filter((file) => READS_THE_PAYLOAD.test(fs.readFileSync(file, "utf8")))
    .map((file) => path.relative(PLUGINS, file));
  assert.deepEqual(reading, []);
});
