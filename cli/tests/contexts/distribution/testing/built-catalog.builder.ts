import { join } from "node:path";
import type { FileWriter } from "../../../../src/shared/ports/file-writer.js";

export const CATALOG_FILE = ".claude-plugin/marketplace.json";
export const PLUGIN_MANIFEST_FILE = ".claude-plugin/plugin.json";

export interface BuiltCatalogOptions {
  /** Plugin name to the version its manifest declares; undefined declares none. */
  readonly plugins?: Readonly<Record<string, string | undefined>>;
  readonly name?: string;
  /** Plugin names whose manifest is not written at all. */
  readonly withoutManifest?: readonly string[];
  /** Plugin names the catalog reads from a repository instead of a directory of the build. */
  readonly fromRepository?: readonly string[];
  /** Plugin name to the description the catalog gives it. */
  readonly descriptions?: Readonly<Record<string, string>>;
  /** Plugin name to the description its manifest gives it. */
  readonly manifestDescriptions?: Readonly<Record<string, string>>;
}

/** A built catalog in `dir`: the catalog file and one manifest per plugin, in the layout one tool writes. */
export async function aBuiltCatalog(
  fs: FileWriter,
  dir: string,
  options: BuiltCatalogOptions = {}
): Promise<void> {
  const plugins = options.plugins ?? { "aidd-dev": "1.0.0", "aidd-vcs": "2.1.0" };
  const catalog = {
    name: options.name ?? "aidd-framework",
    plugins: Object.keys(plugins).map((name) => ({
      name,
      ...(options.descriptions?.[name] !== undefined && {
        description: options.descriptions[name],
      }),
      source: options.fromRepository?.includes(name)
        ? { kind: "github", repo: `acme/${name}` }
        : `./plugins/${name}`,
    })),
  };
  await fs.writeFile(join(dir, CATALOG_FILE), JSON.stringify(catalog));
  for (const [name, version] of Object.entries(plugins)) {
    if (options.withoutManifest?.includes(name)) continue;
    const description = options.manifestDescriptions?.[name];
    const manifest = {
      name,
      ...(version !== undefined && { version }),
      ...(description !== undefined && { description }),
    };
    await fs.writeFile(join(dir, "plugins", name, PLUGIN_MANIFEST_FILE), JSON.stringify(manifest));
  }
}
