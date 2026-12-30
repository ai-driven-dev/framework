import { describe, expect, it } from "vitest";
import { AGENT_MODELS } from "../../../../../src/contexts/tools/domain/models/agent-models.js";
import { ModelsSection } from "../../../../../src/contexts/tools/domain/sections/models-section.js";
import type { ToolBuildContract } from "../../../../../src/shared/domain/materialization/build-contract.js";
import type { AiToolId } from "../../../../../src/shared/domain/tool.js";
import { builtAgent } from "../../../../shared/testing/built-agent.builder.js";
import { catalogOf, registeredAiProfile } from "../../../../shared/testing/catalog-of.builder.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";

/** The tool's flat build, its agents on the provider's models. */
function withAgentModels(
  tool: AiToolId,
  provider: string,
  overrides?: Record<string, string>
): ToolBuildContract {
  const contract = registeredAiProfile(tool).buildContract("flat", provider, overrides);
  if (contract === null) throw new Error("no flat build");
  return contract;
}

function plainContract(tool: AiToolId): ToolBuildContract {
  const contract = registeredAiProfile(tool).buildContract("flat");
  if (contract === null) throw new Error("no flat build");
  return contract;
}

const AGENT = `---
description: Reviews the work
---
Review.
`;

function write(contract: ToolBuildContract, fileName: string, content = AGENT): string {
  return builtAgent(contract, "flat")(content, "aidd-orchestrator", fileName);
}

describe("a build on a provider", () => {
  it("gives a light role the provider's light model and effort, in the host's keys", () => {
    expect(
      write(withAgentModels(TOOL.codex, "openai"), "explorer.md")
    ).toBe(`name = "aidd-orchestrator-explorer"
description = "Reviews the work"
model = "gpt-6-luna"
model_reasoning_effort = "medium"
developer_instructions = "Review.\\n"
`);
  });

  it("gives the reviewer the smart model, prefixed by the provider where the host wants it", () => {
    expect(write(withAgentModels(TOOL.opencode, "mistral"), "reviewer.md")).toBe(`---
description: 'Reviews the work'
model: 'mistral/mistral-large-4'
variant: 'high'
mode: 'subagent'
---
Review.
`);
  });

  it("runs OpenCode agents on a Claude subscription through its claude-agent provider", () => {
    const contract = withAgentModels(TOOL.opencode, "claude-agent");
    expect(write(contract, "explorer.md")).toContain(
      "model: 'claude-agent/haiku'\nvariant: 'medium'"
    );
    expect(write(contract, "reviewer.md")).toContain("model: 'claude-agent/opus'\nvariant: 'high'");
    expect(
      registeredAiProfile(TOOL.opencode).agentModels()?.mainModel("claude-agent")
    ).toStrictEqual({ model: "claude-agent/sonnet" });
  });

  it("keeps OpenCode's anthropic models on the API key provider", () => {
    expect(write(withAgentModels(TOOL.opencode, "anthropic"), "explorer.md")).toContain(
      "model: 'anthropic/claude-haiku-5-5'\nvariant: 'medium'"
    );
  });

  it("offers claude-agent on OpenCode alone, after the providers it already had", () => {
    const offering = catalogOf()
      .idsInCanonicalOrder("ai")
      .filter((id) => registeredAiProfile(id).agentModels()?.providers().includes("claude-agent"));
    expect(offering).toStrictEqual([TOOL.opencode]);
    expect(registeredAiProfile(TOOL.opencode).agentModels()?.providers()).toStrictEqual([
      "openai",
      "anthropic",
      "mistral",
      "claude-agent",
    ]);
  });

  it("gives a Cursor agent the model of its role", () => {
    expect(write(withAgentModels(TOOL.cursor, "anthropic"), "reviewer.md")).toContain(
      "claude-opus-5-5"
    );
  });

  it("uses the host's own id for a model it names differently", () => {
    expect(write(withAgentModels(TOOL.copilot, "anthropic"), "validator.md")).toBe(`---
name: 'aidd-orchestrator-validator'
description: 'Reviews the work'
model: 'claude-haiku-5.5'
reasoningEffort: 'medium'
include-custom-instructions: true
---
Review.
`);
  });

  it("leaves an agent whose role is not listed, or that declares its own model, as written", () => {
    const contract = withAgentModels(TOOL.claude, "anthropic");
    const plain = plainContract(TOOL.claude);
    const pinned = "---\ndescription: d\nmodel: claude-opus-5-5\n---\nBody.\n";
    expect(write(contract, "planner.md")).toBe(write(plain, "planner.md"));
    expect(write(contract, "explorer.md", pinned)).toBe(write(plain, "explorer.md", pinned));
  });

  it("gives a Kilo agent a provider-prefixed model and the effort as its variant", () => {
    expect(write(withAgentModels(TOOL.kilo, "anthropic"), "explorer.md")).toBe(`---
description: 'Reviews the work'
model: 'anthropic/claude-haiku-5-5'
variant: 'medium'
mode: 'subagent'
---
Review.
`);
  });

  it("refuses a provider the host cannot run, and a host with no provider", () => {
    expect(() => withAgentModels(TOOL.codex, "mistral")).toThrow(
      'Provider "mistral" is not supported for "codex". Use: openai.'
    );
    expect(() => withAgentModels(TOOL.antigravity, "openai")).toThrow(
      'No agent provider is supported for "antigravity".'
    );
  });
});

