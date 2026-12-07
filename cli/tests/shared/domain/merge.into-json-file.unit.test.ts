import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { JsonParseError } from "../../../src/shared/domain/shared.error.js";
import { InMemoryFileAdapter } from "../testing/in-memory-file-adapter.fake.js";
import { saying } from "../testing/saying.builder.js";

const root = join("/", "merge");

describe("merging into a JSON file", () => {
  let files: InMemoryFileAdapter;

  beforeEach(() => {
    files = new InMemoryFileAdapter();
  });

  describe("merging by prime strategy", () => {
    it("creates file if it does not exist", async () => {
      const path = join(root, "new.json");
      await files.mergeConfigFile(path, JSON.stringify({ key: "value" }), {
        strategy: "framework-prime",
        recorded: {},
      });
      const result: unknown = JSON.parse(await files.readFile(path));
      expect(result).toEqual({ key: "value" });
    });

    it("merges new keys into existing JSON", async () => {
      const path = join(root, "merge.json");
      files.setFile(path, JSON.stringify({ existing: "data" }));
      await files.mergeConfigFile(path, JSON.stringify({ newKey: "newValue" }), {
        strategy: "framework-prime",
        recorded: {},
      });
      const result: unknown = JSON.parse(await files.readFile(path));
      expect(result).toMatchObject({ existing: "data", newKey: "newValue" });
    });

    describe("framework prime strategy", () => {
      it("incoming scalar values override existing values", async () => {
        const path = join(root, "override-framework-prime.json");
        files.setFile(path, JSON.stringify({ key: "old" }));
        await files.mergeConfigFile(path, JSON.stringify({ key: "new" }), {
          strategy: "framework-prime",
          recorded: {},
        });
        const result: unknown = JSON.parse(await files.readFile(path));
        expect(result).toMatchObject({ key: "new" });
      });
    });

    describe("user prime strategy", () => {
      it("existing scalar values win over incoming values", async () => {
        const path = join(root, "override-user-prime.json");
        files.setFile(path, JSON.stringify({ key: "user-value" }));
        await files.mergeConfigFile(path, JSON.stringify({ key: "framework-value" }), {
          strategy: "user-prime",
          recorded: {},
        });
        const result: unknown = JSON.parse(await files.readFile(path));
        expect(result).toMatchObject({ key: "user-value" });
      });

      it("keeps the file's array order and appends only what it lacks", async () => {
        const path = join(root, "array-order-user-prime.json");
        files.setFile(path, JSON.stringify({ list: ["mine", "shared"] }));
        await files.mergeConfigFile(path, JSON.stringify({ list: ["shared", "new"] }), {
          strategy: "user-prime",
          recorded: {},
        });
        const result: unknown = JSON.parse(await files.readFile(path));
        expect(result).toStrictEqual({ list: ["mine", "shared", "new"] });
      });

      it("merges a list file item by item, keeping the person's items first", async () => {
        const path = join(root, "keybindings.json");
        files.setFile(path, JSON.stringify([{ key: "mine" }, { key: "shared" }]));
        await files.mergeConfigFile(path, JSON.stringify([{ key: "shared" }, { key: "new" }]), {
          strategy: "user-prime",
          recorded: {},
        });
        expect(JSON.parse(await files.readFile(path))).toStrictEqual([
          { key: "mine" },
          { key: "shared" },
          { key: "new" },
        ]);
      });

      it("new framework keys are added when absent in the existing file", async () => {
        const path = join(root, "new-keys-user-prime.json");
        files.setFile(path, JSON.stringify({ existing: "data" }));
        await files.mergeConfigFile(path, JSON.stringify({ newKey: "newValue" }), {
          strategy: "user-prime",
          recorded: {},
        });
        const result: unknown = JSON.parse(await files.readFile(path));
        expect(result).toMatchObject({ existing: "data", newKey: "newValue" });
      });
    });

    it("deep merges nested objects", async () => {
      const path = join(root, "deep.json");
      files.setFile(path, JSON.stringify({ outer: { a: 1, b: 2 } }));
      await files.mergeConfigFile(path, JSON.stringify({ outer: { b: 99, c: 3 } }), {
        strategy: "framework-prime",
        recorded: {},
      });
      const result: unknown = JSON.parse(await files.readFile(path));
      expect(result).toMatchObject({ outer: { a: 1, b: 99, c: 3 } });
    });

    it("deduplicates merged arrays", async () => {
      const path = join(root, "arrays.json");
      files.setFile(path, JSON.stringify({ items: ["a", "b"] }));
      await files.mergeConfigFile(path, JSON.stringify({ items: ["b", "c"] }), {
        strategy: "framework-prime",
        recorded: {},
      });
      const result: unknown = JSON.parse(await files.readFile(path));
      expect(result).toEqual({ items: ["a", "b", "c"] });
    });

    it("deduplicates merged arrays of objects by value", async () => {
      const path = join(root, "obj-arrays.json");
      const entry = { file: "aidd_docs/templates/vcs/pull_request.md" };
      files.setFile(path, JSON.stringify({ instructions: [entry] }));
      await files.mergeConfigFile(path, JSON.stringify({ instructions: [entry] }), {
        strategy: "framework-prime",
        recorded: {},
      });
      const result: unknown = JSON.parse(await files.readFile(path));
      expect(result).toEqual({ instructions: [entry] });
    });

    it("strips JSONC comments before merging", async () => {
      const path = join(root, "jsonc.json");
      const jsonc = `{
  // single-line comment
  "key": "value",
  /* block comment */
  "other": true
}`;
      await files.mergeConfigFile(path, jsonc, { strategy: "framework-prime", recorded: {} });
      const result: unknown = JSON.parse(await files.readFile(path));
      expect(result).toMatchObject({ key: "value", other: true });
    });

    it("strips trailing commas in incoming content before merging", async () => {
      const path = join(root, "trailing-incoming.json");
      const jsonc = `{
  "key": "value",
  "nested": {
    "a": 1,
  },
}`;
      await files.mergeConfigFile(path, jsonc, { strategy: "framework-prime", recorded: {} });
      const result: unknown = JSON.parse(await files.readFile(path));
      expect(result).toMatchObject({ key: "value", nested: { a: 1 } });
    });

    it("keeps the comments of an existing .jsonc file and tolerates its trailing commas", async () => {
      const path = join(root, "opencode.jsonc");
      const existingJsonc = `{
  // provider config
  "model": "neogen/swe-dev",
  "provider": {
    "neogen": {
      "npm": "@ai-sdk/openai-compatible",
      /* base URL */
      "options": {
        "baseURL": "https://neogen.example.com/api",
      },
    },
  },
}`;
      files.setFile(path, existingJsonc);
      await files.mergeConfigFile(path, JSON.stringify({ share: "disabled" }), {
        strategy: "framework-prime",
        recorded: {},
      });
      const result: unknown = JSON.parse(await files.readConfigFile(path));
      expect(await files.readFile(path)).toContain("// provider config");
      expect(result).toMatchObject({ model: "neogen/swe-dev", share: "disabled" });
      expect(result).toHaveProperty("provider.neogen");
    });

    describe("prototype pollution guard", () => {
      it("does not pollute Object.prototype after merging __proto__ payload", async () => {
        const path = join(root, "proto-test.json");
        // A raw JSON string: a JS `{ __proto__: ... }` would set the prototype, not an own key.
        const malicious = '{"__proto__":{"polluted":true}}';
        await files.mergeConfigFile(path, malicious, { strategy: "framework-prime", recorded: {} });
        expect(Object.prototype).not.toHaveProperty("polluted");
      });

      it("does not pollute Object.prototype after merging constructor payload", async () => {
        const path = join(root, "constructor-test.json");
        const malicious = '{"constructor":{"prototype":{"polluted":true}}}';
        await files.mergeConfigFile(path, malicious, { strategy: "framework-prime", recorded: {} });
        expect(Object.prototype).not.toHaveProperty("polluted");
      });

      it("merges regular keys correctly when prototype keys are present", async () => {
        const path = join(root, "mixed-test.json");
        files.setFile(path, JSON.stringify({ safe: "original" }));
        const malicious = '{"safe":"updated","__proto__":{"polluted":true}}';
        await files.mergeConfigFile(path, malicious, { strategy: "framework-prime", recorded: {} });
        const result: unknown = JSON.parse(await files.readFile(path));
        expect(result).toMatchObject({ safe: "updated" });
        expect(Object.prototype).not.toHaveProperty("polluted");
      });

      it("keeps a __proto__ payload from reaching the merged keys that follow it", async () => {
        const path = join(root, "inherited-test.json");
        const malicious = '{"__proto__":{"a":[1],"o":{"y":1}},"a":[2],"o":{"z":2}}';
        await files.mergeConfigFile(path, malicious, { strategy: "framework-prime", recorded: {} });
        expect(JSON.parse(await files.readFile(path))).toStrictEqual({ a: [2], o: { z: 2 } });
      });
    });
  });
});

