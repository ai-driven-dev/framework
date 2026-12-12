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
].map(([name, file]) => ({ copy: path.join("hooks", "lib", name), file, require: new RegExp(`require\\(\\s*["']\\.\\/(?:lib\\/)?${name.replace(".", "\\.")}["']\\s*\\)`, "u") }));

/** The text of `file`, empty when it is missing. @param {string} file */
const textOf = (file) => readOrNull(file)?.toString() ?? "";

const filesUnder = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((entry) => (entry.isDirectory() ? filesUnder(path.join(dir, entry.name)) : [path.join(dir, entry.name)]))
    : [];

const SHARED = path.join("hooks", "lib", "contracts", "lib");

/** A custom check reaches the engine at ../lib in its skill; in the hook, the one engine sits three folders up. */
const toSharedEngine = (text) => text.replaceAll('require("../lib/', 'require("../../../lib/');

/** The custom checks a skill's rules name, with the sibling checks they require in turn. */
function customChecks(skill, contract) {
  const folder = path.join(skill, "scripts", "custom");
  const needed = new Set();
  const visit = (name) => {
    const file = path.join(folder, name);
    if (needed.has(file) || !fs.existsSync(file)) return;
    needed.add(file);
    for (const [, sibling] of textOf(file).matchAll(/require\("\.\/([\w.-]+\.cjs)"\)/gu)) visit(sibling);
  };
  for (const rule of Object.values(contract.rules ?? {})) if (rule.op === "custom" && typeof rule.check === "string") visit(`${rule.check}.cjs`);
  return [...needed].sort();
}

/** The files a skill's contract hands its plugin's hook, keyed by their path under the plugin: the contract, its custom checks, and each template or schema a rule names. The engine is shared, see SHARED. */
function contractCopies(skill, contract) {
  const copies = new Map();
  const target = (...parts) => path.join("hooks", "lib", "contracts", path.basename(skill), ...parts);
  const add = (file, transform) => copies.set(target(path.relative(skill, file)), { file, transform });
  add(path.join(skill, "scripts", "contract.json"));
  for (const file of customChecks(skill, contract)) add(file, toSharedEngine);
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
  const copied = new Set();
  for (const skill of contractSkills(root)) {
    const contract = readJson(path.join(skill, "scripts", "contract.json"));
    if (!Array.isArray(contract?.scope)) continue;
    const plugin = pluginOf(skill);
    // Flows ship byte-identical copies of a shared contract; the hook judges with one, so a file is judged once.
    const identity = `${plugin}\0${textOf(path.join(skill, "scripts", "contract.json"))}`;
    if (copied.has(identity)) continue;
    copied.add(identity);
    if (!wanted.has(plugin)) wanted.set(plugin, new Map([[path.join("hooks", "artifacts.cjs"), { file: HOOK_SOURCE }], [path.join("hooks", "artifacts.messages.json"), { file: path.join(__dirname, "artifacts.messages.json") }], ...ENGINE_FILES.map((name) => [path.join(SHARED, name), { file: path.join(__dirname, name) }])]));
    for (const [copy, source] of contractCopies(skill, contract)) wanted.get(plugin).set(copy, source);
  }
  const plugins = path.join(root, "plugins");
  const runHelper = flowRunCopy(root);
  for (const name of fs.existsSync(plugins) ? fs.readdirSync(plugins).sort() : []) {
    const plugin = path.join(plugins, name);
    const copies = wanted.get(plugin) ?? new Map();
    const scoped = copies.size > 0;
    // The plugin holding the flow generator gates the flows it writes into projects, so its copy keeps the project owner.
    const owner = path.join(root, RUNTIME_SKILL).startsWith(`${plugin}${path.sep}`) ? undefined : stampOwner(name);
    // A route gate reads the worktree's open run through the flow runtime's helper, when the command hides its task folder.
    const gated = scoped && canRefuse(plugin);
    if (gated && runHelper) copies.set(FLOW_RUN_COPY, { file: runHelper, transform: owner });
    else if (fs.existsSync(path.join(plugin, FLOW_RUN_COPY))) {
      found.push({ path: rel(path.join(plugin, FLOW_RUN_COPY)), kind: "orphan" });
      if (write) fs.rmSync(path.join(plugin, FLOW_RUN_COPY));
    }
    for (const lib of SHARED_LIBS) {
      if (scoped || requires(plugin, lib.require)) copies.set(lib.copy, { file: lib.file });
      else if (fs.existsSync(path.join(plugin, lib.copy))) {
        found.push({ path: rel(path.join(plugin, lib.copy)), kind: "orphan" });
        if (write) fs.rmSync(path.join(plugin, lib.copy));
      }
    }
    const pairs = [...copies].map(([copy, { file, transform }]) => ({ source: file, copy: path.join(plugin, copy), transform }));
    for (const stale of refresh(root, pairs, write)) found.push({ path: stale, kind: "stale" });
    const generated = path.join(plugin, "hooks", "lib", "contracts");
    for (const file of filesUnder(generated)) {
      if (copies.has(path.relative(plugin, file))) continue;
      found.push({ path: rel(file), kind: "orphan" });
      if (write) fs.rmSync(file);
    }
    if (write && fs.existsSync(generated)) pruneEmpty(generated);
    if (scoped) {
      const hooksJson = rel(path.join(plugin, "hooks", "hooks.json"));
      // The gate starts node on every shell call a host does not filter by command: it is wired where a contract can refuse a route, and nowhere else.
      const { gate, ...ungated } = GOAL_EVENTS;
      for (const goal of unwired(plugin, "artifacts.cjs", gated ? GOAL_EVENTS : ungated)) found.push({ path: hooksJson, kind: "unwired", goal });
      if (!gated && callsGoal(plugin, "artifacts.cjs", "gate")) found.push({ path: hooksJson, kind: "overwired", goal: "gate" });
    }
    if (!scoped && fs.existsSync(path.join(plugin, "hooks", "artifacts.cjs"))) {
      found.push({ path: rel(path.join(plugin, "hooks", "artifacts.cjs")), kind: "orphan" });
      if (write) fs.rmSync(path.join(plugin, "hooks", "artifacts.cjs"));
    }
  }
  return found;
}

