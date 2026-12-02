import { execFileSync } from "node:child_process";
import { homedir as osHomedir } from "node:os";
import { join } from "node:path";
import type { PrivateStorageHost } from "../shared/infrastructure/private-storage-adapter.js";

/** `HOME` first, because `os.homedir()` never reads it on Windows. */
export function homeDirOf(env: NodeJS.ProcessEnv, osHome: string): string {
  return env.HOME || osHome;
}

/** Read once when a graph is built, so every site naming a tool's session files sees the same directory. */
export function homeDirResolver(): () => string {
  const home = homeDirOf(process.env, osHomedir());
  return () => home;
}

/** `AIDD_USER_CONFIG_DIR` overrides outright, which keeps the suites out of a real home; `XDG_CONFIG_HOME` is honored before the `~/.config` default, and an empty variable is unset. */
export function userConfigDirOf(
  env: NodeJS.ProcessEnv,
  home: string,
  joinPath: (...parts: string[]) => string = join
): string {
  if (env.AIDD_USER_CONFIG_DIR) return env.AIDD_USER_CONFIG_DIR;
  if (env.XDG_CONFIG_HOME) return joinPath(env.XDG_CONFIG_HOME, "aidd");
  return joinPath(home, ".config", "aidd");
}

export function userConfigDir(): string {
  return userConfigDirOf(process.env, homeDirResolver()());
}

export const MACHINE_PRIVATE_STORAGE_HOST: PrivateStorageHost = {
  platform: process.platform,
  env: process.env,
  run: (command, args) => {
    execFileSync(command, args, { stdio: ["ignore", "ignore", "pipe"] });
  },
};
