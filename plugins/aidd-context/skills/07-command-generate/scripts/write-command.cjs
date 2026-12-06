#!/usr/bin/env node
"use strict";
// Usage: node write-command.cjs --project <abs dir> --tools <ids> --input <command.json> [--plan] [--force]
// Tool ids: claude,cursor,copilot,opencode,kilo.
// Renders one canonical command as each host's native file.
// Exit 0 ok, 1 refusal, 2 usage error, 3 filesystem error. Prints one JSON object on stdout.
const { refuse, parseOptions, requireOptions, runWriter } = require("./lib/cli.cjs");
const { realProject, readJsonInput } = require("./lib/project-files.cjs");
const { planHostFiles, applyChanges } = require("./lib/file-changes.cjs");
const { isKebabCase, isFilled, isSingleLine, selectTools, refuseUnmappedField } = require("./lib/request-fields.cjs");
const { yamlField, nativeYamlField, frontmatterDocument } = require("./lib/yaml.cjs");
const { isObject, validateNativeOptions, nativeFieldsOf } = require("./lib/native-options.cjs");

const OPTIONS = { flags: ["--plan", "--force"], values: ["--project", "--tools", "--input"] };
const BODY = "body";
const NATIVE_OPTIONS = "nativeOptions";
const BOOLEAN_KEYS = ["disable-model-invocation"];
// The request fields no host takes as a frontmatter key; `template` is the body under another name.
const IDENTITY_KEYS = ["name", "description", BODY, NATIVE_OPTIONS, "template"];

// Each host keeps the keys it documents, in this order. Cursor documents no frontmatter for a command.
// Claude's own `agent` names a forked subagent, not the primary agent the other hosts mean.
const HOSTS = {
  claude: {
    path: (name) => `.claude/commands/${name}.md`,
    keys: ["description", "argument-hint", "model", "allowed-tools", "disable-model-invocation"],
  },
  cursor: { path: (name) => `.cursor/commands/${name}.md`, keys: [] },
  copilot: { path: (name) => `.github/prompts/${name}.prompt.md`, keys: ["description", "argument-hint", "agent", "model"] },
  opencode: { path: (name) => `.opencode/commands/${name}.md`, keys: ["description", "agent", "model"] },
  kilo: { path: (name) => `.kilo/commands/${name}.md`, keys: ["description", "agent", "model"] },
};
const TOOLS = Object.keys(HOSTS);

// ---------- request ----------

function valueAccepted(key, value) {
  if (key === BODY) return true;
  if (BOOLEAN_KEYS.includes(key)) return typeof value === "boolean";
  return isSingleLine(value);
}

const nativeRules = (tool) => ({
  reserved: [...IDENTITY_KEYS, ...HOSTS[tool].keys],
  unsupported: HOSTS[tool].keys.length ? undefined : "commands have no native option surface.",
});

function validate(command, tools) {
  if (!isObject(command)) refuse("Input must be a JSON object.");
  if (!isKebabCase(command.name)) refuse("Name must be kebab-case.");
  if (!isFilled(command.description) || !isSingleLine(command.description)) refuse("Description must be a non-empty single line.");
  if (!isFilled(command.body)) refuse("Body must be non-empty.");
  for (const [key, value] of Object.entries(command)) {
    if (key !== NATIVE_OPTIONS && !valueAccepted(key, value)) refuseUnmappedField(key);
  }
  validateNativeOptions(command.nativeOptions, tools, nativeRules);
}

// ---------- rendering ----------

function render(tool, command) {
  const fields = HOSTS[tool].keys.filter((key) => command[key] !== undefined).map((key) => yamlField([key, command[key]]));
  return frontmatterDocument([...fields, ...nativeFieldsOf(command, tool).map(nativeYamlField)], command.body);
}

function droppedFields(tool, command) {
  const kept = ["name", BODY, NATIVE_OPTIONS, ...HOSTS[tool].keys];
  return Object.keys(command).filter((key) => !kept.includes(key)).map((field) => ({ tool, field }));
}

// ---------- command line ----------

function main(argv) {
  const options = parseOptions(argv, OPTIONS);
  requireOptions(options, OPTIONS.values);
  const project = realProject(options["--project"]);
  const tools = selectTools(options["--tools"], TOOLS, " A host without project commands takes a skill instead.");
  const command = readJsonInput(options["--input"]);
  validate(command, tools);
  const plan = planHostFiles(project, tools, { pathOf: (tool) => HOSTS[tool].path(command.name), render: (tool) => render(tool, command) });
  if (!options["--plan"]) applyChanges(project, plan, options["--force"]);
  return {
    files: plan.map((file) => ({ path: file.path, operation: file.operation })),
    dropped: plan.flatMap((file) => droppedFields(file.tool, command)),
  };
}

if (require.main === module) runWriter(main);

module.exports = { TOOLS };
