"use strict";
// What each host documents about hooks: where its config lives, the moments it fires at, and how a hook answers.
// `write-hook.cjs --describe` prints this table, and validation reads the same one.

const capture = (file) => `capture:${file}`;
const NOT_DOCUMENTED = "not documented";
const NO_TRUST = "none documented";
const NAMES = "<name>";

// The one mapping. Every fact carries `source`: a vendor URL, or a capture under
// scripts/__tests__/fixtures/hook-payloads/, cited only when it was recorded through the route written here.
// A moment's `matcher` says whether its event takes one; `payload` names the fields a hook reads.
const moment = (event, matcher, source, payload) => ({ event, matcher, ...(payload ? { payload } : {}), source });
const effect = (answer, at, source, pin) => ({ answer, at, source, ...pin });
const NO_EFFECT = null;

const CLAUDE_DOC = "https://code.claude.com/docs/en/hooks";
const CODEX_DOC = "https://developers.openai.com/codex/hooks";
const CURSOR_DOC = "https://cursor.com/docs/hooks";
const COPILOT_DOC = "https://docs.github.com/en/copilot/reference/hooks-configuration";
const ANTIGRAVITY_DOC = "https://antigravity.google/docs/hooks";
const KIRO_DOC = "https://kiro.dev/docs/hooks/";
const OPENCODE_DOC = "https://opencode.ai/docs/plugins/";
const KILO_DOC = "https://kilo.ai/docs/automate/extending/plugins";

const TOOL_PAYLOAD = ["tool_name", "tool_input"];
const RESULT_PAYLOAD = [...TOOL_PAYLOAD, "tool_response"];

// The plugin hosts hand a plugin arguments, not stdin: the fields are those arguments' paths.
const pluginMoments = (doc, prefix, v2) => ({
  "session-start": moment("session.created", false, capture(`${prefix}-session.created.json`), ["properties.sessionID"]),
  prompt: { ...moment("chat.message", false, capture(`${prefix}-chat.message.json`), ["input.sessionID", "output.parts"]), ...(v2 && { v2: moment("prompt", false, capture("opencode-v2-prompt.json"), ["sessionID", "prompt"]) }) },
  "before-tool": { ...moment("tool.execute.before", false, capture(`${prefix}-tool.execute.before.json`), ["call.tool", "output.args"]), ...(v2 && { v2: moment("execute.before", false, capture("opencode-v2-execute.before.json"), ["tool", "input"]) }) },
  "after-tool": { ...moment("tool.execute.after", false, capture(`${prefix}-tool.execute.after.json`), ["call.tool", "call.args", "output.output"]), ...(v2 && { v2: moment("execute.after", false, capture("opencode-v2-execute.after.json"), ["tool", "input", "result"]) }) },
  stop: { ...moment("session.idle", false, capture(`${prefix}-session.idle.json`), ["properties.sessionID"]), ...(v2 && { v2: moment("experimental.idle", false, capture("opencode-v2-experimental.idle.json"), ["sessionID"]) }) },
  "session-end": null,
});

