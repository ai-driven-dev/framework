#!/usr/bin/env node
"use strict";
// Usage: node write-agent.cjs --project <abs dir> --tools <ids> --input <agent.json> [--plan] [--force]
// Tool ids: claude,cursor,copilot,antigravity,codex,opencode,kilo,kiro,kimi.
// Renders one canonical agent as each host's native file, with the key mapping of the aidd CLI.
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
const TOML_DELIMITER = "'''";
// The request fields no host takes as a field of its own: the body under each host's name for it.
const IDENTITY_KEYS = ["name", "description", BODY, NATIVE_OPTIONS, "prompt", "system", "developer_instructions"];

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
    fields: (a) => ({ description: a.description, model: withEffort("#")(a), mode: "subagent" }),
    uses: ["model", "effort"],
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
const TOOLS = Object.keys(HOSTS);

// ---------- request ----------

const isStringList = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");

const nativeRules = (agent) => (tool) => ({
  reserved: [...IDENTITY_KEYS, ...Object.keys(HOSTS[tool].fields(agent))],
  rejectsNull: Boolean(HOSTS[tool].toml),
});

function valueAccepted(key, value) {
  if (key === "tools" && isStringList(value)) return true;
  if (key === "include-custom-instructions") return typeof value === "boolean";
  return typeof value === "string";
}

function validate(agent, tools) {
  if (!isObject(agent)) refuse("Input must be a JSON object.");
  if (!isKebabCase(agent.name)) refuse("Name must be kebab-case.");
  if (!isFilled(agent.description) || !isSingleLine(agent.description)) refuse("Description must be a non-empty single line.");
  if (!isFilled(agent.body)) refuse("Body must be non-empty.");
  if (agent.body.includes(TOML_DELIMITER)) refuse(`Body must not contain ${TOML_DELIMITER} (the Codex delimiter).`);
  for (const [key, value] of Object.entries(agent)) {
    if (key !== NATIVE_OPTIONS && !valueAccepted(key, value)) refuseUnmappedField(key);
  }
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
  return `${keys.join("\n")}\ndeveloper_instructions = ${TOML_DELIMITER}\n${body}${TOML_DELIMITER}\n`;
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
  const kept = ["name", "description", BODY, NATIVE_OPTIONS, ...host.uses];
  const lost = (key) => !kept.includes(key) || (key === "effort" && host.effortNeedsModel && !agent.model);
  return Object.keys(agent).filter(lost).map((field) => ({ tool, field }));
}

// ---------- command line ----------

function main(argv) {
  const options = parseOptions(argv, OPTIONS);
  requireOptions(options, OPTIONS.values);
  const project = realProject(options["--project"]);
  const tools = selectTools(options["--tools"], TOOLS);
  const agent = readJsonInput(options["--input"]);
  validate(agent, tools);
  const plan = planHostFiles(project, tools, { pathOf: (tool) => HOSTS[tool].path(agent.name), render: (tool) => render(tool, agent) });
  if (!options["--plan"]) applyChanges(project, plan, options["--force"]);
  return {
    files: plan.map((file) => ({ path: file.path, operation: file.operation })),
    dropped: plan.flatMap((file) => droppedFields(file.tool, agent)),
  };
}

if (require.main === module) runWriter(main);

module.exports = { TOOLS, KIMI_TOOLS, ANTIGRAVITY_TOOLS };
