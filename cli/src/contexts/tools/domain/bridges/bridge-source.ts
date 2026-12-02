/** One string literal, so no line of this file opens with the keyword the import rule reads as this file's own. */
export const NODE_IMPORTS_SOURCE =
  'import { spawn, spawnSync } from "node:child_process";\nimport { fileURLToPath } from "node:url";';

/** The scripts folder of a plugin, resolved from the generated module's own url. */
export function hooksDirDeclaration(plugin: string): string {
  return `const HOOKS_DIR = fileURLToPath(new URL("../hooks/${plugin}/", import.meta.url));`;
}

export function reportHookFailureSource(host: string): string {
  return `function reportHookFailure(script, error) {
  console.warn("[aidd] ${host} hook " + script + " failed: " + String(error));
}

function exitDescription(code, signal) {
  return "exited with code " + String(code) + (signal === null ? "" : " (" + signal + ")");
}`;
}

/** Never rejects; `runCaptureSync` is the same run without yielding, for the turn end. */
export const RUN_CAPTURE_SOURCE = `/** What both runners spawn: a hook script under node from the plugin's scripts folder, in the
 * payload's directory, with its payload on stdin. Never process.execPath: a host's own path need
 * not be a Node runtime. */
function scriptRun(script, args, payload, directory) {
  return {
    argv: [HOOKS_DIR + script, ...args],
    options: { cwd: directory, timeout: 5000 },
    input: JSON.stringify(payload),
  };
}

function failedRun(error) {
  return { error, code: null, signal: null, stdout: "", stderr: "" };
}

function runCapture(script, args, payload, directory) {
  return new Promise((resolve) => {
    const failed = (error) => resolve(failedRun(error));
    let stdout = "";
    let stderr = "";
    try {
      const { argv, options, input } = scriptRun(script, args, payload, directory);
      const child = spawn("node", argv, { ...options, stdio: ["pipe", "pipe", "pipe"] });
      child.stdout.on("data", (chunk) => {
        stdout += chunk;
      });
      child.stderr.on("data", (chunk) => {
        stderr += chunk;
      });
      // A spawn that never launches emits both an error and a close: the first settles it.
      child.on("error", failed);
      child.on("close", (code, signal) => resolve({ code, signal, stdout, stderr }));
      // A script that never reads its stdin must not throw.
      child.stdin.on("error", () => {});
      child.stdin.end(input);
    } catch (error) {
      // An argument spawn refuses (a NUL byte) throws before any child exists.
      failed(error);
    }
  });
}

function runCaptureSync(script, args, payload, directory) {
  try {
    const { argv, options, input } = scriptRun(script, args, payload, directory);
    const run = spawnSync("node", argv, { ...options, input, encoding: "utf8" });
    return { error: run.error, code: run.status, signal: run.signal, stdout: run.stdout ?? "", stderr: run.stderr ?? "" };
  } catch (error) {
    return failedRun(error);
  }
}`;

/** Exit 2 => stderr is the answer; exit 0 => stdout JSON (additionalContext, systemMessage, required); anything else is reported and answers nothing. */
export const ANSWER_OF_SOURCE = `/** A script's run, or null once a script that failed to run, or exited other than 0 or 2, is
 * reported. */
function settled(script, run) {
  if (run.error !== undefined) {
    reportHookFailure(script, run.error);
    return null;
  }
  if ((run.code !== 0 && run.code !== 2) || run.signal !== null) {
    reportHookFailure(script, exitDescription(run.code, run.signal));
    return null;
  }
  return run;
}

function settledRun(script, args, payload, directory) {
  return runCapture(script, args, payload, directory).then((run) => settled(script, run));
}

/** The JSON a script printed on stdout, or an empty object when it printed none. */
function stdoutJson(stdout) {
  try {
    return JSON.parse(stdout) ?? {};
  } catch {
    return {};
  }
}

/** What a script printed for the person, never the model. */
function personOf(output) {
  return String(output?.systemMessage ?? "").trim();
}

const NO_ANSWER = { text: "", person: "", required: false };

/** A settled run, which exited 0 or 2. \`required\` is what the adapter prints for a finding the
 * model must deal with before going on. */
function answerFrom(code, stdout, stderr) {
  if (code === 2) return { text: stderr.trim(), person: "", required: false };
  const output = stdoutJson(stdout);
  return {
    text: String(output?.additionalContext ?? "").trim(),
    person: personOf(output),
    required: output?.required === true,
  };
}

/** A script that fails to run, or exits other than 0 or 2, is reported and answers nothing. */
function answerOf(script, args, payload, directory) {
  return settledRun(script, args, payload, directory).then((run) =>
    run === null ? NO_ANSWER : answerFrom(run.code, run.stdout, run.stderr)
  );
}`;

/** Synchronous so the follow-up is requested before the hook first yields; blocks the host's whole process up to the script's 5 s timeout on every idle: a limit of OpenCode and Kilo alike. */
export const STOP_REASON_OF_SOURCE = `/** A Stop script's {"decision":"block","reason"} on stdout: the reason to keep working on. */
function stopReasonOf(script, args, payload, directory) {
  const run = settled(script, runCaptureSync(script, args, payload, directory));
  if (run === null || run.code !== 0) return { reason: "", person: "" };
  const output = stdoutJson(run.stdout);
  const reason = output?.decision === "block" ? String(output.reason ?? "").trim() : "";
  return { reason, person: personOf(output) };
}`;

/** A refusal is reported under `failure`, never thrown into the host. */
export const SEND_PROMPT_SOURCE = `const FOLLOW_UP = { aidd: "stop-follow-up" };
const FINDING = { aidd: "finding" };

function isBridgePrompt(parts) {
  return parts.some((part) => typeof part.metadata?.aidd === "string");
}

function sendPrompt(client, method, sessionId, text, mark, script, failure) {
  return client.session[method]({ path: { id: sessionId }, body: { parts: [{ type: "text", text, metadata: mark }] } })
    .catch((error) => reportHookFailure(script, failure + String(error)));
}`;
