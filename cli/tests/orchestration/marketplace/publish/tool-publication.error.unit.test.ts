import { describe, expect, it } from "vitest";
import { ToolPublicationFailure } from "../../../../src/orchestration/marketplace/publish/tool-publication.error.js";

describe("when one tool's publication stops", () => {
  it("carries how far it got and what stopped it, and says nothing itself", () => {
    const cause = new Error("verify failed");

    const failure = new ToolPublicationFailure("tagged", cause);

    expect([failure.reached, failure.cause, failure.message]).toStrictEqual(["tagged", cause, ""]);
  });
});
