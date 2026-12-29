import { describe, expect, it } from "vitest";
import {
  bundledSettingsAt,
  cleanMergeFileKeys,
} from "../../../../../../src/contexts/installation/application/removal/project/clean-merge-file-keys.js";
import { FileHash } from "../../../../../../src/shared/domain/file-hash.js";
import { hashJsonEntries } from "../../../../../../src/shared/domain/merge.js";
import { InMemoryFileAdapter } from "../../../../../shared/testing/in-memory-file-adapter.fake.js";
import { mergingFiles } from "../../../../../shared/testing/merging-files.builder.js";

const ROOT = "/project";
const FILE = "/project/.tool/mcp.json";
const at = { projectRoot: ROOT, bundledContentOf: () => null };

/** What an install recorded: the hash of the value it wrote under each key. */
function entry(written: Record<string, unknown>) {
  return {
    relativePath: ".tool/mcp.json",
    sectionKey: "servers",
    entries: hashJsonEntries(written),
  };
}

describe("cleaning the keys an install merged into a file", () => {
  it("keeps the keys the install did not merge and counts the file", async () => {
    const content = JSON.stringify({ servers: { mine: 1, theirs: 2 } });
    const fs = new InMemoryFileAdapter({ [FILE]: content }, [ROOT]);

    const count = await cleanMergeFileKeys(mergingFiles(fs), [entry({ mine: 1 })], at);

    expect(count).toBe(1);
    expect(JSON.parse(await fs.readFile(FILE))).toEqual({ servers: { theirs: 2 } });
  });

  it("deletes a file once its merged keys were all it held", async () => {
    const fs = new InMemoryFileAdapter({ [FILE]: JSON.stringify({ servers: { mine: 1 } }) }, [
      ROOT,
    ]);

    await cleanMergeFileKeys(mergingFiles(fs), [entry({ mine: 1 })], at);

    expect(await fs.fileExists(FILE)).toBe(false);
  });

  it("deletes a file when the install recorded no keys for it", async () => {
    const fs = new InMemoryFileAdapter({ [FILE]: "{}" }, [ROOT]);

    await cleanMergeFileKeys(mergingFiles(fs), [entry({})], at);

    expect(await fs.fileExists(FILE)).toBe(false);
  });

  it("takes out only what the bundle shipped when the install ships one for the file", async () => {
    const bundle = JSON.stringify({ permissions: { deny: ["shipped"] } });
    const fs = new InMemoryFileAdapter(
      {
        [FILE]: JSON.stringify({ permissions: { allow: ["mine"], deny: ["shipped", "mine"] } }),
      },
      [ROOT]
    );
    const merged = {
      relativePath: ".tool/mcp.json",
      sectionKey: null,
      entries: { permissions: FileHash.of("p") },
    };

    await cleanMergeFileKeys(mergingFiles(fs), [merged], {
      projectRoot: ROOT,
      bundledContentOf: () => bundle,
    });

    expect(JSON.parse(await fs.readFile(FILE))).toEqual({
      permissions: { allow: ["mine"], deny: ["mine"] },
    });
  });

  it("skips a file that is already gone", async () => {
    const fs = new InMemoryFileAdapter({}, [ROOT]);

    expect(await cleanMergeFileKeys(mergingFiles(fs), [entry({ mine: 1 })], at)).toBe(0);
  });
});

describe("finding what an install merged into a file", () => {
  const tool = {
    settingsFiles: () => [{ writes: (path: string) => path === ".tool/settings.json" }],
    configAssets: () => [
      { content: { a: 1 }, delivery: "section" as const, destination: ".tool/settings.json" },
      { content: "bridge", delivery: "runtime" as const, destination: ".tool/other.json" },
    ],
  };

  it("answers the content shipped where the tool's settings section writes, by destination", () => {
    expect(bundledSettingsAt(tool, ".tool/settings.json")).toBe('{"a":1}');
  });

  it("answers null for a file the tool merges nothing into", () => {
    expect(bundledSettingsAt(tool, ".tool/other.json")).toBeNull();
  });
});
