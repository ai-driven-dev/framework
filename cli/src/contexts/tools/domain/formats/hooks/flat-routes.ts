/** The flat routes of a descriptor: where a flat build and a flat install write a tool's hooks. */

import type {
  ArtifactContract,
  ConfigArtifactFile,
  ConfigArtifactInput,
  FlatHooksBridge,
  SupportedArtifact,
} from "../../../../../shared/domain/materialization/build-contract.js";
import type { FlatHooksLoaderEntry } from "../../../../../shared/domain/materialization/flat-paths.js";
import { toolWarning } from "../../../../../shared/domain/plugin/plugin-translation-skip.js";
import type { ProjectHooksFormat } from "../../../contract/tool-vocabulary.js";
import { mergeHooks } from "../../hooks/hooks-merge.js";
import { unmappedEventWarning } from "../../hooks/hooks-warnings.js";
import type { BridgeDelivery, ProjectMergeDelivery } from "../../sections/hooks-section.js";
import {
  type FlatHooksRoute,
  type HooksFileMerge,
  type HooksRouting,
  PLUGIN_HOOKS_SOURCE,
} from "./descriptor.js";
import { hookScript, mergeTarget, withHookScript } from "./routes.js";

export interface GeneratedBridge {
  readonly content: string | null;
  readonly unrelayed: readonly string[];
}

/** A loader's bridge generator: a plugin's raw hooks.json and its name, to its bridge. */
type BridgeGenerator = (rawHooksJson: string, plugin: string) => GeneratedBridge;

export function flatHooksArtifact(
  descriptor: HooksRouting & { readonly flat: FlatHooksRoute },
  reader: { readonly tool: string },
  /** The tool's own merge, for a hooks file no `HooksFileFormat` describes. */
  ownMerge?: HooksFileMerge
): ArtifactContract;
/** A descriptor with a hooks file, or a route with no loader, cannot be handed a bridge. */
export function flatHooksArtifact(
  descriptor: HooksRouting & {
    readonly file?: never;
    readonly flat: FlatHooksRoute & { readonly loaderEntry: FlatHooksLoaderEntry };
  },
  reader: { readonly tool: string; readonly bridge: BridgeGenerator }
): ArtifactContract;
export function flatHooksArtifact(
  descriptor: HooksRouting & { readonly flat: FlatHooksRoute },
  /** The tool the warnings are reported under, and the bridge a loader imports. */
  reader: { readonly tool: string; readonly bridge?: BridgeGenerator },
  /** The tool's own merge, for a hooks file no `HooksFileFormat` describes. */
  ownMerge?: HooksFileMerge
): ArtifactContract {
  const route = descriptor.flat;
  const { loaderEntry } = route;
  const { tool, bridge } = reader;
  const hooksFile = bridge === undefined ? hooksFileOf(descriptor, tool, ownMerge) : undefined;
  return {
    supported: true,
    source: PLUGIN_HOOKS_SOURCE,
    placement: {
      kind: "hooks",
      scriptsDir: route.scriptsDir,
      ...(loaderEntry === undefined ? {} : { loaderEntry }),
    },
    script: hookScript(descriptor),
    ...(hooksFile === undefined ? {} : { hooksFile }),
    ...(loaderEntry !== undefined && bridge !== undefined
      ? { skipHooksJson: true, hooksBridge: hooksBridge(loaderEntry, bridge, tool) }
      : {}),
  };
}

function hooksFileOf(
  descriptor: HooksRouting & { readonly flat: FlatHooksRoute },
  tool: string,
  ownMerge?: HooksFileMerge
): NonNullable<SupportedArtifact["hooksFile"]> | undefined {
  const { file } = descriptor;
  const route = descriptor.flat;
  const merge: HooksFileMerge | undefined =
    ownMerge ??
    (file === undefined
      ? undefined
      : (existing, shipped) => mergeHooks(existing, shipped, mergeTarget(descriptor, file, route)));
  if (merge === undefined) return undefined;
  return {
    at: route.sharedFile === undefined ? { own: route.scriptsDir } : { shared: route.sharedFile },
    merge: (existing, shipped) => {
      const merged = merge(existing, shipped);
      return { ...merged, warnings: merged.warnings.map((w) => toolWarning(tool, w)) };
    },
  };
}

/** Renamed per plugin so two bridges beside one loader module cannot collide. */
export function hooksBridgePath(loaderEntry: FlatHooksLoaderEntry, plugin: string): string {
  return `${loaderEntry.dir}${plugin}-hooks.js`;
}

/** A built plugin's own loader or its generated bridge: either means the host will run hooks. */
export function pluginLoaders(
  loaderEntry: FlatHooksLoaderEntry,
  plugin: string
): readonly string[] {
  return [`${loaderEntry.dir}${plugin}.js`, hooksBridgePath(loaderEntry, plugin)];
}

/** The modules the bridges share, written once while a built plugin's loader is present. */
export function bridgeRuntimeFiles(
  hooks: {
    readonly flat: { readonly loaderEntry: FlatHooksLoaderEntry };
    readonly bridgeRuntimes: readonly { readonly asset: string; readonly path: string }[];
  },
  { builtPlugins, present, assets }: ConfigArtifactInput
): readonly ConfigArtifactFile[] {
  const runsHooks = builtPlugins.some((plugin) =>
    pluginLoaders(hooks.flat.loaderEntry, plugin).some((loader) => present.has(loader))
  );
  if (!runsHooks) return [];
  return hooks.bridgeRuntimes.map(({ asset, path }) => {
    const content = assets.get(asset);
    if (typeof content !== "string") throw new TypeError(`${asset} must be source text`);
    return { path, content };
  });
}

function hooksBridge(
  loaderEntry: FlatHooksLoaderEntry,
  generate: BridgeGenerator,
  tool: string
): FlatHooksBridge {
  return {
    generate: (rawHooksJson, plugin) => {
      const { content, unrelayed } = generate(rawHooksJson, plugin);
      return { content, warnings: unrelayed.map(unmappedEventWarning) };
    },
    warning: (reason) => toolWarning(tool, reason),
    dir: loaderEntry.dir,
    skipIfSourceHas: loaderEntry.baseName,
  };
}

/** A flat tool's hooks, as far as plugins go: a loader reads them from its own directory. */
export function flatHooksSupport(
  descriptor: HooksRouting & { readonly flat: FlatHooksRoute }
): BridgeDelivery {
  return { kind: "bridge", ...withHookScript(descriptor) };
}

/** A flat tool's hooks that `plugin install` merges into its route's shared file. */
export function flatProjectHooksDelivery(
  bridge: BridgeDelivery,
  route: FlatHooksRoute & { readonly sharedFile: string },
  format: ProjectHooksFormat
): ProjectMergeDelivery & { readonly flat: true } {
  return {
    kind: "project-merge",
    project: { relativePath: route.sharedFile, format },
    flat: true,
    ...(bridge.hookScript === undefined ? {} : { hookScript: bridge.hookScript }),
  };
}
