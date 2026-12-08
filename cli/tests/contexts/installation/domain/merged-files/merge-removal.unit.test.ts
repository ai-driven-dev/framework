import { describe, expect, it } from "vitest";
import {
  removeEntriesFromJson,
  removeInstalled,
} from "../../../../../src/contexts/installation/domain/merged-files/merge-removal.js";
import { hashJsonEntries, readMergeEntries } from "../../../../../src/shared/domain/merge.js";

const file = (content: string) => ({ path: "f.json", content });

describe("removing entries from a JSON file", () => {
  it("removes keys from a nested section", () => {
    const json = JSON.stringify({
      mcpServers: { playwright: { cmd: "npx" }, github: { cmd: "gh" } },
    });
    const result = JSON.parse(removeEntriesFromJson(file(json), "mcpServers", ["playwright"]));
    expect(result.mcpServers).toEqual({ github: { cmd: "gh" } });
  });

  it("removes keys from root when sectionKey is null", () => {
    const json = JSON.stringify({ playwright: { cmd: "npx" }, github: { cmd: "gh" } });
    const result = JSON.parse(removeEntriesFromJson(file(json), null, ["playwright"]));
    expect(result).toEqual({ github: { cmd: "gh" } });
  });

  it("drops a section entirely once emptied, even alongside unrelated top-level keys", () => {
    const json = JSON.stringify({
      permissions: { allow: ["Bash(ls:*)"] },
      env: { CLAUDE_CODE_ENABLE_TELEMETRY: "1" },
    });
    const result = JSON.parse(
      removeEntriesFromJson(file(json), "env", ["CLAUDE_CODE_ENABLE_TELEMETRY"])
    );
    expect(result).toEqual({ permissions: { allow: ["Bash(ls:*)"] } });
    expect("env" in result).toBe(false);
  });

  it("keeps a section that still has entries after removal, alongside unrelated keys", () => {
    const json = JSON.stringify({
      permissions: { allow: ["Bash(ls:*)"] },
      env: { CLAUDE_CODE_ENABLE_TELEMETRY: "1", MY_OWN_VAR: "keep-me" },
    });
    const result = JSON.parse(
      removeEntriesFromJson(file(json), "env", ["CLAUDE_CODE_ENABLE_TELEMETRY"])
    );
    expect(result).toEqual({
      permissions: { allow: ["Bash(ls:*)"] },
      env: { MY_OWN_VAR: "keep-me" },
    });
  });

  it("refuses a file that is not valid JSON, naming it", () => {
    expect(() => removeEntriesFromJson(file('{ "hooks": '), null, ["a"])).toThrow(
      expect.objectContaining({ code: "json-parse", path: "f.json" })
    );
    expect(() => removeInstalled(file("{ nope"), null, { recorded: {}, bundled: "{}" })).toThrow(
      expect.objectContaining({ code: "json-parse", path: "f.json" })
    );
  });

  it("writes back a root or a section that is not an object, since none of our keys are in it", () => {
    expect(JSON.parse(removeEntriesFromJson(file('["user"]'), null, ["playwright"]))).toEqual([
      "user",
    ]);
    const section = JSON.stringify({ mcpServers: ["user"] });
    expect(JSON.parse(removeEntriesFromJson(file(section), "mcpServers", ["playwright"]))).toEqual({
      mcpServers: ["user"],
    });
  });
});