describe("the main session's settings", () => {
  it.each([
    [TOOL.claude, "anthropic", { model: "sonnet", effortLevel: "medium" }],
    // OpenCode's root `model` keeps no variant, so no effort is written.
    [TOOL.opencode, "mistral", { model: "mistral/mistral-large-4" }],
  ] as const)(
    "resolves %s / %s to the main session's tier model, in native settings",
    (host, provider, expected) => {
      expect(registeredAiProfile(host).agentModels()?.mainSettingsValues(provider)).toStrictEqual(
        expected
      );
    }
  );

  it.each([
    [TOOL.codex, "openai"],
    [TOOL.copilot, "openai"],
    [TOOL.cursor, "anthropic"],
    [TOOL.kilo, "mistral"],
  ] as const)("leaves %s without a file-based main model", (host, provider) => {
    expect(registeredAiProfile(host).agentModels()?.mainSettingsValues(provider)).toStrictEqual({});
  });
});

describe("a models section", () => {
  it("refuses a provider the model table does not define", () => {
    expect(() => new ModelsSection({ providers: ["bogus"] })).toThrow(
      '"bogus" is no provider AGENT_MODELS defines.'
    );
  });

  it("refuses aliases over a provider whose tiers carry none", () => {
    expect(() => new ModelsSection({ providers: ["openai"], aliases: true })).toThrow(
      'Provider "openai" has no alias for every tier.'
    );
  });

  it("refuses a hosted variant over a provider the tool does not run", () => {
    expect(() => new ModelsSection({ providers: ["openai"], hostedVariant: "anthropic" })).toThrow(
      'Hosted variant provider "anthropic" is not among the providers the tool runs.'
    );
  });
});

describe("the hosted model variant", () => {
  it.each([
    [TOOL.claude, "anthropic"],
    [TOOL.codex, "openai"],
    [TOOL.copilot, undefined],
  ] as const)("answers for %s: %s", (host, provider) => {
    expect(registeredAiProfile(host).agentModels()?.hostedVariant()).toBe(provider);
  });
});

describe("a Claude build", () => {
  it("names each role's model by the tier's alias, keeping the table's effort", () => {
    const contract = withAgentModels(TOOL.claude, "anthropic");
    for (const [role, tier] of Object.entries(AGENT_MODELS.roles)) {
      const { alias, effort } = AGENT_MODELS.providers.anthropic[tier];
      expect(write(contract, `${role}.md`)).toContain(`model: '${alias}'\neffort: '${effort}'`);
    }
    const roles = registeredAiProfile(TOOL.claude)
      .agentModels()
      ?.roleModels("anthropic")
      .flatMap((group) => group.roles);
    expect(roles?.sort()).toEqual(Object.keys(AGENT_MODELS.roles).sort());
  });
});

