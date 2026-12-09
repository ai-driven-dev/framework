import { execFileSync } from "node:child_process";
import { homedir as osHomedir } from "node:os";
import { join } from "node:path";
import type { EnvironmentReader, HostLocation } from "../contexts/tools/contract/home-path.js";
import type { PrivateStorageHost } from "../shared/infrastructure/private-storage-adapter.js";

/** `HOME` first, because `os.homedir()` never reads it on Windows. */
export function homeDirOf(env: EnvironmentReader, osHome: string): string {
  return env("HOME") || osHome;
}

/** The home read once per graph, so every site naming a tool's files sees one directory. */
export function hostLocationOf(env: EnvironmentReader): HostLocation {
  const home = homeDirOf(env, osHomedir());
  return { home: () => home, env };
}

/** `AIDD_USER_CONFIG_DIR` wins (suites avoid a real home), then `XDG_CONFIG_HOME`; empty: unset. */
export function userConfigDirOf(
  env: EnvironmentReader,
  home: string,
  joinPath: (...parts: string[]) => string = join
): string {
  const chosen = env("AIDD_USER_CONFIG_DIR");
  if (chosen) return chosen;
  const xdg = env("XDG_CONFIG_HOME");
  if (xdg) return joinPath(xdg, "aidd");
  return joinPath(home, ".config", "aidd");
}

export const MACHINE_PRIVATE_STORAGE_HOST: PrivateStorageHost = {
  platform: process.platform,
  env: process.env,
  run: (command, args) => {
    execFileSync(command, args, { stdio: ["ignore", "ignore", "pipe"] });
  },
};
