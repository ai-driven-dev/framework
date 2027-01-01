"use strict";
/**
 * Claude Code's side of the one interface every framework hook speaks: `readEvent()` turns
 * the host's stdin into a neutral event, `answer()` and `continueTurn()` print the host's own
 * answer. The build puts one such adapter per tool at `hooks/lib/host.cjs`; this one ships in
 * the plugin tree. Node built-ins only; anything unreadable is no event, and prints nothing.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const HOST = "claude";
const EVENTS = new Map([
  ["SessionStart", "SessionStart"],
  ["PreToolUse", "PreToolUse"],
  ["PostToolUse", "PostToolUse"],
  ["Stop", "Stop"],
  ["SubagentStop", "SubagentStop"],
]);
const WRITES = new Set(["Write", "Edit"]);
const SHELLS = new Set(["Bash", "PowerShell"]);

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

/** What a Write replaced, as the host says it: the whole file before it, or nothing when the Write
 * created the file. Undefined when the host says neither. */
function replacedByWrite(response) {
  if (typeof response?.originalFile === "string") return response.originalFile;
  return response?.type === "create" && response.originalFile === null ? "" : undefined;
}

function writtenFiles(tool, input, cwd, response) {
  if (!WRITES.has(tool) || typeof input?.file_path !== "string") return [];
  const file = { path: path.resolve(cwd, input.file_path) };
  // A write carries the whole file; an edit carries fragments of it, never `content`.
  if (typeof input.content === "string") file.content = input.content;
  // What this write put in the file: the whole of a Write, the replacement of an Edit.
  const written = input.content ?? input.new_string;
  if (typeof written === "string") file.written = written;
  // What it replaced: an Edit's old string, context lines it repeats included; a Write's former file.
  const replaced = typeof input.content === "string" ? replacedByWrite(response) : input.old_string;
  if (typeof replaced === "string") file.replaced = replaced;
  return [file];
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

function hasPerson(person) {
  return typeof person === "string" && person !== "";
}

/** The events that end a turn: the session's, or a subagent's where the host reports it. */
const TURN_ENDS = new Set(["Stop", "SubagentStop"]);
/** Asks the model to go on before the turn ends, with `text` as what it must do, and shows the
 * person `person` where the host allows it. Asks once: a turn end that is already a continuation
 * is never continued again. */
function continueTurn(text, person) {
  if (!TURN_ENDS.has(current?.event) || typeof text !== "string" || text === "") return;
  if (current.stopActive === true) return;
  print({
    decision: "block",
    reason: text,
    ...(hasPerson(person) ? { systemMessage: person } : {}),
  });
}

/** Shows the person `person` alone, as the host's warning, and tells the model nothing. */
function showPerson(person) {
  if (hasPerson(person)) print({ systemMessage: person });
}

/** Informs the model. At Stop only a continuation reaches it, so the person alone is shown
 * `person` and the turn ends. With no `text`, only `person` is shown, at any event. */
function answer({ text, person } = {}) {
  if (current === undefined) return;
  if (typeof text !== "string" || text === "" || TURN_ENDS.has(current.event))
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
