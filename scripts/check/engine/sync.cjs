#!/usr/bin/env node
"use strict";
// Usage: node scripts/check/engine/sync.cjs [--check] [--root <dir>]
// Copies the engine files of this folder into the scripts/lib folder of every skill holding scripts/contract.json.
// It also generates, for each plugin holding a contract with a `scope`, hooks/artifacts.cjs and its messages (from hook.cjs and artifacts.messages.json), hooks/lib/contracts/lib/ (the one engine every contract there runs on) and hooks/lib/contracts/<skill>/ (the contract, its custom checks and the files its rules name), and names the files there with no source.
// It writes hooks/lib/host.cjs (the CLI's Claude adapter, cli/assets/hooks-runtime/host-claude.cjs) and hooks/lib/hook-state.cjs (hook-state.cjs here) into each plugin whose hooks require them, and names one a plugin does not require.
// It names a plugin whose hooks.json does not call the generated artifacts.cjs; that one it cannot repair.
// With --check it writes nothing and names each copy that differs, is missing or has no source; exit 1 when any does.
const fs = require("node:fs");
const path = require("node:path");
const { readOrNull } = require("../read-or-null.cjs");
const { readJson } = require("./hook-state.cjs");
const { globRegex } = require("./engine.cjs");

const ENGINE_FILES = ["engine.cjs", "ops.cjs", "markdown.cjs", "message.cjs"];
const EXIT_USAGE = 2;
const ROOT = path.resolve(__dirname, "..", "..", "..");

/** The skill folders of one plugin, sorted. @param {string} plugin */
function skillsOf(plugin) {
  const skills = path.join(plugin, "skills");
  return fs.existsSync(skills) ? fs.readdirSync(skills).sort().map((skill) => path.join(skills, skill)) : [];
}

/** Every plugin skill folder, sorted. */
function skillFolders(root) {
  const plugins = path.join(root, "plugins");
  return fs.existsSync(plugins) ? fs.readdirSync(plugins).sort().flatMap((plugin) => skillsOf(path.join(plugins, plugin))) : [];
}

/** The plugin folder holding a skill folder. @param {string} skill */
const pluginOf = (skill) => path.resolve(skill, "..", "..");

/** Every plugin skill folder that holds a contract. */
function contractSkills(root = ROOT) {
  return skillFolders(root).filter((skill) => fs.existsSync(path.join(skill, "scripts", "contract.json")));
}

/** The copies of `pairs` ({ source, copy }) not byte-identical to their source, as root-relative paths; with `write`, rewrites them. */
function refresh(root, pairs, write) {
  const stale = [];
  for (const { source, copy, transform } of pairs) {
    const bytes = transform ? Buffer.from(transform(fs.readFileSync(source, "utf8"))) : fs.readFileSync(source);
    if (readOrNull(copy)?.equals(bytes)) continue;
    stale.push(path.relative(root, copy).split(path.sep).join("/"));
    if (write) {
      fs.mkdirSync(path.dirname(copy), { recursive: true });
      fs.writeFileSync(copy, bytes);
    }
  }
  return stale;
}

/** Copies not byte-identical to their source; with `write`, rewrites them. */
function sync({ root = ROOT, write = false } = {}) {
  const pairs = contractSkills(root).flatMap((skill) => ENGINE_FILES.map((name) => ({ source: path.join(__dirname, name), copy: path.join(skill, "scripts", "lib", name) })));
  return refresh(root, pairs, write);
}

// The flow runtime records a run and refuses an undrawn route; a skill never reaches outside itself, so each flow holding it gets a copy.
const RUNTIME_SKILL = path.join("plugins", "aidd-context", "skills", "14-flow-generate");
const { RUNTIME_FILES, runtimeSource } = require(path.join(ROOT, RUNTIME_SKILL, "scripts", "scaffold-flow.cjs"));

