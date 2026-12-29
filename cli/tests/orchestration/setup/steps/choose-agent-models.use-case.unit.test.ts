import { describe, expect, it } from "vitest";
import { ChooseAgentModels } from "../../../../src/orchestration/setup/steps/choose-agent-models.use-case.js";
import { ScriptedPrompter } from "../../../shared/testing/scripted-prompter.fake.js";
import {
  SECOND_SYNTHETIC_TOOL,
  syntheticConfig,
  syntheticMixedCatalog,
} from "../../../shared/testing/synthetic-tool-id.builder.js";

const { select, input } = ScriptedPrompter.answer;

/** Runs anthropic on aliases and takes a main session, as a Claude-like tool does. */
const MAIN_CONFIG = syntheticConfig("syntheticmain", ["anthropic"], {
  aliases: true,
  main: { settingsFile: "settings.json" },
});
const MAIN_TOOL = MAIN_CONFIG.toolId;
const PLAIN_CONFIG = syntheticConfig("syntheticplain");
const CATALOG = syntheticMixedCatalog([MAIN_CONFIG, PLAIN_CONFIG]);

function ask(
  prompter: ScriptedPrompter,
  hosts = [MAIN_TOOL],
  saved: Record<string, string | null> = {}
) {
  return new ChooseAgentModels(prompter, CATALOG, {
    providers: async () => saved,
  }).execute({ hosts });
}

describe("choosing the agent models", () => {
  it("asks nothing with no host that runs the agents", async () => {
    const prompter = new ScriptedPrompter([]);
    const useCase = new ChooseAgentModels(prompter, CATALOG, {
      providers: async () => ({}),
    });

    expect(await useCase.execute({ hosts: [PLAIN_CONFIG.toolId] })).toBeUndefined();
    expect(await useCase.execute({ hosts: [] })).toBeUndefined();
  });

  it("offers the session, each preset a host runs, and custom, the session first", async () => {
    const prompter = new ScriptedPrompter([select("session")]);

    await ask(prompter, [MAIN_TOOL, SECOND_SYNTHETIC_TOOL]);

    expect(prompter.askedSelects[0]?.names).toStrictEqual([
      "Keep the session's model",
      `Preset openai (${SECOND_SYNTHETIC_TOOL})`,
      `Preset anthropic (${MAIN_TOOL})`,
      "Custom, from a preset",
    ]);
  });

  it("changes nothing when the session is kept and no host pins a provider", async () => {
    expect(await ask(new ScriptedPrompter([select("session")]))).toBeUndefined();
  });

  it("gives a pinned host back the session's model when the session is kept", async () => {
    const chosen = await ask(new ScriptedPrompter([select("session")]), [MAIN_TOOL], {
      [MAIN_TOOL]: "anthropic",
    });

    expect(chosen).toStrictEqual({ hosts: [MAIN_TOOL], provider: undefined });
  });

  it("offers to keep the saved provider first, and the IDE's model as an explicit unpin", async () => {
    const prompter = new ScriptedPrompter([select("keep")]);

    const chosen = await ask(prompter, [MAIN_TOOL], { [MAIN_TOOL]: "anthropic" });

    expect(prompter.askedSelects[0]?.names.slice(0, 2)).toStrictEqual([
      "Keep current (anthropic)",
      "Use the IDE's model (unpin)",
    ]);
    expect(chosen).toBeUndefined();
  });

  it("applies a preset to the hosts that run it", async () => {
    const chosen = await ask(new ScriptedPrompter([select("preset:openai")]), [
      MAIN_TOOL,
      SECOND_SYNTHETIC_TOOL,
    ]);

    expect(chosen).toStrictEqual({ hosts: [SECOND_SYNTHETIC_TOOL], provider: "openai" });
  });

  it("asks each tier prefilled with the preset's model and its agents, and Enter keeps it", async () => {
    const prompter = new ScriptedPrompter([
      select("custom"),
      input(""),
      input("sonnet"),
      input("claude-opus-9"),
    ]);

    const chosen = await ask(prompter);

    expect(prompter.askedInputs).toStrictEqual([
      { message: "light: explorer, executor, validator", defaultValue: "haiku" },
      { message: "standard: main session", defaultValue: "sonnet" },
      { message: "smart: reviewer", defaultValue: "opus" },
    ]);
    expect(chosen).toStrictEqual({
      hosts: [MAIN_TOOL],
      provider: "anthropic",
      overrides: { smart: "claude-opus-9" },
    });
  });

  it("never asks Codex the standard tier", async () => {
    const prompter = new ScriptedPrompter([select("custom")]);

    await ask(prompter, [SECOND_SYNTHETIC_TOOL]);

    expect(prompter.askedInputs.map(({ message }) => message.split(":")[0])).toStrictEqual([
      "light",
      "smart",
    ]);
  });
});
