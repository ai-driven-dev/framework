"use strict";
// Where each host takes a rule and how its copy reads: a path, a frontmatter, or a line of the AGENTS.md index.
const { refuse } = require("./lib/cli.cjs");

const SLUG_PREFIX = /^\d-/;

const quote = (value) => JSON.stringify(value);
const isScoped = (rule) => rule.paths.length > 0;
const yamlList = (globs) => globs.map((glob) => `  - ${quote(glob)}\n`).join("");
const joinedGlobs = (rule) => quote(rule.paths.join(","));
const codeList = (globs) => globs.map((glob) => `\`${glob}\``).join(", ");

// Each host's copy path and frontmatter, in `targets` order. Codex and Kimi have no rule files: they read a line of the root AGENTS.md index.
// A copy sits under its category folder where the host loads subfolders, else flat as `<category>-<slug>`; `legacyPath` is a former location the writer moves from.
// Kilo and OpenCode ignore copy frontmatter and load copies through a glob in a config's `instructions`, created when none exists.
// Kilo also reads the OpenCode config, so it may load a rule targeting both twice.
const HOSTS = {
  claude: {
    path: (rule) => `.claude/rules/${rule.category}/${rule.slug}.md`,
    frontmatter: (rule) => (isScoped(rule) ? `paths:\n${yamlList(rule.paths)}` : ""),
    managedFields: ["paths"],
  },
  cursor: {
    path: (rule) => `.cursor/rules/${rule.category}/${rule.slug}.mdc`,
    frontmatter: (rule) => `description: ${quote(rule.description)}\n${isScoped(rule) ? `globs: ${rule.paths.join(", ")}\n` : ""}alwaysApply: ${!isScoped(rule)}\n`,
    managedFields: ["description", "globs", "alwaysApply"],
  },
  copilot: {
    path: (rule) => `.github/instructions/${rule.category}/${rule.slug}.instructions.md`,
    legacyPath: (rule) => `.github/instructions/${rule.category.split("-")[0]}-${rule.slug.replace(SLUG_PREFIX, "")}.instructions.md`,
    frontmatter: (rule) => `applyTo: ${isScoped(rule) ? joinedGlobs(rule) : '"**"'}\n`,
    managedFields: ["applyTo"],
  },
  antigravity: {
    path: (rule) => `.agents/rules/${rule.category}-${rule.slug}.md`,
    legacyPath: (rule) => `.agents/rules/${rule.slug}.md`,
    frontmatter: (rule) => `description: ${quote(rule.description)}\n${isScoped(rule) ? `trigger: glob\nglobs: ${joinedGlobs(rule)}\n` : "trigger: always_on\n"}`,
    managedFields: ["description", "trigger", "globs"],
    maxBytes: 24000,
  },
  codex: { indexed: true },
  kimi: { indexed: true },
  opencode: {
    path: (rule) => `.opencode/rules/${rule.category}/${rule.slug}.md`,
    legacyPath: (rule) => `.opencode/rules/${rule.category}-${rule.slug}.md`,
    config: { glob: ".opencode/rules/**/*.md", files: ["opencode.json", "opencode.jsonc"] },
  },
  kilo: {
    path: (rule) => `.kilo/rules/${rule.category}/${rule.slug}.md`,
    legacyPath: (rule) => `.kilo/rules/${rule.category}-${rule.slug}.md`,
    config: {
      glob: ".kilo/rules/**/*.md",
      files: [".kilo/kilo.json", ".kilo/kilo.jsonc", "kilo.jsonc", "kilo.json"],
      create: ".kilo/kilo.jsonc",
    },
  },
  kiro: {
    path: (rule) => `.kiro/steering/${rule.category}-${rule.slug}.md`,
    frontmatter: (rule) => `inclusion: ${isScoped(rule) ? `fileMatch\nfileMatchPattern: [${rule.paths.map(quote).join(", ")}]` : "always"}\n`,
    managedFields: ["inclusion", "fileMatchPattern"],
  },
};
const TOOLS = Object.keys(HOSTS);

/** The known hosts `list` names, in `targets` order. */
function parseTools(list) {
  if (!Array.isArray(list) || list.some((tool) => !TOOLS.includes(tool))) refuse(`Unknown tool; expected ${TOOLS.join(",")}.`);
  return TOOLS.filter((tool) => list.includes(tool));
}

function renderCopy(rule, tool) {
  const host = HOSTS[tool];
  const native = Object.entries(rule.nativeOptions[tool] ?? {}).map(([key, value]) => `${key}: ${quote(value)}\n`).join("");
  const frontmatter = (host.frontmatter?.(rule) ?? "") + native;
  const scopeLine = !host.frontmatter && isScoped(rule) ? `Applies to files matching ${codeList(rule.paths)}.\n\n` : "";
  const text = (frontmatter ? `---\n${frontmatter}---\n` : "") + scopeLine + rule.body;
  if (host.maxBytes && Buffer.byteLength(text) > host.maxBytes) refuse(`The ${tool} rule exceeds ${host.maxBytes} bytes.`);
  return text;
}

const copyTools = (rule) => rule.targets.filter((tool) => HOSTS[tool].path);
const isIndexed = (rule) => rule.targets.some((tool) => HOSTS[tool].indexed);

module.exports = { HOSTS, TOOLS, quote, isScoped, yamlList, codeList, parseTools, renderCopy, copyTools, isIndexed };
