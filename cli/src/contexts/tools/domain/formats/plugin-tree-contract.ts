import type {
  AgentMarkdown,
  ConvertHooks,
  ToolBuildContract,
} from "../../../../shared/domain/materialization/build-contract.js";
import {
  buildSharedEntry,
  buildSharedMarketplace,
  synthesizeSharedManifest,
} from "../marketplace-catalog.js";
import type { HooksRouting } from "./hooks/descriptor.js";
import { pluginTreeHooksArtifact } from "./hooks/routes.js";

interface PluginTreeLayout {
  readonly manifestRelative: string;
  readonly marketplaceRelative: string;
  readonly agentMarkdown: AgentMarkdown;
  /** The file the plugin's MCP servers go in, when the tool reads one other than `.mcp.json`. */
  readonly mcpRelative?: string;
  /** The extension the tool reads an agent file by, when it is not the source's `.md`. */
  readonly agentExt?: string;
  /** The form of a plugin's hooks file, when the tool reads it in one of its own. */
  readonly hooksConversion?: ConvertHooks;
  /** The tool loads a plugin's `commands/` folder, which the build then ships. */
  readonly commands?: true;
  /** The tool loads that folder only when the manifest names it. */
  readonly commandsField?: true;
}

/** A plugin's commands folder, shipped as the plugin holds it. */
export const commandsFolder = {
  supported: true,
  source: { kind: "fullTree", srcDir: "commands" },
  placement: { kind: "relative" },
  commandMarkdown: { namePrefix: "", linkSyntax: [] },
} as const;

function pluginTreeArtifacts(
  hooks: HooksRouting,
  agentMarkdown: AgentMarkdown,
  {
    mcpRelative,
    agentExt,
    hooksConversion,
    commands,
  }: Omit<
    PluginTreeLayout,
    "manifestRelative" | "marketplaceRelative" | "agentMarkdown" | "mcpRelative"
  > & { mcpRelative: string }
): ToolBuildContract["artifacts"] {
  return {
    skills: {
      supported: true,
      source: { kind: "fullTree", srcDir: "skills" },
      placement: { kind: "relative" },
    },
    agents: {
      supported: true,
      source: { kind: "filteredTree", srcDir: "agents", inputExt: ".md" },
      placement:
        agentExt === undefined
          ? { kind: "relative" }
          : { kind: "agentFiles", dir: "agents", ext: agentExt },
      agentMarkdown,
    },
    mcp: {
      supported: true,
      source: { kind: "configFile", srcPath: ".mcp.json" },
      placement: { kind: "file", at: mcpRelative },
    },
    hooks: pluginTreeHooksArtifact(hooks, hooksConversion),
    ...(commands && { commands: commandsFolder }),
  };
}

export function pluginTreeContract(
  hooks: HooksRouting,
  {
    manifestRelative,
    marketplaceRelative,
    agentMarkdown,
    mcpRelative = ".mcp.json",
    agentExt,
    hooksConversion,
    commands,
    commandsField,
  }: PluginTreeLayout
): ToolBuildContract {
  return {
    pluginRootToken: hooks.rootToken,
    manifestFileRelative: manifestRelative,
    synthesizeManifest: (source, presence) =>
      synthesizeSharedManifest(source, presence, {
        agentsField: true,
        hooksField: hooks.manifestNamesHooks === true,
        mcpRelative,
        agentExt,
        commandsField,
      }),
    manifestSchemaName: "plugin-manifest",
    artifacts: pluginTreeArtifacts(hooks, agentMarkdown, {
      mcpRelative,
      agentExt,
      hooksConversion,
      commands,
    }),
    buildMarketplaceCatalog: async (source, entries, _fs) => ({
      catalog: buildSharedMarketplace(
        source as Parameters<typeof buildSharedMarketplace>[0],
        entries
      ),
      schemaName: "claude-marketplace",
      destRelPath: marketplaceRelative,
    }),
    buildMarketplaceEntry: async ({ name, outDir, srcEntry, fs }) =>
      buildSharedEntry({ fs, name, srcEntry, outDir, outputManifestRelative: manifestRelative }),
  };
}
