#!/usr/bin/env node
"use strict";
// Usage: node write-agent.cjs --project <abs dir> --tools <ids> --input <agent.json> [--plan] [--force]
// Tool ids: claude,cursor,copilot,antigravity,codex,opencode,kilo,kiro,kimi, and plugin (the Claude Code file at agents/<name>.md of a plugin root).
// Renders one canonical agent as each host's native file, with the key mapping of the aidd CLI.
// Exit 0 ok, 1 refusal, 2 usage error, 3 filesystem error, 4 writer bug. Prints one JSON object on stdout.
const path = require("node:path");
const { refuse, runWriter } = require("./lib/cli.cjs");
const { hostFileWriter } = require("./lib/host-file-writer.cjs");
const engine = require("./lib/engine.cjs");
const { IDENTITY_FIELDS, isObject, validateIdentity, refuseUnmappedFields } = require("./lib/request-fields.cjs");
const { yamlField, nativeYamlField, frontmatterDocument } = require("./lib/yaml.cjs");
const { validateNativeOptions, nativeFieldsOf } = require("./lib/native-options.cjs");

const TOML_DELIMITER = "'''";
// The Codex key the body goes under.
const TOML_BODY_KEY = "developer_instructions";

// A host that spells effort inside the model value loses an effort given without a model.
const withEffort = (open, close = "") => (agent) =>
  agent.model && agent.effort ? `${agent.model}${open}${agent.effort}${close}` : agent.model;

// Each host keeps its own keys only, and `effort` becomes its own spelling of it.
// Claude also keeps the keys only it reads, which the CLI drops, so an existing agent survives a rewrite.
const HOSTS = {
  claude: {
    path: (name) => `.claude/agents/${name}.md`,
    fields: (a) => ({
      name: a.name,
      description: a.description,
      model: a.model,
      effort: a.effort,
      tools: a.tools,
      color: a.color,
      permissionMode: a.permissionMode,
      disallowedTools: a.disallowedTools,
    }),
    uses: ["model", "effort", "tools", "color", "permissionMode", "disallowedTools"],
  },
  cursor: {
    path: (name) => `.cursor/agents/${name}.md`,
    fields: (a) => ({ name: a.name, description: a.description, model: withEffort("[effort=", "]")(a) }),
    uses: ["model", "effort"],
    effortNeedsModel: true,
  },
  copilot: {
    path: (name) => `.github/agents/${name}.agent.md`,
    fields: (a) => ({
      name: a.name,
      description: a.description,
      model: a.model,
      reasoningEffort: a.effort,
      "include-custom-instructions": a["include-custom-instructions"] ?? true,
    }),
    uses: ["model", "effort", "include-custom-instructions"],
  },
  antigravity: {
    path: (name) => `.agents/agents/${name}/agent.md`,
    fields: (a) => ({ name: a.name, description: a.description, model: "inherit", tools: antigravityTools(a.tools) }),
    uses: ["tools"],
  },
  codex: {
    path: (name) => `.codex/agents/${name}.toml`,
    fields: (a) => ({ name: a.name, description: a.description, model: a.model, model_reasoning_effort: a.effort }),
    uses: ["model", "effort"],
    toml: true,
  },
  opencode: {
    path: (name) => `.opencode/agents/${name}.md`,
    fields: (a) => ({ description: a.description, model: a.model, variant: a.effort, mode: "subagent" }),
    uses: ["model", "effort"],
    // OpenCode 2 ignores a variant with no model beside it.
    effortNeedsModel: true,
  },
  kilo: {
    path: (name) => `.kilo/agents/${name}.md`,
    fields: (a) => ({ description: a.description, model: a.model, variant: a.effort, mode: "subagent" }),
    uses: ["model", "effort"],
  },
  // Kiro's model ids and tool names are not Claude's, so neither is written; `tools` is always `*`, as in the CLI's Kiro profile.
  kiro: {
    path: (name) => `.kiro/agents/${name}.md`,
    fields: (a) => ({ name: a.name, description: a.description, tools: ["*"] }),
    uses: [],
  },
  // Kimi documents no `model`. A tool with no Kimi name is left out, as in the CLI's Kimi profile.
  kimi: {
    path: (name) => `.kimi-code/agents/${name}.md`,
    fields: (a) => ({ name: a.name, description: a.description, tools: kimiTools(a.tools) }),
    uses: ["tools"],
  },
};
// A plugin source is the Claude Code file at the plugin root, not a host: `--project` is the plugin root.
HOSTS.plugin = { ...HOSTS.claude, path: (name) => `agents/${name}.md` };
const TOOLS = Object.keys(HOSTS);

// ---------- request ----------

const isStringList = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");

