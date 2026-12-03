/** Install and build both read a tool's token here, never a literal, so they cannot drift. */
/** The Claude spelling is also the source spelling: plugins are authored against it. */

// Split literal to avoid biome's noTemplateCurlyInString warning.
export const PLUGIN_ROOT_TOKEN = "$" + "{PLUGIN_ROOT}";
