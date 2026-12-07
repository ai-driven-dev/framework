import { describe, expect, it } from "vitest";
import { mergeJson } from "../../../../../src/contexts/installation/domain/merged-files/merge-json.js";
import { hashJsonEntries, readMergeEntries } from "../../../../../src/shared/domain/merge.js";

/** What an earlier install recorded: one hash per key, of the value it wrote. */
const recordedOf = (written: Record<string, unknown>) => hashJsonEntries(written);
const merge = (file: unknown, shipped: unknown, written: Record<string, unknown>) =>
  JSON.parse(
    mergeJson(JSON.stringify(file), JSON.stringify(shipped), {
      strategy: "user-prime",
      path: "s.json",
      recorded: recordedOf(written),
    })
  );

describe("merging what a new release ships over what an earlier one wrote", () => {
  it("moves a value aidd wrote and the person left alone to the new shipped value", () => {
    expect(merge({ approve: true }, { approve: false }, { approve: true })).toStrictEqual({
      approve: false,
    });
  });

  it("takes out a key aidd no longer ships while it still holds what aidd wrote", () => {
    expect(merge({ old: 1, mine: 2 }, {}, { old: 1 })).toStrictEqual({ mine: 2 });
    expect(merge({ old: 3, mine: 2 }, {}, { old: 1 })).toStrictEqual({ old: 3, mine: 2 });
  });

  it("takes out of a list an item aidd no longer ships, keeping the person's", () => {
    const written = readMergeEntries(JSON.stringify([{ k: "old" }]), null);
    if (!written.ok) throw new Error(written.reason);

    const merged = mergeJson(JSON.stringify([{ k: "old" }, { k: "mine" }]), '[{ "k": "new" }]', {
      strategy: "user-prime",
      path: "k.json",
      recorded: written.entries,
    });

    expect(JSON.parse(merged)).toStrictEqual([{ k: "mine" }, { k: "new" }]);
  });
});
