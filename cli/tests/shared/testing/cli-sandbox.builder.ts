import { execFile } from "node:child_process";
import {
  accessSync,
  constants,
  copyFileSync,
  existsSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { copyFile, cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { afterAll, inject } from "vitest";
import { environmentWithoutGitVariables as withoutGitEnv } from "../../../src/contexts/telemetry/domain/resolution/git-environment.js";

export const execFileAsync = promisify(execFile);

/** No fallback to `dist/cli.js`: shared across concurrent runs, it may be another run's binary. */
function resolveCliPath(): string {
  const cliPath = inject("cliPath");
  if (!cliPath) {
    throw new Error(
      "cliPath is unset: tests/setup/global-setup.ts did not run. Run these tests through " +
        "the e2e or golden vitest project (`pnpm test:e2e`, `pnpm test:golden`, or " +
        "`vitest run --project e2e --project golden`)."
    );
  }
  return cliPath;
}

let cachedCliPath: string | undefined;

/** Resolved on first use: `inject()` at import time kills collection outside the e2e project. */
export function cliPath(): string {
  cachedCliPath ??= resolveCliPath();
  return cachedCliPath;
}
export const FRAMEWORK_PATH = resolve(process.cwd(), "tests/fixtures/framework");

export async function createTestEnv(prefix: string): Promise<{
  tempDir: string;
  projectDir: string;
  fakeHome: string;
  cleanup: () => Promise<void>;
}> {
  // `realpath`: `tmpdir()` gives a Windows 8.3 name or a macOS symlink the CLI resolves.
  const tempDir = await realpath(await mkdtemp(join(tmpdir(), `aidd-e2e-${prefix}-`)));
  const projectDir = join(tempDir, "project");
  const fakeHome = join(tempDir, "home");
  await mkdir(projectDir, { recursive: true });
  await mkdir(fakeHome, { recursive: true });
  // Mirror ~/.gitconfig so git keeps its identity and credential helpers under the sandboxed HOME.
  const realGitconfig = join(homedir(), ".gitconfig");
  if (existsSync(realGitconfig)) {
    await copyFile(realGitconfig, join(fakeHome, ".gitconfig"));
  }
  return {
    tempDir,
    projectDir,
    fakeHome,
    cleanup: () => rm(tempDir, { recursive: true, force: true }),
  };
}

/** A tool's own command registers marketplaces when its binary exists: machine-dependent output. */
const DRIVABLE_TOOL_BINARIES = ["opencode", "claude", "codex", "copilot", "cursor-agent"];

let isolatedNodeDir: string | undefined;
afterAll(() => {
  if (isolatedNodeDir) rmSync(isolatedNodeDir, { recursive: true, force: true });
  isolatedNodeDir = undefined;
});

function sandboxNodeDir(nodeDir: string): string {
  if (withoutDrivableToolBinary(nodeDir) && !hasExecutable(nodeDir, "aidd")) return nodeDir;
  if (!isolatedNodeDir) {
    isolatedNodeDir = mkdtempSync(join(tmpdir(), "aidd-e2e-node-"));
    const target = join(isolatedNodeDir, process.platform === "win32" ? "node.exe" : "node");
    if (process.platform === "win32") copyFileSync(process.execPath, target);
    else symlinkSync(process.execPath, target);
  }
  return isolatedNodeDir;
}

/** By what a directory holds, not a keep-list: `node` and `copilot` share a Homebrew bin. */
function withoutDrivableToolBinary(dir: string): boolean {
  return DRIVABLE_TOOL_BINARIES.every((binary) => {
    try {
      accessSync(join(dir, binary), constants.X_OK);
      return false;
    } catch {
      return true;
    }
  });
}

function hasExecutable(dir: string, name: string): boolean {
  const exeName = process.platform === "win32" ? `${name}.exe` : name;
  return existsSync(join(dir, exeName));
}

/** Skips, never stops at, a directory with `git` and a linked `aidd`: it readmits the binary. */
function findGitDirWithoutAidd(): string | undefined {
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (dir === "") continue;
    if (hasExecutable(dir, "git") && !hasExecutable(dir, "aidd")) return dir;
  }
  return undefined;
}

/** Git finds a hook's shebang shell on `PATH`: carry one, chosen by directory contents. */
export function shellDirsWithoutAidd(
  pathDirs: readonly string[],
  holds: (dir: string, name: string) => boolean = hasExecutable
): readonly string[] {
  return [...new Set(pathDirs.filter((dir) => holds(dir, "sh") && !holds(dir, "aidd")))];
}

export interface PathWithoutAiddInputs {
  readonly platform: NodeJS.Platform;
  readonly nodeDir: string;
  readonly gitDir: string | undefined;
  readonly systemRoot: string;
  readonly pathDirs: readonly string[];
  readonly holds: (dir: string, name: string) => boolean;
}

/** Pure so the Windows shape can be asserted from any platform. */
export function pathDirsWithoutAidd({
  platform,
  nodeDir,
  gitDir,
  systemRoot,
  pathDirs,
  holds,
}: PathWithoutAiddInputs): readonly string[] {
  const dirs = [nodeDir];
  if (gitDir) dirs.push(gitDir);
  if (platform === "win32") {
    dirs.push(...shellDirsWithoutAidd(pathDirs, holds), join(systemRoot, "System32"), systemRoot);
  } else {
    dirs.push("/usr/bin", "/bin");
  }
  return dirs;
}

/** Without the filter a tool shipped into `/usr/bin` stays reachable. */
const REACHABLE_BINARIES = ["node", "git", "gh"] as const;

const reachableBinDirs = new Map<string, string>();

function reachableBinDir(dirs: readonly string[]): string | undefined {
  if (process.platform === "win32") return undefined;

  const key = dirs.join(delimiter);
  const cached = reachableBinDirs.get(key);
  if (cached) return cached;

  const dir = mkdtempSync(join(tmpdir(), "aidd-sandbox-bin-"));
  for (const binary of REACHABLE_BINARIES) {
    const source =
      binary === "node" ? process.execPath : dirs.map((d) => join(d, binary)).find(existsSync);
    if (source) symlinkSync(source, join(dir, binary));
  }

  reachableBinDirs.set(key, dir);
  return dir;
}

type PathOverrides = Partial<Pick<PathWithoutAiddInputs, "nodeDir" | "gitDir" | "pathDirs">>;

function resolvedPathInputs(overrides: PathOverrides = {}): {
  pathDirs: readonly string[];
  nodeDir: string;
  gitDir: string | undefined;
} {
  const { pathDirs = (process.env.PATH ?? "").split(delimiter).filter(Boolean) } = overrides;
  const { nodeDir = dirname(process.execPath) } = overrides;
  const gitDir = "gitDir" in overrides ? overrides.gitDir : findGitDirWithoutAidd();
  return { pathDirs, nodeDir, gitDir };
}

export function pathWithoutAidd(overrides?: PathOverrides): string {
  const { pathDirs, nodeDir, gitDir } = resolvedPathInputs(overrides);

  const kept = pathDirsWithoutAidd({
    platform: process.platform,
    nodeDir: process.platform === "win32" ? sandboxNodeDir(nodeDir) : nodeDir,
    gitDir,
    systemRoot: process.env.SystemRoot ?? process.env.windir ?? "C:\\Windows",
    pathDirs,
    holds: hasExecutable,
  }).filter(withoutDrivableToolBinary);

  const linked = reachableBinDir([nodeDir, ...(gitDir ? [gitDir] : []), ...pathDirs]);
  return (linked ? [linked, ...kept] : kept).join(delimiter);
}

export async function copyFixtureTree(sourceDir: string, destDir: string): Promise<void> {
  await cp(sourceDir, destDir, { recursive: true });
}

export function sandboxedEnv(
  fakeHome: string,
  extra?: Record<string, string>,
  options?: { realHome?: boolean }
): NodeJS.ProcessEnv {
  // A minimal PATH: the OpenCode reader waits up to 10s for an `opencode` binary.
  const base: NodeJS.ProcessEnv = {
    ...withoutGitEnv(process.env),
    PATH: pathWithoutAidd(),
    Path: pathWithoutAidd(),
  };
  // Host session variables must not leak into the child, or a Claude fixture reads as Codex.
  delete base.CODEX_THREAD_ID;
  delete base.CLAUDE_CODE_SESSION_ID;
  // Claude reads user settings here, `setup --provider` writes there: kept, it edits the runner's.
  delete base.CLAUDE_CONFIG_DIR;
  if (options?.realHome) {
    return { ...base, ...extra, AIDD_USER_CONFIG_DIR: join(fakeHome, ".config", "aidd") };
  }
  return {
    ...base,
    // Defaults before `extra`: a caller may change them; the sandbox's home variables come after.
    AIDD_USER_CONFIG_DIR: join(fakeHome, ".config", "aidd"),
    // The check asks GitHub for the latest release: stderr would change with every publish.
    AIDD_SKIP_UPDATE_CHECK: "1",
    // Codex reads `CODEX_HOME` before `HOME`, and so does the telemetry reader of its sessions.
    CODEX_HOME: join(fakeHome, ".codex"),
    ...extra,
    // Windows reads `Path` and an in-process run folds both spellings: a caller's `PATH` must win.
    ...(extra?.PATH === undefined ? {} : { Path: extra.PATH }),
    HOME: fakeHome,
    XDG_CONFIG_HOME: join(fakeHome, ".config"),
    // `HOME` alone only sandboxes POSIX: Windows reads `USERPROFILE` and `APPDATA`.
    USERPROFILE: fakeHome,
    APPDATA: join(fakeHome, "AppData", "Roaming"),
  };
}

export async function runCli(
  args: string[],
  cwd: string,
  fakeHome: string,
  options?: { realHome?: boolean; env?: Record<string, string> }
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const env = sandboxedEnv(fakeHome, options?.env, options);
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, [cliPath(), ...args], {
      cwd,
      env,
    });
    return { stdout, stderr, exitCode: 0 };
  } catch (error) {
    const { stdout, stderr, code } = failedRunOf(error);
    return { stdout, stderr, exitCode: code ?? 1 };
  }
}

