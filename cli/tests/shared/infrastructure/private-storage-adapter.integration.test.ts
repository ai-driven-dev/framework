import { readdirSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, toNamespacedPath } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PrivateStorageAdapter,
  type PrivateStorageHost,
} from "../../../src/shared/infrastructure/private-storage-adapter.js";
import { machinePrivateStorage } from "../testing/machine-private-storage.builder.js";
import { removeTree } from "../testing/remove-tree.builder.js";

const posix = process.platform === "win32" ? it.skip : it;
let dir: string;
const storage = machinePrivateStorage();

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "aidd-private-storage-"));
});
afterEach(async () => {
  await removeTree(dir);
});

async function mode(path: string): Promise<number> {
  return (await stat(path)).mode & 0o777;
}

describe("a private directory", () => {
  posix("is made readable by its owner alone", async () => {
    const target = join(dir, "a", "ledger");
    await storage.ensureDirectory(target);
    expect(await mode(target)).toBe(0o700);
    expect(await mode(join(dir, "a"))).toBe(0o700);
  });

  posix("is tightened when it already exists with a wider mode", async () => {
    const target = join(dir, "ledger");
    await mkdir(target, { mode: 0o755 });
    await chmod(target, 0o755);
    await storage.ensureDirectory(target);
    expect(await mode(target)).toBe(0o700);
  });

  it("can be ensured twice", async () => {
    await storage.ensureDirectory(join(dir, "x"));
    await expect(storage.ensureDirectory(join(dir, "x"))).resolves.toBeUndefined();
  });
});

describe("a private directory on Windows", () => {
  function windows(env: NodeJS.ProcessEnv, fail?: Error) {
    const calls: { command: string; args: readonly string[] }[] = [];
    const host: PrivateStorageHost = {
      platform: "win32",
      env,
      run: (command, args) => {
        calls.push({ command, args });
        if (fail !== undefined) throw fail;
      },
    };
    return { calls, storage: new PrivateStorageAdapter(host) };
  }

  it("cuts the first directory it created off from inheritance and grants it to the account", async () => {
    const { calls, storage: onWindows } = windows({ USERNAME: "someone" });
    await onWindows.ensureDirectory(join(dir, "a", "ledger"));
    expect(calls).toEqual([
      {
        command: "icacls",
        // On Windows, mkdir names what it created in the `\\?\` namespace.
        args: [toNamespacedPath(join(dir, "a")), "/inheritance:r", "/grant:r", "someone:(OI)(CI)F"],
      },
    ]);
  });

  it("leaves a directory that already existed as it is", async () => {
    const { calls, storage: onWindows } = windows({ USERNAME: "someone" });
    await mkdir(join(dir, "ledger"));
    await onWindows.ensureDirectory(join(dir, "ledger"));
    expect(calls).toEqual([]);
  });

  it.each([
    ["unset", {}],
    ["empty", { USERNAME: "" }],
  ])("refuses when USERNAME is %s, granting nobody", async (_, env) => {
    const { calls, storage: onWindows } = windows(env);
    const target = join(dir, "ledger");
    await expect(onWindows.ensureDirectory(target)).rejects.toThrow(
      `Failed to restrict ${toNamespacedPath(target)} to its owner: USERNAME is not set, so no account can be granted access`
    );
    expect(calls).toEqual([]);
  });

  it("says which directory it could not restrict, and why", async () => {
    const { storage: onWindows } = windows({ USERNAME: "someone" }, new Error("access denied"));
    const target = join(dir, "ledger");
    await expect(onWindows.ensureDirectory(target)).rejects.toThrow(
      `Failed to restrict ${toNamespacedPath(target)} to its owner: access denied`
    );
  });

  it("names a refusal that is not an Error", async () => {
    const host: PrivateStorageHost = {
      platform: "win32",
      env: { USERNAME: "someone" },
      run: () => {
        throw "exit 5";
      },
    };
    const target = join(dir, "ledger");
    await expect(new PrivateStorageAdapter(host).ensureDirectory(target)).rejects.toThrow(
      `Failed to restrict ${toNamespacedPath(target)} to its owner: exit 5`
    );
  });

  posix("does not set a POSIX mode there", async () => {
    const { storage: onWindows } = windows({ USERNAME: "someone" });
    const target = join(dir, "ledger");
    await mkdir(target, { mode: 0o755 });
    await chmod(target, 0o755);
    await onWindows.ensureDirectory(target);
    expect(await mode(target)).toBe(0o755);
  });
});

