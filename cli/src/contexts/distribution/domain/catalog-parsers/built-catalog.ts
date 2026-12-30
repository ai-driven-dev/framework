import type { CatalogFormat } from "../../../../shared/domain/plugin/catalog-format.js";
import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import type { PluginCatalog } from "../../contract/catalog.js";
import { parsePluginCatalog } from "./claude-marketplace-catalog.js";
import { parseCodexMarketplaceCatalog } from "./codex-marketplace-catalog.js";
import { parseCopilotMarketplaceCatalog } from "./copilot-marketplace-catalog.js";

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
