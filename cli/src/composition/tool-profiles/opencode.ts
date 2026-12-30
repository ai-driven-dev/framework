import opencodeJson from "../../../assets/configs/opencode/opencode.json" with { type: "json" };
import opencodeEvents from "../../../assets/configs/opencode/opencode-events.js.txt";
// biome-ignore lint/correctness/noUnresolvedImports: a source text the bundler inlines, never run here
import adapter from "../../../assets/hooks-runtime/host-bridge.cjs";
import { buildOpencodeFlatContract } from "../../contexts/tools/domain/behaviours/opencode/opencode-build.model.js";
import {
  OPENCODE_BRIDGE_NATIVES,
  opencodeBridge,
} from "../../contexts/tools/domain/behaviours/opencode/opencode-hooks-bridge.model.js";
import {
  BRIDGE_RUNTIME_FILE,
  declareBridgeHooks,
} from "../../contexts/tools/domain/bridges/event-bridge.js";
import { agentFrontmatterOf } from "../../contexts/tools/domain/formats/agents/agent-format.js";
import {
  aiddCommandsUnder,
  convertCommandFrontmatterNoHint,
} from "../../contexts/tools/domain/formats/command.js";
import { flatHooksSupport } from "../../contexts/tools/domain/formats/hooks/flat-routes.js";
import { toTypedMcpSection } from "../../contexts/tools/domain/formats/mcp/typed-mcp-section.js";
import { descriptionOnlyRule } from "../../contexts/tools/domain/formats/rule-frontmatter.js";
import { contract } from "../../contexts/tools/domain/profile/contract-builders.js";
import type { McpJsonDeclaration } from "../../contexts/tools/domain/profile/declared-sections.js";
import { defineAiTool } from "../../contexts/tools/domain/profile/define-tool.js";
import { installUnder } from "../../contexts/tools/domain/profile/tool-suffix.js";
import { coOwnedSettings } from "../../contexts/tools/domain/sections/config-section.js";
import {
  flatGlobalFilePath,
  flatPlacement,
} from "../../contexts/tools/domain/sections/layout-section.js";
import { ModelsSection } from "../../contexts/tools/domain/sections/models-section.js";
import { JsoncWriter } from "../../contexts/tools/infrastructure/jsonc-writer.adapter.js";
import {
  type FlatArtifactLayout,
  flatArtifactLayout,
} from "../../shared/domain/materialization/flat-paths.js";

/** No `name`, the file names it; `mode: subagent` keeps it out of primary agents; V2 `#variant`. */
const AGENT_FRONTMATTER = agentFrontmatterOf({
  keep: ["description", "model"],
  effortInModel: { open: "#" },
  set: { mode: "subagent" },
});

const DIRECTORY = ".opencode/";
const TOOL_SUFFIX = ".opencode.md";

const OPENCODE_FLAT_LAYOUT: FlatArtifactLayout = flatArtifactLayout(".opencode/", {
  skills: "single-level",
  rules: "top-level-no-frontmatter",
  agent: { ext: ".md" },
});

const OUTPUT_PATH_CANDIDATES = {
  tiers: [["opencode.json", "opencode.jsonc"]],
  fallback: "opencode.json",
  onMultipleCandidates: {
    error: { toolId: "opencode", detail: "opencode.json and opencode.jsonc exist" },
  },
};

/** A flat build writes into the .jsonc when the project has one, the .json otherwise. */
const FLAT_CONFIG_CANDIDATES = {
  tiers: [["opencode.jsonc"], ["opencode.json"]],
  fallback: "opencode.json",
  onMultipleCandidates: OUTPUT_PATH_CANDIDATES.onMultipleCandidates,
};

const FLAT_PLACEMENT = flatPlacement({
  artifacts: OPENCODE_FLAT_LAYOUT,
  namespacePrefix: "aidd-",
  globalFiles: {
    dir: "{home}/.config/opencode",
    map: flatGlobalFilePath(OPENCODE_FLAT_LAYOUT),
  },
});

