import { readFile, realpath } from "node:fs/promises";
import { describeError } from "../../../../shared/domain/describe-error.js";
import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import { asPlainObject, plainObjectIn } from "../../../../shared/domain/reading/plain-object.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { HostMarketplaceRegistryReading } from "../../domain/reading/marketplace-registry-reading.js";
import { marketplaceCatalogProbePath } from "../../domain/source/catalog-probe-path.js";
import type { MarketplaceCatalogIdentity } from "../../domain/source/marketplace-source-conflict.js";
import type { CatalogIdentityReader } from "../../ports/catalog-identity-reader.js";
import type { HostMarketplaceRegistry } from "../../ports/host-marketplace-registry.js";
import type { CatalogProbeTool } from "../../ports/host-tool.js";

/** `installLocation` decides what the name resolves to; `source.path` is what the CLI was given. */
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
    const parsed = tryParseJson(content);
    if (!parsed.ok) return { location: this.path, unreadable: describeError(parsed.error) };
    const registry = asPlainObject(parsed.value);
    if (registry === null) {
      return { location: this.path, unreadable: "not a JSON object" };
    }
    return { location: this.path, ...(await entriesOf(registry)) };
  }
}

async function entriesOf(
  registry: Record<string, unknown>
): Promise<Required<Pick<HostMarketplaceRegistryReading, "entries" | "gitSources">>> {
  const entries = new Map<string, string>();
  const gitSources = new Map<string, { url: string; ref?: string }>();
  for (const [name, value] of Object.entries(registry)) {
    const installLocation = installLocationOf(value);
    if (installLocation === undefined) continue;
    entries.set(name, await resolvedPath(installLocation));
    const git = gitSourceOf(value);
    if (git !== undefined) gitSources.set(name, git);
  }
  return { entries, gitSources };
}

function installLocationOf(value: unknown): string | undefined {
  const installLocation = asPlainObject(value)?.installLocation;
  return typeof installLocation === "string" ? installLocation : undefined;
}

/** `source: { source: "git", url, ref? }`, as claude records a catalog it clones. */
function gitSourceOf(value: unknown): { url: string; ref?: string } | undefined {
  const source = asPlainObject(asPlainObject(value)?.source);
  if (source?.source !== "git" || typeof source.url !== "string" || source.url === "")
    return undefined;
  return typeof source.ref === "string"
    ? { url: source.url, ref: source.ref }
    : { url: source.url };
}

/** Both sides go through `realpath`; an unresolvable path falls back to itself. */
async function resolvedPath(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch {
    return path;
  }
}

/** `undefined` when no readable catalog sits there: a dead entry answers "no fact". */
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
