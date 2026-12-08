import claudeSettings from "../../../assets/configs/claude/settings.json" with { type: "json" };
// biome-ignore lint/correctness/noUnresolvedImports: a source text the bundler inlines, never run here
import adapter from "../../../assets/hooks-runtime/host-claude.cjs";
import type {
  MarketplaceSettings,
  NativeActivationSpec,
  NativeRegistrationSection,
} from "../../contexts/host-registration/contract/native-registration-spec.js";
import { MCP_CONFIG_REF } from "../../contexts/tools/contract/config-refs.js";
import { buildClaudeFlatContract } from "../../contexts/tools/domain/behaviours/claude/claude-flat-build.model.js";
import { agentFrontmatterOf } from "../../contexts/tools/domain/formats/agents/agent-format.js";
import {
  convertCommandFrontmatter,
  phasedCommandsLink,
  phasedCommandsUnder,
} from "../../contexts/tools/domain/formats/command.js";
import {
  declareHooks,
  ownNameEvents,
} from "../../contexts/tools/domain/formats/hooks/declaration.js";
import { nativeHooksSupport } from "../../contexts/tools/domain/formats/hooks/routes.js";
import { pluginTreeContract } from "../../contexts/tools/domain/formats/plugin-tree-contract.js";
import { pathsScopedRule } from "../../contexts/tools/domain/formats/rule-frontmatter.js";
import { sharedMarketplaceKey } from "../../contexts/tools/domain/marketplace-entry.js";
import { contract } from "../../contexts/tools/domain/profile/contract-builders.js";
import { defineAiTool } from "../../contexts/tools/domain/profile/define-tool.js";
import { everyProject } from "../../contexts/tools/domain/profile/recommendation.js";
import { installUnder } from "../../contexts/tools/domain/profile/tool-suffix.js";
import { ConfigSection } from "../../contexts/tools/domain/sections/config-section.js";
import { nativeLayout } from "../../contexts/tools/domain/sections/layout-section.js";
import { manifestSection } from "../../contexts/tools/domain/sections/manifest-section.js";
import {
  acceptedPluginMcp,
  McpConfigPart,
} from "../../contexts/tools/domain/sections/mcp-section.js";
import { ModelsSection } from "../../contexts/tools/domain/sections/models-section.js";
import {
  type FlatArtifactLayout,
  flatArtifactLayout,
} from "../../shared/domain/materialization/flat-paths.js";
import { SOURCE_PLUGIN_ROOT_TOKEN } from "../../shared/domain/materialization/plugin-root-path-rewrite.js";

/** Claude Code reads its own keys; an agent without `tools` inherits every tool. */
const AGENT_FRONTMATTER = agentFrontmatterOf({ keep: ["name", "description", "model", "effort"] });

const PLUGIN_MCP = acceptedPluginMcp();

/** Distinct from the source-side constants even where the literal values coincide. */
const OUTPUT_PLUGIN_TREE: Parameters<typeof pluginTreeContract>[1] = {
  manifestRelative: ".claude-plugin/plugin.json",
  marketplaceRelative: ".claude-plugin/marketplace.json",
  agentMarkdown: { frontmatter: AGENT_FRONTMATTER },
};

const CLAUDE_FLAT_LAYOUT: FlatArtifactLayout = flatArtifactLayout(".claude/", {
  skills: "single-level",
  agent: { ext: ".md" },
});

const DIRECTORY = ".claude/";
const TOOL_SUFFIX = ".claude.md";

const hooks = declareHooks(
  { toolId: "claude", directory: DIRECTORY, adapter },
  {
    // Claude subscribes every event under its own name, SubagentStop included.
    events: ownNameEvents(),
    rootToken: SOURCE_PLUGIN_ROOT_TOKEN,
    // Claude loads ./hooks/hooks.json; naming it: "Duplicate hooks file detected", yet hooks fire.
    manifestNamesHooks: false,
    // Claude runs prompt, agent and http hooks too, so every group and item is kept as shipped.
    file: { wrapper: {}, entries: { shape: "matchers", itemsKept: "all" } },
    flat: { scriptsDir: ".claude/hooks/", sharedFile: ".claude/settings.json" },
  }
);

const hooksSupport = nativeHooksSupport(hooks);

export const CLAUDE_STATE_DIR = { env: "CLAUDE_CONFIG_DIR", fallback: "{home}/.claude" } as const;