const nativeRules = (agent) => (tool) => ({
  reserved: [...IDENTITY_FIELDS, ...Object.keys(HOSTS[tool].fields(agent)), ...(HOSTS[tool].toml ? [TOML_BODY_KEY] : [])],
  rejectsNull: Boolean(HOSTS[tool].toml),
});

function valueAccepted(key, value) {
  if (key === "tools" && isStringList(value)) return true;
  if (key === "include-custom-instructions") return typeof value === "boolean";
  return typeof value === "string";
}

function validate(agent, tools) {
  validateIdentity(agent);
  if (agent.body.includes(TOML_DELIMITER)) refuse(`Body must not contain ${TOML_DELIMITER} (the Codex delimiter).`);
  refuseUnmappedFields(agent, valueAccepted);
  validateNativeOptions(agent.nativeOptions, tools, nativeRules(agent));
}

// ---------- tool names ----------

function toolList(tools) {
  if (tools === undefined) return undefined;
  const list = Array.isArray(tools) ? tools : tools.split(",").map((tool) => tool.trim()).filter(Boolean);
  return list.length ? list : undefined;
}

// Kimi's own name for each Claude tool, per https://www.kimi.com/code/docs/en/kimi-code-cli/reference/tools.html.
const KIMI_TOOLS = new Map([
  ["Read", "Read"], ["Write", "Write"], ["Edit", "Edit"], ["Grep", "Grep"], ["Glob", "Glob"], ["Bash", "Bash"],
  ["WebFetch", "FetchURL"], ["WebSearch", "WebSearch"], ["Task", "Agent"], ["Agent", "Agent"], ["TodoWrite", "TodoList"],
  ["AskUserQuestion", "AskUserQuestion"], ["Skill", "Skill"], ["ExitPlanMode", "ExitPlanMode"], ["TaskOutput", "TaskOutput"], ["TaskStop", "TaskStop"],
]);

// Kimi gives every tool to an agent with no `tools`, so none is written then; a declared list that maps to nothing stays `[]`, which narrows and never widens. An MCP tool keeps its name.
const MCP_PREFIX = "mcp__";

function kimiTools(tools) {
  const declared = toolList(tools);
  if (!declared) return undefined;
  const named = declared.flatMap((tool) => (tool.startsWith(MCP_PREFIX) ? tool : (KIMI_TOOLS.get(tool) ?? [])));
  return [...new Set(named)];
}

// agy's own name for each Claude tool, as in the CLI's Antigravity profile. An agent holds only the tools it names, so none declared lists every mapped tool, and a tool with no agy name (an MCP tool included) is left out.
const ANTIGRAVITY_TOOLS = new Map([
  ["Read", "view_file"], ["Grep", "grep_search"], ["Edit", "replace_file_content"], ["Write", "write_file"], ["Bash", "run_command"],
]);

function antigravityTools(tools) {
  const declared = toolList(tools) ?? [...ANTIGRAVITY_TOOLS.keys()];
  return [...new Set(declared.flatMap((tool) => ANTIGRAVITY_TOOLS.get(tool) ?? []))];
}

// ---------- rendering ----------

function tomlValue(value) {
  if (Array.isArray(value)) return `[${value.map(tomlValue).join(", ")}]`;
  if (isObject(value)) {
    const fields = Object.entries(value).map(([key, item]) => `${JSON.stringify(key)} = ${tomlValue(item)}`);
    return fields.length ? `{ ${fields.join(", ")} }` : "{}";
  }
  return JSON.stringify(value);
}

function renderToml(fields, native, body) {
  const keys = [...fields.map(([key, value]) => `${key} = ${JSON.stringify(value)}`), ...native.map(([key, value]) => `${key} = ${tomlValue(value)}`)];
  return `${keys.join("\n")}\n${TOML_BODY_KEY} = ${TOML_DELIMITER}\n${body}${TOML_DELIMITER}\n`;
}

function render(tool, agent) {
  const host = HOSTS[tool];
  const fields = Object.entries(host.fields(agent)).filter(([, value]) => value !== undefined);
  const native = nativeFieldsOf(agent, tool);
  if (host.toml) return renderToml(fields, native, agent.body);
  return frontmatterDocument([...fields.map(yamlField), ...native.map(nativeYamlField)], agent.body);
}

function droppedFields(tool, agent) {
  const host = HOSTS[tool];
  const kept = [...IDENTITY_FIELDS, ...host.uses];
  const lost = (key) => !kept.includes(key) || (key === "effort" && host.effortNeedsModel && !agent.model);
  return Object.keys(agent).filter(lost).map((field) => ({ tool, field }));
}

// ---------- command line ----------

const main = hostFileWriter({ hosts: HOSTS, contract: { engine, file: path.join(__dirname, "contract.json") }, validate, render, droppedFields });

if (require.main === module) runWriter(main);

module.exports = { TOOLS, KIMI_TOOLS, ANTIGRAVITY_TOOLS };