// OpenCode scans no "hooks" family: scripts land under `hooks/` per plugin and are never imported.
const hooks = declareBridgeHooks(
  { toolId: "opencode", directory: DIRECTORY, adapter },
  OPENCODE_BRIDGE_NATIVES,
  {
    // The loader scans `{plugin,plugins}/*.{ts,js}` one level: only a plugin module or bridge fits.
    loaderEntry: {
      dir: `${DIRECTORY}plugin/`,
      // The one hook filename that is, by convention, a plugin's own OpenCode plugin module.
      baseName: "opencode-plugin.js",
    },
    bridgeRuntimes: [
      { asset: "opencode-events.js", path: `${DIRECTORY}hooks/opencode-events.js` },
      { asset: BRIDGE_RUNTIME_FILE, path: `${DIRECTORY}hooks/${BRIDGE_RUNTIME_FILE}` },
    ],
  }
);

const hooksDelivery = flatHooksSupport(hooks);
const [eventsRuntime, bridgeRuntime] = hooks.bridgeRuntimes;

/** The MCP servers file, rewritten in place so the comments a person wrote in it stay. */
const MCP_CONFIG: McpJsonDeclaration = {
  outputPath: "opencode.json",
  format: "json",
  mergeStrategy: "framework-prime",
  transformContent: toTypedMcpSection,
  keepsComments: true,
  outputPathCandidates: OUTPUT_PATH_CANDIDATES,
};

export const opencode = defineAiTool(
  {
    toolId: "opencode",
    distributionProbes: {
      marketplace: ["opencode.json"],
    },
    directory: DIRECTORY,
    toolSuffix: TOOL_SUFFIX,
    displayName: "OpenCode",
    signalDir: ".opencode/commands",
    configAssets: [
      {
        name: "opencode.json",
        content: opencodeJson,
        destination: "opencode.json",
        delivery: "section",
      },
      {
        name: eventsRuntime.asset,
        content: opencodeEvents,
        destination: eventsRuntime.path,
        delivery: "runtime",
      },
      {
        name: bridgeRuntime.asset,
        content: opencodeBridge.runtime(),
        destination: bridgeRuntime.path,
        delivery: "runtime",
      },
    ],
    hooks,
    buildContracts: {
      flat: contract(buildOpencodeFlatContract, hooks, OPENCODE_FLAT_LAYOUT, {
        agentMarkdown: { frontmatter: AGENT_FRONTMATTER },
        // Limit: no plugin ships a command, so no `.opencode/commands/` link is observed.
        commandMarkdown: { namePrefix: "", unnamed: true, linkSyntax: [] },
        config: FLAT_CONFIG_CANDIDATES,
      }),
    },

    capabilities: {
      agents: {
        format: "markdown",
        frontmatter: AGENT_FRONTMATTER,
      },
      skills: {},
      config: [coOwnedSettings("opencode.json", "opencode.json", OUTPUT_PATH_CANDIDATES)],
      commands: {
        buildInstallPath: aiddCommandsUnder(DIRECTORY),
        convertFrontmatter: convertCommandFrontmatterNoHint,
      },
      rules: {
        buildInstallPath: installUnder(DIRECTORY, TOOL_SUFFIX, "rules/"),
        convertFrontmatter: descriptionOnlyRule,
      },
      mcp: { config: MCP_CONFIG },
      // Flat mode has no `marketplaceSettings`, and `plugin[]` takes only npm package names.
      hooks: { delivery: hooksDelivery },
      layout: FLAT_PLACEMENT,
      // OpenCode loads opencode.json, then opencode.jsonc over it: the model goes in the .jsonc.
      models: new ModelsSection({
        providers: ["openai", "anthropic", "mistral"],
        providerPrefix: true,
        // OpenCode reaches Claude through Claude Code; its `anthropic` provider needs an API key.
        providerIds: { anthropic: "claude-code" },
        main: { settingsFile: "opencode.jsonc", schema: "https://opencode.ai/config.json" },
      }),
    },

    linkSyntax: [
      {
        from: /(@?)\.opencode\/commands\/(\d+)[_-][^/]+\/([^\s]+)/g,
        to: "$1.opencode/commands/aidd/$2/$3",
      },
    ],
  },
  { json: new JsoncWriter() }
);
