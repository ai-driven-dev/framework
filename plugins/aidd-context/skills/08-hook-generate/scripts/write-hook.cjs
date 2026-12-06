#!/usr/bin/env node
"use strict";
// Usage: node write-hook.cjs --describe [--hosts a,b]
//        node write-hook.cjs --project <abs dir> (--input <hook.json> | --remove <name>) [--plan] [--force]
// Writes one hook as each named host's native entry, in the format that host documents: a config
// entry and its own script for a host that runs commands, a plugin file for a host that runs plugins.
// hook-hosts.cjs holds what each host documents; --describe prints it, and validation reads the same table.
// WRITERS below adds only what writing needs: the config format and how a command finds the script.
// Exit 0 ok, 1 refusal, 2 usage error, 3 filesystem error. Prints one JSON object on stdout.
// Limits: owns a config entry only when its command names the script under that host's hooks/ folder;
// writes no Windows-only command; reads a config as UTF-8 JSON and refuses JSONC comments.
const fs = require("node:fs");
const path = require("node:path");
const { UsageError, refuse, parseOptions, runWriter } = require("./lib/cli.cjs");
const { orWhenMissing, realProject, assertNoSymlink, readOrNull, readJsonInput } = require("./lib/project-files.cjs");
const { operationOf, applyChanges } = require("./lib/file-changes.cjs");
const { isObject, isKebabCase, isFilled, isFilledLine } = require("./lib/request-fields.cjs");
const { NATIVE_KEY, isWritable } = require("./lib/native-options.cjs");
const { HOSTS, TOOLS, NAMES } = require("./hook-hosts.cjs");
const { GROUPED, FLAT, KEYED, COPILOT, KIRO } = require("./config-formats.cjs");

const OPTIONS = { flags: ["--plan", "--force", "--describe"], values: ["--project", "--input", "--remove", "--hosts"] };
// One command word, so the config never runs anything the script does not.
const RUNNER = /^[a-z][a-z0-9._-]*$/;
const EXTENSION = /^[a-z0-9]+$/;
const CONFIG_EXTENSION = "json";
const DEFAULT_TIMEOUT_SECONDS = 30;
const SCRIPTS_FOLDER = "hooks";
const NOTHING_OWNED = JSON.stringify([]);
const COMMAND_FIELDS = ["event", "matcher", "runner", "extension", "script", "timeout"];
// Every field a host's entry holds that the writer sets itself.
const MANAGED_FIELDS = new Set([
  ...COMMAND_FIELDS, "name", "trigger", "action", "type", "command", "args", "shell",
  "bash", "cwd", "timeoutSec", "hooks", "version", "plugin",
]);

// What writing needs beyond the facts. `locate` turns the script's path from the project root into
// what the host's command line resolves.
const WRITERS = {
  claude: { format: GROUPED, locate: (script) => `"$CLAUDE_PROJECT_DIR"/${script}` },
  codex: { format: GROUPED, locate: (script) => `"$(git rev-parse --show-toplevel)/${script}"` },
  cursor: { format: FLAT, locate: (script) => `"$CURSOR_PROJECT_DIR"/${script}` },
  copilot: { format: COPILOT, locate: (script) => script },
  antigravity: { format: KEYED, locate: (script) => path.posix.relative(".agents", script) },
  kiro: { format: KIRO, locate: (script) => script },
};

const configPath = (tool, name) => (HOSTS[tool].config ?? HOSTS[tool].plugin).path.replace(NAMES, name);
const folderOf = (tool) => configPath(tool, "").split("/")[0];
const scriptPath = (tool, name, extension) => `${folderOf(tool)}/${SCRIPTS_FOLDER}/${name}.${extension}`;
const momentOf = (tool, event) => Object.values(HOSTS[tool].moments).find((item) => item?.event === event);

function readOptions(argv) {
  const options = parseOptions(argv, OPTIONS);
  if (options["--describe"]) {
    if (Object.keys(options).some((name) => !["--describe", "--hosts"].includes(name))) throw new UsageError("--describe takes only --hosts.");
    return options;
  }
  if ("--hosts" in options) throw new UsageError("--hosts goes with --describe.");
  const sources = ["--input", "--remove"].filter((name) => options[name]);
  if (!options["--project"] || sources.length !== 1) throw new UsageError("--project and one of --input or --remove are required.");
  return options;
}

function describe(list) {
  const ids = list ? list.split(",") : TOOLS;
  const unknown = ids.find((id) => !HOSTS[id]);
  if (unknown) refuse(`Unknown host ${unknown}; expected ${TOOLS.join(",")}.`);
  return { hosts: Object.fromEntries(TOOLS.filter((id) => ids.includes(id)).map((id) => [id, HOSTS[id]])) };
}

