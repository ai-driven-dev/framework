import { describe, expect, it } from "vitest";
import { CheckAgentModels } from "../../../src/orchestration/agent-models/check-agent-models.use-case.js";

describe("checking agent models", () => {
  it("asks the provider record for a dry run of the request", async () => {
    const calls: unknown[] = [];
    const check = new CheckAgentModels({
      execute: async (request) => {
        calls.push(request);
        return { chosen: new Map(), before: {}, overridesBefore: {} };
      },
    });

    await check.execute({ projectRoot: "/p", hosts: [], scope: "project" });

    expect(calls).toStrictEqual([{ projectRoot: "/p", hosts: [], scope: "project", dryRun: true }]);
  });
});
