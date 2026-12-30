const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const PLUGINS = path.resolve(__dirname, "../../plugins");
// The adapter alone answers the host; the contract engine copies are the skills' validators, run as CLIs.
const ADAPTER = /^lib\/host\.cjs$/u;
const ENGINE = /^lib\/contracts\//u;
const ANSWERS_THE_HOST = /process\.stdout\.write|process\.exitCode|process\.exit\s*\(|console\.(?:log|info)\s*\(/u;
// The adapter's own answers, which only its `run` gives a verdict through.
const CALLS_AN_ANSWER = /\b(?:readEvent|answer|continueTurn|refuse)\s*\(/u;

// A script a hooks.json command runs, as the command names it.
const HOOK_COMMAND_SCRIPT = /\/hooks\/([^"\\\s]+)/gu;

/** The scripts the plugin's hooks.json runs, relative to its hooks folder. */
function wiredScripts(plugin) {
  const file = path.join(PLUGINS, plugin, "hooks", "hooks.json");
  return fs.existsSync(file) ? new Set([...fs.readFileSync(file, "utf8").matchAll(HOOK_COMMAND_SCRIPT)].map((match) => match[1])) : new Set();
}

/** Whether `rel`, at the hooks folder's top, is an engine's command line no hooks.json runs: a skill
 * runs the same file as a CLI, which answers a person, never a host. */
function isSkillCli(plugin, rel) {
  if (rel.includes("/") || wiredScripts(plugin).has(rel)) return false;
  const skills = path.join(PLUGINS, plugin, "skills");
  if (!fs.existsSync(skills)) return false;
  return fs.readdirSync(skills, { recursive: true }).some((copy) => path.basename(copy) === rel && copy.split(path.sep).includes("scripts"));
}

/** Every hook script a framework plugin ships, but its adapter, the contract engine copies and a
 * skill's CLI. */
function hookScripts() {
  return fs
    .readdirSync(PLUGINS)
    .filter((plugin) => fs.existsSync(path.join(PLUGINS, plugin, "hooks")))
    .flatMap((plugin) => {
      const hooks = path.join(PLUGINS, plugin, "hooks");
      return fs
        .readdirSync(hooks, { recursive: true })
        .map((rel) => rel.split(path.sep).join("/"))
        .filter((rel) => rel.endsWith(".cjs") && !ADAPTER.test(rel) && !ENGINE.test(rel) && !isSkillCli(plugin, rel))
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
  const reading = hookScripts()
    .filter((file) => READS_THE_PAYLOAD.test(fs.readFileSync(file, "utf8")))
    .map((file) => path.relative(PLUGINS, file));
  assert.deepEqual(reading, []);
});

// A verdict names its messages by case: the adapter words them from the hook's own messages file,
// so no text reaches a host but a line of that file. A case is written as a literal where a hook
// builds its verdict (`case: "…"`, or `say("…")`); a computed one is a literal of the same file.
const CASE_SITE = /\bcase:\s*"([^"]+)"|\bsay\(\s*"([^"]+)"/gu;

/** Every hook script that answers with messages, with the cases its file names. */
function messageFiles() {
  return hookScripts()
    .map((script) => ({ script, file: script.replace(/\.cjs$/u, ".messages.json") }))
    .filter(({ file }) => fs.existsSync(file))
    .map(({ script, file }) => ({ script: path.relative(PLUGINS, script), file, source: fs.readFileSync(script, "utf8"), cases: Object.keys(JSON.parse(fs.readFileSync(file, "utf8"))) }));
}

// A case that is a value alone lets a hook pass any text through: its words are then in no messages file.
const BARE_PLACEHOLDER = /^\{\w+\}$/u;

test("no message is a value alone: each case words its own text", () => {
  const bare = messageFiles().flatMap(({ script, file }) => Object.entries(JSON.parse(fs.readFileSync(file, "utf8"))).filter(([, text]) => BARE_PLACEHOLDER.test(text)).map(([name]) => `${script} ${name}`));
  assert.deepEqual(bare, []);
});

test("every messages file sits beside the hook that words its cases", () => {
  const orphans = fs
    .readdirSync(PLUGINS)
    .flatMap((plugin) => {
      const hooks = path.join(PLUGINS, plugin, "hooks");
      if (!fs.existsSync(hooks)) return [];
      return fs.readdirSync(hooks, { recursive: true }).filter((rel) => rel.endsWith(".messages.json")).map((rel) => path.join(hooks, rel));
    })
    .filter((file) => !fs.existsSync(file.replace(/\.messages\.json$/u, ".cjs")))
    .map((file) => path.relative(PLUGINS, file));
  assert.deepEqual(orphans, []);
});

test("a hook names no case its messages file lacks", () => {
  const missing = messageFiles().flatMap(({ script, source, cases }) =>
    [...source.matchAll(CASE_SITE)].map((match) => match[1] ?? match[2]).filter((name) => !cases.includes(name)).map((name) => `${script}: ${name}`)
  );
  assert.deepEqual(missing, []);
});

test("a messages file holds no case its hook never names", () => {
  const dead = messageFiles().flatMap(({ script, source, cases }) => cases.filter((name) => !source.includes(`"${name}"`)).map((name) => `${script}: ${name}`));
  assert.deepEqual(dead, []);
});