/** A bare shell script is not executable on Windows: `PATH` holds a `.cmd` shim. */
export async function writeFakeToolBinary(
  binDir: string,
  name: string,
  logFile: string
): Promise<void> {
  await mkdir(binDir, { recursive: true });
  if (process.platform === "win32") {
    await writeFile(
      join(binDir, `${name}.cmd`),
      `@echo off\r\necho %* >> "${logFile}"\r\nexit /b 0\r\n`
    );
    return;
  }
  await writeFile(join(binDir, name), `#!/bin/sh\necho "$@" >> "${logFile}"\nexit 0\n`, {
    mode: 0o755,
  });
}

/** A child cannot get another clock: after `on`, intervals move back to `since`. */
export async function backdateConsent(
  telemetryDir: string,
  since = "2026-09-01T00:00:00.000Z"
): Promise<void> {
  const file = join(telemetryDir, "ledger", "consents.jsonl");
  const lines = (await readFile(file, "utf8")).split("\n").filter((line) => line !== "");
  const moved = lines.map((line) => {
    const event = JSON.parse(line) as Record<string, unknown>;
    return JSON.stringify("open" in event ? { ...event, open: since } : event);
  });
  await writeFile(file, `${moved.join("\n")}\n`);
}

/** The output of a failed run, and its exit code when it has one. */
export function failedRunOf(error: unknown): {
  stdout: string;
  stderr: string;
  code: number | undefined;
} {
  const field = (key: string): unknown =>
    typeof error === "object" && error !== null && key in error
      ? Reflect.get(error, key)
      : undefined;
  const stdout = field("stdout");
  const stderr = field("stderr");
  const code = field("code");
  return {
    stdout: typeof stdout === "string" ? stdout : "",
    stderr: typeof stderr === "string" ? stderr : "",
    code: typeof code === "number" ? code : undefined,
  };
}