describe("merging into a config file, at the edges", () => {
  let files: InMemoryFileAdapter;

  beforeEach(() => {
    files = new InMemoryFileAdapter();
  });

  describe("merging values of different shapes", () => {
    it("refuses to merge into a file it cannot parse, naming the file", async () => {
      const path = join(root, "settings.json");
      files.setFile(path, "{ not json");

      await expect(
        files.mergeConfigFile(path, "{}", { strategy: "framework-prime", recorded: {} })
      ).rejects.toThrow(JsonParseError);
      await expect(
        files.mergeConfigFile(path, "{}", { strategy: "framework-prime", recorded: {} })
      ).rejects.toThrow(saying(`Cannot read ${path}: not valid JSON (`));
    });

    it.each(["constructor", "prototype"])(
      "drops a %s key from the incoming content",
      async (key) => {
        const path = join(root, "settings.json");
        files.setFile(path, JSON.stringify({ keep: 1 }));

        await files.mergeConfigFile(path, `{"${key}": {"polluted": true}, "b": 2}`, {
          strategy: "framework-prime",
          recorded: {},
        });

        expect(JSON.parse(await files.readFile(path))).toStrictEqual({ keep: 1, b: 2 });
      }
    );

    it("replaces a scalar with an incoming array outright", async () => {
      const path = join(root, "settings.json");
      files.setFile(path, JSON.stringify({ list: "one" }));

      await files.mergeConfigFile(path, '{"list": ["a"]}', {
        strategy: "framework-prime",
        recorded: {},
      });

      expect(JSON.parse(await files.readFile(path))).toStrictEqual({ list: ["a"] });
    });

    it("replaces a scalar with an incoming object outright", async () => {
      const path = join(root, "settings.json");
      files.setFile(path, JSON.stringify({ nested: "one" }));

      await files.mergeConfigFile(path, '{"nested": {"a": 1}}', {
        strategy: "framework-prime",
        recorded: {},
      });

      expect(JSON.parse(await files.readFile(path))).toStrictEqual({ nested: { a: 1 } });
    });

    it("replaces an object with an incoming null outright", async () => {
      const path = join(root, "settings.json");
      files.setFile(path, JSON.stringify({ nested: { a: 1 } }));

      await files.mergeConfigFile(path, '{"nested": null}', {
        strategy: "framework-prime",
        recorded: {},
      });

      expect(JSON.parse(await files.readFile(path))).toStrictEqual({ nested: null });
    });
  });
});
