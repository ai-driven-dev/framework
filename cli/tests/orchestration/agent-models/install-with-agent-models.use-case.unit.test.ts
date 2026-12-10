import { describe, expect, it } from "vitest";
import {
  InstallWithAgentModels,
  type ToolsChosen,
} from "../../../src/orchestration/agent-models/install-with-agent-models.use-case.js";
import type { AiToolId } from "../../../src/shared/domain/tool.js";
import { SYNTHETIC_TOOL } from "../../shared/testing/synthetic-tool-id.builder.js";

const HOST = SYNTHETIC_TOOL;
const BEFORE = { providers: { [HOST]: null }, overrides: {} };
const RECORDED = {
  chosen: new Map([[HOST, "openai"]]),
  before: BEFORE.providers,
  overridesBefore: {},
};
const MAIN = { reinstalled: [], chosen: RECORDED.chosen, changed: [], skipped: [] };
const BASE = { projectRoot: "/p", scope: "project" as const };
const FLAGGED = { hosts: [HOST], provider: "openai", keepSaved: false };
const installed = (failed = false) => ({ activation: { failed } });

function installing(chosen?: { hosts: AiToolId[]; provider: string }) {
  const calls: [string, unknown?][] = [];
  const useCase = new InstallWithAgentModels({
    choose: {
      execute: async (request) => {
        calls.push(["ask", request]);
        return chosen;
      },
    },
    recordProviders: {
      execute: async (request) => {
        calls.push(["save", request]);
        return RECORDED;
      },
    },
    restoreProviders: {
      execute: async (request) => {
        calls.push(["restore", request]);
        return [];
      },
    },
    setAgentModels: {
      execute: async (request) => {
        calls.push(["apply", request]);
        return MAIN;
      },
    },
  });
  return { useCase, calls };
}

describe("installing with a provider given by flags", () => {
  it("saves it once, before the install, and applies it after with the same record", async () => {
    const { useCase, calls } = installing();

    const done = await useCase.execute(
      { ...BASE, flagged: FLAGGED, interactive: false },
      async () => {
        calls.push(["install"]);
        return installed();
      }
    );

    expect(calls.map(([step]) => step)).toEqual(["save", "install", "apply"]);
    expect(calls[0]).toEqual(["save", FLAGGED]);
    expect(calls[2]).toEqual(["apply", { ...BASE, ...FLAGGED, recorded: RECORDED }]);
    expect(done.models).toEqual({ choice: FLAGGED, main: MAIN });
  });

  it("puts back what was saved when a host refused the install, and applies nothing", async () => {
    const { useCase, calls } = installing();

    await useCase.execute({ ...BASE, flagged: FLAGGED, interactive: false }, async () =>
      installed(true)
    );

    expect(calls.map(([step]) => step)).toEqual(["save", "restore"]);
    expect(calls[1]).toEqual(["restore", BEFORE]);
  });

  it("puts back what was saved when the install fails", async () => {
    const { useCase, calls } = installing();

    await expect(
      useCase.execute({ ...BASE, flagged: FLAGGED, interactive: false }, async () => {
        throw new Error("network down");
      })
    ).rejects.toThrow("network down");
    expect(calls.at(-1)).toEqual(["restore", BEFORE]);
  });
});

describe("installing interactively", () => {
  it("asks once the tools are chosen and saves the answer before the install goes on", async () => {
    const { useCase, calls } = installing({ hosts: [HOST], provider: "openai" });

    await useCase.execute({ ...BASE, interactive: true }, async (toolsChosen: ToolsChosen) => {
      calls.push(["choose tools"]);
      await toolsChosen([HOST]);
      calls.push(["install"]);
      return installed();
    });

    expect(calls.map(([step]) => step)).toEqual([
      "choose tools",
      "ask",
      "save",
      "install",
      "apply",
    ]);
  });

  it("saves and applies nothing when the person keeps the models", async () => {
    const { useCase, calls } = installing(undefined);

    const done = await useCase.execute({ ...BASE, interactive: true }, async (toolsChosen) => {
      await toolsChosen([HOST]);
      return installed();
    });

    expect(calls.map(([step]) => step)).toEqual(["ask"]);
    expect(done.models).toBeUndefined();
  });

  it("asks nothing of a scripted run", async () => {
    const { useCase, calls } = installing({ hosts: [HOST], provider: "openai" });

    await useCase.execute({ ...BASE, interactive: false }, async (toolsChosen) => {
      await toolsChosen([HOST]);
      return installed();
    });

    expect(calls).toEqual([]);
  });
});
