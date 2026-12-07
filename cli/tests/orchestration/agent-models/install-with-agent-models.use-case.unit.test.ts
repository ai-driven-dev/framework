import { describe, expect, it } from "vitest";
import { InstallWithAgentModels } from "../../../src/orchestration/agent-models/install-with-agent-models.use-case.js";

const REQUEST = { projectRoot: "/p", hosts: [], scope: "project" as const, provider: "openai" };
const BEFORE = { providers: { codex: null }, overrides: {} };
const INSTALLED = { activation: { failed: false } };

function installing() {
  const calls: unknown[] = [];
  const useCase = new InstallWithAgentModels({
    recordProviders: {
      execute: async (request) => {
        calls.push(["record", request]);
        return { chosen: new Map(), before: BEFORE.providers, overridesBefore: BEFORE.overrides };
      },
    },
    restoreProviders: {
      execute: async (request) => {
        calls.push(["restore", request]);
        return [];
      },
    },
  });
  return { useCase, calls };
}

describe("installing with a chosen provider", () => {
  it("records the choice before the install runs, so the install registers what it calls for", async () => {
    const { useCase, calls } = installing();

    const result = await useCase.execute(REQUEST, async () => {
      calls.push(["install"]);
      return INSTALLED;
    });

    expect(result).toBe(INSTALLED);
    expect(calls).toEqual([["record", REQUEST], ["install"]]);
  });

  it("puts back what was saved when a host refused the install, and still answers it", async () => {
    const { useCase, calls } = installing();
    const refused = { activation: { failed: true } };

    expect(await useCase.execute(REQUEST, async () => refused)).toBe(refused);
    expect(calls.at(-1)).toEqual(["restore", BEFORE]);
  });

  it("puts back what was saved when the install fails", async () => {
    const { useCase, calls } = installing();

    await expect(
      useCase.execute(REQUEST, async () => {
        throw new Error("network down");
      })
    ).rejects.toThrow("network down");
    expect(calls.at(-1)).toEqual(["restore", BEFORE]);
  });
});
