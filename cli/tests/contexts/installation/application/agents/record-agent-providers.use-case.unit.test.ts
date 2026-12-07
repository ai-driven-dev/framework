import { describe, expect, it } from "vitest";
import { RecordAgentProviders } from "../../../../../src/contexts/installation/application/agents/record-agent-providers.use-case.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { InMemoryAgentModelStore } from "../../testing/in-memory-agent-model-store.fake.js";

function recorder(providers: Record<string, string | null> = {}) {
  const store = new InMemoryAgentModelStore(providers);
  return { store, record: new RecordAgentProviders(store, registeredTools()) };
}

describe("recording the agent provider of each host", () => {
  it("records the provider of each host and hands back what was recorded before", async () => {
    const { store, record } = recorder({ opencode: "openai", cursor: "anthropic" });

    const { chosen, before } = await record.execute({
      hosts: [TOOL.opencode],
      provider: "mistral",
    });

    expect(store.providers).toStrictEqual({ opencode: "mistral", cursor: "anthropic" });
    expect(before).toStrictEqual({ opencode: "openai", cursor: "anthropic" });
    expect([...chosen]).toStrictEqual([["opencode", "mistral"]]);
  });

  it("saves no provider as the choice of every host named when none is chosen", async () => {
    const { store, record } = recorder({ opencode: "openai", cursor: "anthropic" });

    const { chosen } = await record.execute({ hosts: [TOOL.opencode] });

    expect(store.providers).toStrictEqual({ opencode: null, cursor: "anthropic" });
    expect(chosen.size).toBe(0);
  });

  it("keeps a host saved with no provider on the IDE's model instead of giving it the first", async () => {
    const { store, record } = recorder({ opencode: null });

    const { chosen } = await record.execute({
      hosts: [TOOL.opencode, TOOL.claude],
      keepSaved: true,
    });

    expect([...chosen]).toStrictEqual([["claude", "anthropic"]]);
    expect(store.providers).toStrictEqual({ opencode: null, claude: "anthropic" });
  });

  it("keeps the saved provider of each host and gives the others their tool's first", async () => {
    const { store, record } = recorder({ opencode: "mistral" });

    const { chosen, before } = await record.execute({
      hosts: [TOOL.opencode, TOOL.claude],
      keepSaved: true,
    });

    expect([...chosen]).toStrictEqual([
      ["opencode", "mistral"],
      ["claude", "anthropic"],
    ]);
    expect(store.providers).toStrictEqual({ opencode: "mistral", claude: "anthropic" });
    expect(before).toStrictEqual({ opencode: "mistral" });
  });

  it("refuses a saved provider its host no longer runs before writing anything", async () => {
    const { store, record } = recorder({ claude: "mistral" });

    await expect(record.execute({ hosts: [TOOL.claude], keepSaved: true })).rejects.toThrow(
      'Provider "mistral" is not supported for "claude". Use: anthropic.'
    );
    expect(store.providers).toStrictEqual({ claude: "mistral" });
  });

  it("refuses a provider one host cannot run before writing anything", async () => {
    const { store, record } = recorder({ cursor: "anthropic" });

    await expect(
      record.execute({ hosts: [TOOL.opencode, TOOL.claude], provider: "mistral" })
    ).rejects.toThrow('Provider "mistral" is not supported for "claude". Use: anthropic.');
    expect(store.providers).toStrictEqual({ cursor: "anthropic" });
  });

  it("refuses a provider for a host that runs no agent provider at all", async () => {
    const { record } = recorder();

    await expect(
      record.execute({ hosts: [TOOL.antigravity], provider: "anthropic" })
    ).rejects.toThrow('No agent provider is supported for "antigravity".');
  });

  it("saves the tier overrides of the hosts it records, handing back what they replaced", async () => {
    const store = new InMemoryAgentModelStore(
      {},
      {},
      { claude: { light: "old" }, cursor: { smart: "kept" } }
    );
    const record = new RecordAgentProviders(store, registeredTools());

    const { overridesBefore } = await record.execute({
      hosts: [TOOL.claude],
      provider: "anthropic",
      overrides: { smart: "claude-opus-9" },
    });

    expect(store.overrides).toStrictEqual({
      claude: { smart: "claude-opus-9" },
      cursor: { smart: "kept" },
    });
    expect(overridesBefore).toStrictEqual({ claude: { light: "old" }, cursor: { smart: "kept" } });
  });

  it("refuses tier models for a host saved on no provider before writing anything", async () => {
    const { store, record } = recorder({ opencode: null });

    await expect(
      record.execute({ hosts: [TOOL.opencode], keepSaved: true, overrides: { smart: "x" } })
    ).rejects.toThrow(
      "opencode runs no provider, so its models cannot change. Name one with --provider."
    );
    expect(store.providers).toStrictEqual({ opencode: null });
    expect(store.overrides).toStrictEqual({});
  });

  it("writes the providers and their overrides in one save", async () => {
    const { store, record } = recorder();

    await record.execute({
      hosts: [TOOL.claude],
      provider: "anthropic",
      overrides: { smart: "claude-opus-9" },
    });

    expect(store.choiceWrites).toBe(1);
  });

  it("records nothing on a dry run, and refuses what it would refuse", async () => {
    const { store, record } = recorder({ opencode: null });

    await expect(
      record.execute({
        hosts: [TOOL.opencode],
        keepSaved: true,
        overrides: { smart: "x" },
        dryRun: true,
      })
    ).rejects.toThrow("opencode runs no provider");
    const planned = await record.execute({
      hosts: [TOOL.claude],
      provider: "anthropic",
      overrides: { smart: "x" },
      dryRun: true,
    });

    expect([...planned.chosen]).toStrictEqual([["claude", "anthropic"]]);
    expect(store.providers).toStrictEqual({ opencode: null });
    expect(store.overrides).toStrictEqual({});
  });

  it("forgets a host's overrides once it is saved on no provider, keeps them when saved ones are kept", async () => {
    const store = new InMemoryAgentModelStore(
      { claude: "anthropic" },
      {},
      { claude: { smart: "x" } }
    );
    const record = new RecordAgentProviders(store, registeredTools());

    await record.execute({ hosts: [TOOL.claude], keepSaved: true });
    expect(store.overrides).toStrictEqual({ claude: { smart: "x" } });

    await record.execute({ hosts: [TOOL.claude] });
    expect(store.overrides).toStrictEqual({});
  });
});
