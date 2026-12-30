const fs = require("node:fs");
const { consentGranted } = require("./consent.cjs");

/** Codex's hooks, and Claude Code's in the session Claude Code started them for: a Claude Code
 * hook another process runs, a Codex inside Claude Code included, names another session. */
function measured(event, env) {
  if (event.sessionId === null) return false;
  return event.host === "codex" || (event.host === "claude" && event.sessionId === env.CLAUDE_CODE_SESSION_ID);
}

/** Cheapest first: consent spawns no git while no interval is open. Null: the hook stays silent. */
function guardedContext(event, env = process.env) {
  if (!measured(event, env)) return null;
  const cwd = isDirectory(event.cwd) ? event.cwd : process.cwd();
  return consentGranted(cwd, env) ? { cwd } : null;
}

function isDirectory(dir) {
  try {
    return fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

module.exports = { guardedContext };
