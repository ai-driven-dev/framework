import { appendFile, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CloneIdentity } from "../../../../../../src/contexts/telemetry/domain/consent/clone-identity.js";
import { ConsentHistoryAdapter } from "../../../../../../src/contexts/telemetry/infrastructure/storage/consent/consent-history-adapter.js";
import { machinePrivateStorage } from "../../../../../shared/testing/machine-private-storage.builder.js";
import { removeTree } from "../../../../../shared/testing/remove-tree.builder.js";
import { FailingPrivateStorage } from "../../../testing/failing-private-storage.fake.js";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "aidd-resolutions-"));
});
afterEach(async () => {
  await removeTree(root);
});

const CLONE: CloneIdentity = {
  path: "/a/.git",
  dev: "16",
  ino: "99",
  birthtimeMs: 1_700_000_000_000,
};

describe("the consent history", () => {
  const history = () => new ConsentHistoryAdapter(join(root, "ledger"), machinePrivateStorage());

  it("tells the caller when the storage refuses the event, and keeps nothing of it", async () => {
    const refusing = new ConsentHistoryAdapter(
      join(root, "ledger"),
      new FailingPrivateStorage(new Error("disk full"))
    );
    await expect(
      refusing.append({ kind: "open", token: "t1", clone: CLONE, at: "2026-10-01T00:00:00.000Z" })
    ).rejects.toThrow("disk full");
    expect((await refusing.read()).events).toEqual([]);
  });

  it("creates nothing when read before anything is written", async () => {
    await history().read();
    await expect(readFile(join(root, "ledger", "consents.jsonl"), "utf8")).rejects.toThrow();
  });

  it("drops a last line a crash left unterminated before the next event, so it is never terminated into damage", async () => {
    const file = join(root, "ledger", "consents.jsonl");
    await history().append({
      kind: "open",
      token: "t1",
      clone: CLONE,
      at: "2026-10-01T00:00:00.000Z",
    });
    await appendFile(file, '{"token":"t1","clo');
    expect(await history().read()).toMatchObject({ damaged: false });
    await history().append({ kind: "close", token: "t1", at: "2026-10-02T00:00:00.000Z" });
    const records = await history().read();
    expect(records.damaged).toBe(false);
    expect(records.events.map((event) => event.kind)).toEqual(["open", "close"]);
    const lines = (await readFile(file, "utf8")).split("\n").filter(Boolean);
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(() => JSON.parse(line)).not.toThrow();
  });

  it("rewrites nothing to append after a last line that is whole: a hook may be appending", async () => {
    const storage = machinePrivateStorage();
    const replaced: string[] = [];
    const replace = storage.replace.bind(storage);
    storage.replace = (path, content) => {
      replaced.push(path);
      return replace(path, content);
    };
    const counted = new ConsentHistoryAdapter(join(root, "ledger"), storage);
    await counted.append({
      kind: "open",
      token: "t1",
      clone: CLONE,
      at: "2026-10-01T00:00:00.000Z",
    });
    await counted.append({ kind: "close", token: "t1", at: "2026-10-02T00:00:00.000Z" });
    expect(replaced).toEqual([]);
  });

  it("says a line that is not exactly an event damaged the file, and still reads the rest", async () => {
    await history().append({
      kind: "open",
      token: "t1",
      clone: CLONE,
      at: "2026-10-01T00:00:00.000Z",
    });
    const file = join(root, "ledger", "consents.jsonl");
    await writeFile(file, `${await readFile(file, "utf8")}{broken\n`);
    await history().append({ kind: "close", token: "t1", at: "2026-10-03T00:00:00.000Z" });
    const records = await history().read();
    expect(records.damaged).toBe(true);
    expect(records.events.map((event) => event.kind)).toEqual(["open", "close"]);
  });

  it("reads a line another process appended, the hooks among them, in the format they write", async () => {
    await history().append({
      kind: "open",
      token: "t1",
      clone: CLONE,
      at: "2026-10-01T00:00:00.000Z",
    });
    const file = join(root, "ledger", "consents.jsonl");
    await writeFile(
      file,
      `${await readFile(file, "utf8")}{"token":"t1","close":"2026-10-02T00:00:00.000Z"}\n`
    );
    expect((await history().read()).events.at(-1)).toEqual({
      kind: "close",
      token: "t1",
      at: "2026-10-02T00:00:00.000Z",
    });
  });
});
