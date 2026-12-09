"use strict";
/**
 * OpenCode's and Kilo's side of the one interface every framework hook speaks: `readEvent()`
 * turns what the host's bridge sends on stdin into a neutral event, `answer()`, `continueTurn()`
 * and `refuse()` give the host's own answer. Each host's descriptor stamps its name into `HOST` and the build
 * puts the result at `hooks/lib/host.cjs`. Node built-ins only; anything unreadable is no event.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const HOST = "unstamped";
const EVENTS = new Map([
  ["SessionStart", "SessionStart"],
  ["PreToolUse", "PreToolUse"],
  ["PostToolUse", "PostToolUse"],
  ["Stop", "Stop"],
]);
// The host names its tools in lowercase.
const WRITES = new Set(["write", "edit"]);
const PATCHES = new Set(["apply_patch"]);
const SHELLS = new Set(["bash"]);

/** The event `readEvent` last returned: an answer is printed in its terms. */
let current;

function readPayload() {
  try {
    return JSON.parse(fs.readFileSync(0, "utf8")) ?? undefined;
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

function writtenFiles(tool, input, cwd) {
  // A patch names its files relative to the session's folder, its text in `patchText`.
  if (PATCHES.has(tool))
    return typeof input?.patchText === "string" ? patchedFiles(input.patchText, cwd) : [];
  if (!WRITES.has(tool) || typeof input?.filePath !== "string") return [];
  const file = { path: path.resolve(cwd, input.filePath) };
  // A write carries the whole file; an edit carries fragments of it, never `content`.
  if (typeof input.content === "string") file.content = file.written = input.content;
  // What an edit put in the file, and what it replaced.
  if (typeof input.newString === "string") file.written = input.newString;
  if (typeof input.oldString === "string") file.replaced = input.oldString;
  return [file];
}

/** Before a tool runs nothing is written yet: only where it is about to write is known, so a file
 * carries its path and no text. */
function filesOf(event, files) {
  return event === "PreToolUse" ? files.map(({ path }) => ({ path })) : files;
}

/** A skill a call loaded, as `<plugin>:<skill-folder>`, or the bare folder when the host names no plugin. */
function skillCall(name) {
  return typeof name === "string" && name !== ""
    ? [{ kind: "skill", id: name.replace(/^\//u, "") }]
    : [];
}

/** An agent a call spawned, by its name without the plugin a host prefixes as `<plugin>:`. A spawn naming no
 * type, or one of the host's own `defaults`, is the host's default subagent: marked, never named. */
function agentCall(type, defaults) {
  if (typeof type !== "string" || type === "" || defaults.has(type)) {
    return [{ kind: "agent", id: "", fallback: true }];
  }
  return [{ kind: "agent", id: type.slice(type.lastIndexOf(":") + 1) }];
}

// OpenCode's and Kilo's captures show the same skill and task tools.
const CALL_KINDS = ["skill", "agent"];
// No capture shows a child session's own tool call reaching the bridge.
const SUBAGENT_CALLS = false;
const SKILLS = new Set(["skill"]);
const AGENTS = new Set(["task"]);
// The subagent OpenCode and Kilo spawn for a general task.
const DEFAULT_AGENTS = new Set(["general"]);

/** A skill is named with or without its plugin; an agent by its `subagent_type`. */
function capabilityCalls(tool, input) {
  if (SKILLS.has(tool)) return skillCall(input?.name);
  return AGENTS.has(tool) ? agentCall(input?.subagent_type, DEFAULT_AGENTS) : [];
}

/** After a tool ran: the skills it loaded and the agents it spawned, which of those kinds this host shows
 * at all, and whether a subagent's own calls reach the hook. A host that shows none adds no key. */
function callsOf(event, tool, input, raw) {
  if (event !== "PostToolUse" || CALL_KINDS.length === 0) return {};
  return {
    calls: capabilityCalls(tool, input, raw),
    callKinds: CALL_KINDS,
    subagentCalls: SUBAGENT_CALLS,
  };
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
    ...callsOf(event, tool, input, raw),
    stopActive: raw.stop_hook_active === true,
    sessionId: typeof raw.session_id === "string" ? raw.session_id : null,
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

/** Shows the person `person` alone, as the host's warning, and tells the model nothing. */
function showPerson(person) {
  if (hasPerson(person)) print({ systemMessage: person });
}

/** Asks the model to go on before the turn ends, with `text` as what it must do, and shows the
 * person `person` where the host allows it. Asks once: a turn end that is already a continuation
 * is never continued again. */
function continueTurn(text, person) {
  if (current?.event !== "Stop" || typeof text !== "string" || text === "") return;
  if (current.stopActive === true) return;
  print({
    decision: "block",
    reason: text,
    ...(hasPerson(person) ? { systemMessage: person } : {}),
  });
}

/** Both levels inform: the bridge appends the text to the tool's result. Level 2 also marks it
 * required; a bridge reads that at PostToolUse only, and queues it as the session's next prompt
 * where the host's client can.
 * At Stop, any answer continues the turn. With no `text`, only `person` is handed to the bridge,
 * at any event. */
function answer({ level, text, person } = {}) {
  if (current === undefined) return;
  if (typeof text !== "string" || text === "") return showPerson(person);
  if (current.event === "Stop") return continueTurn(text, person);
  print({
    additionalContext: text,
    ...(level === 2 ? { required: true } : {}),
  });
}

/** Refuses the tool call about to run, with `reason` as what the model is told. Does nothing at any
 * other event: a hook that refuses is written once and is harmless where nothing can be refused. */
function refuse(reason) {
  if (current?.event !== "PreToolUse" || typeof reason !== "string" || reason === "") return;
  denyToolCall(reason);
}

/** Exit code 2 with the reason on standard error. */
function denyToolCall(reason) {
  process.stderr.write(reason);
  process.exitCode = 2;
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

module.exports = { readEvent, answer, continueTurn, refuse, ownFolder, hooksFolder };
