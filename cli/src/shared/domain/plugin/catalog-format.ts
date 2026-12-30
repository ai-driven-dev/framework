/** How a build writes the plugins of its catalog: `typed-source` a source string or object per
 * entry, `plugin-root` a bare directory name under `metadata.pluginRoot`, `local-source` a
 * `{ source: "local", path }` object. */
export type CatalogFormat = "typed-source" | "plugin-root" | "local-source";