/** Flow runtime copies not byte-identical to their source, in every skill that already holds flow-state.cjs; with `write`, rewrites them. */
function syncRuntime({ root = ROOT, write = false } = {}) {
  const runtime = path.join(root, RUNTIME_SKILL);
  if (!fs.existsSync(path.join(runtime, "scripts", RUNTIME_FILES[0]))) return [];
  // The run helper reads and writes its files through the hooks' state library, which the generator carries for every flow it writes.
  const shared = refresh(root, [{ source: path.join(__dirname, "hook-state.cjs"), copy: path.join(runtime, "scripts", "lib", "hook-state.cjs") }], write);
  const flows = skillFolders(root).filter((skill) => skill !== runtime && fs.existsSync(path.join(skill, "scripts", RUNTIME_FILES[0])));
  // A flow a plugin ships is held by that plugin's hook, so its run helper names the plugin as its owner.
  /** @param {string} flow @param {string} name */
  const transformOf = (flow, name) => (name === FLOW_RUN ? stampOwner(path.basename(pluginOf(flow))) : undefined);
  const pairs = flows.flatMap((flow) => RUNTIME_FILES.map((name) => ({ source: path.join(runtime, "scripts", runtimeSource(name)), copy: path.join(flow, "scripts", name), transform: transformOf(flow, name) })));
  return [...shared, ...refresh(root, pairs, write)];
}

// The owner line of the run helper the flow runtime and the hold hook share: a project flow's, until sync stamps a plugin's name.
const OWNER_LINE = 'const OWNER = "project";';

/** A copy whose owner line names `plugin`; a source that lost the line throws rather than ship unowned. @param {string} plugin @returns {(text: string) => string} */
const stampOwner = (plugin) => (text) => {
  if (!text.includes(OWNER_LINE)) throw new Error(`the source has no line ${OWNER_LINE} to stamp ${plugin} into`);
  return text.replace(OWNER_LINE, `const OWNER = ${JSON.stringify(plugin)};`);
};

/** The line that names a stale flow runtime copy. */
const describeRuntime = (copy) => `${copy} differs from the flow runtime, run node scripts/check/engine/sync.cjs`;

/** Whether a changed path can make a flow runtime copy stale. */
const touchesRuntime = (file) => RUNTIME_FILES.some((name) => [name, runtimeSource(name)].some((known) => file === known || file.endsWith(`/${known.split(path.sep).join("/")}`)));

const HOOK_SOURCE = path.join(__dirname, "hook.cjs");
// The CLI builds every tool's adapter from this one; each plugin whose hooks require lib/host.cjs ships the Claude one.
// One copy per plugin of each library its hooks share, its source here or in the CLI: what the generated artifacts.cjs requires, or any hook of the plugin does.
const SHARED_LIBS = [
  ["host.cjs", path.join(ROOT, "cli", "assets", "hooks-runtime", "host-claude.cjs")],
  ["hook-state.cjs", path.join(__dirname, "hook-state.cjs")],
].map(([name, file]) => ({ name, copy: path.join("hooks", "lib", name), file, require: new RegExp(`require\\(\\s*["']\\.\\/(?:lib\\/)?${name.replace(".", "\\.")}["']\\s*\\)`, "u") }));
const HOST_REQUIRE = SHARED_LIBS.find((lib) => lib.name === "host.cjs").require;

const filesUnder = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((entry) => (entry.isDirectory() ? filesUnder(path.join(dir, entry.name)) : [path.join(dir, entry.name)]))
    : [];

const SHARED = path.join("hooks", "lib", "contracts", "lib");

/** A custom check reaches the engine at ../lib in its skill; in the hook, the one engine sits three folders up. */
const toSharedEngine = (text) => text.replaceAll('require("../lib/', 'require("../../../lib/');

/** The files a skill's contract hands its plugin's hook, keyed by their path under the plugin: the contract, its custom checks, and each template or schema a rule names. The engine is shared, see SHARED. */
function contractCopies(skill, contract) {
  const copies = new Map();
  const target = (...parts) => path.join("hooks", "lib", "contracts", path.basename(skill), ...parts);
  const add = (file, transform) => copies.set(target(path.relative(skill, file)), { file, transform });
  add(path.join(skill, "scripts", "contract.json"));
  for (const file of filesUnder(path.join(skill, "scripts", "custom"))) add(file, toSharedEngine);
  for (const rule of Object.values(contract.rules ?? {})) {
    for (const name of [rule.template, rule.schema]) {
      if (typeof name !== "string") continue;
      const file = path.resolve(skill, "scripts", name);
      if (!path.relative(skill, file).startsWith("..") && fs.existsSync(file)) add(file);
    }
  }
  return copies;
}

