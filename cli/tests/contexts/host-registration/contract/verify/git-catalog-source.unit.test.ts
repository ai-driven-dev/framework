import { describe, expect, it } from "vitest";
import { gitCatalogAddArguments } from "../../../../../src/contexts/host-registration/contract/verify/git-catalog-source.js";

const SOURCE = { url: "https://example.test/catalog.git", ref: "v1.2.3" };

describe("the arguments that add a Git catalog at a ref", () => {
  it("pins the ref in the URL for a host that reads it there", () => {
    expect(gitCatalogAddArguments(SOURCE, { form: "url-fragment" })).toStrictEqual([
      "https://example.test/catalog.git#v1.2.3",
    ]);
  });

  it("pins the ref with the flag a host names for it", () => {
    expect(gitCatalogAddArguments(SOURCE, { form: "flag", flag: "--pin" })).toStrictEqual([
      "https://example.test/catalog.git",
      "--pin",
      "v1.2.3",
    ]);
  });
});
