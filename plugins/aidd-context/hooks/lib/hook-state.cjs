"use strict";
// A hook's state in the system temp folder, kept per session, and the one JSON reader and atomic writer the hooks and the
// flow runtime share. Copied into each plugin whose hooks require it, and beside each flow's runtime, by
// scripts/check/engine/sync.cjs. Node built-ins only.
const fs = require("node:fs");
const path = require("node:path");

// A session id is a file-name part, so only these characters reach the state's paths.
const SAFE_SESSION_ID = /^[A-Za-z0-9_-]{1,128}$/u;
// State no session renewed for this long: its session ended.
const MS_PER_SECOND = 1000;
const STATE_MAX_AGE_MS = 24 * 60 * 60 * MS_PER_SECOND;
/** All the git calls of one hook run share this budget, well under the hosts' hook timeout. */
const GIT_BUDGET_MS = 2000;
let gitDeadline;
/** What is left of the run's git budget, in milliseconds; it starts at the run's first git call. */
function gitTimeLeft() {
  gitDeadline ??= Date.now() + GIT_BUDGET_MS;
  return Math.max(0, gitDeadline - Date.now());
}

/** The event's session id when it is safe as a file name, else null. */
const sessionOf = (event) => (typeof event.sessionId === "string" && SAFE_SESSION_ID.test(event.sessionId) ? event.sessionId : null);

// A hook's state is its user's alone.
const PRIVATE_MODE = 0o600;

/** The JSON in `file`, or null when it is missing or not JSON. */
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Writes beside the file, then renames over it, so a reader never sees half a file and a planted link is replaced, not
 * followed. Only a writer killed between the two calls leaves the temporary file behind.
 */
function writeAtomic(file, text, mode = PRIVATE_MODE) {
  const next = `${file}.${process.pid}.${Date.now()}`;
  try {
    fs.writeFileSync(next, text, { flag: "wx", mode });
    fs.renameSync(next, file);
  } catch (error) {
    fs.rmSync(next, { force: true });
    throw error;
  }
}

/** Removes the state older than STATE_MAX_AGE_MS, each by its own entry: a link is removed, never followed. */
function sweepState(folder) {
  for (const name of fs.readdirSync(folder)) {
    const entry = path.join(folder, name);
    try {
      const stat = fs.lstatSync(entry);
      if (!stat.isDirectory() && Date.now() - stat.mtimeMs > STATE_MAX_AGE_MS) fs.unlinkSync(entry);
    } catch {
      // gone meanwhile, or not ours to remove
    }
  }
}

module.exports = { STATE_MAX_AGE_MS, gitTimeLeft, sessionOf, readJson, writeAtomic, sweepState };
