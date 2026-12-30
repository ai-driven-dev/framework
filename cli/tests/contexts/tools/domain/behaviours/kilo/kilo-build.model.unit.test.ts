import { describe, expect, it } from "vitest";
import { kilo } from "../../../../../../src/composition/tool-profiles/kilo.js";
import { DualConfigError } from "../../../../../../src/contexts/tools/contract/errors/tools.error.js";
import { artifactPath } from "../../../../../../src/shared/domain/materialization/artifact-path.js";
import type {
  ConfigArtifact,
  ConfigArtifactFile,
} from "../../../../../../src/shared/domain/materialization/build-contract.js";
import { builtAgent } from "../../../../../shared/testing/built-agent.builder.js";
import { present } from "../../../../../shared/testing/present.builder.js";
import { TOOL } from "../../../../../shared/testing/registered-tools.builder.js";
import { supported } from "../../../testing/build-artifacts.builder.js";

function configArtifactOf(): ConfigArtifact {
  const step = present(kilo.buildContracts.flat)().configArtifact;
  if (step === undefined) throw new Error("kilo flat declares no config artifact");
  return step;
}

function emit(input: {
  builtPlugins?: readonly string[];
  pluginMcp?: ReadonlyMap<string, string>;
  rulesGlobs?: readonly string[];
  existing?: Readonly<Record<string, string>>;
  asset?: string | Record<string, unknown>;
  present?: readonly string[];
}): readonly ConfigArtifactFile[] {
  return configArtifactOf().emit({
    builtPlugins: input.builtPlugins ?? [],
    pluginMcp: input.pluginMcp ?? new Map(),
    rulesGlobs: input.rulesGlobs ?? [],
    existing: new Map(Object.entries(input.existing ?? {})),
    present: new Set(input.present ?? []),
    assets: new Map<string, string | Record<string, unknown>>([
      ["kilo.json", input.asset ?? { $schema: "https://app.kilo.ai/config.json" }],
      ["aidd-bridge.js", "export function pluginBridge() {}"],
    ]),
  });
}

