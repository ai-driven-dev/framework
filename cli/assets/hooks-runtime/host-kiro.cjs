"use strict";
/**
 * Kiro's side of the one interface every framework hook speaks: `readEvent()` turns the host's
 * stdin into a neutral event, `answer()` and `continueTurn()` print the host's own answer. The
 * build puts one such adapter per tool at `hooks/lib/host.cjs`; the plugin tree ships Claude
 * Code's. Node built-ins only; anything unreadable is no event, and prints nothing.
 *
 * Limit: a payload naming an event no script reads (UserPromptSubmit, SubagentStop) is no event.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const HOST = "kiro";
const EVENTS = new Set(["SessionStart", "PreToolUse", "PostToolUse", "Stop"]);
/** The write tools a capture shows: `fs_write` takes `{ path, text }`, `str_replace` takes
 * `{ path, oldStr, newStr, replace_all }`. */
const WRITES = new Set(["fs_write", "str_replace"]);
/** The shell tool a capture shows: its input is `{ command, description, cwd, ... }`. */
const SHELLS = new Set(["execute_bash"]);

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

function writtenFiles(tool, input, cwd) {
  if (!WRITES.has(tool) || typeof input?.path !== "string") return [];
  const file = { path: path.resolve(cwd, input.path) };
  if (typeof input.text === "string") file.written = input.text;
  if (typeof input.newStr === "string") file.written = input.newStr;
  if (typeof input.oldStr === "string") file.replaced = input.oldStr;
  return [file];
}

/** Before a tool runs nothing is written yet: only where it is about to write is known, so a file
 * carries its path and no text. */
function filesOf(event, files) {
  return event === "PreToolUse" ? files.map(({ path }) => ({ path })) : files;
}

/** Kiro payloads carry no continuation marker: a Stop this copy continued leaves one in the temp
 * folder, which the session's next Stop takes, as that continuation's own end. Keyed by this copy's
 * folder too, so one plugin's continuation never silences another's. No safe folder: no marker. */
function continuedFile(sessionId, create) {
  if (typeof sessionId !== "string") return null;
  const folder = hooksFolder("kiro-continued", create);
  if (folder === null) return null;
  const key = require("node:crypto").createHash("sha256").update(`${__dirname}\0${sessionId}`);
  return path.join(folder, key.digest("hex"));
}

/** Whether this copy continued the turn now ending; the marker is taken. */
function takeContinued(sessionId) {
  const file = continuedFile(sessionId, false);
  try {
    fs.unlinkSync(file);
    return true;
  } catch {
    return false;
  }
}

function readEvent() {
  current = undefined;
  const raw = readPayload();
  if (raw === undefined || !EVENTS.has(raw.hook_event_name)) return undefined;
  const event = raw.hook_event_name;
  const cwd = typeof raw.cwd === "string" && raw.cwd !== "" ? raw.cwd : process.cwd();
  current = {
    host: HOST,
    event,
    files: filesOf(event, writtenFiles(raw.tool_name, raw.tool_input, cwd)),
    ...(SHELLS.has(raw.tool_name) && typeof raw.tool_input?.command === "string"
      ? { command: raw.tool_input.command }
      : {}),
    stopActive: event === "Stop" && takeContinued(raw.session_id),
    sessionId: typeof raw.session_id === "string" ? raw.session_id : null,
    cwd,
    raw,
  };
  return current;
}

function print(output) {
  process.stdout.write(`${JSON.stringify(output)}\n`);
}

/** Asks the model to go on before the turn ends, with `text` as what it must do, once: the
 * marker it leaves makes the continuation's own Stop end. A block decision at Stop:
 * https://kiro.dev/docs/hooks/types/ (CLI tab) */
function continueTurn(text) {
  if (current?.event !== "Stop" || typeof text !== "string" || text === "") return;
  if (current.stopActive === true) return;
  print({ decision: "block", reason: text });
  try {
    const file = continuedFile(current.sessionId, true);
    if (file !== null) fs.writeFileSync(file, "", { mode: 0o600 });
  } catch {}
}

/** A SessionStart hook's standard output is added to the agent's context as printed
 * (https://kiro.dev/docs/hooks/types/), so the text goes out bare. Output after a tool call was
 * never seen reaching the model, and at Stop only a block does, so neither prints anything. */
function answer({ text } = {}) {
  if (current?.event !== "SessionStart" || typeof text !== "string" || text === "") return;
  process.stdout.write(`${text}\n`);
}

/** Refuses the tool call about to run, with `reason` as what the model is told. Does nothing at any
 * other event: a hook that refuses is written once and is harmless where nothing can be refused. */
function refuse(reason) {
  if (current?.event !== "PreToolUse" || typeof reason !== "string" || reason === "") return;
  denyToolCall(reason);
}

/** The exit code by which the host refuses the tool call, the reason on standard error. */
const EXIT_REFUSED = 2;
function denyToolCall(reason) {
  process.stderr.write(reason);
  process.exitCode = EXIT_REFUSED;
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
