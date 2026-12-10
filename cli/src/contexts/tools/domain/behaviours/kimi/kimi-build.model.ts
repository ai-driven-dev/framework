/** Flat: Kimi's own `instructions/` and agents folders, as `.agents/agents/` is Antigravity's. */

import {
  agentsIn,
  commandsAsSkillsIn,
  flatMcpFileArtifact,
  rulesArtifact,
  skillsIn,
} from "../../../../../shared/domain/materialization/artifact-path.js";
import type {
  AgentMarkdown,
  ToolBuildContract,
} from "../../../../../shared/domain/materialization/build-contract.js";
import type { FlatArtifactLayout } from "../../../../../shared/domain/materialization/flat-paths.js";
import type { PluginPresence } from "../../../../../shared/domain/materialization/plugin-presence.js";
import { rewritePluginRootInJson } from "../../../../../shared/domain/materialization/plugin-root-path-rewrite.js";
import { toolWarning } from "../../../../../shared/domain/plugin/plugin-translation-skip.js";
import { portableAgentFrontmatter } from "../../formats/agents/portable-agent.js";
import { AGENTS_FILE, agentsIndexFiles } from "../../formats/agents-rules-index.js";
import type { HookEventMap, HooksRouting } from "../../formats/hooks/descriptor.js";
import { pluginTreeHooksArtifact } from "../../formats/hooks/routes.js";
import { hostToolNames } from "../../formats/host-tool-names.js";
import { shapeEntries } from "../../hooks/hooks-entry-shape.js";
import { routeEvents } from "../../hooks/hooks-route.js";
import { unmappedEventWarning } from "../../hooks/hooks-warnings.js";
import { matcherGroupsByEvent } from "../../hooks/plugin-hooks-shape.js";
import { identityFields } from "../../marketplace-catalog.js";

export type KimiAgentTools = ReadonlyMap<string, string>;

/** Kimi matches `tools` by exact name and an MCP tool by an `mcp__` glob, the form Claude uses. */
const MCP_PREFIX = "mcp__";

/** Kimi gives every tool to an agent with no `tools`, as Claude does, so none is written then. */
/** A Claude tool with no Kimi name is dropped (narrows the grant); inline so empty stays `[]`. */
function kimiTools(declared: string[], byClaudeTool: KimiAgentTools): string {
  return JSON.stringify(
    hostToolNames(declared, byClaudeTool, (tool) => tool.startsWith(MCP_PREFIX))
  );
}

function kimiAgentMarkdown(agentTools: KimiAgentTools): AgentMarkdown {
  return {
    frontmatter: (frontmatter) => {
      // Kimi documents no `model`, and ignores a key it does not know: none is written.
      const {
        model: _model,
        tools,
        ...portable
      } = portableAgentFrontmatter(frontmatter, String(frontmatter.name));
      return tools === undefined ? portable : { ...portable, tools: kimiTools(tools, agentTools) };
    },
    pluginPrefixedName: true,
  };
}

export interface KimiFlatSpec {
  readonly layout: FlatArtifactLayout;
  readonly mcpPath: string;
  readonly agentTools: KimiAgentTools;
  readonly hooksReason: string;
}

function kimiFlatArtifacts({
  layout,
  mcpPath,
  agentTools,
  hooksReason,
}: KimiFlatSpec): ToolBuildContract["artifacts"] {
  return {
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
      agentMarkdown: kimiAgentMarkdown(agentTools),
    },
    rules: rulesArtifact(layout),
    commands: commandsAsSkillsIn(layout),
    mcp: flatMcpFileArtifact(mcpPath),
    hooks: { supported: false, reason: hooksReason },
  };
}

export function buildKimiFlatContract(spec: KimiFlatSpec): ToolBuildContract {
  return {
    manifestFileRelative: null,
    synthesizeManifest: null,
    manifestSchemaName: null,
    artifacts: kimiFlatArtifacts(spec),
    buildMarketplaceCatalog: null,
    buildMarketplaceEntry: null,
    configArtifact: {
      reads: () => [AGENTS_FILE],
      probes: () => [],
      assets: { tool: "kimi", names: [] },
      emit: ({ existing, rulesGlobs }) => agentsIndexFiles(existing, rulesGlobs),
    },
  };
}

