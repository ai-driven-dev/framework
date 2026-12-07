import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { TomlMarketplaceRefsReader } from "../../../../../src/contexts/host-registration/infrastructure/marketplace/toml-marketplace-refs-reader.js";
import { scratchDirectory } from "../../testing/scratch-directory.builder.js";

const disposers: (() => Promise<void>)[] = [];

afterEach(async () => {
  await Promise.all(disposers.splice(0).map((dispose) => dispose()));
});

async function refsIn(content: string | undefined): Promise<ReadonlyMap<string, string>> {
  const scratch = await scratchDirectory();
  disposers.push(scratch.dispose);
  const path = join(scratch.dir, "config.toml");
  if (content !== undefined) await writeFile(path, content);
  return new TomlMarketplaceRefsReader(path).read();
}

describe("the ref each Git catalog was added at, read from a TOML config", () => {
  it("names only the tables that carry one", async () => {
    expect(
      await refsIn(
        '[marketplaces.pinned]\nsource_type = "git"\nref = "v1"\n\n[marketplaces.local]\nsource_type = "local"\n'
      )
    ).toEqual(new Map([["pinned", "v1"]]));
  });

  it.each([
    ["a missing file", undefined],
    ["a file that is not TOML", "[marketplaces"],
  ])("answers no ref from %s", async (_case, content) => {
    expect(await refsIn(content)).toEqual(new Map());
  });
});