describe("a tier override", () => {
  it("replaces the tier's model and keeps the preset's effort", () => {
    const contract = withAgentModels(TOOL.codex, "openai", { smart: "gpt-9" });
    expect(write(contract, "reviewer.md")).toContain(
      'model = "gpt-9"\nmodel_reasoning_effort = "high"'
    );
    expect(write(contract, "explorer.md")).toContain('model = "gpt-6-luna"');
  });

  it("wins over a Claude alias, and moves the main session on the standard tier", () => {
    const contract = withAgentModels(TOOL.claude, "anthropic", { light: "claude-haiku-9" });
    expect(write(contract, "explorer.md")).toContain("model: 'claude-haiku-9'\neffort: 'medium'");
    const models = registeredAiProfile(TOOL.claude).agentModels();
    expect(models?.mainSettingsValues("anthropic", { standard: "claude-sonnet-9" })).toStrictEqual({
      model: "claude-sonnet-9",
      effortLevel: "medium",
    });
    expect(models?.roleModels("anthropic", { smart: "claude-opus-9" })[0]).toStrictEqual({
      roles: ["reviewer"],
      model: "claude-opus-9",
      effort: "high",
    });
  });
});

describe("the tiers a host asks about", () => {
  it("lists each tier with its preset model, its roles and the ids the table knows", () => {
    expect(registeredAiProfile(TOOL.claude).agentModels()?.tierChoices("anthropic")).toStrictEqual([
      {
        tier: "light",
        model: "haiku",
        roles: ["explorer", "executor", "validator"],
        known: ["claude-haiku-5-5", "haiku"],
      },
      { tier: "standard", model: "sonnet", roles: [], known: ["claude-sonnet-5-5", "sonnet"] },
      { tier: "smart", model: "opus", roles: ["reviewer"], known: ["claude-opus-5-5", "opus"] },
    ]);
  });

  it("pre-fills a prefixing host's model without the provider prefix", () => {
    const smart = registeredAiProfile(TOOL.opencode)
      .agentModels()
      ?.tierChoices("anthropic")
      .find(({ tier }) => tier === "smart");
    expect(smart?.model).toBe("claude-opus-5-5");
  });

  it("does not prefix again a model that already names its provider", () => {
    const models = registeredAiProfile(TOOL.opencode).agentModels();
    expect(models?.roleModels("anthropic", { smart: "anthropic/claude-opus-5-5" })).toContainEqual({
      roles: ["reviewer"],
      model: "anthropic/claude-opus-5-5",
      effort: "high",
    });
  });

  it("keeps a chosen model that names another provider of the tool", () => {
    const models = registeredAiProfile(TOOL.opencode).agentModels();
    expect(
      models?.roleModels("anthropic", { smart: "claude-code/claude-opus-5-5" })
    ).toContainEqual({
      roles: ["reviewer"],
      model: "claude-code/claude-opus-5-5",
      effort: "high",
    });
  });

  it("knows a tool's own spelling of a model beside the table's id", () => {
    const smart = registeredAiProfile(TOOL.copilot)
      .agentModels()
      ?.tierChoices("anthropic")
      .find(({ tier }) => tier === "smart");
    expect(smart?.known).toStrictEqual(["claude-opus-5-5", "claude-opus-5.5"]);
  });

  it("knows the Claude alias only for a host that names tiers by alias", () => {
    const known = (tool: AiToolId) =>
      registeredAiProfile(tool)
        .agentModels()
        ?.tierChoices("anthropic")
        .find(({ tier }) => tier === "smart")?.known;
    expect(known(TOOL.opencode)).toStrictEqual(["claude-opus-5-5"]);
    expect(known(TOOL.claude)).toStrictEqual(["claude-opus-5-5", "opus"]);
  });

  it("never asks Codex the standard tier, whose main session is the person's", () => {
    const tiers = registeredAiProfile(TOOL.codex).agentModels()?.tierChoices("openai");
    expect(tiers?.map(({ tier }) => tier)).toStrictEqual(["light", "smart"]);
  });

  it("says which hosts may see a pinned model refused", () => {
    expect(registeredAiProfile(TOOL.copilot).agentModels()?.pinRefusedOnSomePlans()).toBe(true);
    expect(registeredAiProfile(TOOL.claude).agentModels()?.pinRefusedOnSomePlans()).toBe(false);
  });
});
