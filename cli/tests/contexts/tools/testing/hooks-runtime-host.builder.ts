import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { expect, vi } from "vitest";
import {
  type CapturedSample,
  capturedSample,
  capturedSamples,
  SCRUBBED_PROJECT,
} from "./hook-payload-captures.builder.js";

// Beside this package, never the repository's: a mutation run mutates its own copy.
export const RUNTIME = join(import.meta.dirname, "..", "..", "..", "..", "assets", "hooks-runtime");
export const HOSTS = [
  "claude",
  "codex",
  "copilot",
  "cursor",
  "antigravity",
  "kiro",
  "kimi",
  "bridge",
] as const;

const require = createRequire(import.meta.url);
export const fs = require("node:fs") as typeof import("node:fs");

interface NeutralEvent {
  readonly host: string;
  readonly event: string;
  readonly files: readonly { readonly path: string; readonly content?: string }[];
  readonly command?: string;
  readonly stopActive: boolean;
  readonly sessionId: string | null;
  readonly agentId?: string;
  readonly runningAgents?: readonly string[];
  readonly cwd: string;
  readonly raw: unknown;
}

interface Adapter {
  /** Answers the verdict `hook` returns, its text from what `messages` loads. */
  run(hook: (event: NeutralEvent) => unknown, messages?: () => Record<string, string>): void;
  readEvent(): NeutralEvent | undefined;
  answer(answer: { text?: string; person?: string }): void;
  continueTurn(text: string): void;
  refuse(reason: string): void;
  ownFolder(folder: string, create: boolean): boolean;
  hooksFolder(name: string, create: boolean): string | null;
}

export function samples(file: string): readonly CapturedSample[] {
  return capturedSamples(file);
}

export function sample(file: string, index: number): CapturedSample {
  return capturedSample(file, (_, at) => at === index, `sample ${index}`);
}

/** A fresh copy of the adapter, as each hook process loads it once. */
export function load(host: string): Adapter {
  return loadAt(join(RUNTIME, `host-${host}.cjs`));
}

/** A fresh copy of the adapter file at `path`, wherever a plugin carries it. */
export function loadAt(path: string): Adapter {
  delete require.cache[require.resolve(path)];
  return require(path) as Adapter;
}

/** What the adapter printed since the last `restoreHostIo`. */
export const printed: string[] = [];
/** What it wrote to standard error over the same span. */
export const printedErr: string[] = [];
const exitCodeBefore = process.exitCode;

/** Puts back the spied reads and writes, the exit code, and forgets what was printed. */
export function restoreHostIo(): void {
  vi.restoreAllMocks();
  printed.length = 0;
  printedErr.length = 0;
  process.exitCode = exitCodeBefore;
}

/** What one read of a stdin that does not wait throws while the host has written nothing more. */
export const notYet = (): Error => Object.assign(new Error("not ready"), { code: "EAGAIN" });

/** Hands the adapter the host's stdin, one read per item, and collects what it prints. */
export function given(...reads: readonly (string | Error)[]): void {
  const left = [...reads];
  vi.spyOn(fs, "readSync").mockImplementation(((_file: number, buffer: Buffer) => {
    const next = left.shift() ?? "";
    if (next instanceof Error) throw next;
    return buffer.write(next);
  }) as typeof fs.readSync);
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => {
    printed.push(String(chunk));
    return true;
  });
  vi.spyOn(process.stderr, "write").mockImplementation((chunk: unknown) => {
    printedErr.push(String(chunk));
    return true;
  });
}

export function read(host: string, payload: unknown): { adapter: Adapter; event?: NeutralEvent } {
  const adapter = load(host);
  given(JSON.stringify(payload));
  return { adapter, event: adapter.readEvent() };
}

export function output(): unknown {
  expect(printed).toHaveLength(1);
  return JSON.parse(printed[0] as string);
}

export const CWD = SCRUBBED_PROJECT;
// Adapters resolve against the session folder, giving a drive-rooted path on Windows.
export const at = (relative: string): string => resolve(CWD, relative);
export const NOTES = at("notes.md");
