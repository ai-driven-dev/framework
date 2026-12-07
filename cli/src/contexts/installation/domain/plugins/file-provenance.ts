import type { ComponentPathMap, McpDigestMap, ProjectHooksProvenance } from "./plugin-entry.js";

/** A removal takes back exactly these, and nothing a person added beside them. */
export interface FileProvenance {
  readonly componentPaths: ComponentPathMap;
  readonly mcpEntries: McpDigestMap;
  readonly projectHooks?: ProjectHooksProvenance;
}
