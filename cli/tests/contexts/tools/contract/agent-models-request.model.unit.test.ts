import { describe, expect, it, vi } from "vitest";
import { agentModelsRequest } from "../../../../src/contexts/tools/contract/agent-models-request.model.js";
import {
  SECOND_SYNTHETIC_TOOL,
  SYNTHETIC_IDE_TOOL,
  SYNTHETIC_TOOL,
  syntheticMixedCatalog,
} from "../../../shared/testing/synthetic-tool-id.builder.js";

describe("reading the agent models request", () => {
  it("names the tool that does not run the provider asked for", () => {
    expect(() =>
      agentModelsRequest(
        { provider: "openai" },
        [SYNTHETIC_TOOL, SECOND_SYNTHETIC_TOOL],
        syntheticMixedCatalog()
      )
    ).toThrow(`not supported for "${SYNTHETIC_TOOL}"`);
  });

  it("refuses a provider no tool knows", () => {
    expect(() =>
      agentModelsRequest({ provider: "bogus" }, [SYNTHETIC_IDE_TOOL], syntheticMixedCatalog())
    ).toThrow('Unknown provider "bogus"');
  });

  it("reports the tools that run the agents, whichever the run names", () => {
    const request = agentModelsRequest(
      { provider: "openai" },
      [SYNTHETIC_IDE_TOOL],
      syntheticMixedCatalog()
    );

    expect(request.hosts).toEqual([]);
    expect(request.runnable).toContain(SYNTHETIC_TOOL);
  });

  it("reads any subset of tiers as overrides", () => {
    const { overrides } = agentModelsRequest(
      { models: "smart=claude-opus-9, light=gpt-x" },
      [SYNTHETIC_TOOL],
      syntheticMixedCatalog()
    );

    expect(overrides).toStrictEqual({ smart: "claude-opus-9", light: "gpt-x" });
  });

  it("refuses a tier that is not one of the three, naming them", () => {
    expect(() =>
      agentModelsRequest({ models: "fast=x" }, [SYNTHETIC_TOOL], syntheticMixedCatalog())
    ).toThrow('Unknown tier "fast". Use: light, standard, smart.');
  });

  it.each(["low", "low=", "=x", "low=x,low=y"])(
    "refuses the malformed %s, naming the tiers the catalog defines",
    (raw) => {
      const catalog = syntheticMixedCatalog();
      vi.spyOn(catalog, "agentTiers").mockReturnValue(["low", "high"]);

      expect(() => agentModelsRequest({ models: raw }, [SYNTHETIC_TOOL], catalog)).toThrow(
        "--model takes tier=model pairs, comma-separated: low=<id>,high=<id>."
      );
    }
  );
});
