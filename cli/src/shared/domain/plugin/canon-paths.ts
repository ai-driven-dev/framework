export const SOURCE_PLUGIN_MANIFEST_RELATIVE = ".claude-plugin/plugin.json";

export const SOURCE_MARKETPLACE_RELATIVE = ".claude-plugin/marketplace.json";

/** Claude Code's, as shipped; a build for another tool replaces it with that tool's. */
export const HOST_ADAPTER_PATH = "hooks/lib/host.cjs";

export const shipsHostAdapter = (hooks: readonly { readonly relativePath: string }[]): boolean =>
  hooks.some(({ relativePath }) => relativePath === HOST_ADAPTER_PATH);

/** A source without this plugin, such as a third-party marketplace, holds no release answers. */
export const RELEASE_OWNER_PLUGIN = "aidd-context";

export const carriesRelease = (
  plugin: string,
  hooks: readonly { readonly relativePath: string }[]
): boolean => plugin === RELEASE_OWNER_PLUGIN && shipsHostAdapter(hooks);

export const PLUGIN_MCP_RELATIVE = ".mcp.json";
