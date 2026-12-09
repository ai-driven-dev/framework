import { describe, expect, it } from "vitest";
import { canonicalJson } from "../../../../src/shared/domain/reading/canonical-json.js";

describe("the canonical JSON of a value", () => {
  it("is the same whatever order the keys of its objects are written in, at any depth", () => {
    expect(canonicalJson({ b: 1, a: { d: [{ y: 1, x: 2 }], c: 3 } })).toBe(
      canonicalJson({ a: { c: 3, d: [{ x: 2, y: 1 }] }, b: 1 })
    );
  });

  it("keeps the order of a list's items", () => {
    expect(canonicalJson([1, 2])).not.toBe(canonicalJson([2, 1]));
  });
});
