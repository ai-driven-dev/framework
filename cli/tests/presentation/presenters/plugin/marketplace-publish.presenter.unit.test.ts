import { describe, expect, it } from "vitest";
import { CatalogTagConflictError } from "../../../../src/contexts/distribution/contract/distribution.error.js";
import { printPublication } from "../../../../src/presentation/presenters/plugin/marketplace-publish.presenter.js";
import { CapturingOutput } from "../../../shared/testing/capturing-output.fake.js";
import {
  SECOND_SYNTHETIC_TOOL,
  SYNTHETIC_TOOL,
  syntheticToolId,
} from "../../../shared/testing/synthetic-tool-id.builder.js";

const THIRD_SYNTHETIC_TOOL = syntheticToolId("third");

describe("printing what a release published", () => {
  it("says what each tool did and counts only what was published, exiting 0", () => {
    const output = new CapturingOutput();

    printPublication(output, "v1.0.0", {
      tools: [
        { tool: SYNTHETIC_TOOL, status: "advanced" },
        { tool: SECOND_SYNTHETIC_TOOL, status: "current" },
        { tool: THIRD_SYNTHETIC_TOOL, status: "stale" },
      ],
      failedCount: 0,
    });

    expect(output.at("print")).toEqual([
      "synthetic: v1.0.0 served",
      "syntheticb: v1.0.0 was already served, nothing changed",
      "syntheticthird: a newer release is already served, left in place",
    ]);
    expect(output.at("success")).toEqual([
      "Release v1.0.0: 1 published, 1 already published, 1 left on a newer release.",
    ]);
  });

  it("says nothing was published for a replay", () => {
    const output = new CapturingOutput();

    printPublication(output, "v1.0.0", {
      tools: [{ tool: SYNTHETIC_TOOL, status: "current" }],
      failedCount: 0,
    });

    expect(output.at("success")).toEqual(["Release v1.0.0: 1 already published."]);
  });

  it("names a variant catalog beside its tool, in the served line and the failure line", () => {
    const output = new CapturingOutput();
    const error = new CatalogTagConflictError("synthetic-models-v1.0.0");

    expect(() =>
      printPublication(output, "v1.0.0", {
        tools: [
          { tool: SYNTHETIC_TOOL, variant: "models", status: "advanced" },
          { tool: SYNTHETIC_TOOL, variant: "models", status: "failed", reached: "tagged", error },
        ],
        failedCount: 1,
      })
    ).toThrow(expect.objectContaining({ code: 1 }));

    expect(output.at("print")).toEqual(["synthetic (models): v1.0.0 served"]);
    expect(output.at("error")[0]).toMatch(/^synthetic \(models\): tagged, not verified: /);
  });

  it.each([
    ["started", "failed"],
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
      expect(output.at("error")[1]).toBe("1 of 2 catalogs were not published.");
      expect(output.at("success")).toEqual([]);
    }
  );
});