const FLOW_RUN = "flow-run.cjs";
const FLOW_RUN_COPY = path.join("hooks", FLOW_RUN);

/** The flow runtime's run helper a gated plugin copies, or undefined when the generator ships none. @param {string} root */
function flowRunCopy(root) {
  const runHelper = path.join(root, RUNTIME_SKILL, "scripts", FLOW_RUN);
  return fs.existsSync(runHelper) ? runHelper : undefined;
}

// The event each artifacts.cjs goal answers; a Stop may instead run through another hook script that requires it.
const GOAL_EVENTS = { start: "SessionStart", mark: "PostToolUse", check: "Stop", gate: "PreToolUse" };

/** Whether a contract of the plugin declares it judges flow reports, so its gate could ever refuse a route. @param {string} plugin */
const canRefuse = (plugin) => skillsOf(plugin).some((skill) => readJson(path.join(skill, "scripts", "contract.json"))?.flowReports === true);

/** Whether the plugin's hooks.json calls a goal of `script`. @param {string} plugin @param {string} script @param {string} goal */
function callsGoal(plugin, script, goal) {
  // The path is quoted in the command, so in the JSON text its closing quote is `\"`.
  return textOf(path.join(plugin, "hooks", "hooks.json")).includes(`hooks/${script}\\" ${goal}`);
}

/**
 * The goals of `script` the plugin's hooks.json never calls, `events` keyed by goal; the Stop goal may run through another hook script that requires it.
 * @param {string} plugin @param {string} script @param {Record<string, string>} events
 */
function unwired(plugin, script, events) {
  const hooks = path.join(plugin, "hooks");
  const relayed = fs.existsSync(hooks) && fs.readdirSync(hooks).some((file) => file.endsWith(".cjs") && file !== script && textOf(path.join(hooks, file)).includes(`require("./${script}")`));
  return Object.keys(events).filter((goal) => !callsGoal(plugin, script, goal) && !(events[goal] === "Stop" && relayed));
}

// The findings a sync cannot repair: the hooks file is the author's to change.
const BY_HAND = new Set(["unwired", "overwired"]);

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
const describeHook = ({ path: file, kind, goal }) => {
  if (kind === "overwired") return `${file} calls artifacts.cjs ${goal} (${GOAL_EVENTS[goal]}) but no contract of the plugin declares flowReports: drop that entry, it starts node on every shell call and can never refuse`;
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
  // a hook copies a flow's contract checks, themselves runtime copies: refresh those first so one pass settles both
  const runtime = syncRuntime({ root, write: !check });
  const hooks = syncHooks({ root, write: !check });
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
