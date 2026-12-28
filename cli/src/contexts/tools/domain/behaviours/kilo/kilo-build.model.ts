/** Kilo follows OpenCode's config and MCP format, with its own `.kilo/` paths. */

import {
  agentsIn,
  commandsArtifact,
  rulesArtifact,
  skillsIn,
} from "../../../../../shared/domain/materialization/artifact-path.js";
import type {
  AgentMarkdown,
  ConfigArtifactFile,
  ConfigArtifactInput,
  ToolBuildContract,
} from "../../../../../shared/domain/materialization/build-contract.js";
import type { CommandMarkdown } from "../../../../../shared/domain/materialization/command-markdown.js";
import type {
  FlatArtifactLayout,
  FlatHooksLoaderEntry,
} from "../../../../../shared/domain/materialization/flat-paths.js";
import type {
  FlatHooksRoute,
  HooksDescriptor,
  HooksRouting,
} from "../../formats/hooks/descriptor.js";
import {
  bridgeRuntimeFiles,
  flatHooksArtifact,
  pluginLoaders,
} from "../../formats/hooks/flat-routes.js";
import { addTypedInstruction } from "../../formats/mcp/typed-instructions.js";
import { buildTypedMcpFlatConfig } from "../../formats/mcp/typed-mcp-merge.js";
import { collectTypedMcp } from "../../formats/mcp/typed-mcp-section.js";
import { chooseOutputPath, type McpOutputPathCandidates } from "../../sections/mcp-section.js";
import { generateKiloHooksBridge } from "./kilo-hooks-bridge.model.js";

/** Kilo's hooks as the profile declares them: a loader with no hooks file. */
type KiloHooks = HooksRouting & {
  readonly file?: never;
  readonly flat: FlatHooksRoute & { readonly loaderEntry: FlatHooksLoaderEntry };
  readonly bridgeRuntimes: NonNullable<HooksDescriptor["bridgeRuntimes"]>;
};

/** What the profile declares for a flat build: its agent and command markdown and its config candidates. */
interface KiloFlatData {
  readonly agentMarkdown: AgentMarkdown;
  readonly commandMarkdown: CommandMarkdown;
  readonly config: McpOutputPathCandidates;
}

function emitKiloConfig(
  { hooks, candidates }: { hooks: KiloHooks; candidates: McpOutputPathCandidates },
  input: ConfigArtifactInput
): readonly ConfigArtifactFile[] {
  const { builtPlugins, pluginMcp, rulesGlobs, existing, assets } = input;
  const configPath = chooseOutputPath(candidates, (relPath) => existing.has(relPath));
  const incoming = collectTypedMcp(builtPlugins, pluginMcp);
  const asset = assets.get("kilo.json");
  const base = typeof asset === "string" ? asset : JSON.stringify(asset);
  const config = buildTypedMcpFlatConfig({
    baseConfig: base,
    existing: existing.get(configPath) ?? null,
    incoming,
  });
  const listed = rulesGlobs.reduce(addTypedInstruction, config);
  return [{ path: configPath, content: listed }, ...bridgeRuntimeFiles(hooks, input)];
}

export function buildKiloFlatContract(
  hooks: KiloHooks,
  layout: FlatArtifactLayout,
  { agentMarkdown, commandMarkdown, config }: KiloFlatData
): ToolBuildContract {
  return {
    manifestFileRelative: null,
    synthesizeManifest: null,
    manifestSchemaName: null,
    artifacts: {
      skills: {
        supported: true,
        source: { kind: "fullTree", srcDir: "skills" },
        placement: skillsIn(layout),
        rewriteSkillName: true,
      },
      agents: {
        supported: true,
        source: { kind: "filteredTree", srcDir: "agents", inputExt: ".md" },
        placement: agentsIn(layout),
        agentMarkdown,
      },
      rules: rulesArtifact(layout),
      commands: commandsArtifact(layout, commandMarkdown),
      mcp: { supported: false, reason: "carried by the config artifact, not a file of its own" },
      hooks: flatHooksArtifact(hooks, { tool: "kilo", bridge: generateKiloHooksBridge }),
    },
    buildMarketplaceCatalog: null,
    buildMarketplaceEntry: null,
    configArtifact: {
      reads: () => config.tiers.flat(),
      probes: (builtPlugins) =>
        builtPlugins.flatMap((plugin) => pluginLoaders(hooks.flat.loaderEntry, plugin)),
      assets: {
        tool: "kilo",
        names: ["kilo.json", ...hooks.bridgeRuntimes.map((runtime) => runtime.asset)],
      },
      emit: (input) => emitKiloConfig({ hooks, candidates: config }, input),
    },
  };
}
