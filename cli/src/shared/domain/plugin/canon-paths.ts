export const SOURCE_PLUGIN_MANIFEST_RELATIVE = ".claude-plugin/plugin.json";

export const SOURCE_MARKETPLACE_RELATIVE = ".claude-plugin/marketplace.json";

/** Path to the marketplace catalog that names its plugins as bare directories under a plugin root. */
export const PLUGIN_ROOT_MARKETPLACE_RELATIVE = ".plugin/marketplace.json";

/** Where a plugin keeps the adapter between its hooks and the host: Claude Code's, as shipped,
 * which a build for another tool replaces with that tool's. */
export const HOST_ADAPTER_PATH = "hooks/lib/host.cjs";

export const PLUGIN_MCP_RELATIVE = ".mcp.json";

export const PLUGIN_HOOKS_RELATIVE = "hooks/hooks.json";
