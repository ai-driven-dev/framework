#!/usr/bin/env node
/** A spec still running at the deadline is killed and named: a hung child must not hold CI for an hour. */

const { spawn, spawnSync } = require("node:child_process");
const os = require("node:os");

const DEFAULT_TIMEOUT_MS = 300_000;
const FAILED_EXIT = 1;
const USAGE_EXIT = 2;

/** `node --test-timeout` leaves a hung child alive and the runner with it, so the deadline is ours. */
function killTree(child) {
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
  } else {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      child.kill("SIGKILL");
    }
  }
}

function runSpec(spec, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ["--test", spec], {
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    let timedOut = false;
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
    }, timeoutMs);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ spec, ok: code === 0 && !timedOut, timedOut, output });
    });
  });
}

async function main() {
  const specs = process.argv.slice(2);
  if (specs.length === 0) {
    console.error("Usage: node scripts/run-specs.js <spec.test.js...>");
    return USAGE_EXIT;
  }
  const timeoutMs = Number(process.env.SPEC_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  const queue = [...specs];
  const failures = [];
  const worker = async () => {
    for (let spec = queue.shift(); spec !== undefined; spec = queue.shift()) {
      const result = await runSpec(spec, timeoutMs);
      if (result.ok) {
        console.log(`ok ${spec}`);
        continue;
      }
      failures.push(result);
      console.log(`${result.timedOut ? "TIMEOUT" : "FAIL"} ${spec}`);
      console.log(
        result.timedOut ? `still running after ${timeoutMs} ms, killed: ${spec}` : result.output
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(os.availableParallelism(), specs.length) }, worker));
  console.log(`${specs.length - failures.length}/${specs.length} specs passed`);
  return failures.length === 0 ? 0 : FAILED_EXIT;
}

main().then((code) => process.exit(code));
