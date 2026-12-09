import codexConfigToml from "../../../assets/configs/codex/config.toml";
// biome-ignore lint/correctness/noUnresolvedImports: a source text the bundler inlines, never run here
import adapter from "../../../assets/hooks-runtime/host-codex.cjs";
import type {
  NativeActivationSpec,
  NativeRegistrationSection,
} from "../../contexts/host-registration/contract/native-registration-spec.js";
import { MCP_CONFIG_REF } from "../../contexts/tools/contract/config-refs.js";
import type { ShippedConfig } from "../../contexts/tools/contract/tool-profile.js";
import { buildCodexContract } from "../../contexts/tools/domain/behaviours/codex/codex-build.model.js";
import { mergeCodexConfigToml } from "../../contexts/tools/domain/behaviours/codex/codex-config.model.js";
import { buildCodexFlatContract } from "../../contexts/tools/domain/behaviours/codex/codex-flat-build.model.js";
import {
  CODEX_INSTRUCTIONS_DIR,
  codexGlobalFilePath,
  OUTPUT_CODEX_MANIFEST_RELATIVE,
} from "../../contexts/tools/domain/behaviours/codex/codex-paths.model.js";
import { tomlAgentFrontmatter } from "../../contexts/tools/domain/formats/agents/toml-agent.js";
import { declareHooks } from "../../contexts/tools/domain/formats/hooks/declaration.js";
import {
  hooksConfigPart,
  nativeHooksSupport,
} from "../../contexts/tools/domain/formats/hooks/routes.js";
import { PLUGIN_ROOT_TOKEN } from "../../contexts/tools/domain/formats/plugin-root-token.js";
import { descriptionOnlyRule } from "../../contexts/tools/domain/formats/rule-frontmatter.js";
import { tomlContract } from "../../contexts/tools/domain/profile/contract-builders.js";
import type {
  DeclaredSections,
  McpTomlDeclaration,
} from "../../contexts/tools/domain/profile/declared-sections.js";
import { defineAiTool } from "../../contexts/tools/domain/profile/define-tool.js";
import { singlePythonRepo } from "../../contexts/tools/domain/profile/recommendation.js";
import type { AiToolSpec } from "../../contexts/tools/domain/profile/tool-spec.js";
import { installUnder } from "../../contexts/tools/domain/profile/tool-suffix.js";
import { coOwnedSettings } from "../../contexts/tools/domain/sections/config-section.js";
import { nativeLayout } from "../../contexts/tools/domain/sections/layout-section.js";
import { manifestSection } from "../../contexts/tools/domain/sections/manifest-section.js";
import { acceptedPluginMcp } from "../../contexts/tools/domain/sections/mcp-section.js";
import { ModelsSection } from "../../contexts/tools/domain/sections/models-section.js";
import { SmolTomlCodec } from "../../contexts/tools/infrastructure/smol-toml-codec.adapter.js";
import {
  type FlatArtifactLayout,
  flatArtifactLayout,
} from "../../shared/domain/materialization/flat-paths.js";
import type { LinkSyntax } from "../../shared/domain/materialization/link-syntax.js";

const PLUGIN_MCP = acceptedPluginMcp();

const DIRECTORY = ".codex/";
const TOOL_SUFFIX = ".codex.md";

// Codex scans `.agents/skills/` (verified live); `.codex/skills/` also resolves, undocumented.
const CODEX_FLAT: { readonly layout: FlatArtifactLayout; readonly configPath: string } = {
  layout: flatArtifactLayout(".codex/", {
    skillsDir: ".agents/skills/",
    skills: "single-level",
    rules: "top-level-no-frontmatter",
    rulesDir: `${DIRECTORY}${CODEX_INSTRUCTIONS_DIR}`,
    agent: { ext: ".toml" },
  }),
  configPath: ".codex/config.toml",
};

