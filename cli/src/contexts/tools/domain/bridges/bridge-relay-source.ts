/** Hosts name their tools in lowercase; absent, every tool matches. */
export const MATCHES_TOOL_SOURCE = `function matchesTool(tools, tool) {
  return !tools || tools.includes(tool.toLowerCase());
}`;

/** The host names the written file `filePath`; scripts read Claude Code's `file_path`. */
const TOOL_INPUT_SOURCE =
  'const toolInput = typeof args.filePath === "string" ? { ...args, file_path: args.filePath } : args;';

/** A PreToolUse script exiting 2 refuses the call, stderr its reason; other failures do not. */
export const TOOL_USE_SOURCE = `${MATCHES_TOOL_SOURCE}

/** Pure: a tool call -> every hook of one event whose matcher allows its tool. */
function toolUseCallsFor(event, hooks, call, args, directory) {
  const tool = call.tool;
  ${TOOL_INPUT_SOURCE}
  return hooks.filter((hook) => matchesTool(hook.tools, tool)).map((hook) => ({
    script: hook.script,
    args: hook.args,
    payload: {
      hook_event_name: event,
      ...whoseCall(call.sessionID),
      cwd: directory,
      tool_name: tool,
      tool_input: toolInput,
    },
  }));
}

/** A call about to run: the host hands the arguments in the output, not in the call. */
function preToolUseCallsFor(call, output, directory) {
  return toolUseCallsFor("PreToolUse", PRE_TOOL_USE, call, output.args, directory);
}

/** A call that ran. */
function postToolUseCallsFor(call, directory) {
  return toolUseCallsFor("PostToolUse", POST_TOOL_USE, call, call.args, directory);
}

/** The reason the first script that refuses gave, or null when none does. */
async function refusalOf(calls) {
  for (const call of calls) {
    const run = await settledRun(call.script, call.args, call.payload, call.payload.cwd);
    if (run?.code === 2) return run.stderr.trim();
  }
  return null;
}

/** The refusal is thrown out of the host's hook, the one way it stops the call. */
async function refuseToolUse(call, output, directory) {
  const refusal = await refusalOf(preToolUseCallsFor(call, output, directory));
  if (refusal !== null) throw new Error(refusal);
}

/** The answers of every PostToolUse hook of this plugin for a call, run together, in list order. */
function toolAnswers(call, directory) {
  return Promise.all(postToolUseCallsFor(call, directory).map((hook) => answerOf(hook.script, hook.args, hook.payload, directory)));
}

/** The bridges of this host process, by hooks folder, and the calls whose answers they started.
 * The host awaits each plugin's hook in turn: the first bridge it reaches for a call starts every
 * bridge's scripts at once, each taking its own when the host reaches it. Keyed by version, so a
 * bridge of another layout never starts this one. */
const PEERS = (globalThis[Symbol.for("aidd.bridge.peers.v1")] ??= { starters: new Map(), runs: new Map() });
// Calls started whose every bridge has not yet taken its answers: kept bounded, oldest out first.
const MAX_STARTED_CALLS = 64;

function startedAnswers(call, own) {
  const key = call.callID;
  // Without an id, a later bridge could not tell the call apart: each runs its own.
  if (typeof key !== "string") return own(call);
  let runs = PEERS.runs.get(key);
  if (runs === undefined) {
    runs = new Map([...PEERS.starters].map(([folder, start]) => [folder, start(call)]));
    PEERS.runs.set(key, runs);
    if (PEERS.runs.size > MAX_STARTED_CALLS) PEERS.runs.delete(PEERS.runs.keys().next().value);
  }
  const mine = runs.get(HOOKS_DIR) ?? own(call);
  runs.delete(HOOKS_DIR);
  if (runs.size === 0) PEERS.runs.delete(key);
  return mine;
}

/** Each PostToolUse answer is appended to the output the model reads, its message for the person
 * handed to \`show\` where the host has one. */
async function addToolAnswers(call, output, own, show) {
  try {
    for (const { text, person } of await startedAnswers(call, own)) {
      show?.(person);
      if (text) output.output = output.output + "\\n\\n" + text;
    }
  } catch (error) {
    reportHookFailure("PostToolUse", error);
  }
}`;

