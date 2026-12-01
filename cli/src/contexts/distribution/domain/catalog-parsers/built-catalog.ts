import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import type { PluginCatalog } from "../../contract/catalog.js";
import { parsePluginCatalog } from "./claude-marketplace-catalog.js";
import { parseCodexMarketplaceCatalog } from "./codex-marketplace-catalog.js";
import { parseCopilotMarketplaceCatalog } from "./copilot-marketplace-catalog.js";

/** How a build writes the plugins of its catalog: `typed-source` a source string or object per
 * entry, `plugin-root` a bare directory name under `metadata.pluginRoot`, `local-source` a
 * `{ source: "local", path }` object. */
export type CatalogFormat = "typed-source" | "plugin-root" | "local-source";

/** A catalog a build wrote, read in the format its caller names. */
export function parseBuiltCatalog(text: string, format: CatalogFormat): PluginCatalog {
  switch (format) {
    case "local-source":
      return parseCodexMarketplaceCatalog(text);
    case "plugin-root":
      return parseCopilotMarketplaceCatalog(text);
    case "typed-source": {
      const json = tryParseJson(text);
      return parsePluginCatalog(json.ok ? json.value : null);
    }
  }
}
