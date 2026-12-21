import { join, resolve } from "node:path";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../shared/ports/file-writer.js";
import type { PluginCatalogEntry } from "../../contract/catalog.js";
import type { WriteCatalogReadmeRequest } from "../../contract/publish/write-catalog-readme.js";
import { parseBuiltCatalog } from "../../domain/catalog-parsers/built-catalog.js";
import { catalogReadme } from "../../domain/publish/catalog-readme.js";
import { catalogChannel, releaseTagName } from "../../domain/publish/catalog-refs.js";
import { pluginDescriptionOf } from "../../domain/publish/plugin-manifest-version.js";

/** Writes, beside a built catalog, the readme that says how to add it and what it holds. */
export class WriteCatalogReadme {
  constructor(
    private readonly reader: FileReader,
    private readonly writer: FileWriter
  ) {}

  async execute(request: WriteCatalogReadmeRequest): Promise<void> {
    const channel = catalogChannel(request.tool, request.variant);
    const tag = releaseTagName(channel, request.version);
    const catalog = parseBuiltCatalog(
      await this.reader.readFile(join(request.catalogDir, request.catalogFile)),
      request.catalogFormat
    );
    const plugins = await Promise.all(
      catalog.plugins.map((plugin) => this.described(request, plugin))
    );
    const text = catalogReadme({
      channel,
      tag,
      add: request.addCommand(channel),
      pin: request.addCommand(tag),
      plugins,
      ...(request.agentModels === undefined ? {} : { agentModels: request.agentModels }),
    });
    await this.writer.writeFile(join(request.catalogDir, "README.md"), text);
  }

  /** The catalog's description of a plugin, else its manifest's where the build holds one. */
  private async described(
    request: WriteCatalogReadmeRequest,
    { name, description, source }: PluginCatalogEntry
  ): Promise<{ name: string; description?: string }> {
    const manifest =
      source.kind !== "local"
        ? undefined
        : await this.reader.readFileIfReadable(
            join(resolve(request.catalogDir, source.path), request.pluginManifestFile)
          );
    const found = description ?? pluginDescriptionOf(manifest);
    return found === undefined ? { name } : { name, description: found };
  }
}
