"use strict";
/**
 * Cursor's side of the one interface every framework hook speaks: `readEvent()` turns
 * the host's stdin into a neutral event, `answer()` and `continueTurn()` print the host's own
 * answer. The build puts one such adapter per tool at `hooks/lib/host.cjs`; the plugin tree
 * ships Claude Code's. Node built-ins only; anything unreadable is no event, and prints nothing.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const HOST = "cursor";
// `sessionEnd` is fire and forget: it carries no `status`, so `continueTurn` never answers it.
const EVENTS = new Map([
  ["sessionStart", "SessionStart"],
  ["postToolUse", "PostToolUse"],
  ["stop", "Stop"],
  ["sessionEnd", "Stop"],
]);
// An edit arrives as a Write carrying the whole file it left.
const WRITES = new Set(["Write"]);
const DELETES = new Set(["Delete"]);
const SHELLS = new Set(["Shell"]);

/** The event `readEvent` last returned: an answer is printed in its terms. */
let current;

function readPayload() {
  try {
    return JSON.parse(fs.readFileSync(0, "utf8")) ?? undefined;
  } catch {
    return undefined;
  }
}

/** The first non-empty string of `roots`, else the process's own folder. */
function firstRootOr(roots) {
  const [root] = Array.isArray(roots) ? roots : [];
  return typeof root === "string" && root !== "" ? root : process.cwd();
}

/** The session's folder is the first workspace root: a shell call's own `cwd` is where that
 * one command ran, never the session's. */
function folderOf(raw) {
  return firstRootOr(raw.workspace_roots);
}

function writtenFiles(tool, input, cwd) {
  if (typeof input?.file_path !== "string") return [];
  // A deleted file is listed with no text: it is gone.
  if (DELETES.has(tool)) return [{ path: path.resolve(cwd, input.file_path) }];
  if (!WRITES.has(tool)) return [];
  const file = { path: path.resolve(cwd, input.file_path) };
  // A write carries the whole file; an edit carries fragments of it, never `content`.
  if (typeof input.content === "string") file.content = file.written = input.content;
  return [file];
}

function readEvent() {
  current = undefined;
  const raw = readPayload();
  const event = raw === undefined ? undefined : EVENTS.get(raw.hook_event_name);
  if (event === undefined) return undefined;
  const cwd = folderOf(raw);
  const tool = event === "PostToolUse" ? raw.tool_name : undefined;
  const input = raw.tool_input;
  current = {
    host: HOST,
    event,
    files: writtenFiles(tool, input, cwd),
    ...(SHELLS.has(tool) && typeof input?.command === "string" ? { command: input.command } : {}),
    // Cursor counts the follow-ups it already ran for this turn.
    stopActive: Number(raw.loop_count) > 0,
    sessionId: typeof raw.session_id === "string" ? raw.session_id : null,
    cwd,
    raw,
  };
  return current;
}

function print(output) {
  process.stdout.write(`${JSON.stringify(output)}\n`);
}

/** Asks the model to go on before the turn ends, with `text` as what it must do. Asks once: a
 * turn end that is already a continuation is never continued again. */
function continueTurn(text) {
  if (typeof text !== "string" || text === "" || current?.stopActive === true) return;
  // An aborted turn was stopped by the person; one that ended in error has nothing to go on with.
  if (current?.raw?.status !== "completed") return;
  print({ followup_message: text });
}

/** Both levels inform: Cursor drops a block after a write (Limit: observed, undocumented). At stop,
 * any answer continues the turn. */
function answer({ text } = {}) {
  if (current === undefined || typeof text !== "string" || text === "") return;
  if (current.event === "Stop") return continueTurn(text);
  print({ additional_context: text });
}

/** Refuses nothing: no Cursor `preToolUse` payload has been captured. */
function refuse() {}

/** Whether `folder` is a folder of this user's alone, created when `create` and missing; its parent must exist. */
function ownFolder(folder, create) {
  if (create) {
    try {
      fs.mkdirSync(folder, { mode: 0o700 });
    } catch (error) {
      if (error.code !== "EEXIST") return false;
    }
  }
  try {
    const stat = fs.lstatSync(folder);
    if (!stat.isDirectory()) return false;
    return (
      typeof process.getuid !== "function" ||
      (stat.uid === process.getuid() && (stat.mode & 0o077) === 0)
    );
  } catch {
    return false;
  }
}

/** `<tmpdir>/aidd-hooks-<uid>/<name>` when it and the hooks folder above it are this user's alone, else null. */
function hooksFolder(name, create) {
  const hooks = path.join(
    os.tmpdir(),
    typeof process.getuid === "function" ? `aidd-hooks-${process.getuid()}` : "aidd-hooks"
  );
  const own = path.join(hooks, name);
  return ownFolder(hooks, create) && ownFolder(own, create) ? own : null;
}

/** Runs `hook` on the host's event and answers its verdict in this host's terms: `inform`,
 * `continue` before the turn ends, or `refuse` the tool about to run. Its `text` for the model and
 * `person` for the person are lists of `{ case, values }`, each a message of what `messages`
 * loads, with its `{name}` filled. A hook that throws, or whose messages fail to load or lack a
 * case, answers nothing and exits 0, with one line on standard error. */
function run(hook, messages = () => ({})) {
  let loaded;
  const told = (said = []) =>
    said
      .map(({ case: name, values = {} }) => {
        if (!Object.hasOwn(loaded, name)) throw new Error(`no message for case ${name}`);
        return loaded[name].replace(/\{(\w+)\}/gu, (whole, key) =>
          key in values ? values[key] : whole
        );
      })
      .join("\n");
  try {
    const event = readEvent();
    const verdict = event === undefined ? undefined : hook(event);
    loaded = messages();
    const [text, person] = [told(verdict?.text), told(verdict?.person)];
    if (verdict?.kind === "inform") answer({ level: 1, text, person });
    else if (verdict?.kind === "continue") continueTurn(text, person);
    else if (verdict?.kind === "refuse") refuse(text);
  } catch (error) {
    process.stderr.write(`aidd hook failed: ${String(error?.message ?? error).split("\n")[0]}\n`);
  }
}

module.exports = { run, readEvent, answer, continueTurn, refuse, ownFolder, hooksFolder };