const LINK_SYNTAX: LinkSyntax = [{ from: /\.codex\/skills\//g, to: ".agents/skills/aidd-" }];

const hooks = declareHooks(
  { toolId: "codex", directory: DIRECTORY, adapter },
  {
    // A hook with no `trusted_hash` under `[hooks.state]` is skipped silently (measured).
    trustNotice:
      "Codex will not run this plugin's hooks until each one is trusted — approve the prompt " +
      "once in an interactive session, or pass --dangerously-bypass-hook-trust to codex exec " +
      "for a headless run. Until then, none of its hooks run and nothing says why.",
    // Codex trusts a hook by its whole entry; one stripped of `async` blocks its session.
    file: { wrapper: {}, entries: { shape: "matchers", itemsKept: "commands" } },
    // The variable Codex expands to an installed plugin's directory in a hooks file.
    rootToken: PLUGIN_ROOT_TOKEN,
    flat: { scriptsDir: ".codex/hooks/", sharedFile: ".codex/hooks.json" },
    config: {
      outputPath: ".codex/hooks.json",
      mergeStrategy: "user-prime",
      consumes: ["codex-hooks"],
    },
  }
);

const hooksSupport = nativeHooksSupport(hooks);

const TOML = new SmolTomlCodec();

// Shipped as the JSON it parses to: the merge works on JSON, the file stays TOML.
const CODEX_CONFIG_ASSETS: readonly ShippedConfig[] = [
  {
    name: "config.toml",
    content: TOML.parse(codexConfigToml),
    destination: CODEX_FLAT.configPath,
    delivery: "section",
  },
];

// Codex enables plugins only from its user-global config and cache; a project file is inert.
const CODEX_ACTIVATION: NativeActivationSpec = {
  binary: "codex",
  // No upgrade verb: `marketplace upgrade` skips a local one, read live (probed 0.172.0).
  enableVerb: "add",
  disableVerb: "remove",
  // `plugin add` reinstalls at the current version; no `plugin update` (probed 0.172.0).
  updateVerb: "add",
  pluginListLayout: "installed-plugin-ids",
  catalogManifestPath: OUTPUT_CODEX_MANIFEST_RELATIVE,
  // Measured on 0.172.0: `marketplace add <url> --ref <ref>` pins a ref with no login, and
  // `CODEX_HOME` relocates every file it writes.
  unattendedGitCatalog: {
    ref: { form: "flag", flag: "--ref" },
    catalogFormat: "local-source",
    stateVariables: ["CODEX_HOME"],
  },
  // Codex's own `plugin remove` deletes a marketplace's cached content but leaves the
  // now-empty `cache/<hostName>/` shell behind. No `marketplaceRegistry` is declared -
  // codex refuses a re-add from a different source itself, so there is no registry to
  // reread: which is why `clean` proves this leftover safe to remove by its own
  // emptiness instead.
  pluginCacheDir: "{home}/.codex/plugins/cache",
  // Read from `~/.codex/config.toml` whatever `CODEX_HOME` says (measured, not an oversight).
  pluginRegistry: {
    location: "{home}/.codex/config.toml",
    layout: "toml-plugin-tables",
  },
  marketplaceSources: {
    from: "list-command",
    args: ["plugin", "marketplace", "list", "--json"],
    layout: "marketplaces-with-source",
    hostLabel: "Codex",
    unavailableMessage: "Codex marketplace list --json unavailable; inspect the host CLI and retry",
    unverifiedMessage: "Codex marketplace list --json output shape is not verified",
    // Measured: `$CODEX_HOME/config.toml` keeps `[marketplaces.<name>] ref`, the list does not.
    gitRefsInUserSettings: "toml-marketplace-tables",
  },
  // `$CODEX_HOME/config.toml` else `~/.codex/config.toml`; aidd never writes it.
  userSettingsPath: { env: "CODEX_HOME", fallback: "{home}/.codex", relative: "config.toml" },
};

const CODEX_LAYOUT = nativeLayout({
  pluginsDir: ".codex/plugins/",
  globalFiles: { dir: "{home}/.codex", map: codexGlobalFilePath },
});

const MCP_CONFIG: McpTomlDeclaration = {
  outputPath: ".codex/config.toml",
  format: "toml",
  mergeWith: mergeCodexConfigToml,
  consumes: [MCP_CONFIG_REF],
};

// Guidance is read only from AGENTS.md; `.codex/rules/` is Starlark: use `.codex/instructions/`.
const CODEX_CAPABILITIES = {
  agents: { format: "toml", frontmatter: tomlAgentFrontmatter },
  skills: { agentsSkillsDirectory: true },
  config: [coOwnedSettings(CODEX_FLAT.configPath, "config.toml")],
  rules: {
    buildInstallPath: installUnder(DIRECTORY, TOOL_SUFFIX, CODEX_INSTRUCTIONS_DIR),
    convertFrontmatter: descriptionOnlyRule,
    listedInAgentsFile: CODEX_FLAT.layout,
  },
  mcp: { config: MCP_CONFIG, plugin: PLUGIN_MCP },
  hooks: { config: hooksConfigPart(hooks), delivery: hooksSupport.delivery },
  layout: CODEX_LAYOUT,
  manifest: manifestSection({
    manifestRelativePath: OUTPUT_CODEX_MANIFEST_RELATIVE,
    pluginRootToken: hooksSupport.rootToken,
  }),
  models: new ModelsSection({ providers: ["openai"], hostedVariant: "openai" }),
} satisfies DeclaredSections;

export const codexSpec = {
  toolId: "codex",
  distributionProbes: {
    manifest: [".codex-plugin/plugin.json"],
    marketplace: [".agents/plugins/marketplace.json"],
  },
  directory: DIRECTORY,
  toolSuffix: TOOL_SUFFIX,
  displayName: "Codex",
  recommendedFor: singlePythonRepo,
  signalDir: null,
  configAssets: CODEX_CONFIG_ASSETS,
  hooks,
  buildContracts: {
    marketplace: tomlContract(buildCodexContract, hooks, CODEX_FLAT.layout),
    flat: tomlContract(buildCodexFlatContract, hooks, CODEX_FLAT),
  },

  capabilities: CODEX_CAPABILITIES,

  linkSyntax: LINK_SYNTAX,
} satisfies AiToolSpec<typeof CODEX_CAPABILITIES>;

export const codex = defineAiTool(codexSpec, { toml: TOML });

export const codexNativeRegistration: NativeRegistrationSection = { activation: CODEX_ACTIVATION };
