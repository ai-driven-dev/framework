import { describe, expect, it } from "vitest";
import { CatalogTagConflictError } from "../../../../src/contexts/distribution/contract/distribution.error.js";
import { printPublication } from "../../../../src/presentation/presenters/plugin/marketplace-publish.presenter.js";
import { CapturingOutput, ExitRequested } from "../../../shared/testing/capturing-output.fake.js";
import {
  SECOND_SYNTHETIC_TOOL,
  SYNTHETIC_TOOL,
} from "../../../shared/testing/synthetic-tool-id.builder.js";

describe("printing what a release published", () => {
  it("names each tool served and closes on a summary, exiting 0", () => {
    const output = new CapturingOutput();

    printPublication(output, "v1.0.0", {
      tools: [
        { tool: SYNTHETIC_TOOL, status: "advanced" },
        { tool: SECOND_SYNTHETIC_TOOL, status: "stale" },
      ],
      failedCount: 0,
    });

    expect(output.at("print")).toEqual([
      "synthetic: v1.0.0 served",
      "syntheticb: a newer release is already served, left in place",
    ]);
    expect(output.at("success")).toEqual(["Published v1.0.0 for 2 tools."]);
  });

  it.each([
    ["started", "failed"],
    ["built", "failed"],
    ["tagged", "tagged, not verified"],
    ["verified", "verified, not served"],
  ] as const)(
    "says a tool that stopped after %s is %s, with its worded error",
    (reached, words) => {
      const output = new CapturingOutput();
      const error = new CatalogTagConflictError("synthetic-v1.0.0");

      expect(() =>
        printPublication(output, "v1.0.0", {
          tools: [
            { tool: SYNTHETIC_TOOL, status: "failed", reached, error },
            { tool: SECOND_SYNTHETIC_TOOL, status: "advanced" },
          ],
          failedCount: 1,
        })
      ).toThrow(expect.objectContaining({ code: 1 }));

      expect(output.at("error")[0]).toMatch(new RegExp(`^synthetic: ${words}: .*synthetic-v1.0.0`));
      expect(output.at("error")[1]).toBe("1 of 2 tools were not published.");
      expect(output.at("success")).toEqual([]);
    }
  );

  it("is a thrown exit, not a return, when a tool failed", () => {
    expect(() =>
      printPublication(new CapturingOutput(), "v1.0.0", {
        tools: [
          { tool: SYNTHETIC_TOOL, status: "failed", reached: "built", error: new Error("x") },
        ],
        failedCount: 1,
      })
    ).toThrow(ExitRequested);
  });
});
