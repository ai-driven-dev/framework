import type { FrontmatterShape } from "../markdown.js";
import type { SourceMarketplaceRef, SourcePluginEntryRef } from "../plugin/source-refs.js";
import type { ConfigAsset, SchemaName } from "../reading/config-asset.js";
import type { CommandsSlot } from "./command-markdown.js";
import type { FlatArtifactLayout, FlatHooksLoaderEntry } from "./flat-paths.js";
import type { PluginPresence } from "./plugin-presence.js";

export interface BuildFileReader {
  readFile(path: string): Promise<string>;
}

/** For a flat loader that scans no "hooks" family and reads no hooks.json of its own; both flat-materialization routes read it, so one plugin looks the same whichever route installed it. */
export interface FlatHooksBridge {
  /** Read once, both told together: the bridge text and what it leaves out of the hooks, one reason each. */
  readonly generate: (
    rawHooksJson: string,
    plugin: string
  ) => { readonly content: string | null; readonly warnings: readonly string[] };
  readonly warning: (reason: string) => string;
  readonly dir: string;
  /** A hooks/ file in a plugin's own source means it ships its own bridge already: generate nothing for it. */
  readonly skipIfSourceHas: string;
}

export type ArtifactSource =
  | { readonly kind: "filteredTree"; readonly srcDir: string; readonly inputExt: string }
  | { readonly kind: "fullTree"; readonly srcDir: string }
  | { readonly kind: "configFile"; readonly srcPath: string }
  | { readonly kind: "hooksBundle"; readonly jsonPath: string; readonly scriptDir: string };

/** The engine reads and writes the file and resolves its body's links, the same for every tool. */
export interface AgentMarkdown {
  readonly frontmatter: (
    frontmatter: Record<string, unknown>,
    of: { readonly plugin: string; readonly outName: string }
  ) => Record<string, unknown>;
  /** For a layout that holds every plugin's agents in one place. */
  readonly pluginPrefixedName?: true;
  readonly quote?: "double";
}

export type RuleMarkdown = Pick<FrontmatterShape, "frontmatter" | "quote">;

export type ArtifactPlacement =
  | {
      readonly kind: "layout";
      readonly layout: FlatArtifactLayout;
      readonly of: "skill" | "agent" | "rule" | "command";
    }
  | { readonly kind: "relative" }
  | { readonly kind: "file"; readonly at: string }
  | {
      readonly kind: "agentFiles";
      readonly dir: string;
      readonly ext: string;
      /** The host loads these from `dir`, outside the plugin's `agents/`, so an install stages them as the build does. */
      readonly staged?: true;
    }
  | {
      readonly kind: "hooks";
      readonly scriptsDir: string;
      readonly loaderEntry?: FlatHooksLoaderEntry;
    };

export type ConvertHooks = (
  json: string,
  plugin: string,
  carriesRelease: boolean
) => { content: string; warnings: readonly string[] };

export type ArtifactContract =
  | {
      readonly supported: false;
      /** Why the tool ships none: what a reader of the profile needs to know. */
      readonly reason: string;
    }
  | {
      readonly supported: true;
      readonly source: ArtifactSource;
      readonly placement: ArtifactPlacement;
      /** Wins over `transform` for an agent. */
      readonly agentMarkdown?: AgentMarkdown;
      /** Absent, the entry is a byte-copy. */
      readonly skillFrontmatter?: (frontmatter: Record<string, unknown>) => Record<string, unknown>;
      /** Absent, the rule is carried as shipped. */
      readonly ruleMarkdown?: RuleMarkdown;
      /** Defaults to identity, a byte-copy; for an agent whose file is no markdown (Codex's TOML), the whole conversion. */
      readonly transform?: (content: string, plugin: string, basename: string) => string;
      /** Its content is what `transform` gives. */
      readonly convertHooks?: ConvertHooks;
      /** VS Code Copilot discovers a skill by its parent folder name, so flat mode rewrites SKILL.md's `name` to match. */
      readonly rewriteSkillName?: boolean;
      /** `servers` for VS Code, `mcpServers` for Claude and Cursor. */
      readonly mcpServersKey?: string;
      /** Warnings are surfaced to the user. */
      readonly hooksFile?: {
        /** Relative to the output root: `shared`, the one file every plugin merges into, or `own`, `<plugin>.hooks.json`. */
        readonly at: { readonly shared: string } | { readonly own: string };
        /** `locate` names, in a command, a path the plugin ships outside `hooks/`. */
        readonly merge: (
          existing: string | null,
          shipped: ShippedHooks
        ) => { content: string; warnings: readonly string[] };
      };
      /** The tool's own host adapter replaces the one the plugin ships; absent, every script is written as shipped. */
      readonly script?: (pluginPath: string, content: string) => string;
      /** For a tool whose own side reads none: OpenCode, whose trigger is `hooksBridge`, and Kimi, whose manifest lists them. */
      readonly skipHooksJson?: boolean;
      /** Read only when `skipHooksJson` is also true. */
      readonly hooksBridge?: FlatHooksBridge;
    };