function assertName(name) {
  if (!isKebabCase(name)) refuse("Name must be kebab-case.");
}

function isPattern(value) {
  try {
    new RegExp(value);
    return true;
  } catch {
    return false;
  }
}

function validateMatcher(tool, target) {
  if (target.matcher === undefined) return;
  if (!momentOf(tool, target.event).matcher) refuse(`${tool}: ${target.event} takes no matcher.`);
  if (!isFilledLine(target.matcher)) refuse(`${tool}: matcher must be a non-empty single line.`);
  if (!isPattern(target.matcher)) refuse(`${tool}: matcher must be a valid pattern.`);
}

function validateCommandHost(tool, target) {
  if (Object.keys(target).some((field) => !COMMAND_FIELDS.includes(field))) refuse(`${tool}: runs commands; give ${COMMAND_FIELDS.join(", ")}, no plugin.`);
  const events = Object.values(HOSTS[tool].moments).filter(Boolean).map((item) => item.event);
  if (!events.includes(target.event)) refuse(`${tool}: unknown event; expected one of ${events.join(", ")}.`);
  validateMatcher(tool, target);
  if (typeof target.runner !== "string" || !RUNNER.test(target.runner)) refuse(`${tool}: runner must be one command word, such as node or python3.`);
  if (typeof target.extension !== "string" || !EXTENSION.test(target.extension) || target.extension === CONFIG_EXTENSION) refuse(`${tool}: extension must be one lowercase word other than json.`);
  if (!isFilled(target.script)) refuse(`${tool}: script must be non-empty.`);
  const timeout = target.timeout ?? DEFAULT_TIMEOUT_SECONDS;
  if (!Number.isInteger(timeout) || timeout < 1) refuse(`${tool}: timeout must be a whole number of seconds, at least 1.`);
}

function validatePluginHost(tool, target) {
  if (Object.keys(target).some((field) => field !== "plugin")) refuse(`${tool}: runs a plugin; give plugin alone, no ${COMMAND_FIELDS.join(", ")}.`);
  if (!isFilled(target.plugin)) refuse(`${tool}: plugin must be the non-empty plugin text.`);
}

function validateNativeOptions(hook) {
  if (hook.nativeOptions === undefined) return;
  if (!isObject(hook.nativeOptions)) refuse("nativeOptions must be an object keyed by selected host.");
  for (const [tool, options] of Object.entries(hook.nativeOptions)) {
    if (!Object.hasOwn(hook.hosts, tool)) refuse(`${tool}: native options require a selected host.`);
    if (!isObject(options)) refuse(`${tool}: native options must be an object.`);
    const entries = Object.entries(options);
    if (entries.length && HOSTS[tool].plugin) refuse(`${tool}: write native options in the plugin module.`);
    for (const [field, value] of entries) {
      if (MANAGED_FIELDS.has(field)) refuse(`${tool}: native hook option ${field} is managed by the writer.`);
      if (!NATIVE_KEY.test(field) || !isWritable(value, { allowsNull: true })) refuse(`${tool}: invalid native hook option ${JSON.stringify(field)}.`);
    }
  }
}

function validate(hook) {
  if (!isObject(hook)) refuse("Input must be a JSON object.");
  assertName(hook.name);
  if (!isObject(hook.hosts) || !Object.keys(hook.hosts).length) refuse("Hosts must name at least one host.");
  for (const [tool, target] of Object.entries(hook.hosts)) {
    if (!Object.hasOwn(HOSTS, tool)) refuse(`Unknown host ${tool}; expected ${TOOLS.join(",")}.`);
    if (!isObject(target)) refuse(`${tool}: the target must be an object.`);
    if (HOSTS[tool].plugin) validatePluginHost(tool, target);
    else validateCommandHost(tool, target);
  }
  validateNativeOptions(hook);
}

function readConfig(project, tool, relative) {
  assertNoSymlink(project, relative);
  const text = readOrNull(path.join(project, relative));
  if (text === null) return { exists: false, doc: {} };
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    refuse(`${relative} is not valid JSON; fix it by hand first.`);
  }
  if (!WRITERS[tool].format.isValid(doc)) refuse(`${relative} does not have the shape ${tool} documents.`);
  return { exists: true, doc };
}

// The writer owns an entry whose command runs its script from this host's folder.
function ownership(tool, name) {
  const marker = `${folderOf(tool)}/${SCRIPTS_FOLDER}/${name}.`;
  return { name, owns: (handler) => typeof handler?.command === "string" && handler.command.includes(marker) };
}