describe("building Kilo's flat contract", () => {
  it("places agents, skills, hook scripts and its generated bridge under .kilo", () => {
    const { artifacts } = present(kilo.buildContracts.flat)();
    expect(artifactPath(supported(artifacts.agents), "aidd-dev", "agents/reviewer.md")).toBe(
      ".kilo/agents/aidd-dev-reviewer.md"
    );
    expect(artifactPath(supported(artifacts.skills), "aidd-dev", "skills/01-plan/SKILL.md")).toBe(
      ".kilo/skills/aidd-dev-01-plan/SKILL.md"
    );
    const hooks = supported(artifacts.hooks);
    expect(artifactPath(hooks, "aidd-context", "hooks/update_memory.js")).toBe(
      ".kilo/hooks/aidd-context/update_memory.js"
    );
    expect(artifactPath(hooks, "aidd-context", "hooks/kilo-plugin.js")).toBe(
      ".kilo/plugin/aidd-context.js"
    );
    expect(hooks.hooksBridge?.dir).toBe(".kilo/plugin/");
  });

  it("drops the name from a flat agent: Kilo names it after its file", () => {
    const transform = builtAgent(present(kilo.buildContracts.flat)(), "flat");
    expect(transform?.("---\nname: x\ndescription: Reads\n---\nBody.\n", "aidd-dev", "x.md")).toBe(
      "---\ndescription: 'Reads'\nmode: 'subagent'\n---\nBody.\n"
    );
  });

  it("reads every config file Kilo may keep, beside its artifacts and at the root", () => {
    expect(configArtifactOf().reads([])).toStrictEqual([
      ".kilo/kilo.json",
      ".kilo/kilo.jsonc",
      "kilo.json",
      "kilo.jsonc",
    ]);
    expect(configArtifactOf().assets).toStrictEqual({
      tool: TOOL.kilo,
      names: ["kilo.json", "aidd-bridge.js"],
    });
    expect(configArtifactOf().probes(["aidd-dev"])).toStrictEqual([
      ".kilo/plugin/aidd-dev.js",
      ".kilo/plugin/aidd-dev-hooks.js",
    ]);
  });

  it("delivers the runtime the bridges share once a plugin's bridge was built, and none before", () => {
    const paths = (present: readonly string[]) =>
      emit({ builtPlugins: ["aidd-dev", "aidd-pm"], present }).map((file) => file.path);

    expect([paths([".kilo/plugin/aidd-dev-hooks.js"]), paths([])]).toStrictEqual([
      [".kilo/kilo.jsonc", ".kilo/hooks/aidd-bridge.js"],
      [".kilo/kilo.jsonc"],
    ]);
  });

  it("writes Kilo's project-local base config and Kilo-compatible MCP entries", () => {
    const files = emit({
      builtPlugins: ["aidd-dev"],
      pluginMcp: new Map([
        [
          "aidd-dev",
          JSON.stringify({
            mcpServers: { "aidd-dev-context": { command: "node", args: ["server.js"] } },
          }),
        ],
      ]),
    });

    expect(files.map((f) => f.path)).toStrictEqual([".kilo/kilo.jsonc"]);
    expect(JSON.parse(files[0]?.content ?? "null")).toEqual({
      $schema: "https://app.kilo.ai/config.json",
      mcp: {
        "aidd-dev-context": { type: "local", command: ["node", "server.js"], enabled: true },
      },
    });
  });

  it("lists the rules each plugin placed in instructions, after the entries a person keeps", () => {
    const jsonc = '{\n  // project-owned\n  "instructions": ["docs/team.md"],\n}';
    const rulesGlobs = [".kilo/rules/aidd-craft-*.md", ".kilo/rules/aidd-dev-*.md"];
    const once = emit({ rulesGlobs, existing: { ".kilo/kilo.jsonc": jsonc } });
    const twice = emit({ rulesGlobs, existing: { ".kilo/kilo.jsonc": once[0]?.content ?? "" } });

    expect(JSON.parse(once[0]?.content ?? "null").instructions).toEqual([
      "docs/team.md",
      ...rulesGlobs,
    ]);
    expect(twice).toStrictEqual(once);
  });

  it("lists no instructions when no plugin placed a rule", () => {
    expect(JSON.parse(emit({})[0]?.content ?? "null")).not.toHaveProperty("instructions");
  });

  it("places rules at the top of .kilo/rules, named by plugin and group", () => {
    const { artifacts } = present(kilo.buildContracts.flat)();
    expect(
      artifactPath(
        supported(present(artifacts.rules)),
        "aidd-dev",
        "rules/01-standards/1-naming.md"
      )
    ).toBe(".kilo/rules/aidd-dev-01-standards-1-naming.md");
  });

  it("takes a bundled base config that comes as text as written", () => {
    const files = emit({ asset: '{"$schema":"https://app.kilo.ai/config.json"}' });

    expect(JSON.parse(files[0]?.content ?? "null")).toEqual({
      $schema: "https://app.kilo.ai/config.json",
    });
  });

  it("preserves existing JSONC configuration", () => {
    const jsonc = '{\n  // project-owned\n  "instructions": ["project.md"],\n  "theme": "dark",\n}';
    const once = emit({ existing: { ".kilo/kilo.jsonc": jsonc } });
    const twice = emit({ existing: { ".kilo/kilo.jsonc": once[0]?.content ?? "" } });

    expect(once.map((f) => f.path)).toStrictEqual([".kilo/kilo.jsonc"]);
    expect(JSON.parse(once[0]?.content ?? "null")).toEqual({
      $schema: "https://app.kilo.ai/config.json",
      instructions: ["project.md"],
      theme: "dark",
    });
    expect(twice).toStrictEqual(once);
  });

  it.each([
    [".kilo/kilo.json", ".kilo/kilo.json"],
    ["kilo.jsonc", "kilo.jsonc"],
    ["kilo.json", "kilo.json"],
  ])("writes into %s when the project already keeps it", (kept, written) => {
    const files = emit({ existing: { [kept]: "{}" } });

    expect(files.map((f) => f.path)).toStrictEqual([written]);
  });

  it.each([".kilo/kilo.json", ".kilo/kilo.jsonc"])(
    "prefers %s beside Kilo's artifacts over one at the root",
    (beside) => {
      const files = emit({ existing: { "kilo.json": "{}", [beside]: "{}" } });

      expect(files.map((f) => f.path)).toStrictEqual([beside]);
    }
  );

  it("preserves a user-owned MCP server on a generated-key collision", () => {
    const files = emit({
      builtPlugins: ["aidd-dev"],
      pluginMcp: new Map([
        [
          "aidd-dev",
          JSON.stringify({
            mcpServers: { "aidd-dev-context": { command: "node", args: ["server.js"] } },
          }),
        ],
      ]),
      existing: {
        ".kilo/kilo.jsonc": JSON.stringify({
          mcp: { "aidd-dev-context": { type: "local", command: ["user-server"] } },
        }),
      },
    });

    const config = JSON.parse(files[0]?.content ?? "null") as {
      mcp: Record<string, { command: string[] }>;
    };
    expect(config.mcp["aidd-dev-context"].command).toEqual(["user-server"]);
  });

  it.each([
    [".kilo/kilo.json", ".kilo/kilo.jsonc"],
    ["kilo.json", "kilo.jsonc"],
  ])("rejects ambiguous Kilo config files %s and %s", (json, jsonc) => {
    expect(() => emit({ existing: { [json]: "{}", [jsonc]: "{}" } })).toThrow(DualConfigError);
  });
});
