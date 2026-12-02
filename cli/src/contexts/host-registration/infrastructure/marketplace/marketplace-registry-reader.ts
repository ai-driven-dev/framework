import { readFile, realpath } from "node:fs/promises";
import { describeError } from "../../../../shared/domain/describe-error.js";
import { asPlainObject, plainObjectIn } from "../../../../shared/domain/reading/plain-object.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { HostMarketplaceRegistryReading } from "../../domain/reading/marketplace-registry-reading.js";
import { marketplaceCatalogProbePath } from "../../domain/source/catalog-probe-path.js";
import type { MarketplaceCatalogIdentity } from "../../domain/source/marketplace-source-conflict.js";
import type { CatalogIdentityReader } from "../../ports/catalog-identity-reader.js";
import type { HostMarketplaceRegistry } from "../../ports/host-marketplace-registry.js";
import type { CatalogProbeTool } from "../../ports/host-tool.js";

/** `installLocation` decides what the name currently resolves to; `source.path` is only what the CLI was pointed at. */
export class InstallLocationsByNameReader implements HostMarketplaceRegistry {
  constructor(private readonly path: string) {}

  async read(): Promise<HostMarketplaceRegistryReading> {
    let content: string;
    try {
      content = await readFile(this.path, "utf8");
    } catch (error) {
      const described = describeError(error);
      if (described === "ENOENT") return { location: this.path, absent: true };
      return { location: this.path, unreadable: described };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch (error) {
      return { location: this.path, unreadable: describeError(error) };
    }
    const registry = asPlainObject(parsed);
    if (registry === null) {
      return { location: this.path, unreadable: "not a JSON object" };
    }
    const entries = new Map<string, string>();
    for (const [name, value] of Object.entries(registry)) {
      const installLocation = installLocationOf(value);
      if (installLocation === undefined) continue;
      entries.set(name, await resolvedPath(installLocation));
    }
    return { location: this.path, entries };
  }
}

function installLocationOf(value: unknown): string | undefined {
  const installLocation = asPlainObject(value)?.installLocation;
  return typeof installLocation === "string" ? installLocation : undefined;
}

/** Both sides go through `realpath` (`/var` to `/private/var`); an unresolvable path falls back to itself so a dead registration costs no other entry its answer. */
async function resolvedPath(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch {
    return path;
  }
}

/** `undefined` when no readable catalog sits there, so a dead registry entry or an unbuilt tree answers "no fact" rather than a false "different catalog". */
export function catalogIdentityReader(fs: FileReader): CatalogIdentityReader {
  return { read: (tool, dir) => readCatalogIdentity(fs, tool, dir) };
}

async function readCatalogIdentity(
  fs: FileReader,
  tool: CatalogProbeTool,
  dir: string
): Promise<MarketplaceCatalogIdentity | undefined> {
  const path = marketplaceCatalogProbePath(tool, dir);
  if (path === undefined) return undefined;
  const content = await fs.readFileIfReadable(path);
  if (content === undefined) return undefined;
  const catalog = plainObjectIn(content);
  if (catalog === null || typeof catalog.name !== "string") return undefined;
  const pluginNames = Array.isArray(catalog.plugins) ? pluginNamesOf(catalog.plugins) : [];
  return { name: catalog.name, pluginNames };
}

function pluginNamesOf(plugins: readonly unknown[]): string[] {
  const names: string[] = [];
  for (const plugin of plugins) {
    const name = asPlainObject(plugin)?.name;
    if (typeof name === "string") names.push(name);
  }
  return names;
}