/** The hook files of every plugin with a scoped contract that differ from their source, are missing, or have none: `{ path, kind }`, kind `stale` or `orphan`. With `write`, regenerates them and deletes the orphans. */
function syncHooks({ root = ROOT, write = false } = {}) {
  const found = [];
  const rel = (file) => path.relative(root, file).split(path.sep).join("/");
  const wanted = new Map();
  for (const skill of contractSkills(root)) {
    const contract = readJson(path.join(skill, "scripts", "contract.json"));
    if (!Array.isArray(contract?.scope)) continue;
    const plugin = pluginOf(skill);
    if (!wanted.has(plugin)) wanted.set(plugin, new Map([[path.join("hooks", "artifacts.cjs"), { file: HOOK_SOURCE }], [path.join("hooks", "artifacts.messages.json"), { file: path.join(__dirname, "artifacts.messages.json") }], ...ENGINE_FILES.map((name) => [path.join(SHARED, name), { file: path.join(__dirname, name) }])]));
    for (const [copy, source] of contractCopies(skill, contract)) wanted.get(plugin).set(copy, source);
  }
  const plugins = path.join(root, "plugins");
  const flowHold = flowHoldCopies(root);
  for (const name of fs.existsSync(plugins) ? fs.readdirSync(plugins).sort() : []) {
    const plugin = path.join(plugins, name);
    const copies = wanted.get(plugin) ?? new Map();
    const scoped = copies.size > 0;
    const holdsFlows = ownsFlows(plugin);
    // The plugin holding the flow generator holds the flows it writes into projects, so its copy keeps the project owner.
    const owner = path.join(root, RUNTIME_SKILL).startsWith(`${plugin}${path.sep}`) ? undefined : stampOwner(name);
    if (holdsFlows) for (const [copy, source] of flowHold) copies.set(copy, copy === FLOW_RUN_COPY ? { ...source, transform: owner } : source);
    // A route gate reads the worktree's open run through the same helper, when the command hides its task folder.
    const gated = scoped && canRefuse(plugin);
    if (gated && flowHold.has(FLOW_RUN_COPY)) copies.set(FLOW_RUN_COPY, { ...flowHold.get(FLOW_RUN_COPY), transform: owner });
    for (const copy of flowHold.keys()) {
      if (copies.has(copy) || !fs.existsSync(path.join(plugin, copy))) continue;
      found.push({ path: rel(path.join(plugin, copy)), kind: "orphan" });
      if (write) fs.rmSync(path.join(plugin, copy));
    }
    for (const lib of SHARED_LIBS) {
      if (scoped || holdsFlows || requires(plugin, lib.require)) copies.set(lib.copy, { file: lib.file });
      else if (fs.existsSync(path.join(plugin, lib.copy))) {
        found.push({ path: rel(path.join(plugin, lib.copy)), kind: "orphan" });
        if (write) fs.rmSync(path.join(plugin, lib.copy));
      }
    }
    for (const [copy, { file: source, transform }] of copies) {
      const file = path.join(plugin, copy);
      const content = transform ? Buffer.from(transform(fs.readFileSync(source, "utf8"))) : fs.readFileSync(source);
      if (readOrNull(file)?.equals(content)) continue;
      found.push({ path: rel(file), kind: "stale" });
      if (write) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content);
      }
    }
    const generated = path.join(plugin, "hooks", "lib", "contracts");
    for (const file of filesUnder(generated)) {
      if (copies.has(path.relative(plugin, file))) continue;
      found.push({ path: rel(file), kind: "orphan" });
      if (write) fs.rmSync(file);
    }
    if (write && fs.existsSync(generated)) pruneEmpty(generated);
    if (scoped) {
      const hooksJson = rel(path.join(plugin, "hooks", "hooks.json"));
      // The gate starts node on every shell call: it is wired where a contract can refuse a route, and nowhere else.
      const { gate, ...ungated } = GOAL_EVENTS;
      for (const goal of unwired(plugin, "artifacts.cjs", gated ? GOAL_EVENTS : ungated)) found.push({ path: hooksJson, kind: "unwired", goal });
      if (!gated && callsGoal(plugin, "artifacts.cjs", "gate")) found.push({ path: hooksJson, kind: "overwired", goal: "gate" });
    }
    if (holdsFlows) for (const goal of unwired(plugin, FLOW_HOLD, HOLD_EVENTS)) found.push({ path: rel(path.join(plugin, "hooks", "hooks.json")), kind: "unwired", goal, script: FLOW_HOLD });
    const answering = stopAnswers(plugin);
    if (answering.length > 1) found.push({ path: rel(path.join(plugin, "hooks", "hooks.json")), kind: "split-stop", scripts: answering });
    if (!scoped && fs.existsSync(path.join(plugin, "hooks", "artifacts.cjs"))) {
      found.push({ path: rel(path.join(plugin, "hooks", "artifacts.cjs")), kind: "orphan" });
      if (write) fs.rmSync(path.join(plugin, "hooks", "artifacts.cjs"));
    }
  }
  return found;
}