const serialize = (doc) => `${JSON.stringify(doc, null, 2)}\n`;

function planEntry(project, tool, hook) {
  const { format } = WRITERS[tool];
  const relative = configPath(tool, hook.name);
  const { exists, doc } = readConfig(project, tool, relative);
  const ours = ownership(tool, hook.name);
  // A snapshot, not the entries: stripping and adding change the document they live in.
  const before = JSON.stringify(format.owned(doc, ours));
  format.strip(doc, ours);
  format.add(doc, hook);
  let operation = "update";
  if (!exists || before === NOTHING_OWNED) operation = "create";
  else if (before === JSON.stringify(format.owned(doc, ours))) operation = "unchanged";
  return { tool, path: relative, operation, content: serialize(doc), nativeOptions: hook.nativeOptions };
}

function planCopy(project, tool, relative, content) {
  assertNoSymlink(project, relative);
  const operation = operationOf(readOrNull(path.join(project, relative)), content);
  return { tool, path: relative, operation, content };
}

function planWrite(project, hook) {
  return TOOLS.filter((tool) => tool in hook.hosts).flatMap((tool) => {
    const target = hook.hosts[tool];
    if (HOSTS[tool].plugin) return [planCopy(project, tool, configPath(tool, hook.name), target.plugin)];
    const script = scriptPath(tool, hook.name, target.extension);
    const entry = planEntry(project, tool, {
      name: hook.name,
      event: target.event,
      matcher: target.matcher,
      takesMatcher: momentOf(tool, target.event).matcher,
      timeout: target.timeout ?? DEFAULT_TIMEOUT_SECONDS,
      command: `${target.runner} ${WRITERS[tool].locate(script)}`,
      nativeOptions: hook.nativeOptions?.[tool],
    });
    return [entry, planCopy(project, tool, script, target.script)];
  });
}

function planPluginRemoval(project, tool, name) {
  const relative = configPath(tool, name);
  assertNoSymlink(project, relative);
  if (readOrNull(path.join(project, relative)) === null) return [];
  return [{ tool, path: relative, operation: "delete", content: null }];
}

function planEntryRemoval(project, tool, name) {
  if (HOSTS[tool].plugin) return planPluginRemoval(project, tool, name);
  const { format } = WRITERS[tool];
  const relative = configPath(tool, name);
  const { doc } = readConfig(project, tool, relative);
  const ours = ownership(tool, name);
  if (!format.owned(doc, ours).length) return [];
  format.strip(doc, ours);
  if (format.isEmpty(doc)) return [{ tool, path: relative, operation: "delete", content: null }];
  return [{ tool, path: relative, operation: "update", content: serialize(doc) }];
}

// Every copy of the script, whatever its extension, except the host's own config file.
function copiesOf(project, tool, name) {
  if (HOSTS[tool].plugin) return [];
  const folder = `${folderOf(tool)}/${SCRIPTS_FOLDER}`;
  assertNoSymlink(project, folder);
  const entries = orWhenMissing(() => fs.readdirSync(path.join(project, folder)), []);
  const prefix = `${name}.`;
  return entries
    .filter((entry) => entry.startsWith(prefix))
    .filter((entry) => {
      const extension = entry.slice(prefix.length);
      return EXTENSION.test(extension) && extension !== CONFIG_EXTENSION;
    })
    .map((entry) => ({ tool, path: `${folder}/${entry}`, operation: "delete", content: null }));
}

function planRemoval(project, name) {
  assertName(name);
  return TOOLS.flatMap((tool) => [...planEntryRemoval(project, tool, name), ...copiesOf(project, tool, name)]);
}

function main(argv) {
  const options = readOptions(argv);
  if (options["--describe"]) return describe(options["--hosts"]);
  const project = realProject(options["--project"]);
  const removing = Boolean(options["--remove"]);
  let plan;
  if (removing) plan = planRemoval(project, options["--remove"]);
  else {
    const hook = readJsonInput(options["--input"]);
    validate(hook);
    plan = planWrite(project, hook);
  }
  // Removing was approved as such; only a write can overwrite without asking.
  if (!options["--plan"]) {
    applyChanges(project, plan, removing || options["--force"]);
    // The input is a temporary file; once written, nothing reads it again.
    if (!removing) fs.unlinkSync(options["--input"]);
  }
  return { changes: plan.map(({ tool, path, operation, nativeOptions }) => ({ tool, path, operation, nativeOptions })) };
}

runWriter(main);
