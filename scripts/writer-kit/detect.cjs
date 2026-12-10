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

module.exports = { SIGNALS, detectHosts };