/** A prompt a bridge sent itself carries a mark and is read by no script. */
export const USER_PROMPT_SOURCE = `/** Pure: the user's message -> every UserPromptSubmit hook's call, none for a prompt a bridge
 * sent. The text is the user's own: a part another hook added is not. */
function userPromptCallsFor(input, output, directory) {
  const parts = output.parts;
  if (isBridgePrompt(parts)) return [];
  const prompt = parts
    .filter((part) => part.type === "text" && !part.synthetic)
    .map((part) => part.text)
    .join("\\n");
  return USER_PROMPT_SUBMIT.map((hook) => ({
    script: hook.script,
    args: hook.args,
    payload: {
      hook_event_name: "UserPromptSubmit",
      session_id: input.sessionID,
      cwd: directory,
      prompt,
    },
  }));
}

/** Each answer becomes a synthetic text part after the user's, its id derived from the first
 * part's, this plugin's name and the hook's place in its list, so no two parts share one. */
async function addPromptContext(input, output, directory) {
  const calls = userPromptCallsFor(input, output, directory);
  for (const [index, call] of calls.entries()) {
    const { text } = await answerOf(call.script, call.args, call.payload, directory);
    if (!text) continue;
    output.parts.push({
      id: output.parts[0].id + "-" + plugin + "-" + index,
      messageID: output.message.id,
      sessionID: input.sessionID,
      type: "text",
      text,
      synthetic: true,
    });
  }
}`;

/** `sessions` lives as long as the plugin's module, as the host re-creates the plugin: SessionStart runs once each. */
/** Limit: a SessionStart exit 2 lands in the system prompt; a session's entry is never cleared. */
export const SESSION_START_SOURCE = `const sessions = new Map();
// A subagent's session to the one that started it.
const childSessions = new Map();
const runningSubagents = new Set();

/** As Claude Code names it: the main session, and the subagent when one made the call. */
function whoseCall(sessionId) {
  let main = sessionId;
  while (childSessions.has(main)) main = childSessions.get(main);
  return { session_id: main, ...(main === sessionId ? {} : { agent_id: sessionId }) };
}

function runSessionStart(event, fallbackDirectory) {
  const named = event.properties.sessionID;
  if (typeof named !== "string" || sessions.has(named) || childSessions.has(named)) return;
  if (typeof event.properties.info?.parentID === "string") {
    childSessions.set(named, event.properties.info.parentID);
    runningSubagents.add(named);
    return;
  }
  const directory = event.properties.info?.directory ?? fallbackDirectory;
  const answers = SESSION_START.map((hook) =>
    answerOf(hook.script, hook.args, { hook_event_name: "SessionStart", session_id: named, cwd: directory }, directory)
  );
  const joined = (texts) => texts.filter(Boolean).join("\\n\\n");
  sessions.set(named, {
    directory,
    started: Promise.all(answers).then((all) => ({
      context: joined(all.map((answer) => answer.text)),
      person: joined(all.map((answer) => answer.person)),
    })),
  });
}

/** The folder a session's hooks run in. */
function sessionDirectory(sessionId, fallbackDirectory) {
  return sessions.get(sessionId)?.directory ?? fallbackDirectory;
}

/** What SessionStart answered, added to the system prompt of the session's turn; its message for
 * the person handed to \`show\` once, where the host has one. */
async function addSessionContext(input, output, show) {
  const started = await sessions.get(input.sessionID)?.started;
  if (started === undefined) return;
  if (started.context) output.system.push(started.context);
  const person = started.person;
  started.person = "";
  show?.(person);
}`;

