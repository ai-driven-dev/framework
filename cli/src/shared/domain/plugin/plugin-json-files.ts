import { parseJsonOrRefuse } from "../reading/json-file.js";
import { PLUGIN_HOOKS_RELATIVE, PLUGIN_MCP_RELATIVE } from "./canon-paths.js";

const PLUGIN_JSON_FILES: readonly string[] = [PLUGIN_HOOKS_RELATIVE, PLUGIN_MCP_RELATIVE];

/** A plugin author's hooks or MCP file that does not parse is refused by name, once, where the plugin is read. */
export function refuseUnparsablePluginJson(
  files: readonly { readonly relativePath: string; readonly content: string }[],
  absolutePathOf: (relativePath: string) => string
): void {
  for (const file of files) {
    if (PLUGIN_JSON_FILES.includes(file.relativePath)) {
      parseJsonOrRefuse(file.content, absolutePathOf(file.relativePath));
    }
  }
}