const HOSTS = {
  claude: {
    doc: CLAUDE_DOC,
    config: { path: ".claude/settings.json", shape: "grouped: each event lists groups of a matcher and handlers", source: CLAUDE_DOC },
    cwd: { value: "$CLAUDE_PROJECT_DIR", source: CLAUDE_DOC },
    trust: { value: "workspace trust", source: CLAUDE_DOC },
    shell: { value: "Bash", command: "command", source: capture("claude-PreToolUse.json") },
    moments: {
      "session-start": moment("SessionStart", true, CLAUDE_DOC),
      prompt: moment("UserPromptSubmit", false, CLAUDE_DOC),
      "before-tool": moment("PreToolUse", true, capture("claude-PreToolUse.json"), TOOL_PAYLOAD),
      "after-tool": moment("PostToolUse", true, capture("claude-PostToolUse.json"), RESULT_PAYLOAD),
      stop: moment("Stop", false, capture("claude-Stop.json"), ["stop_hook_active"]),
      "session-end": moment("SessionEnd", true, CLAUDE_DOC),
    },
    effects: {
      inform: effect("hookSpecificOutput.additionalContext", ["SessionStart"], CLAUDE_DOC),
      block: effect('exit 2 with the reason on stderr, or hookSpecificOutput.permissionDecision "deny"', ["PreToolUse"], capture("claude-PreToolUse.json"), { key: "hookSpecificOutput.permissionDecision" }),
      ask: effect('hookSpecificOutput.permissionDecision "ask"', ["PreToolUse"], CLAUDE_DOC),
      continue: effect('decision "block"; read stop_hook_active', ["Stop"], capture("claude-Stop.json"), { key: "decision" }),
    },
  },
  codex: {
    doc: CODEX_DOC,
    config: { path: ".codex/hooks.json", shape: "grouped: each event lists groups of a matcher and handlers", source: CODEX_DOC },
    cwd: { value: "the session's folder; reach the project through git rev-parse --show-toplevel", source: CODEX_DOC },
    trust: { value: "a trusted project, then review in /hooks after each change", source: CODEX_DOC },
    shell: { value: "Bash", command: "command", source: capture("codex-PreToolUse.json") },
    moments: {
      "session-start": moment("SessionStart", true, CODEX_DOC),
      prompt: moment("UserPromptSubmit", false, CODEX_DOC),
      "before-tool": moment("PreToolUse", true, capture("codex-PreToolUse.json"), TOOL_PAYLOAD),
      "after-tool": moment("PostToolUse", true, capture("codex-PostToolUse.json"), RESULT_PAYLOAD),
      stop: moment("Stop", false, capture("codex-Stop.json"), ["stop_hook_active"]),
      "session-end": moment("SessionEnd", false, CODEX_DOC),
    },
    effects: {
      inform: effect("hookSpecificOutput.additionalContext, not at Stop", ["SessionStart"], capture("codex-SessionStart.json"), { key: "hookSpecificOutput.additionalContext" }),
      block: effect('hookSpecificOutput.permissionDecision "deny", or exit 2', ["PreToolUse"], capture("codex-PreToolUse.json"), { key: "hookSpecificOutput.permissionDecision" }),
      ask: NO_EFFECT,
      continue: effect('decision "block"', ["Stop"], capture("codex-Stop.json"), { key: "decision" }),
    },
  },
  cursor: {
    doc: CURSOR_DOC,
    config: { path: ".cursor/hooks.json", shape: "flat: each event lists handlers, under version 1", source: CURSOR_DOC },
    cwd: { value: "the project root", source: CURSOR_DOC },
    trust: { value: "a trusted workspace", source: CURSOR_DOC },
    shell: { value: "Shell", command: "command", source: capture("cursor-postToolUse.json") },
    moments: {
      "session-start": moment("sessionStart", false, CURSOR_DOC),
      prompt: moment("beforeSubmitPrompt", false, CURSOR_DOC),
      "before-tool": moment("preToolUse", true, CURSOR_DOC, TOOL_PAYLOAD),
      "after-tool": moment("postToolUse", true, capture("cursor-postToolUse.json"), [...TOOL_PAYLOAD, "tool_output"]),
      stop: moment("stop", false, capture("cursor-stop.json"), ["loop_count"]),
      "session-end": moment("sessionEnd", false, CURSOR_DOC),
    },
    effects: {
      inform: effect("additional_context", ["sessionStart", "postToolUse"], CURSOR_DOC),
      block: effect('exit 2, or permission "deny"', ["preToolUse"], CURSOR_DOC),
      ask: NO_EFFECT,
      continue: effect("followup_message; read loop_count", ["stop"], capture("cursor-stop.json"), { key: "followup_message" }),
    },
  },
  copilot: {
    doc: COPILOT_DOC,
    config: { path: `.github/hooks/${NAMES}.json`, shape: "the whole file: version 1, bash, cwd \".\", timeoutSec", source: COPILOT_DOC },
    cwd: { value: "the repository root", source: COPILOT_DOC },
    trust: { value: "folder trust", source: COPILOT_DOC },
    shell: { value: "bash", command: "command", source: capture("copilot-camel-preToolUse.json") },
    alsoRuns: { value: "the project's .claude/settings.json and .claude/settings.local.json hooks", source: COPILOT_DOC },
    moments: {
      "session-start": moment("sessionStart", false, COPILOT_DOC),
      prompt: moment("userPromptSubmitted", false, COPILOT_DOC),
      "before-tool": moment("preToolUse", true, capture("copilot-camel-preToolUse.json"), ["toolName", "toolArgs"]),
      "after-tool": moment("postToolUse", true, COPILOT_DOC),
      stop: moment("agentStop", false, COPILOT_DOC, ["stop_hook_active"]),
      "session-end": moment("sessionEnd", false, COPILOT_DOC),
    },
    effects: {
      inform: effect("additionalContext", ["sessionStart", "postToolUse"], COPILOT_DOC),
      block: effect('permissionDecision "deny", or exit 2', ["preToolUse"], COPILOT_DOC),
      ask: effect('permissionDecision "ask"', ["preToolUse"], COPILOT_DOC),
      continue: effect('decision "block"; read stop_hook_active', ["agentStop"], COPILOT_DOC),
    },
  },
  antigravity: {
    doc: ANTIGRAVITY_DOC,
    config: { path: ".agents/hooks.json", shape: "one key per hook; a tool event wraps its handlers in a matcher group", source: ANTIGRAVITY_DOC },
    cwd: { value: ".agents/, the folder holding hooks.json", source: ANTIGRAVITY_DOC },
    trust: { value: NOT_DOCUMENTED, source: ANTIGRAVITY_DOC },
    shell: { value: "run_command", command: "CommandLine", source: capture("antigravity-PreToolUse.json") },
    moments: {
      "session-start": moment("SessionStart", false, ANTIGRAVITY_DOC),
      prompt: null,
      "before-tool": moment("PreToolUse", true, capture("antigravity-PreToolUse.json"), ["toolCall.name", "toolCall.args"]),
      "after-tool": moment("PostToolUse", true, capture("antigravity-PostToolUse.json"), ["toolCall.name", "toolCall.args"]),
      stop: moment("Stop", false, ANTIGRAVITY_DOC),
      "session-end": null,
    },
    effects: {
      inform: effect("injectSteps with a systemMessage", ["SessionStart"], capture("antigravity-SessionStart.json"), { key: "injectSteps" }),
      block: effect('decision "deny"', ["PreToolUse"], capture("antigravity-PreToolUse.json"), { key: "decision" }),
      ask: effect('decision "ask"', ["PreToolUse"], ANTIGRAVITY_DOC),
      continue: effect('decision "continue"', ["Stop"], ANTIGRAVITY_DOC),
    },
  },
  kiro: {
    doc: KIRO_DOC,
    config: { path: `.kiro/hooks/${NAMES}.json`, shape: 'the whole file: {version: "v1", hooks: [{name, trigger, matcher?, action: {type: "command", command}, timeout}]}', source: KIRO_DOC },
    cwd: { value: "the project root", source: KIRO_DOC },
    trust: { value: NO_TRUST, source: KIRO_DOC },
    shell: { value: "execute_bash", command: "command", source: capture("kiro-PreToolUse.json") },
    moments: {
      "session-start": moment("SessionStart", false, KIRO_DOC),
      prompt: moment("UserPromptSubmit", false, capture("kiro-UserPromptSubmit.json"), ["prompt"]),
      "before-tool": moment("PreToolUse", true, capture("kiro-PreToolUse.json"), TOOL_PAYLOAD),
      "after-tool": moment("PostToolUse", true, capture("kiro-PostToolUse.json"), RESULT_PAYLOAD),
      stop: moment("Stop", false, KIRO_DOC),
      "session-end": moment("SessionEnd", false, KIRO_DOC),
    },
    effects: {
      inform: effect("stdout, added to the context", ["SessionStart"], capture("kiro-SessionStart.json"), { text: true }),
      block: effect("exit 2 with the reason on stderr", ["PreToolUse"], capture("kiro-PreToolUse.json"), { exit: 2 }),
      ask: NO_EFFECT,
      continue: effect('decision "block", once', ["Stop"], capture("kiro-Stop.json"), { key: "decision" }),
    },
  },
  opencode: {
    doc: OPENCODE_DOC,
    plugin: { path: `.opencode/plugins/${NAMES}.js`, shape: "V1 server hooks and V2 setup hooks; filter on the tool in code", source: OPENCODE_DOC },
    cwd: { value: "the directory argument, ctx.location.directory in V2", source: OPENCODE_DOC },
    trust: { value: NO_TRUST, source: OPENCODE_DOC },
    shell: { value: "bash", v2: "shell", command: "command", source: capture("opencode-tool.execute.before.json") },
    moments: pluginMoments(OPENCODE_DOC, "opencode", true),
    effects: {
      inform: effect("experimental.chat.system.transform, context in V2", ["experimental.chat.system.transform"], OPENCODE_DOC),
      block: effect("throw in the before hook", ["tool.execute.before"], OPENCODE_DOC),
      ask: NO_EFFECT,
      continue: NO_EFFECT,
    },
  },
  kilo: {
    doc: KILO_DOC,
    plugin: { path: `.kilo/plugin/${NAMES}.js`, shape: "V1 server hooks only; filter on the tool in code", source: KILO_DOC },
    cwd: { value: "the directory argument", source: KILO_DOC },
    trust: { value: NO_TRUST, source: KILO_DOC },
    shell: { value: "bash", command: "command", source: capture("kilo-tool.execute.before.json") },
    moments: pluginMoments(KILO_DOC, "kilo", false),
    effects: {
      inform: effect("experimental.chat.system.transform", ["experimental.chat.system.transform"], KILO_DOC),
      block: effect("throw in tool.execute.before", ["tool.execute.before"], KILO_DOC),
      ask: NO_EFFECT,
      continue: NO_EFFECT,
    },
  },
};
const TOOLS = Object.keys(HOSTS);

// A model sees some tools under another name than its host's hooks match. Kept out of HOSTS so
// --describe never shows the model a name it would copy into a matcher.
const HOOK_NAMES = {
  codex: { exec_command: { hook: "Bash", source: CODEX_DOC } },
};

module.exports = { HOSTS, TOOLS, NAMES, HOOK_NAMES };
