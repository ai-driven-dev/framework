import { describe, expect, it } from "vitest";
import { EVERY_PROJECT } from "../../../src/presentation/presenters/wording.js";

describe("the wording shared by presenters", () => {
  it("names a machine-wide scope as every project on this machine", () => {
    expect(EVERY_PROJECT).toBe("for every project on this machine");
  });
});
