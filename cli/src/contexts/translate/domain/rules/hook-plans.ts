import type { FlatHooksBridge } from "../../../../shared/domain/materialization/build-contract.js";
import { PLUGIN_HOOKS_RELATIVE } from "../../../../shared/domain/plugin/canon-paths.js";
import type { PluginDistribution } from "../../../../shared/domain/plugin/plugin-distribution.js";
import { flatHooksBridge, sourceShipsHooksBridge } from "../flat-layout.js";
import type { ComponentPlan, PlannedComponents } from "./component-pipeline.js";
import { hookScripts } from "./hook-scripts.js";

/** Where a flat layout puts a plugin's hooks, as data. */
export interface FlatHooksLayout {
  /** The path a script lands at, `null` where the tool takes none. */
  readonly place: (relativePath: string) => string | null;
  /** The tool's own rewrite of a script it runs. */
  readonly script: (relativePath: string, content: string) => string;
  /** The generated bridge, for a tool that reads no manifest. */
  readonly bridge: FlatHooksBridge | null;
  readonly bridgeFirst: boolean;
  /** Whether a plugin declaring no hooks manifest delivers no script at all. */
  readonly needsManifest: boolean;
}

/** The manifest is no file here (a merge reads it); unmapped events come back as warnings. */
export function flatHookPlans(
  dist: PluginDistribution,
  layout: FlatHooksLayout
): PlannedComponents {
  const { hooks } = dist.components;
  const manifest = hooks.find((file) => file.relativePath === PLUGIN_HOOKS_RELATIVE);
  if (manifest === undefined && layout.needsManifest) return { plans: [], warnings: [] };
  const plans = hookScripts<ComponentPlan>(hooks, (relativePath, content) => {
    const path = layout.place(relativePath);
    return path === null
      ? null
      : {
          source: relativePath,
          path,
          content,
          script: (script) => layout.script(relativePath, script),
        };
  });
  if (manifest === undefined || layout.bridge === null) return { plans, warnings: [] };
  const { file, warnings } = flatHooksBridge({
    bridge: layout.bridge,
    rawHooksJson: manifest.content,
    pluginName: dist.manifest.name,
    sourceShipsItsOwn: sourceShipsHooksBridge(hooks, layout.bridge),
  });
  if (file === null) return { plans, warnings };
  const bridge: ComponentPlan = { source: "", path: file.relativePath, content: file.content };
  return { plans: layout.bridgeFirst ? [bridge, ...plans] : [...plans, bridge], warnings };
}
