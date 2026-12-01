import { type SpawnSyncReturns, spawnSync } from "node:child_process";
import { homedir } from "node:os";
import type { HostRefusal } from "../domain/native-refusal.js";
import {
  HOST_COMMAND_TIMEOUT_MS,
  hostExecutableLookup,
  resolveExecutableOnPath,
  runsThroughShell,
  windowsCommandLine,
} from "./executable-on-path.js";

/** Where a host process runs when it is not the machine's own: its whole environment, and the
 * home directory it reads and writes. */
export interface HostRunContext {
  readonly env: Readonly<Record<string, string>>;
  readonly home: string;
}

/** One host binary, and the environment it runs in. */
export interface HostProcess {
  readonly binary: string;
  readonly context?: HostRunContext;
}

/** One command to a host, and what is kept of its streams. */
export interface HostCall {
  readonly args: readonly string[];
  readonly stdio: ["ignore", "ignore" | "pipe", "ignore" | "pipe"];
  readonly cwd?: string;
}

function lookupOf(host: HostProcess) {
  return hostExecutableLookup(host.context?.env);
}

/** Resolves the binary on PATH by filesystem check, with no process spawn: a `--version` probe
 * just to test presence is flake-prone under load. */
export function isHostAvailable(host: HostProcess): boolean {
  return resolveExecutableOnPath(host.binary, lookupOf(host)) !== undefined;
}

/** The home directory the host reads and writes. */
export function hostHome(host: HostProcess): string {
  return host.context?.home ?? homedir();
}

/** The binary as the OS will run it. A `.cmd`/`.bat` shim: what npm installs on Windows - cannot
 * be spawned directly, so it goes through the command interpreter with its arguments quoted;
 * anything else is spawned by its bare name. */
export function spawnHost(host: HostProcess, call: HostCall): SpawnSyncReturns<string> {
  const options = {
    timeout: HOST_COMMAND_TIMEOUT_MS,
    stdio: call.stdio,
    encoding: "utf-8" as const,
    ...(call.cwd === undefined ? {} : { cwd: call.cwd }),
    ...(host.context === undefined ? {} : { env: host.context.env }),
  };
  const executable = resolveExecutableOnPath(host.binary, lookupOf(host));
  if (executable !== undefined && runsThroughShell(executable)) {
    return spawnSync(windowsCommandLine(executable, call.args), { ...options, shell: true });
  }
  return spawnSync(host.binary, [...call.args], options);
}

/** Whether a command exits cleanly, asked for nothing else; never throws. */
export function hostSucceeds(host: HostProcess, args: readonly string[]): boolean {
  const result = spawnHost(host, { args, stdio: ["ignore", "ignore", "ignore"] });
  return result.error === undefined && result.status === 0;
}

/** A command's refusal, named by the binary and the step, or nothing when it ran to completion. */
export function runHost(
  host: HostProcess,
  call: Omit<HostCall, "stdio">,
  label: string
): HostRefusal {
  const result = spawnHost(host, { ...call, stdio: ["ignore", "pipe", "pipe"] });
  if (result.error) return { detail: `${host.binary} ${label} failed: ${result.error.message}` };
  if (result.status !== 0) {
    const detail = result.stderr?.trim() ?? "";
    return {
      detail: `${host.binary} ${label} failed: ${detail || `exited with code ${result.status ?? "unknown"}`}`,
    };
  }
  return undefined;
}