// The command rewrites `.claude/settings.json` after hashing; `--scope local` is untracked.
const CLAUDE_ACTIVATION: NativeActivationSpec = {
  binary: "claude",
  scopeArgs: { project: ["--scope", "local"], user: ["--scope", "user"] },
  userRemoveArgs: [],
  enableVerb: "install",
  disableVerb: "uninstall",
  upgradeVerb: "update",
  // `plugin update` moves an installed copy to the catalogue version; `marketplace update` not.
  updateVerb: "update",
  // `--yes` gates a prune prompt never asked, but a headless stdin answers no prompt at all.
  pluginArgs: ["--yes"],
  pluginListLayout: "id-scope-rows",
  removalDropsPluginData: true,
  // Measured on 2.1.332: `marketplace add <url>#<ref>` pins a ref with no login, and
  // `CLAUDE_CONFIG_DIR` relocates every file it writes.
  unattendedGitCatalog: {
    ref: { form: "url-fragment" },
    catalogFormat: "typed-source",
    stateVariables: ["CLAUDE_CONFIG_DIR"],
  },
  // Root of claude's own marketplace registry, read by the sync guard that refuses a
  // name-stealing re-add before driving `marketplace add` at all. Declared here alone,
  // which is what keeps that guard claude-only by declaration.
  marketplaceRegistry: {
    location: { ...CLAUDE_STATE_DIR, relative: "plugins/known_marketplaces.json" },
    layout: "install-locations-by-name",
  },
  marketplaceSources: { from: "marketplace-registry" },
  // One entry per scope a ref was installed at, a project-scope entry also naming its project.
  pluginRegistry: {
    location: { ...CLAUDE_STATE_DIR, relative: "plugins/installed_plugins.json" },
    layout: "plugin-entries-by-scope",
  },
  // `clean` purges once `marketplaceRegistry` stops naming it: claude marks orphans, never deletes.
  pluginCacheDir: { ...CLAUDE_STATE_DIR, relative: "plugins/cache" },
  // Measured: under `CLAUDE_CONFIG_DIR` when set; aidd writes only the main session's model there.
  userSettingsPath: { ...CLAUDE_STATE_DIR, relative: "settings.json" },
};

// The user edits this file too (hooks, permissions): bundled keys merge into theirs, never replace it.
const CLAUDE_SETTINGS_CONFIG = new ConfigSection({
  outputPath: ".claude/settings.json",
  mergeStrategy: "user-prime",
  staticContentAssetFile: "settings.json",
});

const CLAUDE_MARKETPLACE_SETTINGS: MarketplaceSettings = {
  settingsPath: ".claude/settings.json",
  settingsKey: "extraKnownMarketplaces",
  // Absolute path under `.aidd/cache/`: one machine only, never committed.
  marketplacesSettingsPath: ".claude/settings.local.json",
  enabledPluginsKey: "enabledPlugins",
  toEntryKey: sharedMarketplaceKey,
};

export const claude = defineAiTool({
  toolId: "claude",
  distributionProbes: {
    manifest: [".claude-plugin/plugin.json"],
    marketplace: [".claude-plugin/marketplace.json"],
  },
  directory: DIRECTORY,
  toolSuffix: TOOL_SUFFIX,
  displayName: "Claude Code",
  recommendedFor: everyProject,
  signalDir: ".claude/commands",
  configAssets: [
    {
      name: "settings.json",
      content: claudeSettings,
      destination: ".claude/settings.json",
      delivery: "section",
    },
  ],
  hooks,
  buildContracts: {
    marketplace: contract(pluginTreeContract, hooks, OUTPUT_PLUGIN_TREE),
    flat: contract(buildClaudeFlatContract, hooks, CLAUDE_FLAT_LAYOUT, AGENT_FRONTMATTER),
  },

  capabilities: {
    agents: {
      format: "markdown",
      frontmatter: AGENT_FRONTMATTER,
    },
    skills: {},
    config: [CLAUDE_SETTINGS_CONFIG],
    commands: {
      buildInstallPath: phasedCommandsUnder(
        DIRECTORY,
        installUnder(DIRECTORY, TOOL_SUFFIX, "commands/")
      ),
      convertFrontmatter: convertCommandFrontmatter,
    },
    rules: {
      buildInstallPath: installUnder(DIRECTORY, TOOL_SUFFIX, "rules/"),
      convertFrontmatter: pathsScopedRule,
    },
    mcp: {
      config: new McpConfigPart({
        outputPath: ".mcp.json",
        format: "json",
        consumes: [MCP_CONFIG_REF],
      }),
      plugin: PLUGIN_MCP,
    },
    hooks: { delivery: hooksSupport.delivery },
    layout: nativeLayout({
      pluginsDir: ".claude/plugins/",
    }),
    manifest: manifestSection({
      manifestRelativePath: OUTPUT_PLUGIN_TREE.manifestRelative,
      pluginRootToken: hooksSupport.rootToken,
    }),
    // Its main session reads the model from the user settings file `nativeActivation` names.
    models: new ModelsSection({
      providers: ["anthropic"],
      aliases: true,
      hostedVariant: "anthropic",
      main: { settingsFile: "settings.json", effortKey: "effortLevel" },
    }),
  },

  linkSyntax: [
    {
      from: /(@?)\.claude\/commands\/(\d+)[_][^/]+\//g,
      to: phasedCommandsLink(DIRECTORY),
    },
  ],
});

export const claudeNativeRegistration: NativeRegistrationSection = {
  activation: CLAUDE_ACTIVATION,
  marketplace: CLAUDE_MARKETPLACE_SETTINGS,
};