describe("a private directory on the machine itself, as Windows", () => {
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  if (platform === undefined) throw new Error("process has no platform");

  afterEach(() => {
    Object.defineProperty(process, "platform", platform);
    vi.doUnmock("node:child_process");
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("runs icacls with its output kept off the terminal", async () => {
    const execFileSync = vi.fn();
    vi.resetModules();
    vi.doMock("node:child_process", () => ({ execFileSync }));
    vi.stubEnv("USERNAME", "someone");
    Object.defineProperty(process, "platform", { value: "win32" });
    const { MACHINE_PRIVATE_STORAGE_HOST } = await import(
      "../../../src/composition/user-config-dir.js"
    );

    await new PrivateStorageAdapter(MACHINE_PRIVATE_STORAGE_HOST).ensureDirectory(
      join(dir, "ledger")
    );

    expect(execFileSync).toHaveBeenCalledWith(
      "icacls",
      [toNamespacedPath(join(dir, "ledger")), "/inheritance:r", "/grant:r", "someone:(OI)(CI)F"],
      { stdio: ["ignore", "ignore", "pipe"] }
    );
  });
});

describe("replacing a file", () => {
  it("leaves exactly the new content and no temporary file", async () => {
    const path = join(dir, "f.json");
    await writeFile(path, "old");
    await storage.replace(path, "nouvelle étape");
    expect(await readFile(path, "utf8")).toBe("nouvelle étape");
    expect(await readdir(dir)).toEqual(["f.json"]);
  });

  posix("creates a file readable by its owner alone", async () => {
    const path = join(dir, "f.json");
    await storage.replace(path, "x");
    expect(await mode(path)).toBe(0o600);
  });

  it("leaves what was there, and no temporary file, when it cannot write", async () => {
    const path = join(dir, "missing", "f.json");
    await expect(storage.replace(path, "x")).rejects.toThrow();
    expect(await readdir(dir)).toEqual([]);
  });

  it("reports the write that failed, not the cleanup of a temporary that never existed", async () => {
    const path = join(dir, "missing", "f.json");

    await expect(storage.replace(path, "x")).rejects.toMatchObject({ syscall: "open" });
  });
});

describe("reading a file", () => {
  it("returns what it holds", async () => {
    const path = join(dir, "f.json");
    await writeFile(path, "nouvelle étape");
    expect(await storage.read(path)).toBe("nouvelle étape");
  });

  it("returns nothing for a file that is not there", async () => {
    expect(await storage.read(join(dir, "missing.json"))).toBeUndefined();
  });

  // Only absence reads as nothing: a caller reading, changing and replacing would otherwise
  // overwrite what it could not read.
  it("fails for a path it cannot read rather than reading nothing", async () => {
    await expect(storage.read(dir)).rejects.toThrow(/EISDIR/);
  });
});

describe("appending to a file", () => {
  it("creates it", async () => {
    const path = join(dir, "a.jsonl");
    await storage.append(path, "one\n");
    expect(await readFile(path, "utf8")).toBe("one\n");
  });

  posix("leaves no file handle open once it has appended", async () => {
    const path = join(dir, "a.jsonl");
    const before = readdirSync("/dev/fd").length;
    for (let i = 0; i < 20; i++) await storage.append(path, "one\n");
    expect(readdirSync("/dev/fd").length).toBeLessThan(before + 10);
  });

  posix("creates it readable by its owner alone", async () => {
    const path = join(dir, "a.jsonl");
    await storage.append(path, "one\n");
    expect(await mode(path)).toBe(0o600);
  });

  it("adds after what is there", async () => {
    const path = join(dir, "a.jsonl");
    await writeFile(path, "one\n");
    await storage.append(path, "two\n");
    expect(await readFile(path, "utf8")).toBe("one\ntwo\n");
  });

  it("starts a new line when a crash left the last one without its newline", async () => {
    const path = join(dir, "a.jsonl");
    await writeFile(path, '{"torn":');
    await storage.append(path, "two\n");
    expect(await readFile(path, "utf8")).toBe('{"torn":\ntwo\n');
  });

  it("adds nothing before the first line of an empty file", async () => {
    const path = join(dir, "a.jsonl");
    await writeFile(path, "");
    await storage.append(path, "one\n");
    expect(await readFile(path, "utf8")).toBe("one\n");
  });
});
