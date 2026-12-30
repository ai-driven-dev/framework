/**
 * Runs a test file under the Windows path rules on any machine: `node:path` answers as
 * `path.win32`, rooted on a `C:` drive as on Windows, and `process.platform` reads "win32".
 * The disk stays the host's, so `node:fs` reads a Windows spelling of a host path as that path,
 * as Windows reads either separator. Limit: a hook loaded with `createRequire` and a child
 * process see the real path module.
 */
import { vi } from "vitest";

vi.mock("node:path", async (importOriginal) => {
  const path = await importOriginal<typeof import("node:path")>();
  // Node's win32 `relative` misreads two roots without a drive; on Windows every resolved path has one.
  const resolve = (...segments: string[]) => path.win32.resolve(`C:${process.cwd()}`, ...segments);
  const win32 = { ...path.win32, resolve };
  return { ...win32, default: win32, posix: path.posix, win32 };
});

type Call = (...args: unknown[]) => unknown;

function isCall(value: unknown): value is Call {
  return typeof value === "function";
}

function onHostDisk(value: unknown): unknown {
  return typeof value === "string" && /^(?:[A-Za-z]:)?\\(?!\\)/.test(value)
    ? value.replace(/^[A-Za-z]:/, "").replaceAll("\\", "/")
    : value;
}

function readingHostDisk(call: Call): Call {
  return Object.assign((...args: unknown[]) => call(...args.map(onHostDisk)), readsHostDisk(call));
}

/** The module, its lower-case functions (not its classes) taking a Windows path as the host's. */
function readsHostDisk(module: object): Record<string | symbol, unknown> {
  const keys = [...Object.keys(module), ...Object.getOwnPropertySymbols(module)];
  return Object.fromEntries(
    keys.map((key) => {
      const value: unknown = Reflect.get(module, key);
      const named = typeof key === "string" && /^[a-z]/.test(key);
      return [key, named && isCall(value) ? readingHostDisk(value) : value];
    })
  );
}

vi.mock("node:fs/promises", async (importOriginal) => {
  const fs = readsHostDisk(await importOriginal<object>());
  return { ...fs, default: fs };
});

vi.mock("node:fs", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs")>();
  const fs = { ...readsHostDisk(original), promises: readsHostDisk(original.promises) };
  return { ...fs, default: fs };
});

Object.defineProperty(process, "platform", { value: "win32" });
