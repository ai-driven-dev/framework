import { describe, expect, it } from "vitest";
import { buildVariantKey } from "../../../../../src/contexts/installation/application/marketplace/framework-builds.js";

describe("the key of a build variant", () => {
  it("is the provider alone with no override", () => {
    expect(buildVariantKey("openai", undefined)).toBe("openai");
    expect(buildVariantKey("openai", {})).toBe("openai");
  });

  it("adds each tier's chosen model in tier order, whatever order they were given", () => {
    expect(buildVariantKey("openai", { smart: "b", light: "a" })).toBe("openai+light=a,smart=b");
  });
});
