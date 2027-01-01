"use strict";
// Kimi's tool and Stop events were never captured: a payload naming one reads as no event.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const HOST = "kimi";
const EVENTS = new Map([["SessionStart", "SessionStart"]]);
const SHELLS = new Set();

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

function writtenFiles() {
  return [];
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

/** Unverified: whether SessionStart stdout reaches the model, as every model turn was refused. */
function answer() {}

/** No Stop payload was captured, so no answer to it is known to take effect. */
function continueTurn() {}

/** Refuses nothing: no PreToolUse payload has been captured. */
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
