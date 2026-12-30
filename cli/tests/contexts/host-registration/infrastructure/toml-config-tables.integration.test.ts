import { describe, expect, it } from "vitest";
import { tablesUnder } from "../../../../src/contexts/host-registration/infrastructure/toml-config-tables.js";

describe("the tables a host's TOML config keeps under a key", () => {
  it("names each table by its key", () => {
    expect(tablesUnder('[plugins."a@m"]\nenabled = false\n', "plugins")).toEqual({
      "a@m": { enabled: false },
    });
  });

  it.each([
    ["a config that keeps none", '[projects."/p"]\n'],
    ["a key that is not a table", 'plugins = "x"\n'],
  ])("answers no table from %s", (_case, content) => {
    expect(tablesUnder(content, "plugins")).toEqual({});
  });

  it("throws on TOML it cannot parse", () => {
    expect(() => tablesUnder("[plugins", "plugins")).toThrow();
  });
});
