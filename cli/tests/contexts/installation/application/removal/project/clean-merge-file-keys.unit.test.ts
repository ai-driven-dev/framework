import { describe, expect, it } from "vitest";
import {
  bundledSettingsAt,
  cleanMergeFileKeys,
  splitCoOwned,
} from "../../../../../../src/contexts/installation/application/removal/project/clean-merge-file-keys.js";
import { FileHash } from "../../../../../../src/shared/domain/file-hash.js";
import { InMemoryFileAdapter } from "../../../../../shared/testing/in-memory-file-adapter.fake.js";

const ROOT = "/project";
const FILE = "/project/.tool/mcp.json";
const at = { projectRoot: ROOT, bundledContentOf: () => null };

function entry(keys: readonly string[]) {
  const entries = Object.fromEntries(keys.map((key) => [key, FileHash.of(key)]));
  return { relativePath: ".tool/mcp.json", sectionKey: "servers", entries };
}

describe("cleaning the keys an install merged into a file", () => {
  it("keeps the keys the install did not merge and counts the file", async () => {
    const content = JSON.stringify({ servers: { mine: 1, theirs: 2 } });
    const fs = new InMemoryFileAdapter({ [FILE]: content }, [ROOT]);

    const count = await cleanMergeFileKeys(fs, [entry(["mine"])], at);

    expect(count).toBe(1);
    expect(JSON.parse(await fs.readFile(FILE))).toEqual({ servers: { theirs: 2 } });
  });

  it("deletes a file once its merged keys were all it held", async () => {
    const fs = new InMemoryFileAdapter({ [FILE]: JSON.stringify({ servers: { mine: 1 } }) }, [
      ROOT,
    ]);

    await cleanMergeFileKeys(fs, [entry(["mine"])], at);

    expect(await fs.fileExists(FILE)).toBe(false);
  });

  it("deletes a file when the install recorded no keys for it", async () => {
    const fs = new InMemoryFileAdapter({ [FILE]: "{}" }, [ROOT]);

    await cleanMergeFileKeys(fs, [entry([])], at);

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

    await cleanMergeFileKeys(fs, [merged], { projectRoot: ROOT, bundledContentOf: () => bundle });

    expect(JSON.parse(await fs.readFile(FILE))).toEqual({
      permissions: { allow: ["mine"], deny: ["mine"] },
    });
  });

  it("skips a file that is already gone", async () => {
    const fs = new InMemoryFileAdapter({}, [ROOT]);

    expect(await cleanMergeFileKeys(fs, [entry(["mine"])], at)).toBe(0);
  });
});

describe("finding what an install merged into a file", () => {
  const tool = {
    settingsFiles: () => [
      {
        writes: (path: string) => path === ".tool/settings.json",
        resolveStaticContent: (load?: (name: string) => unknown) =>
          JSON.stringify(load?.("settings.json")),
      },
    ],
    configAsset: (name: string) => (name === "settings.json" ? { content: { a: 1 } } : undefined),
  };

  it("answers the shipped content of the file the tool writes", () => {
    expect(bundledSettingsAt(tool, ".tool/settings.json")).toBe('{"a":1}');
  });

  it("answers null for a file the tool ships nothing to", () => {
    expect(bundledSettingsAt(tool, ".tool/other.json")).toBeNull();
  });
});

describe("the files an earlier release tracked whole", () => {
  it("are cleaned as merged files where the tool now ships content into them", () => {
    const shipsInto = (path: string) => (path === ".tool/settings.json" ? "{}" : null);
    const files = [{ relativePath: ".tool/settings.json" }, { relativePath: ".tool/run.js" }];

    expect(splitCoOwned(files, shipsInto)).toStrictEqual({
      whole: [{ relativePath: ".tool/run.js" }],
      coOwned: [{ relativePath: ".tool/settings.json", sectionKey: null, entries: {} }],
    });
  });
});
