import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import type {
  HostMarketplaceGitRefs,
  HostMarketplaceGitRefsReading,
} from "../../ports/host-marketplace-sources.js";
import { readPluginRegistryFile } from "../plugin-registry/plugin-registry-file.js";
import { tablesUnder } from "../toml-config-tables.js";

/** `[marketplaces.<name>]` tables carrying `ref`, as codex records a catalog it clones. */
export class TomlMarketplaceRefsReader implements HostMarketplaceGitRefs {
  constructor(private readonly path: string) {}

  async read(): Promise<HostMarketplaceGitRefsReading> {
    const reading = await readPluginRegistryFile(this.path, (content) => ({
      location: this.path,
      refs: refsOf(tablesUnder(content, "marketplaces")),
    }));
    return "absent" in reading ? { location: this.path, refs: new Map() } : reading;
  }
}

function refsOf(tables: Record<string, unknown>): ReadonlyMap<string, string> {
  const refs = new Map<string, string>();
  for (const [name, table] of Object.entries(tables)) {
    const ref = asPlainObject(table)?.ref;
    if (typeof ref === "string" && ref !== "") refs.set(name, ref);
  }
  return refs;
}
