import { basename } from "node:path";
import {
  artifactPath,
  hooksBridgeFilePath,
} from "../../../shared/domain/materialization/artifact-path.js";
import type {
  FlatHooksBridge,
  ShippedHooks,
  SupportedArtifact,
  ToolBuildContract,
} from "../../../shared/domain/materialization/build-contract.js";
import { pluginRootFolders } from "../../../shared/domain/materialization/plugin-root-path-rewrite.js";
import type { OutputFile } from "./output-file.js";

/** `sourceShipsItsOwn`: the plugin's hooks already carry the file the bridge would replace; no file when no event maps to the bridge. */
export function flatHooksBridge({
  bridge,
  rawHooksJson,
  pluginName,
  sourceShipsItsOwn,
}: {
  bridge: FlatHooksBridge;
  rawHooksJson: string;
  pluginName: string;
  sourceShipsItsOwn: boolean;
}): { file: OutputFile | null; warnings: readonly string[] } {
  if (sourceShipsItsOwn) return { file: null, warnings: [] };
  const { content, warnings } = bridge.generate(rawHooksJson, pluginName);
  if (content === null) return { file: null, warnings };
  return { file: { relativePath: hooksBridgeFilePath(bridge, pluginName), content }, warnings };
}

/** Whether a plugin's own hooks already carry the file a bridge would replace, in any folder. */
export function sourceShipsHooksBridge(
  hooks: readonly { readonly relativePath: string }[],
  bridge: FlatHooksBridge
): boolean {
  return hooks.some((file) => basename(file.relativePath) === bridge.skipIfSourceHas);
}

/** A nested agent lands by its file name; real data has none. */
export function flatAgentPath(
  artifact: SupportedArtifact,
  pluginName: string,
  agentFile: string
): string {
  return artifactPath(artifact, pluginName, `agents/${basename(agentFile)}`);
}

function placedPluginSuffix(
  contract: ToolBuildContract,
  suffix: string,
  pluginName: string
): string | null {
  const art = contract.artifacts;
  if (suffix.startsWith("agents/") && art.agents.supported) {
    return flatAgentPath(art.agents, pluginName, suffix);
  }
  if (suffix.startsWith("skills/") && art.skills.supported) {
    return artifactPath(art.skills, pluginName, suffix);
  }
  if (suffix.startsWith("commands/") && art.commands?.supported) {
    return artifactPath(art.commands, pluginName, suffix);
  }
  if (suffix.startsWith("hooks/") && art.hooks.supported) {
    return artifactPath(art.hooks, pluginName, suffix);
  }
  return null;
}

export function flatPathOfPluginSuffix(
  contract: ToolBuildContract,
  suffix: string,
  pluginName: string
): string {
  return placedPluginSuffix(contract, suffix, pluginName) ?? suffix;
}

/** Else in a folder of the plugin's own name, so two plugins never share one. */
function flatCommandPath(contract: ToolBuildContract, suffix: string, pluginName: string): string {
  const placed = placedPluginSuffix(contract, suffix, pluginName);
  return placed ?? (suffix.includes("/") ? `${pluginName}/${suffix}` : suffix);
}

export function flatCommandFolders(
  contract: ToolBuildContract,
  content: string,
  pluginName: string
): string[] {
  return pluginRootFolders(content).filter(
    (folder) => placedPluginSuffix(contract, `${folder}/`, pluginName) === null
  );
}

type FlatHooksFile = NonNullable<
  Extract<ToolBuildContract["artifacts"]["hooks"], { supported: true }>["hooksFile"]
>;

export function mergeFlatHooks(
  { file, contract }: { file: FlatHooksFile; contract: ToolBuildContract },
  existing: string | null,
  shipped: Pick<ShippedHooks, "json" | "plugin"> & { readonly carriesRelease: boolean }
): { content: string; warnings: readonly string[] } {
  const { json, plugin, carriesRelease } = shipped;
  return file.merge(existing, {
    json,
    plugin,
    carriesRelease,
    locate: (pluginPath) => `./${flatCommandPath(contract, pluginPath, plugin)}`,
  });
}

/** Where a markdown link's target lands in the flat layout: only agents, skills and commands move. */
export function flatLinkTarget(
  contract: ToolBuildContract,
  pluginName: string,
  pluginRelPath: string
): string {
  return pluginRelPath.startsWith("hooks/")
    ? pluginRelPath
    : flatPathOfPluginSuffix(contract, pluginRelPath, pluginName);
}

/** "/"-joined: embedded into written JSON, where a Windows backslash outDir is escaped and a plain-string reader never finds it. */
export function flatPluginRootAbsolute(
  target: { readonly contract: ToolBuildContract; readonly outDir: string },
  suffix: string,
  pluginName: string
): string {
  const normalizedOut = target.outDir.replace(/\\/g, "/");
  return `${normalizedOut}/${flatCommandPath(target.contract, suffix, pluginName)}`;
}
