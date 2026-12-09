import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { TomlMarketplaceRefsReader } from "../../../../../src/contexts/host-registration/infrastructure/marketplace/toml-marketplace-refs-reader.js";
import { scratchDirectory } from "../../testing/scratch-directory.builder.js";

const disposers: (() => Promise<void>)[] = [];

afterEach(async () => {
  await Promise.all(disposers.splice(0).map((dispose) => dispose()));
});

async function readingOf(content: string | undefined) {
  const scratch = await scratchDirectory();
  disposers.push(scratch.dispose);
  const path = join(scratch.dir, "config.toml");
  if (content !== undefined) await writeFile(path, content);
  return { path, reading: await new TomlMarketplaceRefsReader(path).read() };
}

async function refsIn(
  content: string | undefined
): Promise<ReadonlyMap<string, string> | undefined> {
  return (await readingOf(content)).reading.refs;
}

describe("the ref each Git catalog was added at, read from a TOML config", () => {
  it("names only the tables that carry one", async () => {
    expect(
      await refsIn(
        '[marketplaces.pinned]\nsource_type = "git"\nref = "v1"\n\n[marketplaces.local]\nsource_type = "local"\n'
      )
    ).toEqual(new Map([["pinned", "v1"]]));
  });

  it("answers no ref from a missing file, which proves no pin", async () => {
    expect(await refsIn(undefined)).toEqual(new Map());
  });

  it("reads a file that is not TOML as unreadable, naming it and proving no pin", async () => {
    const { path, reading } = await readingOf("[marketplaces");

    expect(reading.refs).toBeUndefined();
    expect(reading.location).toBe(path);
    expect(reading.unreadable).toEqual(expect.any(String));
  });

  it("reads a config that cannot be opened as unreadable, not as absent", async () => {
    const scratch = await scratchDirectory();
    disposers.push(scratch.dispose);
    const path = join(scratch.dir, "config.toml");
    await mkdir(path);

    const reading = await new TomlMarketplaceRefsReader(path).read();

    expect(reading).toEqual({ location: path, unreadable: "EISDIR" });
  });
});
