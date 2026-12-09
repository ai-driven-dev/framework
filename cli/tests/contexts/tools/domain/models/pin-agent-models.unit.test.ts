import { describe, expect, it } from "vitest";
import { pinAgentModels } from "../../../../../src/contexts/tools/domain/models/pin-agent-models.js";
import type { ToolBuildContract } from "../../../../../src/shared/domain/materialization/build-contract.js";
import { anEmptyContract } from "../../../../shared/testing/empty-build-contract.builder.js";

const MODEL = () => ({ model: "m", effort: "e" });

function markdownContract(): ToolBuildContract {
  return anEmptyContract({
    artifacts: {
      ...anEmptyContract().artifacts,
      agents: {
        supported: true,
        source: { kind: "fullTree", srcDir: "agents" },
        placement: { kind: "relative" },
        agentMarkdown: { frontmatter: (frontmatter) => frontmatter },
      },
    },
  });
}

function frontmatterOf(contract: ToolBuildContract, outName: string, own: object = {}) {
  const agents = contract.artifacts.agents;
  if (!agents.supported || agents.agentMarkdown === undefined) throw new Error("no markdown agent");
  return agents.agentMarkdown.frontmatter({ ...own }, { plugin: "p", outName });
}

describe("pinning the agents of a build to their tier's model", () => {
  it("gives an agent of a tiered role its tier's model and effort", () => {
    const pinned = pinAgentModels(markdownContract(), MODEL);

    expect(frontmatterOf(pinned, "reviewer.md")).toStrictEqual({ model: "m", effort: "e" });
  });

  it("keeps an agent of no tiered role, and a model the agent declares", () => {
    const pinned = pinAgentModels(markdownContract(), MODEL);

    expect(frontmatterOf(pinned, "planner.md")).toStrictEqual({});
    expect(frontmatterOf(pinned, "reviewer.md", { model: "own" })).toStrictEqual({ model: "own" });
  });

  it("leaves a build with no agents as it is", () => {
    const none = anEmptyContract();

    expect(pinAgentModels(none, MODEL)).toBe(none);
  });
});
