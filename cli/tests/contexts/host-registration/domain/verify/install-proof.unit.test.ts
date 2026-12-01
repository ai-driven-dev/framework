import { describe, expect, it } from "vitest";
import { proveInstall } from "../../../../../src/contexts/host-registration/domain/verify/install-proof.js";

const EXPECTED = [
  { name: "a", version: "1.0.0" },
  { name: "b", version: "2.0.0" },
];

describe("proving what a host installed from a catalog", () => {
  it("is verified when every plugin is listed at the version the catalog declares", () => {
    expect(
      proveInstall(
        "cat",
        EXPECTED,
        new Map([
          ["a@cat", "1.0.0"],
          ["b@cat", "2.0.0"],
          ["extra@cat", "9.9.9"],
        ])
      )
    ).toStrictEqual({
      kind: "verified",
      installed: [
        { ref: "a@cat", version: "1.0.0" },
        { ref: "b@cat", version: "2.0.0" },
      ],
    });
  });

  it("names a plugin listed at another version, with both versions", () => {
    expect(
      proveInstall(
        "cat",
        EXPECTED,
        new Map([
          ["a@cat", "1.0.1"],
          ["b@cat", "2.0.0"],
        ])
      )
    ).toStrictEqual({
      kind: "unproven",
      missing: [],
      mismatched: [{ ref: "a@cat", expected: "1.0.0", listed: "1.0.1" }],
    });
  });

  it("names a plugin it lists no version of, and one listed from another catalog is no match", () => {
    expect(
      proveInstall(
        "cat",
        EXPECTED,
        new Map([
          ["a@cat", "1.0.0"],
          ["b@other", "2.0.0"],
        ])
      )
    ).toStrictEqual({ kind: "unproven", missing: ["b@cat"], mismatched: [] });
  });

  it("names every missing and every mismatched ref at once", () => {
    expect(proveInstall("cat", EXPECTED, new Map([["b@cat", "0.0.1"]]))).toStrictEqual({
      kind: "unproven",
      missing: ["a@cat"],
      mismatched: [{ ref: "b@cat", expected: "2.0.0", listed: "0.0.1" }],
    });
  });
});