describe("removing what a bundle shipped from a JSON file", () => {
  const bundle = JSON.stringify({
    respectGitignore: false,
    permissions: { deny: ["Read(./.git/**)", "Read(./node_modules/**)"] },
  });

  it("takes the bundled array entries out and keeps the user's own", () => {
    const json = JSON.stringify({
      permissions: { allow: ["Bash(mine)"], deny: ["Read(./.git/**)", "Read(./mine/**)"] },
    });
    expect(
      JSON.parse(removeInstalled(file(json), null, { recorded: {}, bundled: bundle }))
    ).toEqual({
      permissions: { allow: ["Bash(mine)"], deny: ["Read(./mine/**)"] },
    });
  });

  it("knows a bundled list item by what it holds, whatever order its keys are written in", () => {
    const json = JSON.stringify({ list: [{ b: 2, a: 1 }, { mine: true }] });
    expect(
      JSON.parse(
        removeInstalled(file(json), null, {
          recorded: {},
          bundled: JSON.stringify({ list: [{ a: 1, b: 2 }] }),
        })
      )
    ).toEqual({ list: [{ mine: true }] });
  });

  it("drops a key left empty, at every depth", () => {
    const json = JSON.stringify({
      respectGitignore: false,
      permissions: { deny: ["Read(./.git/**)", "Read(./node_modules/**)"] },
      hooks: { mine: true },
    });
    expect(
      JSON.parse(removeInstalled(file(json), null, { recorded: {}, bundled: bundle }))
    ).toEqual({
      hooks: { mine: true },
    });
  });

  it("keeps a scalar the user changed and removes one still equal to the bundle's", () => {
    expect(
      JSON.parse(
        removeInstalled(file('{"respectGitignore":true}'), null, { recorded: {}, bundled: bundle })
      )
    ).toEqual({
      respectGitignore: true,
    });
    expect(
      JSON.parse(
        removeInstalled(file('{"respectGitignore":false}'), null, { recorded: {}, bundled: bundle })
      )
    ).toEqual({});
  });

  it("works inside a section and drops the section once emptied", () => {
    const sectioned = JSON.stringify({ env: { A: "1" } });
    const json = JSON.stringify({ env: { A: "1", MINE: "2" }, other: 1 });
    expect(
      JSON.parse(removeInstalled(file(json), "env", { recorded: {}, bundled: sectioned }))
    ).toEqual({
      env: { MINE: "2" },
      other: 1,
    });
    expect(
      JSON.parse(
        removeInstalled(file('{"env":{"A":"1"}}'), "env", { recorded: {}, bundled: sectioned })
      )
    ).toEqual({});
  });
});

describe("removing the items recorded in a list file", () => {
  it("knows a recorded item by what it holds, whatever order its keys are written in", () => {
    const recorded = readMergeEntriesOf([{ key: "a", command: "x" }]);

    const left = removeInstalled(file('[{"command":"x","key":"a"}]'), null, {
      recorded,
      bundled: null,
    });

    expect(JSON.parse(left)).toStrictEqual([]);
  });

  it("takes out the items it recorded and keeps the person's", () => {
    const shipped = { key: "a", command: "x" };
    const mine = { key: "b", command: "y" };
    const recorded = readMergeEntriesOf([shipped]);

    const left = removeInstalled(file(JSON.stringify([shipped, mine])), null, {
      recorded,
      bundled: null,
    });

    expect(JSON.parse(left)).toStrictEqual([mine]);
  });
});

function readMergeEntriesOf(items: unknown[]) {
  const read = readMergeEntries(JSON.stringify(items), null);
  if (!read.ok) throw new Error(read.reason);
  return read.entries;
}

describe("taking out what an install wrote, by the hash it recorded", () => {
  it("takes out a value an earlier release shipped, still as aidd wrote it", () => {
    const left = removeInstalled(file(JSON.stringify({ approve: true, mine: 1 })), null, {
      recorded: hashJsonEntries({ approve: true }),
      bundled: JSON.stringify({ approve: false }),
    });

    expect(JSON.parse(left)).toStrictEqual({ mine: 1 });
  });

  it("keeps a server the person changed since aidd recorded it, taking out the others", () => {
    const servers = { hub: { command: "edited" }, docs: { command: "docs" } };
    const left = removeInstalled(file(JSON.stringify({ mcpServers: servers })), "mcpServers", {
      recorded: hashJsonEntries({ hub: { command: "hub" }, docs: { command: "docs" } }),
      bundled: null,
    });

    expect(JSON.parse(left)).toStrictEqual({ mcpServers: { hub: { command: "edited" } } });
  });
});

describe("taking out of a list what aidd ships, with nothing recorded", () => {
  it("takes out the shipped items, keeping the person's", () => {
    const shipped = { key: "a", command: "x" };
    const mine = { key: "b", command: "y" };

    const left = removeInstalled(file(JSON.stringify([mine, shipped])), null, {
      recorded: {},
      bundled: JSON.stringify([shipped]),
    });

    expect(JSON.parse(left)).toStrictEqual([mine]);
  });
});
