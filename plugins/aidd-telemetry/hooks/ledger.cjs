// Runs at SessionStart, before the host deletes its transcripts.

// Returns at once: `run` does the ingest, detached, on every host.
const { spawn } = require("node:child_process");
const { resolveAidd, runAidd } = require("./lib/aidd.cjs");
const { guardedContext } = require("./lib/context.cjs");
const host = require("./lib/host.cjs");

const INGEST_TIMEOUT_MS = 110_000;

/** Answers nothing: the ingest only keeps the ledger true. */
function ingest(event) {
  if (event.event !== "SessionStart") return;
  const context = guardedContext(event.raw);
  if (context === null || resolveAidd() === null) return;
  spawn(process.execPath, [__filename, "run"], { cwd: context.cwd, detached: true, stdio: "ignore", windowsHide: true }).unref();
}

function run() {
  const aidd = resolveAidd();
  if (aidd === null) return;
  runAidd(aidd, ["telemetry", "ingest", "--quiet"], { cwd: process.cwd(), timeout: INGEST_TIMEOUT_MS });
}

// `run` is the detached child `ingest` spawns, which reads no event and answers no host.
if (process.argv[2] === "ingest") host.run(ingest);
else if (process.argv[2] === "run") run();
