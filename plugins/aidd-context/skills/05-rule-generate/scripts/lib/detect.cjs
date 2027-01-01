"use strict";
// Source: scripts/writer-kit/detect.cjs. Each skills/*/scripts/lib/detect.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// Which host AI tools a project has installed, read from the paths each leaves at its root.
const fs = require("node:fs");
const path = require("node:path");

// A trailing `/` names a folder, anything else a file. Each path is tested itself, never its parent:
// `.agents/skills/` alone signals no host. Every host reads AGENTS.md, so it signals none.
const SIGNALS = {
  claude: [".claude/", "CLAUDE.md"],
  cursor: [".cursor/", ".cursorrules"],
  opencode: [".opencode/", "opencode.json", "opencode.jsonc"],
  copilot: [".github/copilot-instructions.md", ".github/instructions/", ".github/agents/", ".github/skills/", ".github/prompts/", ".github/hooks/"],
  codex: [".codex/"],
  kilo: [".kilo/", ".kilocode/", "kilo.json", "kilo.jsonc"],
  antigravity: [".agents/agents/", ".agents/rules/", ".agent/rules/", ".agent/skills/", ".agents/hooks.json", ".agents/plugins/"],
  kiro: [".kiro/"],
  kimi: [".kimi-code/"],
};

// The file each host reads the project memory from, and the markers of the memory block in it.
// Spelled as the memory hook spells them; a test holds them equal.
const CONTEXT_FILES = Object.freeze({
  claude: "CLAUDE.md",
  codex: "AGENTS.md",
  cursor: "AGENTS.md",
  opencode: "AGENTS.md",
  kilo: "AGENTS.md",
  kiro: "AGENTS.md",
  kimi: "AGENTS.md",
  antigravity: "AGENTS.md",
  copilot: "AGENTS.md",
});

// The configs whose "instructions" list a host loads whole into every session, and the one to create when none exists.
const INSTRUCTION_CONFIGS = Object.freeze({
  opencode: { files: ["opencode.json", "opencode.jsonc"] },
  kilo: { files: [".kilo/kilo.json", ".kilo/kilo.jsonc", "kilo.jsonc", "kilo.json"], create: ".kilo/kilo.jsonc" },
});
// The entry that loads the bank's root files.
const MEMORY_ENTRY = "aidd_docs/memory/*.md";

/** The configs `id` reads, its own first: Kilo reads the OpenCode ones too. */
const configsRead = (id) => (id === "kilo" ? [...INSTRUCTION_CONFIGS.kilo.files, ...INSTRUCTION_CONFIGS.opencode.files] : INSTRUCTION_CONFIGS[id]?.files ?? []);

const BLOCK_OPEN = "<!-- aidd_project_memory:start -->";
const BLOCK_CLOSE = "<!-- aidd_project_memory:end -->";
const LEGACY_BLOCK_OPEN = "<aidd_project_memory>";
const LEGACY_BLOCK_CLOSE = "</aidd_project_memory>";
const MARKERS = Object.freeze([BLOCK_OPEN, BLOCK_CLOSE, LEGACY_BLOCK_OPEN, LEGACY_BLOCK_CLOSE]);

function exists(project, signal) {
  try {
    const stat = fs.statSync(path.join(project, signal));
    return signal.endsWith("/") ? stat.isDirectory() : stat.isFile();
  } catch {
    return false;
  }
}

/** Every host whose signal exists in `project`, whether or not the calling writer supports it, so a skill can name the ones it cannot serve. */
function detectHosts(project) {
  return Object.keys(SIGNALS).filter((id) => SIGNALS[id].some((signal) => exists(project, signal)));
}

function holds(project, file, texts) {
  try {
    const content = fs.readFileSync(path.join(project, file), "utf8");
    return texts.some((text) => content.includes(text));
  } catch {
    return false;
  }
}

/** Whether `id` reads no config, or one it reads names the memory. Limit: an entry in a comment counts. */
const loadsMemory = (project, id) => !Object.hasOwn(INSTRUCTION_CONFIGS, id) || configsRead(id).some((file) => holds(project, file, [JSON.stringify(MEMORY_ENTRY)]));

/** A host is wired when its context file holds a marker of the memory block, the legacy tag included, and its config loads the memory. */
const wired = (project, id) => holds(project, CONTEXT_FILES[id], MARKERS) && loadsMemory(project, id);

/** The installed hosts, and those among them not wired to the memory. */
function hostsReport(project) {
  const hosts = detectHosts(project);
  return { hosts, unwired: hosts.filter((id) => !wired(project, id)) };
}

module.exports = { SIGNALS, CONTEXT_FILES, INSTRUCTION_CONFIGS, MEMORY_ENTRY, loadsMemory, BLOCK_OPEN, BLOCK_CLOSE, LEGACY_BLOCK_OPEN, LEGACY_BLOCK_CLOSE, MARKERS, detectHosts, hostsReport };
