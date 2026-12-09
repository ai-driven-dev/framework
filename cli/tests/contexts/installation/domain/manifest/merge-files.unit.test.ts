import { describe, expect, it } from "vitest";
import {
  parseMergeFileEntries,
  toMergeFileEntryData,
} from "../../../../../src/contexts/installation/domain/manifest/merge-files.js";
import { FileHash } from "../../../../../src/shared/domain/file-hash.js";

const HASH = "abc123abc123abc123abc123abc123ab";

describe("merge file entries", () => {
  it("serializes each entry hash to its value, saying each holds a value aidd shipped", () => {
    expect(
      toMergeFileEntryData([
        { relativePath: "a.json", sectionKey: "mcpServers", entries: { x: new FileHash(HASH) } },
      ])
    ).toEqual([
      {
        relativePath: "a.json",
        sectionKey: "mcpServers",
        entries: { x: HASH },
        ownership: "shipped-value",
      },
    ]);
  });

  it("parses each stored value back to a hash, keeping a null section", () => {
    const [parsed] = parseMergeFileEntries([
      {
        relativePath: "a.json",
        sectionKey: null,
        entries: { x: HASH },
        ownership: "shipped-value",
      },
    ]);

    expect(parsed.sectionKey).toBeNull();
    expect(parsed.entries.x).toBeInstanceOf(FileHash);
    expect(parsed.entries.x.value).toBe(HASH);
  });

  // A record without the marker may hold every key of the file, or each shipped key's merged
  // value: the person's values either way.
  it.each([
    ["a released CLI, every key", { model: HASH, mine: HASH }],
    ["a record without the marker, each shipped key's merged value", { model: HASH }],
  ])("reads entries %s recorded as unknown", (_, entries) => {
    const [parsed] = parseMergeFileEntries([{ relativePath: "a.json", sectionKey: null, entries }]);

    expect(parsed).toStrictEqual({ relativePath: "a.json", sectionKey: null, entries: {} });
  });
});
