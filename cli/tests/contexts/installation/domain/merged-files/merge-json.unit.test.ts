import { describe, expect, it } from "vitest";
import { mergeJson } from "../../../../../src/contexts/installation/domain/merged-files/merge-json.js";
import { hashJsonEntries, readMergeEntries } from "../../../../../src/shared/domain/merge.js";
import { saying } from "../../../../shared/testing/saying.builder.js";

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

const mergedWith =
  (strategy: "framework-prime" | "user-prime", existing: unknown) => (shipped: string) =>
    JSON.parse(
      mergeJson(existing === null ? null : JSON.stringify(existing), shipped, {
        strategy,
        path: "s.json",
        recorded: {},
      })
    );

describe("merging the shipped content into what a file holds", () => {
  it("is the shipped content when there is no file", () => {
    expect(mergedWith("framework-prime", null)('{"key":"value"}')).toStrictEqual({ key: "value" });
  });

  it("keeps the keys the shipped content lacks and adds the ones the file lacks", () => {
    for (const strategy of ["framework-prime", "user-prime"] as const) {
      expect(mergedWith(strategy, { existing: "data" })('{"added":1}')).toStrictEqual({
        existing: "data",
        added: 1,
      });
    }
  });

  it("lets the side the strategy names win a conflict", () => {
    expect(mergedWith("framework-prime", { key: "old" })('{"key":"new"}')).toStrictEqual({
      key: "new",
    });
    expect(mergedWith("user-prime", { key: "mine" })('{"key":"new"}')).toStrictEqual({
      key: "mine",
    });
  });

  it("merges nested objects key by key", () => {
    expect(
      mergedWith("framework-prime", { outer: { a: 1, b: 2 } })('{"outer":{"b":99,"c":3}}')
    ).toStrictEqual({ outer: { a: 1, b: 99, c: 3 } });
  });

  it("keeps a list in the file's order and appends only the items it lacks", () => {
    expect(
      mergedWith("user-prime", { list: ["mine", "shared"] })('{"list":["shared","new"]}')
    ).toStrictEqual({ list: ["mine", "shared", "new"] });
    expect(
      mergedWith("user-prime", [{ key: "mine" }, { key: "shared" }])(
        '[{"key":"shared"},{"key":"new"}]'
      )
    ).toStrictEqual([{ key: "mine" }, { key: "shared" }, { key: "new" }]);
  });

  it("does not repeat an object item the file holds, whatever order its keys are written in", () => {
    expect(
      mergedWith("user-prime", { list: [{ a: 1, b: 2 }] })('{"list":[{"b":2,"a":1}]}')
    ).toStrictEqual({ list: [{ a: 1, b: 2 }] });
  });

  it("reads the shipped content with its comments and trailing commas", () => {
    expect(
      mergedWith("framework-prime", {})('{\n // c\n "key": 1, /* b */\n "nested": { "a": 1, },\n}')
    ).toStrictEqual({ key: 1, nested: { a: 1 } });
  });

  it("replaces a value of another shape outright", () => {
    expect(mergedWith("framework-prime", { list: "one" })('{"list":["a"]}')).toStrictEqual({
      list: ["a"],
    });
    expect(mergedWith("framework-prime", { nested: "one" })('{"nested":{"a":1}}')).toStrictEqual({
      nested: { a: 1 },
    });
    expect(mergedWith("framework-prime", { nested: { a: 1 } })('{"nested":null}')).toStrictEqual({
      nested: null,
    });
  });

  it("refuses a file it cannot parse, naming it", () => {
    expect(() =>
      mergeJson("{ not json", "{}", { strategy: "framework-prime", path: "s.json", recorded: {} })
    ).toThrow(saying("Cannot read s.json: not valid JSON ("));
  });

  describe("a key that would reach the prototype", () => {
    it.each(['{"__proto__":{"polluted":true}}', '{"constructor":{"prototype":{"polluted":true}}}'])(
      "pollutes nothing: %s",
      (shipped) => {
        mergedWith("framework-prime", {})(shipped);

        expect(Object.prototype).not.toHaveProperty("polluted");
      }
    );

    it.each(["__proto__", "constructor", "prototype"])(
      "is dropped from the shipped content, the other keys merged: %s",
      (key) => {
        expect(
          mergedWith("framework-prime", { keep: 1 })(`{"${key}":{"a":[1]},"b":2}`)
        ).toStrictEqual({ keep: 1, b: 2 });
      }
    );
  });
});
