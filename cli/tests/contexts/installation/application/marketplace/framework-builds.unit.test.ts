import { describe, expect, it } from "vitest";
import { buildVariantKey } from "../../../../../src/contexts/installation/application/marketplace/framework-builds.js";

const TIERS = ["light", "standard", "smart"];

describe("the key of a build variant", () => {
  it("is the provider alone with no override", () => {
    expect(buildVariantKey("openai", undefined, TIERS)).toBe("openai");
    expect(buildVariantKey("openai", {}, TIERS)).toBe("openai");
  });

  it("adds each tier's chosen model in tier order, whatever order they were given", () => {
    expect(buildVariantKey("openai", { smart: "b", standard: "c", light: "a" }, TIERS)).toBe(
      "openai+light=a,standard=c,smart=b"
    );
  });
});
