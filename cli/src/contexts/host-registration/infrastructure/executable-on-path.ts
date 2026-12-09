import { accessSync, constants } from "node:fs";
import { pathRulesOf } from "../../../shared/domain/paths.model.js";

/** `plugin add` and `install` may fetch and cache a marketplace snapshot from a git remote. */
export const HOST_COMMAND_TIMEOUT_MS = 120000;

/** Injected so a test can describe a Windows machine from anywhere. */
export interface ExecutableLookup {
  readonly pathEnv: string | undefined;
  readonly pathExt: string | undefined;
  readonly platform: NodeJS.Platform;
  readonly isExecutable: (path: string) => boolean;
}

const DEFAULT_WINDOWS_PATHEXT = ".COM;.EXE;.BAT;.CMD";

/** On Windows a `claude` on `PATH` is `claude.cmd` or `claude.exe`, never `claude`. */
export function candidateExecutableNames(
  binary: string,
  platform: NodeJS.Platform,
  pathExt: string | undefined
): readonly string[] {
  if (platform !== "win32") return [binary];
  const exts = (pathExt ?? DEFAULT_WINDOWS_PATHEXT).split(";").filter((ext) => ext !== "");
  // PATHEXT is upper-case while the shim is `claude.cmd`: the lookup must not care.
  const spellings = [...new Set(exts.flatMap((ext) => [ext, ext.toLowerCase()]))];
  return [binary, ...spellings.map((ext) => `${binary}${ext}`)];
}

/** The first file on `PATH` the command resolves to, or `undefined` when none does. */
export function resolveExecutableOnPath(
  binary: string,
  lookup: ExecutableLookup
): string | undefined {
  const impl = pathRulesOf(lookup.platform);
  const dirs = (lookup.pathEnv ?? "").split(impl.delimiter).filter((dir) => dir !== "");
  const names = candidateExecutableNames(binary, lookup.platform, lookup.pathExt);
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = impl.join(dir, name);
      if (lookup.isExecutable(candidate)) return candidate;
    }
  }
  return undefined;
}

/** Node refuses to spawn a batch file directly; Windows runs it through its command interpreter. */
export function runsThroughShell(executable: string): boolean {
  return /\.(cmd|bat)$/i.test(executable);
}

/** Each argument is quoted when it holds a character `cmd.exe` would read as its own. */
export function windowsCommandLine(executable: string, args: readonly string[]): string {
  return [executable, ...args].map(quoteForCmd).join(" ");
}

function quoteForCmd(arg: string): string {
  if (arg !== "" && !/[\s"&|<>^()%!]/.test(arg)) return arg;
  return `"${arg.replaceAll('"', '""')}"`;
}

/** The lookup over `env`: the machine's own unless a host runs in an environment of its own. */
export function hostExecutableLookup(
  env: Readonly<Record<string, string | undefined>> = process.env
): ExecutableLookup {
  return {
    pathEnv: env.PATH,
    pathExt: env.PATHEXT,
    platform: process.platform,
    isExecutable: (path) => {
      // biome-ignore lint/plugin: a file that cannot be probed is not an executable
      try {
        accessSync(path, constants.X_OK);
        return true;
      } catch {
        return false;
      }
    },
  };
}