// A plugin owns flows when one of its skills holds the flow runtime: the flows it ships, or, for the generator, the flows it writes into projects.
// The hold's source sits beside hook.cjs, the other generated hook; the run helper it shares stays in the flow generator,
// since scaffold-flow ships it into each project flow and a skill never reaches outside itself.
const FLOW_HOLD = "flow-hold.cjs";
const FLOW_HOLD_SOURCE = path.join(__dirname, FLOW_HOLD);
const FLOW_HOLD_COPY = path.join("hooks", FLOW_HOLD);
const FLOW_RUN = "flow-run.cjs";
const FLOW_RUN_COPY = path.join("hooks", FLOW_RUN);

/** Whether a skill of the plugin holds the flow runtime. @param {string} plugin */
const ownsFlows = (plugin) => skillsOf(plugin).some((skill) => fs.existsSync(path.join(skill, "scripts", RUNTIME_FILES[0])));

/** The files every plugin owning flows gets: the hold hook and the run helper it shares with the flow runtime. @param {string} root */
function flowHoldCopies(root) {
  const copies = new Map([[FLOW_HOLD_COPY, { file: FLOW_HOLD_SOURCE }]]);
  const runHelper = path.join(root, RUNTIME_SKILL, "scripts", FLOW_RUN);
  if (fs.existsSync(runHelper)) copies.set(FLOW_RUN_COPY, { file: runHelper });
  return copies;
}

// The event each flow-hold.cjs goal answers; its Stop may instead run through another hook script that requires it.
const HOLD_EVENTS = { stop: "Stop" };

// The event each artifacts.cjs goal answers; a Stop may instead run through another hook script that requires it.
const GOAL_EVENTS = { start: "SessionStart", mark: "PostToolUse", check: "Stop", gate: "PreToolUse" };

// A flow's task folder, as a sample: a route's gate judges the reports written there.
const { TASK_FOLDER } = require(path.join(ROOT, RUNTIME_SKILL, "scripts", "custom", "report-scope.cjs"));

/** Whether a contract of the plugin can cover a file of a flow task folder, so its gate could ever refuse a route. @param {string} plugin */
function canRefuse(plugin) {
  const tails = (scope) => [TASK_FOLDER, `${TASK_FOLDER}/${scope.split("/").pop().replaceAll("*", "x")}`];
  return skillsOf(plugin).some((skill) => {
    const scope = readJson(path.join(skill, "scripts", "contract.json"))?.scope;
    return Array.isArray(scope) && scope.some((glob) => tails(glob).some((sample) => globRegex(glob).test(sample)));
  });
}

/** Whether the plugin's hooks.json calls a goal of `script`. @param {string} plugin @param {string} script @param {string} goal */
function callsGoal(plugin, script, goal) {
  const file = path.join(plugin, "hooks", "hooks.json");
  // The path is quoted in the command, so in the JSON text its closing quote is `\"`.
  return fs.existsSync(file) && fs.readFileSync(file, "utf8").includes(`hooks/${script}\\" ${goal}`);
}

/**
 * The goals of `script` the plugin's hooks.json never calls, `events` keyed by goal; the Stop goal may run through another hook script that requires it.
 * @param {string} plugin @param {string} script @param {Record<string, string>} events
 */
function unwired(plugin, script, events) {
  const hooks = path.join(plugin, "hooks");
  /** @param {string} file */
  const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
  const relayed = fs.existsSync(hooks) && fs.readdirSync(hooks).some((file) => file.endsWith(".cjs") && file !== script && read(path.join(hooks, file)).includes(`require("./${script}")`));
  return Object.keys(events).filter((goal) => !callsGoal(plugin, script, goal) && !(events[goal] === "Stop" && relayed));
}