/** Follow-ups are marked, never cleared: two plugins' follow-ups idle the host between turns. */
/** Limit: one Stop hook per plugin blocks; the ones after it are told the turn continues. */
export const TURN_END_SOURCE = `const continuedTurns = new Set();

/** The subagents of a session still at work, as Claude Code lists them. */
function subagentsOf(sessionId) {
  return [...runningSubagents]
    .filter((subagent) => whoseCall(subagent).session_id === sessionId)
    .map((id) => ({ id, type: "subagent", status: "running" }));
}

/** An idle session's Stop calls; \`runStop\` adds \`stop_hook_active\` to each payload. */
function stopCallsFor(sessionId, directory) {
  return STOP.map((hook) => ({
    script: hook.script,
    args: hook.args,
    payload: { hook_event_name: "Stop", session_id: sessionId, cwd: directory, background_tasks: subagentsOf(sessionId) },
  }));
}

function noteTurn(sessionId, parts) {
  if (!isFollowUp(parts)) continuedTurns.delete(sessionId);
}

function isFollowUp(parts) {
  return parts.some((part) => part.metadata?.aidd === FOLLOW_UP.aidd);
}

/** Returns the follow-ups still in flight: the prompt is the session's next turn, and the turn end
 * must not hold it. */
function runStop(sessionId, directory, { client, method, show }) {
  const sends = [];
  for (const call of stopCallsFor(sessionId, directory)) {
    const payload = { ...call.payload, stop_hook_active: continuedTurns.has(sessionId) };
    const { reason, person } = stopReasonOf(call.script, call.args, payload, directory);
    show?.(person);
    if (!reason) continue;
    continuedTurns.add(sessionId);
    sends.push(sendPrompt(client, method, sessionId, reason, FOLLOW_UP, call.script, "follow-up not delivered: "));
  }
  return sends;
}`;

/** Limit: OpenCode 2 hands its plugins no subagent's session with a `task` call, so none is sent back. */
/** Limit: a subagent sent to the background is checked at its main session's Stop, not at its own end. */
/** Limit: a subagent resumed in a later process is not known as one; its writes count as no one's. */
export const SUBAGENT_END_SOURCE = `/** A \`task\` call comes back once its subagent ended: each SubagentStop script may send that
 * subagent back once, in its own session, and what it answers then joins the result its parent
 * reads. The parent waits. */
async function endSubagent(call, output, directory, { client, show }) {
  const subagent = output.metadata?.sessionId;
  if (call.tool !== "task" || typeof subagent !== "string") return;
  const { session_id } = whoseCall(call.sessionID);
  for (const { script, args } of SUBAGENT_STOP) {
    const payload = { hook_event_name: "SubagentStop", session_id, agent_id: subagent, cwd: directory };
    const { reason, person } = reasonFrom(await settledRun(script, args, payload, directory));
    show?.(person);
    if (!reason) continue;
    const answer = await sendPrompt(client, "prompt", subagent, reason, FOLLOW_UP, script, "follow-up not delivered: ");
    const text = (answer?.data?.parts ?? []).filter((part) => part.type === "text").map((part) => part.text).join("\\n");
    if (text) output.output = output.output + "\\n\\n" + text;
  }
}`;

/** Limit: a hook throws only on input no capture shows; every idle is a turn end. */
export const BRIDGE_HOOKS_SOURCE = `function bridgeHooks({ directory, client, followUp, show, track }) {
  const folderOf = (sessionId) => sessionDirectory(sessionId, directory);
  // Never rejects: another bridge may start it, and nothing would await a failure.
  const ownAnswers = (call) =>
    Promise.resolve()
      .then(() => toolAnswers(call, folderOf(call.sessionID)))
      .catch((error) => {
        reportHookFailure("PostToolUse", error);
        return [];
      });
  PEERS.starters.set(HOOKS_DIR, ownAnswers);
  return {
    event: async ({ event }) => {
      runSessionStart(event, directory);
      const sessionId = event.properties.sessionID;
      if (typeof sessionId !== "string" || event.type !== "session.idle") return;
      runningSubagents.delete(sessionId);
      if (childSessions.has(sessionId)) return;
      const sends = runStop(sessionId, folderOf(sessionId), { client, method: followUp, show });
      track?.(Promise.all(sends));
    },
    "experimental.chat.system.transform": (input, output) => addSessionContext(input, output, show),
    "chat.message": async (input, output) => {
      noteTurn(input.sessionID, output.parts);
      await addPromptContext(input, output, folderOf(input.sessionID));
    },
    "tool.execute.before": (call, output) => refuseToolUse(call, output, folderOf(call.sessionID)),
    "tool.execute.after": async (call, output) => {
      await endSubagent(call, output, folderOf(call.sessionID), { client, show });
      await addToolAnswers(call, output, ownAnswers, show);
    },
  };
}`;
