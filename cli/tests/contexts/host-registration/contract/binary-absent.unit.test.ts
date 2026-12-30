import { describe, expect, it } from "vitest";
import {
  binaryAbsentNotice,
  binaryAbsentReason,
} from "../../../../src/contexts/host-registration/contract/binary-absent.js";

describe("saying what a host's missing CLI leaves standing", () => {
  it("names the binary twice: what it left, and that it is not on the PATH", () => {
    expect(binaryAbsentNotice("kimi", "2 plugin(s)")).toBe(
      "kimi: 2 plugin(s) left in place, the kimi CLI is not on the PATH."
    );
  });
});

describe("saying why a host's CLI cannot be driven", () => {
  it("names the binary and that it is not on the PATH", () => {
    expect(binaryAbsentReason("kimi")).toBe("the kimi CLI is not on the PATH");
  });
});
