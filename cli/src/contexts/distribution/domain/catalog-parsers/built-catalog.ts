import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import type { PluginCatalog } from "../../contract/catalog.js";
import { CATALOG_LOCATIONS } from "../marketplace-cache-paths.model.js";
import { parsePluginCatalog } from "./claude-marketplace-catalog.js";
import { parseCodexMarketplaceCatalog } from "./codex-marketplace-catalog.js";
import { parseCopilotMarketplaceCatalog } from "./copilot-marketplace-catalog.js";

/** Where Codex's build writes its catalog. A framework's own catalog is never read from here, so
 * it stays out of `CATALOG_LOCATIONS`, which the loader walks. */
const CODEX_CATALOG_RELATIVE = ".agents/plugins/marketplace.json";

/** A catalog a build wrote, read in the format of the file it sits at, as a loaded catalog is. */
export function parseBuiltCatalog(text: string, catalogFile: string): PluginCatalog {
  if (catalogFile === CODEX_CATALOG_RELATIVE) return parseCodexMarketplaceCatalog(text);
  const format = CATALOG_LOCATIONS.find((location) => location.relative === catalogFile)?.format;
  if (format === "plugin-root") return parseCopilotMarketplaceCatalog(text);
  const json = tryParseJson(text);
  return parsePluginCatalog(json.ok ? json.value : null);
}
