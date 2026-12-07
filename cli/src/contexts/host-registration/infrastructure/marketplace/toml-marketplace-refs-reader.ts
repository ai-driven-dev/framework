import { readFile } from "node:fs/promises";
import { parse } from "smol-toml";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import type { HostMarketplaceGitRefs } from "../../ports/host-marketplace-sources.js";

/** `[marketplaces.<name>]` tables carrying `ref`, as codex records a catalog it clones. */
export class TomlMarketplaceRefsReader implements HostMarketplaceGitRefs {
  constructor(private readonly path: string) {}

  async read(): Promise<ReadonlyMap<string, string>> {
    let marketplaces: Record<string, unknown> | null;
    try {
      marketplaces = asPlainObject(parse(await readFile(this.path, "utf8")).marketplaces);
    } catch {
      return new Map();
    }
    const refs = new Map<string, string>();
    for (const [name, table] of Object.entries(marketplaces ?? {})) {
      const ref = asPlainObject(table)?.ref;
      if (typeof ref === "string" && ref !== "") refs.set(name, ref);
    }
    return refs;
  }
}