export type SupportedArtifact = Extract<ArtifactContract, { supported: true }>;

export interface ToolBuildContract {
  /** E.g. `${CURSOR_PLUGIN_ROOT}`; absent for a flat-only contract, which substitutes nothing. */
  readonly pluginRootToken?: string;
  /** Relative to the plugin tree root; null if no manifest. */
  readonly manifestFileRelative: string | null;

  /** Null if the tool has no manifest. */
  readonly synthesizeManifest:
    | ((
        source: Record<string, unknown>,
        presence: PluginPresence,
        warn?: (warning: string) => void
      ) => Record<string, unknown>)
    | null;

  readonly manifestSchemaName: SchemaName | null;

  readonly artifacts: {
    readonly skills: ArtifactContract;
    readonly agents: ArtifactContract;
    readonly mcp: ArtifactContract;
    readonly hooks: ArtifactContract;
    /** Absent, the build leaves rules out and says so. */
    readonly rules?: ArtifactContract;
  } & CommandsSlot;

  /** Built once every plugin is written. */
  readonly configArtifact?: ConfigArtifact;

  /** `null` where the tool has no marketplace. */
  readonly buildMarketplaceCatalog:
    | ((
        sourceMarketplace: SourceMarketplaceRef,
        pluginEntries: readonly Record<string, unknown>[],
        fs: BuildFileReader
      ) => Promise<{
        catalog: Record<string, unknown>;
        schemaName: SchemaName | null;
        destRelPath: string;
      }>)
    | null;

  readonly buildMarketplaceEntry:
    | ((entry: MarketplaceEntryInput) => Promise<Record<string, unknown>>)
    | null;
}

export interface MarketplaceEntryInput {
  readonly name: string;
  readonly pluginSrc: string;
  readonly outDir: string;
  readonly srcEntry: SourcePluginEntryRef | undefined;
  readonly fs: BuildFileReader;
}

/** `locate` names, in a command, a path the plugin ships outside `hooks/`; left out, such a path stays as written. */
export interface ShippedHooks {
  readonly json: string;
  readonly plugin: string;
  readonly locate?: (pluginPath: string) => string;
  readonly carriesRelease?: boolean;
}

/** The build reads what it names and writes what `emit` returns, so the decision itself touches no disk. */
export interface ConfigArtifact {
  readonly reads: (builtPlugins: readonly string[]) => readonly string[];
  /** Never read. */
  readonly probes: (builtPlugins: readonly string[]) => readonly string[];
  readonly assets: { readonly tool: string; readonly names: readonly string[] };
  readonly emit: (input: ConfigArtifactInput) => readonly ConfigArtifactFile[];
}

export interface ConfigArtifactInput {
  readonly builtPlugins: readonly string[];
  /** Server keys already prefixed with the plugin's name; a plugin shipping none is absent. */
  readonly pluginMcp: ReadonlyMap<string, string>;
  readonly rulesGlobs: readonly string[];
  readonly existing: ReadonlyMap<string, string>;
  readonly present: ReadonlySet<string>;
  readonly assets: ReadonlyMap<string, ConfigAsset>;
}

export interface ConfigArtifactFile {
  /** Relative to the output root. */
  readonly path: string;
  readonly content: string;
}