/** Where Kimi reads a plugin's manifest: see the Kimi plugins docs. */
const PLUGIN_MANIFEST_RELATIVE = ".kimi-plugin/plugin.json";

const CATALOG_VERSION = "2";

/** Kimi's hooks, with the native event each canonical event fires on. */
export type KimiHooks = HooksRouting & { readonly eventMap: HookEventMap };

export interface KimiPluginSpec {
  readonly agentTools: KimiAgentTools;
  readonly hooks: KimiHooks;
  /** A catalog is any JSON path or URL a user names; see the Kimi plugins docs. */
  readonly marketplaceRelative: string;
}

/** Fields per https://www.kimi.com/code/docs/en/kimi-code-cli/customization/plugins.html */
const MANIFEST_ENTRY = {
  wrapper: {},
  entries: { shape: "flat", fieldsKept: ["command", "matcher", "timeout"] },
} as const;

function manifestHooks(shipped: Readonly<Record<string, unknown>>, { eventMap }: KimiHooks) {
  const { routed, skipped } = routeEvents(
    matcherGroupsByEvent(rewritePluginRootInJson(shipped)),
    eventMap,
    (groups) => shapeEntries(groups, MANIFEST_ENTRY)
  );
  return {
    entries: routed.flatMap(([event, entries]) => entries.map((entry) => ({ event, ...entry }))),
    skipped,
  };
}

/** Every path starts with `./`; `repository` is left out because Kimi lists no such field. */
/** No `agents` key: Kimi finds `agents/` itself; servers and hooks are inline, not paths. */
function kimiPluginManifest(hooks: KimiHooks) {
  return (
    source: Record<string, unknown>,
    { skillsList, hasCommands, mcpServers, hooks: shipped }: PluginPresence,
    warn?: (warning: string) => void
  ): Record<string, unknown> => {
    const { repository: _repository, ...identity } = identityFields(source);
    const { entries, skipped } = manifestHooks(shipped, hooks);
    for (const event of skipped) warn?.(toolWarning("kimi", unmappedEventWarning(event)));
    return {
      ...identity,
      ...(skillsList.length > 0 && { skills: "./skills/" }),
      ...(hasCommands && { commands: "./commands/" }),
      ...(Object.keys(mcpServers).length > 0 && {
        mcpServers: rewritePluginRootInJson(mcpServers),
      }),
      ...(entries.length > 0 && { hooks: entries }),
    };
  };
}

export function buildKimiPluginContract({
  agentTools,
  hooks,
  marketplaceRelative,
}: KimiPluginSpec): ToolBuildContract {
  return {
    manifestFileRelative: PLUGIN_MANIFEST_RELATIVE,
    synthesizeManifest: kimiPluginManifest(hooks),
    manifestSchemaName: null,
    artifacts: {
      skills: {
        supported: true,
        source: { kind: "fullTree", srcDir: "skills" },
        placement: { kind: "relative" },
      },
      agents: {
        supported: true,
        source: { kind: "filteredTree", srcDir: "agents", inputExt: ".md" },
        placement: { kind: "relative" },
        agentMarkdown: kimiAgentMarkdown(agentTools),
      },
      commands: {
        supported: true,
        source: { kind: "fullTree", srcDir: "commands" },
        placement: { kind: "relative" },
        commandMarkdown: { namePrefix: "", linkSyntax: [] },
      },
      mcp: { supported: false, reason: "Kimi reads a plugin's servers from its manifest" },
      hooks: pluginTreeHooksArtifact(hooks),
    },
    buildMarketplaceCatalog: async (_source, plugins) => ({
      catalog: { version: CATALOG_VERSION, plugins },
      schemaName: null,
      destRelPath: marketplaceRelative,
    }),
    buildMarketplaceEntry: async ({ name }) => ({
      id: name,
      displayName: name,
      source: `../plugins/${name}`,
    }),
  };
}