// A script a hooks.json command runs, as the command names it.
const HOOK_SCRIPT = /\/hooks\/([^"\s]+)/u;

/**
 * The scripts the plugin's hooks.json runs at Stop that can answer, through the host adapter. Each one answers on its
 * own, so two of them block the turn twice: the plugin gives one Stop answer.
 * @param {string} plugin
 */
function stopAnswers(plugin) {
  const entries = readJson(path.join(plugin, "hooks", "hooks.json"))?.hooks?.Stop;
  const scripts = (Array.isArray(entries) ? entries : []).flatMap((entry) => entry?.hooks ?? []).map((hook) => HOOK_SCRIPT.exec(hook?.command ?? "")?.[1]);
  return scripts.filter((script) => script !== undefined && HOST_REQUIRE.test(readOrNull(path.join(plugin, "hooks", script))?.toString() ?? ""));
}

// The findings a sync cannot repair: the hooks file is the author's to change.
const BY_HAND = new Set(["unwired", "overwired", "split-stop"]);

/** Whether a script of the plugin's hooks, other than the generated contracts, requires a shared library. */
function requires(plugin, pattern) {
  const generated = path.join(plugin, "hooks", "lib", "contracts");
  return filesUnder(path.join(plugin, "hooks")).some((file) => /\.c?js$/u.test(file) && !file.startsWith(generated + path.sep) && pattern.test(fs.readFileSync(file, "utf8")));
}

/** Removes empty folders below `dir`, and `dir` itself when it ends empty. */
function pruneEmpty(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) if (entry.isDirectory()) pruneEmpty(path.join(dir, entry.name));
  if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}

/** The line that names a stale hook file. */
const describeHook = ({ path: file, kind, goal, script, scripts }) => {
  if (kind === "split-stop") return `${file} wires ${scripts.length} Stop commands that answer (${scripts.join(", ")}): each blocks the turn on its own, so give the plugin one Stop entry whose script merges their answers, as ${FLOW_HOLD} stop does`;
  if (kind === "unwired" && script) return `${file} does not call ${script} ${goal}: add a ${HOLD_EVENTS[goal]} entry running node "\${CLAUDE_PLUGIN_ROOT}/hooks/${script}" ${goal}`;
  if (kind === "overwired") return `${file} calls artifacts.cjs ${goal} (${GOAL_EVENTS[goal]}) but no contract of the plugin covers a flow task folder: drop that entry, it starts node on every shell call and can never refuse`;
  if (kind === "unwired") return `${file} does not call artifacts.cjs ${goal} (${GOAL_EVENTS[goal]}), copy its entry from plugins/aidd-pm/hooks/hooks.json`;
  return kind === "orphan" ? `${file} has no source in a skill contract, run node scripts/check/engine/sync.cjs` : `${file} differs from its source, run node scripts/check/engine/sync.cjs`;
};

if (require.main === module) {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const at = args.indexOf("--root");
  if (at >= 0 && !args[at + 1]) {
    process.stderr.write("usage: sync.cjs [--check] [--root <dir>]\n");
    process.exit(EXIT_USAGE);
  }
  const root = at >= 0 ? path.resolve(args[at + 1]) : ROOT;
  const stale = sync({ root, write: !check });
  const hooks = syncHooks({ root, write: !check });
  const runtime = syncRuntime({ root, write: !check });
  if (check) {
    for (const copy of stale) process.stdout.write(`${copy} differs from scripts/check/engine, run node scripts/check/engine/sync.cjs\n`);
    for (const copy of runtime) process.stdout.write(`${describeRuntime(copy)}\n`);
    for (const copy of hooks) process.stdout.write(`${describeHook(copy)}\n`);
    process.exitCode = stale.length || hooks.length || runtime.length ? 1 : 0;
  } else {
    for (const copy of [...stale, ...runtime]) process.stdout.write(`synced ${copy}\n`);
    for (const copy of hooks) process.stdout.write(BY_HAND.has(copy.kind) ? `${describeHook(copy)}\n` : `${copy.kind === "orphan" ? "removed" : "synced"} ${copy.path}\n`);
    process.exitCode = hooks.some((copy) => BY_HAND.has(copy.kind)) ? 1 : 0;
  }
}

module.exports = { sync, syncHooks, syncRuntime, describeRuntime, touchesRuntime, describeHook, contractSkills, ENGINE_FILES };
