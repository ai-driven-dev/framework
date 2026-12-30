import { describe, expect, it } from "vitest";
import { FRAMEWORK_MARKETPLACE_NAME } from "../../../../../src/contexts/distribution/contract/marketplace.js";
import { assertHostedCatalogName } from "../../../../../src/contexts/distribution/domain/publish/hosted-catalog-name.js";

describe("when a catalog is about to be hosted", () => {
  it("accepts the framework marketplace name", () => {
    expect(() => assertHostedCatalogName(FRAMEWORK_MARKETPLACE_NAME)).not.toThrow();
  });

  it.each([
    ["another name", "aidd-marketplace"],
    ["the name in another case", "AIDD-Framework"],
    ["no name", undefined],
  ])("refuses a catalog with %s and says which name it found", (_case, name) => {
    expect(() => assertHostedCatalogName(name)).toThrow(
      expect.objectContaining({ code: "hosted-catalog-name", found: name })
    );
  });
});
