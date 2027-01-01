"use strict";
/**
 * Codex's side of the one interface every framework hook speaks: `readEvent()` turns
 * the host's stdin into a neutral event, `answer()` and `continueTurn()` print the host's own
 * answer. The build puts one such adapter per tool at `hooks/lib/host.cjs`; the plugin tree
 * ships Claude Code's. Node built-ins only; anything unreadable is no event, and prints nothing.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const HOST = "codex";
const EVENTS = new Map([
  ["SessionStart", "SessionStart"],
  ["PreToolUse", "PreToolUse"],
  ["PostToolUse", "PostToolUse"],
  ["Stop", "Stop"],
]);
const SHELLS = new Set(["Bash"]);

/** The event `readEvent` last returned: an answer is printed in its terms. */
let current;

const READ_BYTES = 65536;
const INPUT_WAIT_MS = 1000;
const RETRY_MS = 10;
const NEVER_WOKEN = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));

/** The host's whole stdin. One that does not wait says EAGAIN until the host writes: asked again
 * for INPUT_WAIT_MS, with what was read kept, as giving up would skip the hook without a word. */
function readInput() {
  const chunks = [];
  const buffer = Buffer.alloc(READ_BYTES);
  const giveUpAt = Date.now() + INPUT_WAIT_MS;
  for (;;) {
    try {
      const size = fs.readSync(0, buffer);
      if (size === 0) return Buffer.concat(chunks).toString("utf8");
      chunks.push(Buffer.from(buffer.subarray(0, size)));
    } catch (error) {
      if (error.code !== "EAGAIN" || Date.now() > giveUpAt) throw error;
      Atomics.wait(NEVER_WOKEN, 0, 0, RETRY_MS);
    }
  }
}

function readPayload() {
  try {
    return JSON.parse(readInput()) ?? undefined;
  } catch {
    return undefined;
  }
}

const PATCH_FILE = /^\*\*\* (Add File|Update File|Delete File|Move to): (.+)$/;

/** Every file a patch names, once each, in the order it names them, with the lines the patch
 * added to it and those it removed as what it replaced, empty when none: an added or updated file,
 * or a move's new path. A deleted file and a move's source carry none. */
function patchedFiles(patch, cwd) {
  const files = new Map();
  let target;
  // CRLF patches too: a carriage return left on a line would hide a header and end every path.
  for (const line of patch.split(/\r?\n/)) {
    const header = PATCH_FILE.exec(line);
    if (header !== null) {
      const [, kind, named] = header;
      const file = path.resolve(cwd, named.trim());
      const source = files.get(target);
      if (kind === "Move to" && source?.added.length === 0 && source.removed.length === 0) {
        files.set(target, undefined);
      }
      const fresh = { added: [], removed: [] };
      files.set(file, kind === "Delete File" ? files.get(file) : (files.get(file) ?? fresh));
      target = file;
    } else if (line.startsWith("+")) {
      files.get(target)?.added.push(line.slice(1));
    } else if (line.startsWith("-")) {
      files.get(target)?.removed.push(line.slice(1));
    }
  }
  return [...files].map(([file, lines]) => {
    if (lines === undefined) return { path: file };
    return { path: file, written: lines.added.join("\n"), replaced: lines.removed.join("\n") };
  });
}

/** A file write arrives as an `apply_patch`, its patch in `tool_input.command`. */
function writtenFiles(_tool, input, cwd) {
  return typeof input?.command === "string" ? patchedFiles(input.command, cwd) : [];
}

/** Before a tool runs nothing is written yet: only where it is about to write is known, so a file
 * carries its path and no text. */
function filesOf(event, files) {
  return event === "PreToolUse" ? files.map(({ path }) => ({ path })) : files;
}

function readEvent() {
  current = undefined;
  const raw = readPayload();
  const event = raw === undefined ? undefined : EVENTS.get(raw.hook_event_name);
  if (event === undefined) return undefined;
  const cwd = typeof raw.cwd === "string" && raw.cwd !== "" ? raw.cwd : process.cwd();
  const tool = event === "PostToolUse" || event === "PreToolUse" ? raw.tool_name : undefined;
  const input = raw.tool_input;
  current = {
    host: HOST,
    event,
    files: filesOf(event, writtenFiles(tool, input, cwd, raw.tool_response)),
    ...(SHELLS.has(tool) && typeof input?.command === "string" ? { command: input.command } : {}),
    // What started the session: a compaction's start is no new session.
    ...(event === "SessionStart" && typeof raw.source === "string" ? { source: raw.source } : {}),
    stopActive: raw.stop_hook_active === true,
    sessionId: typeof raw.session_id === "string" ? raw.session_id : null,
    // The subagent the event comes from; the main session's own events name none.
    ...(typeof raw.agent_id === "string" ? { agentId: raw.agent_id } : {}),
    // At a turn end, the background subagents the host lists as still at work.
    ...(Array.isArray(raw.background_tasks)
      ? {
          runningAgents: raw.background_tasks
            .filter((task) => task?.type === "subagent" && task.status === "running")
            .map((task) => task.id),
        }
      : {}),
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
  if (current?.event !== "Stop" || typeof text !== "string" || text === "") return;
  if (current.stopActive === true) return;
  print({ decision: "block", reason: text });
}

function hasPerson(person) {
  return typeof person === "string" && person !== "";
}

/** Shows the person `person` alone, as the host's warning, and tells the model nothing. */
function showPerson(person) {
  if (hasPerson(person)) print({ systemMessage: person });
}

/** Informs the model. At Stop only a continuation reaches it, so the person alone is shown
 * `person` and the turn ends. With no `text`, only `person` is shown, at any event. */
function answer({ text, person } = {}) {
  if (current === undefined) return;
  if (typeof text !== "string" || text === "" || current.event === "Stop")
    return showPerson(person);
  print({ hookSpecificOutput: { hookEventName: current.event, additionalContext: text } });
}

/** Refuses the tool call about to run, with `reason` as what the model is told. Does nothing at any
 * other event: a hook that refuses is written once and is harmless where nothing can be refused. */
function refuse(reason) {
  if (current?.event !== "PreToolUse" || typeof reason !== "string" || reason === "") return;
  denyToolCall(reason);
}

function denyToolCall(reason) {
  print({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: reason,
    },
  });
}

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

/** Runs `hook` on the host's event and answers its verdict in this host's terms: `inform`, which
 * never holds a turn end, `continue` before the turn ends, or `refuse` the tool about to run. Its
 * `text` for the model and `person` for the person are lists of `{ case, values }`, each a
 * message of what `messages` loads, with its `{name}` filled. A hook that throws, or whose messages fail to load or lack a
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
    if (verdict?.kind === "inform") answer({ text, person });
    else if (verdict?.kind === "continue") continueTurn(text, person);
    else if (verdict?.kind === "refuse") refuse(text);
  } catch (error) {
    process.stderr.write(`aidd hook failed: ${String(error?.message ?? error).split("\n")[0]}\n`);
  }
}

module.exports = { run, readEvent, answer, continueTurn, refuse, ownFolder, hooksFolder };
