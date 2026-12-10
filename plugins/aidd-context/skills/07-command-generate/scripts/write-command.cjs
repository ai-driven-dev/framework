#!/usr/bin/env node
"use strict";
// Usage: node write-command.cjs --project <abs dir> --tools <ids> --input <command.json> [--plan] [--force]
// Tool ids: claude,cursor,copilot,opencode,kilo, and plugin (the Claude Code file at commands/<name>.md of a plugin root).
// Renders one canonical command as each host's native file.
// Exit 0 ok, 1 refusal, 2 usage error, 3 filesystem error, 4 writer bug. Prints one JSON object on stdout.
const path = require("node:path");
const { runWriter } = require("./lib/cli.cjs");
const { hostFileWriter } = require("./lib/host-file-writer.cjs");
const engine = require("./lib/engine.cjs");
const { BODY, NATIVE_OPTIONS, IDENTITY_FIELDS, isSingleLine, validateIdentity, refuseUnmappedFields } = require("./lib/request-fields.cjs");
const { yamlField, nativeYamlField, frontmatterDocument } = require("./lib/yaml.cjs");
const { validateNativeOptions, nativeFieldsOf } = require("./lib/native-options.cjs");

const BOOLEAN_KEYS = ["disable-model-invocation"];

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
// A plugin source is the Claude Code file at the plugin root, not a host: `--project` is the plugin root.
HOSTS.plugin = { ...HOSTS.claude, path: (name) => `commands/${name}.md` };
const TOOLS = Object.keys(HOSTS);

// ---------- request ----------

function valueAccepted(key, value) {
  if (key === BODY) return true;
  if (BOOLEAN_KEYS.includes(key)) return typeof value === "boolean";
  return isSingleLine(value);
}

const nativeRules = (tool) => ({
  reserved: [...IDENTITY_FIELDS, ...HOSTS[tool].keys],
  unsupported: HOSTS[tool].keys.length ? undefined : "commands have no native option surface.",
});

function validate(command, tools) {
  validateIdentity(command);
  refuseUnmappedFields(command, valueAccepted);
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

const main = hostFileWriter({ hosts: HOSTS, contract: { engine, file: path.join(__dirname, "contract.json") }, hint: " A host without project commands takes a skill instead.", validate, render, droppedFields });

if (require.main === module) runWriter(main, Object.keys(HOSTS));

module.exports = { TOOLS };
