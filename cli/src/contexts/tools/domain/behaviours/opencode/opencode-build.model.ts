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
import { buildTypedMcpFlatConfig } from "../../formats/mcp/typed-mcp-merge.js";
import { collectTypedMcp } from "../../formats/mcp/typed-mcp-section.js";
import { chooseOutputPath, type McpOutputPathCandidates } from "../../sections/mcp-section.js";
import { generateOpencodeHooksBridge } from "./opencode-hooks-bridge.model.js";

type OpencodeHooks = HooksRouting & {
  readonly file?: never;
  readonly flat: FlatHooksRoute & { readonly loaderEntry: FlatHooksLoaderEntry };
  readonly bridgeRuntimes: NonNullable<HooksDescriptor["bridgeRuntimes"]>;
};

/** The bundled base configuration, by its asset name. */
const CONFIG_ASSET = "opencode.json";

/** What the profile declares for a flat build: agent and command markdown, config candidates. */
interface OpencodeFlatData {
  readonly agentMarkdown: AgentMarkdown;
  readonly commandMarkdown: CommandMarkdown;
  readonly config: McpOutputPathCandidates;
}

function emitOpencodeConfig(
  { hooks, candidates }: { hooks: OpencodeHooks; candidates: McpOutputPathCandidates },
  input: ConfigArtifactInput
): readonly ConfigArtifactFile[] {
  const { builtPlugins, pluginMcp, existing, assets } = input;
  const configPath = chooseOutputPath(candidates, (relPath) => existing.has(relPath));
  const incoming = collectTypedMcp(builtPlugins, pluginMcp);
  const baseAsset = assets.get(CONFIG_ASSET);
  const base = typeof baseAsset === "string" ? baseAsset : JSON.stringify(baseAsset);
  const config = {
    path: configPath,
    content: buildTypedMcpFlatConfig({
      baseConfig: base,
      existing: existing.get(configPath) ?? null,
      incoming,
      mergedKeys: ["instructions"],
    }),
  };
  return [config, ...bridgeRuntimeFiles(hooks, input)];
}

export function buildOpencodeFlatContract(
  hooks: OpencodeHooks,
  layout: FlatArtifactLayout,
  { agentMarkdown, commandMarkdown, config }: OpencodeFlatData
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
      mcp: { supported: false, reason: "carried by the config artifact (opencode.json mcp)" },
      hooks: flatHooksArtifact(hooks, { tool: "opencode", bridge: generateOpencodeHooksBridge }),
    },
    buildMarketplaceCatalog: null,
    buildMarketplaceEntry: null,
    configArtifact: {
      reads: () => config.tiers.flat(),
      probes: (builtPlugins) =>
        builtPlugins.flatMap((plugin) => pluginLoaders(hooks.flat.loaderEntry, plugin)),
      assets: {
        tool: "opencode",
        names: [CONFIG_ASSET, ...hooks.bridgeRuntimes.map((runtime) => runtime.asset)],
      },
      emit: (input) => emitOpencodeConfig({ hooks, candidates: config }, input),
    },
  };
}
